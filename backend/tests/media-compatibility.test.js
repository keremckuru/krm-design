import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { crc32 } from 'node:zlib';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/database.js';

const origin = 'http://localhost:3000';

async function fixture(t, failMediaInsert = false) {
  const dir = await mkdtemp(join(tmpdir(), 'krm-media-compatibility-'));
  const mediaDir = join(dir, 'media');
  await mkdir(mediaDir);
  const db = openDatabase(':memory:');
  t.after(async () => {
    db.close();
    assert.equal(dirname(resolve(dir)), resolve(tmpdir()));
    await rm(dir, { recursive: true, force: true });
  });
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'), 'synthetic@example.invalid', Date.now() + 60000);
  const appDb = failMediaInsert ? {
    prepare(sql) { if (sql === 'INSERT INTO media VALUES(?,?)') throw new Error('Synthetic media persistence failure'); return db.prepare(sql); },
    exec(sql) { return db.exec(sql); },
  } : db;
  const app = createApp({ db: appDb, mediaDir, origin });
  async function upload(buffer, type = 'image/png', authenticated = true) {
    const form = new FormData();
    form.set('file', new Blob([buffer], { type }), 'synthetic-image');
    return app(new Request(origin + '/api/upload', {
      method: 'POST', headers: { origin, ...(authenticated ? { cookie: 'krm-session=' + token } : {}) }, body: form,
    }));
  }
  const assertNoOutput = async () => {
    assert.deepEqual(await readdir(mediaDir), []);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM media').get().count, 0);
  };
  return { dir, mediaDir, db, app, upload, assertNoOutput, cookie: 'krm-session=' + token };
}

for (const format of ['jpeg', 'png', 'webp']) {
  test(`${format} upload retains original bytes and generates full-size/thumbnail WebP without enlargement`, async t => {
    const f = await fixture(t);
    const original = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#315b70' } }).toFormat(format).toBuffer();
    const response = await f.upload(original, 'image/' + format);
    assert.equal(response.status, 200);
    const result = await response.json();
    const key = result.url.split('/').pop();
    const thumbnail = result.thumbnail.split('/').pop();
    const full = await sharp(await readFile(join(f.mediaDir, key))).metadata();
    const small = await sharp(await readFile(join(f.mediaDir, thumbnail))).metadata();
    assert.deepEqual([full.format, full.width, full.height], ['webp', 1800, 1200]);
    assert.deepEqual([small.format, small.width, small.height], ['webp', 600, 400]);
    assert.deepEqual(await readFile(join(f.mediaDir, key.replace('.webp', '.original'))), original);
    assert.equal((await readdir(f.mediaDir)).length, 3);
    assert.ok(f.db.prepare('SELECT 1 FROM media WHERE key=?').get(key));
  });
}

test('small image stays at its original dimensions in both variants', async t => {
  const f = await fixture(t);
  const original = await sharp({ create: { width: 40, height: 20, channels: 3, background: '#94643b' } }).png().toBuffer();
  const response = await f.upload(original);
  assert.equal(response.status, 200);
  const result = await response.json();
  for (const url of [result.url, result.thumbnail]) {
    const metadata = await sharp(await readFile(join(f.mediaDir, url.split('/').pop()))).metadata();
    assert.deepEqual([metadata.width, metadata.height], [40, 20]);
  }
});

test('JPEG EXIF orientation is applied to variants and retained only in the original', async t => {
  const f = await fixture(t);
  const original = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#245545' } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const response = await f.upload(original, 'image/jpeg');
  assert.equal(response.status, 200);
  const result = await response.json();
  for (const [url, dimensions] of [[result.url, [1200, 1800]], [result.thumbnail, [400, 600]]]) {
    const metadata = await sharp(await readFile(join(f.mediaDir, url.split('/').pop()))).metadata();
    assert.deepEqual([metadata.width, metadata.height], dimensions);
    assert.equal(metadata.orientation, undefined);
  }
  assert.deepEqual(await readFile(join(f.mediaDir, result.url.split('/').pop().replace('.webp', '.original'))), original);
});

for (const [name, buffer, type] of [
  ['invalid image bytes', Buffer.from('synthetic non-image payload'), 'image/png'],
  ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'), 'image/svg+xml'],
  ['GIF', Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'), 'image/gif'],
]) {
  test(`upload rejects ${name} without output files or media records`, async t => {
    const f = await fixture(t);
    assert.equal((await f.upload(buffer, type)).status, 400);
    await f.assertNoOutput();
  });
}

test('animated WebP is rejected rather than silently flattened', async t => {
  const f = await fixture(t);
  const header = Buffer.from('47494638396101000100800000000000ffffff', 'hex');
  const frame = Buffer.from('21f90400010000002c0000000001000100000202440100', 'hex');
  const secondFrame = Buffer.from(frame);
  secondFrame[secondFrame.length - 3] = 0x4c; // Different palette index prevents frame coalescing.
  const gif = Buffer.concat([header, frame, secondFrame, Buffer.from([0x3b])]);
  const animated = await sharp(gif, { animated: true }).webp().toBuffer();
  assert.equal((await sharp(animated).metadata()).pages, 2);
  assert.equal((await f.upload(animated, 'image/webp')).status, 400);
  await f.assertNoOutput();
});

test('upload enforces the 12 MiB file-size limit before decoding', async t => {
  const f = await fixture(t);
  assert.equal((await f.upload(Buffer.alloc(12 * 1024 * 1024 + 1))).status, 400);
  await f.assertNoOutput();
});

test('upload enforces the 40-million-pixel limit from PNG dimensions', async t => {
  const f = await fixture(t);
  const oversized = await sharp({ create: { width: 1, height: 1, channels: 3, background: '#000' } }).png().toBuffer();
  // Valid IHDR/CRC advertises excessive dimensions without allocating that raster.
  oversized.writeUInt32BE(50000, 16); oversized.writeUInt32BE(50000, 20);
  oversized.writeUInt32BE(crc32(oversized.subarray(12, 29)), 29);
  assert.equal((await sharp(oversized, { limitInputPixels: false }).metadata()).width, 50000);
  assert.equal((await f.upload(oversized)).status, 400);
  await f.assertNoOutput();
});

test('late media persistence failure removes every generated file', async t => {
  const f = await fixture(t, true);
  const original = await sharp({ create: { width: 20, height: 10, channels: 3, background: '#f0c050' } }).png().toBuffer();
  t.mock.method(console, 'error', () => {});
  const response = await f.upload(original);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Service temporarily unavailable. Your changes have not been confirmed.' });
  await f.assertNoOutput();
});

test('upload still rejects an anonymous caller before multipart parsing', async t => {
  const f = await fixture(t);
  const req = new Request(origin + '/api/upload', { method: 'POST', body: 'not multipart' });
  assert.equal((await f.app(req)).status, 401);
  assert.equal(req.bodyUsed, false);
  await f.assertNoOutput();
});
