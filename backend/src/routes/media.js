import {collectionMediaIsPublic} from '../collection-settings.js';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { createLocalMediaStorage, mediaObject } from '../media-storage.js';
import { createUsage } from '../usage.js';
import { digest } from '../r2-storage.js';
import { imageWork } from '../image-budget.js';
import { mediaTiming } from '../media-timing.js';

// Match Next's production Sharp worker budget. AVIF's tile layout (and transfer
// size) also depends on this setting, not just its quality and effort values.
const concurrency = sharp.concurrency();
if (concurrency > 1) sharp.concurrency(Math.max(1, Math.floor(concurrency / 2)));
// Retain a small native operation cache; image quality and output sizes are unchanged.
if (process.env.RENDER) sharp.cache({memory: 16, files: 0, items: 32});

// Matches the existing Next image sizes, with the two persisted variant sizes.
const widths = new Set([16, 32, 48, 64, 96, 128, 256, 384, 600, 640, 750, 828, 1080, 1200, 1800, 1920, 2048, 3840]);
const cacheHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Surrogate-Control': 'no-store',
  'Vary': 'Cookie, Accept',
  'X-Content-Type-Options': 'nosniff',
};

function deliveryFormat(accept = '') {
  const ranges = accept.split(',').map(part => {
    const [type, ...params] = part.trim().toLowerCase().split(';');
    const q = params.find(p => p.trim().startsWith('q='));
    return { type, q: q ? Number(q.trim().slice(2)) : 1 };
  });
  const avif = ranges.find(r => r.type === 'image/avif')?.q || 0;
  const webp = ranges.find(r => r.type === 'image/webp')?.q || 0;
  return avif > 0 && avif >= webp ? 'avif' : 'webp';
}

export function createMediaModule({ db, mediaDir, storage = createLocalMediaStorage(mediaDir), auth, fail, json, config }) {
  const usage = createUsage({ db, storage, config, fail });
  async function upload(req, transferAuthorized = false, declaredSize) {
    if (!transferAuthorized) await auth.requireAdmin(req);
    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file.arrayBuffer !== 'function' || file.size > 12 * 1024 * 1024 || (declaredSize !== undefined && file.size !== declaredSize)) {
      fail(400, 'Choose a JPG, PNG or WebP under 12 MB.');
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const id = randomUUID();
    const key = id + '.webp';
    const files = [];
    const outputs = await imageWork(async () => {
      let metadata;
      try { metadata = await sharp(buffer, { limitInputPixels: 40000000 }).metadata(); }
      catch { fail(400, 'This image could not be read.'); }
      if (!['jpeg', 'png', 'webp'].includes(metadata.format) || metadata.pages > 1) fail(400, 'Use a still JPG, PNG or WebP image.');
      const result = [];
      for (const [variant, width] of [['full', 1800], ['thumbnail', 600]]) {
        const {data:bytes,info} = await sharp(buffer, { limitInputPixels: 40000000 }).timeout({ seconds: 7 })
          .rotate().resize({ width, height: width, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toBuffer({resolveWithObject:true});
        result.push({ key: mediaObject(key, variant), bytes, size: bytes.length, sha256: digest(bytes), variant, width:info.width, height:info.height });
      }
      result.push({ key: mediaObject(key, 'original'), bytes: buffer, size: buffer.length, sha256: digest(buffer), variant: 'original' });
      return result;
    });
    const reservation = await usage.reserve(outputs.reduce((n, o) => n + o.size, 0));
    try {
      for (const output of outputs) {
        await storage.put(output.key, output.bytes);
        files.push(output.key);
      }
      await db.transaction(async () => {
        await db.prepare('INSERT INTO media VALUES(?,?)').run(key, new Date().toISOString());
        await usage.record(outputs, reservation);
      });
      storage.releaseReceipts?.(files);
    } catch (error) {
      // An uncertain COMMIT or PUT can become visible later. Keep private objects
      // and its budget reservation until read-only reconciliation resolves it.
      if (!error.ambiguous) {
        const cleanup = await Promise.allSettled(files.map(name => storage.remove(name)));
        if (cleanup.every(r => r.status === 'fulfilled')) await usage.release(reservation);
      }
      storage.releaseReceipts?.(files);
      throw error;
    }
    const full=outputs.find(output=>output.variant==='full');
    return json({ url: '/api/media/' + key, thumbnail: '/api/media/' + mediaObject(key, 'thumbnail'), original: '/api/media/' + mediaObject(key, 'original'), width:full.width,height:full.height });
  }

  async function serve(req, path, transferAuthorized = false) {
    const timing = mediaTiming(config?.mediaTiming);
    const name = path.slice('/api/media/'.length);
    if (!/^[a-f0-9-]+\.(?:webp|original)$/.test(name)) fail(404, 'Image not found.');
    const original = name.endsWith('.original');
    const key = original ? name.replace(/\.original$/, '.webp') : name.replace(/-600\.webp$/, '.webp');
    let optimizedOriginal;
    await db.transaction(async () => {
    if (!(await db.prepare('SELECT 1 FROM media WHERE key=?').get(key))) fail(404, 'Image not found.');
    // Authorize before reading bytes or generating a delivery representation.
    // Revision history retains files but never grants anonymous visibility.
    if (!transferAuthorized && !(await auth.getUser(req)) && (original || !(await db.prepare('SELECT 1 FROM project_media m JOIN projects p ON p.slug=m.slug WHERE m.key=? AND p.published=1 AND p.deleted=0 LIMIT 1').get(key)) && !(await collectionMediaIsPublic(db,key)))) {
      fail(404, 'Image not found.');
    }
    if (original) {
      const row = await db.prepare('SELECT value FROM meta WHERE key=?').get('originalWebp:' + key);
      if (row) {
        optimizedOriginal = JSON.parse(row.value);
        if (optimizedOriginal.version !== 1 || !/^[a-f0-9-]{36}\.webp$/.test(optimizedOriginal.key) || optimizedOriginal.key === key ||
            optimizedOriginal.mime !== 'image/webp' || !/^[a-f0-9]{64}$/.test(optimizedOriginal.sha256)) throw new Error('Invalid original mapping.');
      }
    }
    });
    timing.mark('auth');
    const params = new URL(req.url).searchParams;
    const resized = params.has('w');
    const width = Number(params.get('w'));
    if ([...params.keys()].some(k => !['w', 'q'].includes(k)) ||
      params.getAll('w').length > 1 || params.getAll('q').length > 1 ||
      (params.size && (!resized || original || !widths.has(width) || String(width) !== params.get('w') || (params.has('q') && params.get('q') !== '75')))) {
      fail(400, 'Invalid image size.');
    }
    let data;
    try {
      const object = await storage.read(optimizedOriginal?.key || name);
      data = object.bytes;
      timing.duration('r2receive',object.timings?.receive);
      timing.duration('r2integrity',object.timings?.integrity);
    } catch (error) {
      if (error.code === 'ENOENT') fail(404, 'Image not found.');
      throw error;
    }
    timing.mark('object');
    if (optimizedOriginal && (data.length !== optimizedOriginal.size || digest(data) !== optimizedOriginal.sha256)) throw new Error('Original integrity check failed.');
    let type = original && !optimizedOriginal ? 'application/octet-stream' : 'image/webp';
    if (resized) {
      const format = deliveryFormat(req.headers.get('accept') || '');
      // Only the existing bounded WebP is decoded, never the owner's original.
      // Same sizing/quality as the previous optimizer; no persistent derivative cache.
      let pipeline = sharp(data, { limitInputPixels: 40000000 }).timeout({ seconds: 7 }).rotate().resize(width, undefined, { withoutEnlargement: true });
      // Next scales AVIF quality against WebP by 50/80; preserve its exact output.
      pipeline = format === 'avif' ? pipeline.avif({ quality: Math.max(Math.round(75 * (50 / 80)), 1), effort: 3 }) : pipeline.webp({ quality: 75 });
      data = await imageWork(() => pipeline.toBuffer());
      type = 'image/' + format;
    }
    timing.mark('transform');
    return new Response(req.method === 'HEAD' ? null : data, {
      headers: {
        ...cacheHeaders,
        ...timing.headers(),
        'Content-Type': type,
        'Content-Length': String(data.length),
        ...(original ? { 'Content-Disposition': `attachment; filename="${optimizedOriginal ? key.replace(/\.webp$/, '-original.webp') : name}"` } : {}),
      },
    });
  }

  return { upload, serve, usage };
}
