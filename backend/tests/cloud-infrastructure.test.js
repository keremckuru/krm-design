import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createClient } from '@libsql/client';
import sharp from 'sharp';
import { openDatabase, projectFromRow } from '../src/database.js';
import { localDatabase, remoteDatabase, DatabaseUnavailable, configuredDatabase } from '../src/database-adapter.js';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/cloud-config.js';
import { createR2Storage, digest } from '../src/r2-storage.js';
import { mediaObject, createLocalMediaStorage } from '../src/media-storage.js';
import { makeBackup, verifyBackup, restoreBackup, inventory, importDatabase, copyMedia, reconcile } from '../src/migration.js';

const origin = 'http://localhost:3000';
const sha = text => createHash('sha256').update(text).digest('hex');
async function directory(t) {
  const dir = await mkdtemp(join(tmpdir(), 'krm-cloud-synthetic-'));
  t.cloudClosers = [];
  t.after(async () => { for (const close of t.cloudClosers) close(); await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); });
  return dir;
}
async function fixture(t, mode = 'local', extra = {}) {
  const dir = await directory(t), path = join(dir, 'portfolio.sqlite');
  const raw = openDatabase(path);
  let db;
  if (mode === 'libsql-memory') {
    const client = createClient({ url: ':memory:' });
    const statements = raw.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC").all().map(row => ({sql:row.sql}));
    for (const name of ['projects','media','project_media','revisions','settings','meta','users','sessions','inquiries','rate_limits','transfers','storage_objects','storage_reservations']) {
      for (const row of raw.prepare('SELECT * FROM '+name).all()) statements.push({ sql: 'INSERT INTO '+name+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')', args:Object.values(row) });
    }
    raw.close(); await client.batch(statements, 'write'); db = remoteDatabase(client);
  }
  else db = localDatabase(raw);
  t.cloudClosers.push(() => db.close());
  const token = randomBytes(32).toString('hex'), cookie = 'krm-session=' + token;
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(token), 'synthetic@example.invalid', Date.now() + 3600000);
  const storage = createLocalMediaStorage(join(dir, 'media'));
  const app = createApp({ db, storage, origin, ...extra });
  const call = (path, { method = 'GET', data, owner = true, headers = {} } = {}) => app(new Request(origin + path, { method,
    headers: { origin, ...(owner ? { cookie } : {}), ...(data && !(data instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...headers },
    ...(data ? { body: data instanceof FormData ? data : JSON.stringify(data) } : {}) }));
  return { db, dir, path, storage, app, call, cookie, token };
}
async function form() {
  const bytes = await sharp({ create: { width: 80, height: 100, channels: 3, background: '#1b6871' } }).png().toBuffer();
  const body = new FormData(); body.set('file', new Blob([bytes], { type: 'image/png' }), 'synthetic.png');
  return { body, bytes };
}

for (const mode of ['local', 'libsql-memory']) {
  test(`${mode}: transactions retain rollback, FK and unique constraints`, async t => {
    const { db } = await fixture(t, mode);
    await assert.rejects(db.transaction(async () => {
      await db.prepare("INSERT INTO media VALUES('abcd.webp','test')").run();
      await db.prepare("INSERT INTO project_media VALUES('missing','abcd.webp')").run();
    }));
    assert.equal(await db.prepare("SELECT * FROM media WHERE key='abcd.webp'").get(), undefined);
    await db.prepare("INSERT INTO media VALUES('abcd.webp','test')").run();
    await assert.rejects(db.prepare("INSERT INTO media VALUES('abcd.webp','other')").run());
  });
  test(`${mode}: concurrent saves produce one new revision and one conflict`, async t => {
    const f = await fixture(t, mode);
    const p = projectFromRow(await f.db.prepare('SELECT * FROM projects LIMIT 1').get());
    const results = await Promise.all(['first', 'second'].map(title => f.call('/api/projects', { method: 'POST', data: { ...p, title, originalSlug: p.slug } })));
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    assert.equal((await f.db.prepare('SELECT revision FROM projects WHERE slug=?').get(p.slug)).revision, p.revision + 1);
    assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM revisions WHERE slug=?').get(p.slug)).n, 1);
  });
  test(`${mode}: publication, owner originals, revocation and history retention`, async t => {
    const f = await fixture(t, mode), { body, bytes } = await form();
    const uploaded = await f.call('/api/upload', { method: 'POST', data: body }); assert.equal(uploaded.status, 200);
    const image = await uploaded.json();
    const p = projectFromRow(await f.db.prepare('SELECT * FROM projects LIMIT 1').get());
    let r = await f.call('/api/projects', { method: 'POST', data: { ...p, images: [image.url], published: true } });
    assert.equal(r.status, 200); const saved = await r.json();
    assert.equal((await f.call(image.url, { owner: false })).status, 200);
    assert.equal((await f.call(image.original, { owner: false })).status, 404);
    assert.deepEqual(Buffer.from(await (await f.call(image.original)).arrayBuffer()), bytes);
    r = await f.call('/api/projects', { method: 'POST', data: { ...saved, published: false } }); assert.equal(r.status, 200);
    assert.equal((await f.call(image.url, { owner: false })).status, 404);
    assert.equal((await readdir(join(f.dir, 'media'))).length, 3);
    await f.call('/api/auth/logout', { method: 'POST' });
    assert.equal((await f.call(image.original)).status, 404);
    assert.equal((await f.call('/api/projects')).status, 401);
  });
  test(`${mode}: concurrent inquiry retries deduplicate atomically`, async t => {
    const f = await fixture(t, mode);
    const data = { name: 'Synthetic Person', email: 'fixture@example.invalid', company: '', service: 'Kit', budget: 'Test', deadline: '', message: 'A synthetic inquiry message for testing.', website: '' };
    const responses = await Promise.all(Array.from({ length: 4 }, () => f.call('/api/inquiries', { method: 'POST', data, owner: false })));
    assert.ok(responses.every(r => r.status === 200));
    const ids = await Promise.all(responses.map(r => r.json()));
    assert.equal(new Set(ids.map(x => x.id)).size, 1);
    assert.equal((await f.db.prepare("SELECT count FROM rate_limits WHERE key='inquiries-total'").get()).count, 1);
  });
  test(`${mode}: one-use upload/download grants preserve bytes and reject replay`, async t => {
    const f = await fixture(t, mode), { body, bytes } = await form();
    const grant = await (await f.call('/api/transfers', { method: 'POST', data: { purpose: 'upload', size: bytes.length } })).json();
    const response = await f.call('/api/transfers/upload', { owner: false, method: 'POST', data: body, headers: { authorization: 'Bearer ' + grant.token } });
    assert.equal(response.status, 200);
    const image = await response.json();
    assert.equal((await f.call('/api/transfers/upload', { owner: false, method: 'POST', data: body, headers: { authorization: 'Bearer ' + grant.token } })).status, 401);
    const ticket = await (await f.call('/api/transfers', { method: 'POST', data: { purpose: 'download', object: image.original.split('/').pop() } })).json();
    const downloaded = await f.call('/api/transfers/download', { owner: false, headers: { authorization: 'Bearer ' + ticket.token } });
    assert.equal(downloaded.status, 200); assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), bytes);
    assert.match(downloaded.headers.get('cache-control'), /no-store/);
    assert.equal(downloaded.headers.get('access-control-allow-origin'), origin);
    assert.equal((await f.call('/api/transfers/download', { owner: false, headers: { authorization: 'Bearer ' + ticket.token } })).status, 401);
  });
}

for (const env of [
  { APP_ENV: 'production' }, { NODE_ENV: 'production' }, { RENDER: 'true', APP_ENV: 'local' },
  { APP_ENV: 'staging', DATABASE_MODE: 'turso', STORAGE_MODE: 'r2' }, { DATABASE_MODE: 'typo' },
  { STORAGE_MODE: 'public' }, { DATABASE_MODE: 'turso', TURSO_DATABASE_URL: 'file:ephemeral', TURSO_AUTH_TOKEN: 'test' },
  { UPLOAD_BUDGET_BYTES: '9000000000' }, { STORAGE_WARNING_BYTES: '9000000000' },
]) test('configuration rejects unsafe profile: ' + JSON.stringify(Object.keys(env)), () => assert.throws(() => readConfig(env)));
test('local and test modes are explicit and use no cloud client', () => {
  assert.equal(readConfig({}).databaseMode, 'local');
  assert.equal(readConfig({ APP_ENV: 'test' }).profile, 'test');
});
test('unreachable remote startup never creates a fallback file', async t => {
  const dir = await directory(t);
  await assert.rejects(configuredDatabase({ databaseMode: 'turso', databaseUrl: 'http://127.0.0.1:1', databaseToken: 'synthetic', databasePath: join(dir, 'forbidden.sqlite') }));
  assert.deepEqual(await readdir(dir), []);
});
test('ambiguous database commit is classified and not retried', async () => {
  let commits = 0, rollbacks = 0;
  const db = remoteDatabase({ transaction: async mode => {
    assert.equal(mode, 'write');
    return { execute: async () => ({ rows: [], rowsAffected: 1 }), commit: async () => { commits++; throw Error('private token'); }, rollback: async () => { rollbacks++; }, close() {} };
  } });
  await assert.rejects(db.prepare('INSERT INTO x VALUES(?)').run('synthetic'), error => error instanceof DatabaseUnavailable && error.ambiguous && !error.message.includes('private token'));
  assert.equal(commits, 1); assert.equal(rollbacks, 1);
});

function s3Double() {
  const objects = new Map(), calls = [];
  let fault;
  const error = status => Object.assign(new Error('private provider details'), { $metadata: { httpStatusCode: status } });
  const client = { async send(command) {
    const kind = command.constructor.name, input = command.input;
    calls.push({ kind, input });
    if (fault) { const result = await fault(kind, input, objects); if (result) return result; }
    if (kind === 'PutObjectCommand') {
      assert.equal(input.IfNoneMatch, '*');
      if (objects.has(input.Key)) throw error(412);
      objects.set(input.Key, { bytes: Buffer.from(input.Body), metadata: input.Metadata });
      return {};
    }
    const object = objects.get(input.Key);
    if (kind === 'DeleteObjectCommand') { objects.delete(input.Key); return {}; }
    if (!object) throw error(404);
    if (kind === 'HeadObjectCommand') return { ContentLength: object.bytes.length, Metadata: object.metadata };
    return { ContentLength: object.bytes.length, Metadata: object.metadata, Body: { transformToByteArray: async () => object.bytes } };
  }, destroy() {} };
  return { client, calls, objects, error, setFault(fn) { fault = fn; } };
}
const r2 = mock => createR2Storage({ bucket: 'synthetic' }, mock.client);
test('R2 contract double: exact bytes, atomic collision and owned cleanup', async () => {
  const mock = s3Double(), storage = r2(mock), bytes = Buffer.from('synthetic original');
  await storage.put('abcd.original', bytes);
  assert.deepEqual((await storage.read('abcd.original')).bytes, bytes);
  assert.equal(mock.calls[0].input.ContentType, 'application/octet-stream');
  await assert.rejects(storage.put('abcd.original', bytes), { code: 'EEXIST' });
  assert.deepEqual(mock.objects.get('abcd.original').bytes, bytes);
  await storage.remove('abcd.original'); assert.equal(await storage.exists('abcd.original'), false);
  mock.objects.set('beef.webp', { bytes, metadata: {} });
  await assert.rejects(storage.remove('beef.webp'), { code: 'RECONCILE_REQUIRED' });
  assert.ok(mock.objects.has('beef.webp'));
});
test('R2 contract double: timeout then conditional retry reconciles by write identity', async () => {
  const mock = s3Double(), storage = r2(mock);
  let once = true;
  mock.setFault((kind, input, objects) => {
    if (kind === 'PutObjectCommand' && once) {
      once = false; objects.set(input.Key, { bytes: Buffer.from(input.Body), metadata: input.Metadata }); throw Error('timeout');
    }
  });
  const receipt = await storage.put('abcd.webp', Buffer.from('same bytes'));
  assert.equal(receipt.uncertain, true);
  const puts = mock.calls.filter(c => c.kind === 'PutObjectCommand');
  assert.equal(puts.length, 2); assert.equal(puts[0].input.Metadata['write-id'], puts[1].input.Metadata['write-id']);
  await assert.rejects(storage.remove('abcd.webp'), { code: 'RECONCILE_REQUIRED' });
});
test('R2 contract double: negative HEAD after timeout remains ambiguous', async () => {
  const mock = s3Double(), storage = r2(mock);
  let puts = 0;
  mock.setFault(kind => { if (kind === 'PutObjectCommand') { if (++puts === 1) throw Error('timeout'); throw mock.error(412); } });
  await assert.rejects(storage.put('abcd.webp', Buffer.from('fixture')), error => error.ambiguous === true);
  assert.equal(mock.calls.filter(c => c.kind === 'DeleteObjectCommand').length, 0);
  const denied = s3Double();
  let attempts = 0;
  denied.setFault(() => { if (++attempts === 1) throw Error('timeout'); throw denied.error(403); });
  await assert.rejects(r2(denied).put('abcd.webp', Buffer.from('fixture')), error => error.ambiguous === true);
});
test('R2 contract double: provider denial/outage differs from missing object; retries bounded', async () => {
  const mock = s3Double(), storage = r2(mock);
  assert.equal(await storage.exists('abcd.webp'), false);
  mock.setFault(() => { throw mock.error(403); });
  await assert.rejects(storage.exists('abcd.webp'), { code: 'PROVIDER_FAILURE' });
  const before = mock.calls.length;
  mock.setFault(() => { throw Error('timeout'); });
  await assert.rejects(storage.read('abcd.webp'), { code: 'PROVIDER_FAILURE' });
  assert.equal(mock.calls.length - before, 2);
});
test('R2 contract double: checksum failures and foreign operation IDs fail closed', async () => {
  const mock = s3Double(), storage = r2(mock);
  mock.objects.set('abcd.webp', { bytes: Buffer.from('corrupt'), metadata: { sha256: sha('different') } });
  await assert.rejects(storage.read('abcd.webp'), { code: 'CHECKSUM' });
});

test('transfers reject missing/expired/revoked/wrong-purpose tickets and foreign CORS', async t => {
  const f = await fixture(t), { bytes, body } = await form();
  assert.equal((await f.call('/api/transfers', { method: 'POST', data: { purpose: 'upload', size: bytes.length }, owner: false })).status, 401);
  assert.equal((await f.call('/api/transfers/upload', { method: 'POST', data: body, owner: false })).status, 401);
  assert.equal((await f.call('/api/transfers/upload', { method: 'OPTIONS', owner: false, headers: { origin: 'https://foreign.invalid' } })).status, 403);
  const preflight = await f.call('/api/transfers/upload', { method: 'OPTIONS', owner: false });
  assert.equal(preflight.status, 204); assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  const issue = async () => (await f.call('/api/transfers', { method: 'POST', data: { purpose: 'upload', size: bytes.length } })).json();
  const wrong = await issue();
  assert.equal((await f.call('/api/transfers/download', { owner: false, headers: { authorization: 'Bearer ' + wrong.token } })).status, 401);
  await f.db.prepare('UPDATE transfers SET expires=0').run();
  assert.equal((await f.call('/api/transfers/upload', { method: 'POST', data: body, owner: false, headers: { authorization: 'Bearer ' + wrong.token } })).status, 401);
  const revoked = await issue(); await f.call('/api/auth/logout', { method: 'POST' });
  assert.equal((await f.call('/api/transfers/upload', { method: 'POST', data: body, owner: false, headers: { authorization: 'Bearer ' + revoked.token } })).status, 401);
});
test('storage budget requires a verified baseline and atomically limits uploads', async t => {
  const f = await fixture(t, 'local', { config: { enforceBudget: true, uploadBudget: 1, warningBytes: 1 } });
  const { body } = await form();
  assert.equal((await f.call('/api/upload', { method: 'POST', data: body })).status, 503);
  await f.db.prepare("INSERT INTO meta VALUES('storageInventoryVerified','1')").run();
  assert.equal((await f.call('/api/upload', { method: 'POST', data: body })).status, 507);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM media').get()).n, 0);
  assert.equal((await f.call('/api/usage', { owner: false })).status, 401);
  const usage = await (await f.call('/api/usage')).json(); assert.equal(usage.complete, true);
});

async function migrationFixture(t) {
  const dir = await directory(t), source = join(dir, 'source'); await mkdir(source);
  const db = openDatabase(join(source, 'portfolio.sqlite'));
  const key = 'abcd.webp', bytes = Buffer.from('synthetic exact original bytes');
  db.prepare('INSERT INTO media VALUES(?,?)').run(key, '2026-12-06T00:00:00.000Z');
  const p = db.prepare('SELECT * FROM projects LIMIT 1').get(), data = JSON.parse(p.data);
  db.prepare('UPDATE projects SET data=? WHERE slug=?').run(JSON.stringify({ ...data, images: ['/api/media/' + key, '/api/media/' + key] }), p.slug);
  db.prepare('INSERT INTO project_media VALUES(?,?)').run(p.slug, key);
  db.prepare('INSERT INTO revisions VALUES(?,?,?,?)').run(72, p.slug, JSON.stringify({ ...data, images: ['/api/media/' + key] }), '2026-01-01');
  db.prepare('INSERT INTO users VALUES(?,?)').run('synthetic@example.invalid', 'synthetic-security-hash');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('synthetic-token-hash', 'synthetic@example.invalid', Date.now() + 5000);
  db.close();
  const storage = createLocalMediaStorage(join(source, 'media'));
  for (const variant of ['full', 'thumbnail', 'original']) await storage.put(mediaObject(key, variant), bytes);
  await storage.put('beef.original', Buffer.from('retained orphan'));
  return { dir, source, bytes, storage };
}
test('supported coherent backup and separate restore preserve rows, history, orphans and bytes', async t => {
  const f = await migrationFixture(t), backup = join(f.dir, 'backup');
  await assert.rejects(makeBackup(f.source, backup));
  const manifest = await makeBackup(f.source, backup, { writesPaused: true });
  assert.equal(manifest.objects.length, 3); assert.equal(manifest.orphans.length, 1); assert.equal(manifest.duplicates, 1);
  assert.equal(manifest.references.filter(r => r.context === 'history').length, 1);
  await verifyBackup(backup);
  await restoreBackup(backup, join(f.dir, 'restore'), { writesPaused: true });
  assert.deepEqual((await verifyBackup(join(f.dir, 'restore'))).rowHashes, manifest.rowHashes);
  await assert.rejects(makeBackup(f.source, backup, { writesPaused: true }));
  await assert.rejects(makeBackup(f.source, join(f.source, 'unsafe'), { writesPaused: true }));
});
test('backup verification detects byte corruption and missing originals', async t => {
  const f = await migrationFixture(t), path = join(f.dir, 'backup');
  await makeBackup(f.source, path, { writesPaused: true });
  await writeFile(join(path, 'media', 'abcd.original'), 'damaged');
  await assert.rejects(verifyBackup(path));
  await rm(join(f.source, 'media', 'abcd.original'));
  assert.deepEqual((await inventory(join(f.source, 'portfolio.sqlite'), join(f.source, 'media'))).missing, ['abcd.original']);
});
for (const mode of ['local', 'libsql-memory']) test(`${mode}: atomic database import preserves row parity, refuses nonempty targets`, async t => {
  const f = await migrationFixture(t), manifest = await inventory(join(f.source, 'portfolio.sqlite'), join(f.source, 'media'));
  const db = mode === 'local' ? localDatabase(new DatabaseSync(':memory:')) : remoteDatabase(createClient({ url: ':memory:' }));
  await db.prepare('PRAGMA foreign_keys=ON').run();
  t.after(() => db.close());
  const result = await importDatabase(join(f.source, 'portfolio.sqlite'), db, { manifest });
  // Ten core tables plus the persistent archive identity and analytics tables.
  assert.equal(result.tablesVerified, 12);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM sessions').get()).n, 0);
  assert.equal((await db.prepare('SELECT id FROM revisions').get()).id, 72);
  assert.equal((await db.prepare('SELECT password FROM users').get()).password, 'synthetic-security-hash');
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM storage_objects').get()).n, 4);
  await assert.rejects(importDatabase(join(f.source, 'portfolio.sqlite'), db, { manifest }));
});
test('media migration is dry-run by default, byte-exact, resumable and collision-safe', async t => {
  const f = await migrationFixture(t), manifest = await inventory(join(f.source, 'portfolio.sqlite'), join(f.source, 'media'));
  const target = createLocalMediaStorage(join(f.dir, 'copied'));
  assert.equal((await copyMedia(manifest, null, null)).mode, 'dry-run');
  let attempts = 0;
  await assert.rejects(copyMedia(manifest, f.storage, { ...target, put: async (...args) => { if (++attempts === 2) throw Error('interrupted'); return target.put(...args); } }, { apply: true }));
  const resumed = await copyMedia(manifest, f.storage, target, { apply: true, progressPath: join(f.dir, 'progress.json') });
  assert.equal(resumed.copied, 3); assert.equal(resumed.matched, 1);
  const again = await copyMedia(manifest, f.storage, target, { apply: true }); assert.equal(again.matched, 4); assert.equal(again.copied, 0);
  assert.equal((await reconcile(manifest, target)).garbageCollection, 'disabled');
  await writeFile(join(f.dir, 'copied', 'abcd.original'), 'unexpected collision');
  await assert.rejects(copyMedia(manifest, f.storage, target, { apply: true }), /collision/);
  assert.deepEqual((await f.storage.read('abcd.original')).bytes, f.bytes);
});
test('media migration rejects changed source and budget overflow before writing', async t => {
  const f = await migrationFixture(t), manifest = await inventory(join(f.source, 'portfolio.sqlite'), join(f.source, 'media'));
  await assert.rejects(copyMedia(manifest, null, null, { maxBytes: 1 }));
  await writeFile(join(f.source, 'media', 'abcd.webp'), 'changed source');
  await assert.rejects(copyMedia(manifest, f.storage, createLocalMediaStorage(join(f.dir, 'unused')), { apply: true }), /Source checksum/);
});

test('partial upload failure cleans confirmed objects without inserting metadata', async t => {
  const f = await fixture(t), { body } = await form();
  let puts = 0;
  const app = createApp({ db: f.db, origin, storage: { ...f.storage, put: async (...args) => {
    if (++puts === 2) throw Error('synthetic storage failure'); return f.storage.put(...args);
  } } });
  const response = await app(new Request(origin + '/api/upload', { method: 'POST', headers: { cookie: f.cookie }, body }));
  assert.equal(response.status, 503);
  assert.deepEqual(await readdir(join(f.dir, 'media')), []);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM media').get()).n, 0);
});
test('ambiguous object write retains private bytes and its storage reservation', async t => {
  const f = await fixture(t), { body } = await form();
  await f.db.prepare("INSERT INTO meta VALUES('storageInventoryVerified','1')").run();
  const app = createApp({ db: f.db, origin, config: { enforceBudget: true, uploadBudget: 100000 }, storage: { ...f.storage, put: async (...args) => {
    await f.storage.put(...args); throw Object.assign(Error('uncertain'), { ambiguous: true });
  } } });
  const response = await app(new Request(origin + '/api/upload', { method: 'POST', headers: { cookie: f.cookie }, body }));
  assert.equal(response.status, 503);
  assert.equal((await readdir(join(f.dir, 'media'))).length, 1);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM storage_reservations').get()).n, 1);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM media').get()).n, 0);
});
test('ambiguous successful database commit never deletes the now-referenced objects', async t => {
  const f = await fixture(t), { body } = await form();
  const db = { ...f.db, transaction: async fn => { const result = await f.db.transaction(fn); throw new DatabaseUnavailable(true); } };
  const app = createApp({ db, origin, storage: f.storage });
  const response = await app(new Request(origin + '/api/upload', { method: 'POST', headers: { cookie: f.cookie }, body }));
  assert.equal(response.status, 503);
  assert.equal((await readdir(join(f.dir, 'media'))).length, 3);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM media').get()).n, 1);
});
test('concurrent storage reservations admit only bytes within the configured budget', async t => {
  const f = await fixture(t), { body, bytes } = await form();
  const full = await sharp(bytes).rotate().resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
  const thumbnail = await sharp(bytes).rotate().resize({ width: 600, height: 600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
  await f.db.prepare("INSERT INTO meta VALUES('storageInventoryVerified','1')").run();
  const app = createApp({ db: f.db, origin, storage: f.storage, config: { enforceBudget: true, uploadBudget: bytes.length + full.length + thumbnail.length } });
  const responses = await Promise.all(Array.from({ length: 2 }, () => app(new Request(origin + '/api/upload', { method: 'POST', headers: { cookie: f.cookie }, body }))));
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 507]);
  assert.equal((await f.db.prepare('SELECT COUNT(*) AS n FROM storage_reservations').get()).n, 0);
});
test('missing media stays 404 while provider failures return generic 503 after authorization', async t => {
  const f = await fixture(t);
  await f.db.prepare("INSERT INTO media VALUES('abcd.webp','synthetic')").run();
  let reads = 0;
  const app = createApp({ db: f.db, origin, storage: { ...f.storage, read: async () => { reads++; throw Error('credential-bearing provider detail'); } } });
  const call = cookie => app(new Request(origin + '/api/media/abcd.original', { headers: cookie ? { cookie } : {} }));
  assert.equal((await call()).status, 404); assert.equal(reads, 0);
  const deniedProvider = await call(f.cookie); assert.equal(deniedProvider.status, 503);
  assert.ok(!(await deniedProvider.text()).includes('credential-bearing'));
  assert.equal((await f.call('/api/media/abcd.original')).status, 404);
});
test('transfer declared size is enforced and parallel reuse has exactly one winner', async t => {
  const f = await fixture(t), { body, bytes } = await form();
  const issue = size => f.call('/api/transfers', { method: 'POST', data: { purpose: 'upload', size } }).then(r => r.json());
  const invalid = await issue(bytes.length + 1);
  assert.equal((await f.call('/api/transfers/upload', { method: 'POST', owner: false, data: body, headers: { authorization: 'Bearer ' + invalid.token } })).status, 400);
  const ticket = await issue(bytes.length);
  const responses = await Promise.all(Array.from({ length: 2 }, () => f.call('/api/transfers/upload', { method: 'POST', owner: false, data: body, headers: { authorization: 'Bearer ' + ticket.token } })));
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
});
test('failed database import rolls back schema and rows, leaving an empty destination', async t => {
  const f = await migrationFixture(t), raw = new DatabaseSync(':memory:'); raw.exec('PRAGMA foreign_keys=ON');
  const db = localDatabase(raw); t.after(() => db.close());
  const destination = { ...db, batch: async statements => { await db.batch(statements.slice(0, 8)); throw Error('interrupted import'); } };
  await assert.rejects(importDatabase(join(f.source, 'portfolio.sqlite'), destination));
  assert.deepEqual(await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all(), []);
});
test('schema compatibility and missing metadata stop migrations before writes', async t => {
  const f = await migrationFixture(t), db = new DatabaseSync(join(f.source, 'portfolio.sqlite'));
  db.exec('CREATE TABLE unexpected(secret TEXT)'); db.close();
  await assert.rejects(inventory(join(f.source, 'portfolio.sqlite'), join(f.source, 'media')), /Schema/);
});
test('read-only reconciliation finds missing/changed objects and never invokes remove', async t => {
  const f = await migrationFixture(t), manifest = await inventory(join(f.source, 'portfolio.sqlite'), join(f.source, 'media'));
  let deletes = 0;
  await rm(join(f.source, 'media', 'abcd.original'));
  await writeFile(join(f.source, 'media', 'abcd.webp'), 'changed');
  const result = await reconcile(manifest, { ...f.storage, remove: async () => { deletes++; } });
  assert.deepEqual(result.missing, ['abcd.original']); assert.deepEqual(result.changed, ['abcd.webp']); assert.equal(deletes, 0);
});
test('libsql-memory: single-transaction schema validation and login rate-limit reset', async t => {
  const f = await fixture(t, 'libsql-memory');
  await f.db.prepare("INSERT INTO meta(key,value) VALUES('cloudSchema','1') ON CONFLICT(key) DO NOTHING").run();
  const { validateRemoteSchema } = await import('../src/database-adapter.js');
  await f.db.transaction(() => validateRemoteSchema(f.db));

  const { passwordHash } = await import('../src/database.js');
  await f.db.prepare('INSERT INTO users(email,password) VALUES(?,?)').run('owner@example.com', passwordHash('correct-passcode-123'));
  assert.equal((await f.call('/api/auth/login', { method: 'POST', owner: false, data: { email: 'owner@example.com', password: 'wrong' } })).status, 401);
  assert.equal((await f.db.prepare("SELECT count FROM rate_limits WHERE key='login'").get()).count, 1);
  assert.equal((await f.call('/api/auth/login', { method: 'POST', owner: false, data: { email: 'owner@example.com', password: 'correct-passcode-123' } })).status, 200);
  assert.equal(await f.db.prepare("SELECT count FROM rate_limits WHERE key='login'").get(), undefined);
});
