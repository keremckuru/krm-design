import { createHash, randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export class StorageError extends Error {
  constructor(code = 'PROVIDER_FAILURE', ambiguous = false) {
    super('Private storage operation could not be confirmed.');
    this.code = code;
    this.ambiguous = ambiguous;
  }
}
const status = error => error?.$metadata?.httpStatusCode;
const missing = error => status(error) === 404 || ['NoSuchKey', 'NotFound'].includes(error?.name);

export function createR2Storage(config, injectedClient) {
  const client = injectedClient || new S3Client({
    region: 'auto', endpoint: config.endpoint,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    maxAttempts: 1, // Automatic mutation retries hide ambiguous outcomes.
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
    requestHandler: { connectionTimeout: 2000, requestTimeout: 8000, throwOnRequestTimeout: true, socketTimeout: 8000, socketAcquisitionWarningTimeout: 2000,
      httpsAgent: undefined },
  });
  const usage = { put: 0, get: 0, head: 0, remove: 0, list: 0, bytesRead: 0, bytesWritten: 0 };
  const receipts = new Map();
  function args(key) {
    if (!/^[a-f0-9-]+\.(webp|original)$/.test(key)) throw new StorageError('INVALID_KEY');
    return { Bucket: config.bucket, Key: key };
  }
  async function send(Command, input, kind) {
    usage[kind]++;
    return client.send(new Command(input), { abortSignal: AbortSignal.timeout(8500) });
  }
  async function safe(Command, input, kind) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { return await send(Command, input, kind); }
      catch (error) {
        if (missing(error)) throw new StorageError('ENOENT');
        if (attempt || (status(error) && status(error) < 500 && status(error) !== 429)) throw new StorageError();
      }
    }
  }
  return {
    mode: 'r2', usage,
    async put(key, bytes) {
      const input = { ...args(key), Body: bytes, ContentLength: bytes.byteLength,
        ContentType: key.endsWith('.original') ? 'application/octet-stream' : 'image/webp',
        CacheControl: 'private, no-store', IfNoneMatch: '*',
        Metadata: { 'write-id': randomUUID(), sha256: digest(bytes) } };
      let uncertain = false;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await send(PutObjectCommand, input, 'put');
          const receipt = { key, size: bytes.byteLength, writeId: input.Metadata['write-id'], uncertain };
          receipts.set(key, receipt);
          usage.bytesWritten += bytes.byteLength;
          return receipt;
        } catch (error) {
          if (status(error) === 412) {
            if (!uncertain) throw new StorageError('EEXIST');
            try {
              const found = await safe(HeadObjectCommand, args(key), 'head');
              if (found.Metadata?.['write-id'] === input.Metadata['write-id'] &&
                  found.Metadata?.sha256 === input.Metadata.sha256 && found.ContentLength === bytes.byteLength) {
                // Retain on later failure: an earlier request can still be in flight.
                const receipt = { key, size: bytes.byteLength, writeId: input.Metadata['write-id'], uncertain: true };
                receipts.set(key, receipt);
                usage.bytesWritten += bytes.byteLength;
                return receipt;
              }
            } catch { /* A negative HEAD cannot disprove an in-flight PUT. */ }
            throw new StorageError('WRITE_UNKNOWN', true);
          }
          if (status(error) && status(error) < 500 && status(error) !== 429) throw new StorageError(uncertain ? 'WRITE_UNKNOWN' : 'PROVIDER_FAILURE', uncertain);
          uncertain = true;
          if (attempt) throw new StorageError('WRITE_UNKNOWN', true);
          // Same conditional write and same operation identity, as required by R2.
        }
      }
    },
    async read(key) {
      const started = performance.now();
      const result = await safe(GetObjectCommand, args(key), 'get');
      let bytes;
      const maximum = 64 * 1024 * 1024;
      if (!Number.isSafeInteger(result.ContentLength) || result.ContentLength < 0 || result.ContentLength > maximum) {
        result.Body.destroy?.(); throw new StorageError('OBJECT_LIMIT');
      }
      let timer;
      try {
        const collect = async () => {
          if (!result.Body[Symbol.asyncIterator]) return Buffer.from(await result.Body.transformToByteArray());
          const output = Buffer.allocUnsafe(result.ContentLength);
          let length = 0;
          for await (const chunk of result.Body) {
            const next = length + chunk.length;
            if (next > result.ContentLength || next > maximum) { result.Body.destroy?.(); throw new StorageError('OBJECT_LIMIT'); }
            output.set(chunk, length);
            length = next;
          }
          if (length !== result.ContentLength) throw new StorageError('CHECKSUM');
          return output;
        };
        bytes = await Promise.race([
          collect(),
          new Promise((_, reject) => { timer = setTimeout(() => { result.Body.destroy?.(); reject(new StorageError()); }, 8500); }),
        ]);
      } catch { throw new StorageError(); }
      finally { clearTimeout(timer); }
      const received = performance.now();
      if (bytes.length !== result.ContentLength || (result.Metadata?.sha256 && digest(bytes) !== result.Metadata.sha256)) throw new StorageError('CHECKSUM');
      usage.bytesRead += bytes.length;
      return { key, bytes, size: bytes.length, contentType: result.ContentType,
        timings: { receive: received-started, integrity: performance.now()-received } };
    },
    async exists(key) {
      try { await safe(HeadObjectCommand, args(key), 'head'); return true; }
      catch (error) { if (error.code === 'ENOENT') return false; throw error; }
    },
    async remove(key) {
      // R2 has no documented atomic conditional DeleteObject. This operation is
      // restricted to this process's confirmed fresh writes in the create-only
      // application namespace, never imported/pre-existing or uncertain objects.
      const receipt = receipts.get(key);
      if (!receipt || receipt.uncertain) throw new StorageError('RECONCILE_REQUIRED');
      const current = await safe(HeadObjectCommand, args(key), 'head');
      if (current.Metadata?.['write-id'] !== receipt.writeId) throw new StorageError('RECONCILE_REQUIRED');
      try { await send(DeleteObjectCommand, args(key), 'remove'); receipts.delete(key); }
      catch { throw new StorageError('DELETE_UNKNOWN', true); }
    },
    // Owner reconciliation only; never called by a request handler.
    async listForReconciliation() {
      const keys = [];
      let token;
      for (let page = 0; page < 10; page++) {
        const result = await safe(ListObjectsV2Command, { Bucket: config.bucket, MaxKeys: 1000, ContinuationToken: token }, 'list');
        keys.push(...(result.Contents || []).map(o => o.Key));
        if (!result.IsTruncated) return keys;
        token = result.NextContinuationToken;
      }
      throw new StorageError('LIST_BUDGET');
    },
    releaseReceipts(keys) { for (const key of keys) receipts.delete(key); },
    close() { client.destroy(); },
  };
}
