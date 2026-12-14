import { DatabaseSync, backup } from 'node:sqlite';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, readdir, copyFile, lstat, writeFile, rename } from 'node:fs/promises';
import { resolve, join, relative, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { openDatabase } from './database.js';
import { cloudSchema } from './cloud-schema.js';
import { mediaObject, createLocalMediaStorage } from './media-storage.js';
import { digest } from './r2-storage.js';
import {projectImageSources} from './project-content.js';

export const tables = ['projects', 'media', 'project_media', 'revisions', 'settings', 'meta', 'users', 'sessions', 'inquiries', 'rate_limits'];
const persistentOptionalTables = ['project_identifiers', 'analytics_days'];
const extraTables = ['transfers', 'storage_objects', 'storage_reservations', ...persistentOptionalTables];
const normalized = sql => sql.toLowerCase().replace(/if\s+not\s+exists/g, '').replace(/\s+/g, '');
const hashRows = rows => digest(Buffer.from(JSON.stringify(rows.map(row => Object.fromEntries(Object.entries(row).sort())).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))))));
const identifier = name => '"' + name.replaceAll('"', '""') + '"';

export function inspectDatabase(db) {
  const template = openDatabase(':memory:');
  try {
    const schema = db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name").all();
    const expected = template.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name").all();
    for (const entry of schema) {
      const match = expected.find(e => e.type === entry.type && e.name === entry.name);
      if (!match || normalized(entry.sql) !== normalized(match.sql)) throw new Error('Schema is incompatible; inspect it privately before migrating.');
    }
    for (const entry of expected.filter(e => tables.includes(e.tbl_name))) {
      if (!schema.some(e => e.name === entry.name && e.type === entry.type)) throw new Error('Required table or index is missing.');
    }
    const integrity = db.prepare('PRAGMA integrity_check').all();
    if (integrity.length !== 1 || Object.values(integrity[0])[0] !== 'ok' || db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Database integrity verification failed.');
    const rows = Object.fromEntries([...tables, ...extraTables.filter(t => schema.some(s => s.name === t))].map(t => [t, db.prepare(`SELECT * FROM ${identifier(t)}`).all().map(r => ({ ...r }))]));
    return { schema, rows, counts: Object.fromEntries(Object.entries(rows).map(([t, r]) => [t, r.length])),
      hashes: Object.fromEntries(Object.entries(rows).map(([t, r]) => [t, hashRows(r)])) };
  } finally { template.close(); }
}

export async function fileDigest(path) {
  const info = await lstat(path);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error('Media entries must be regular files.');
  const hash = createHash('sha256');
  let size = 0;
  for await (const chunk of createReadStream(path)) { size += chunk.length; hash.update(chunk); }
  return { size, sha256: hash.digest('hex') };
}

function separate(source, target) {
  const rel = relative(resolve(source), resolve(target));
  if (!rel || (!rel.startsWith('..') && !isAbsolute(rel))) throw new Error('Destination must be separate from the source.');
  const reverse = relative(resolve(target), resolve(source));
  if (!reverse || (!reverse.startsWith('..') && !isAbsolute(reverse))) throw new Error('Destination cannot contain the source.');
}

export async function inventory(databasePath, mediaDir) {
  const db = new DatabaseSync(databasePath, { readOnly: true });
  let data;
  try { data = inspectDatabase(db); } finally { db.close(); }
  const references = [], metadata = new Set(data.rows.media.map(m => m.key));
  function refs(images, context) {
    const seen = new Set();
    for (const url of images || []) {
      if (typeof url !== 'string' || !url.startsWith('/api/media/')) continue;
      const key = url.slice('/api/media/'.length);
      mediaObject(key);
      references.push({ key, context, duplicate: seen.has(key), missingMetadata: !metadata.has(key) });
      seen.add(key);
    }
  }
  for (const p of data.rows.projects) refs(projectImageSources(JSON.parse(p.data)), p.deleted ? 'trash' : p.published ? 'current' : 'draft');
  for (const p of data.rows.revisions) refs(projectImageSources(JSON.parse(p.data)), 'history');
  const keys = [...new Set([...metadata, ...references.map(r => r.key)])].sort();
  const objects = [], missing = [];
  for (const key of keys) for (const variant of ['full', 'thumbnail', 'original']) {
    const name = mediaObject(key, variant);
    try { objects.push({ key: name, variant, ...await fileDigest(join(mediaDir, name)) }); }
    catch (error) { if (error.code !== 'ENOENT') throw error;
      if (!(variant === 'original' && data.rows.meta.some(r => r.key === 'originalWebp:' + key))) missing.push(name);
    }
  }
  for (const row of data.rows.meta.filter(r => r.key.startsWith('originalWebp:'))) {
    const mapped = JSON.parse(row.value);
    if (!/^[a-f0-9-]{36}\.webp$/.test(mapped.key) || objects.some(o => o.key === mapped.key)) throw new Error('Invalid optimized-original inventory mapping.');
    try { objects.push({ key: mapped.key, variant: 'original-optimized', ...await fileDigest(join(mediaDir, mapped.key)) }); }
    catch (error) { if (error.code !== 'ENOENT') throw error; missing.push(mapped.key); }
  }
  let names;
  try { names = await readdir(mediaDir, { withFileTypes: true }); }
  catch (error) { if (error.code !== 'ENOENT') throw error; names = []; }
  const known = new Set(objects.map(o => o.key));
  const orphans = [];
  for (const entry of names) {
    if (!entry.isFile() || !/^[a-f0-9-]+\.(webp|original)$/.test(entry.name)) throw new Error('Unexpected media directory entry; manual private review required.');
    if (!known.has(entry.name)) orphans.push({ key: entry.name, ...await fileDigest(join(mediaDir, entry.name)) });
  }
  return { version: 1, counts: data.counts, rowHashes: data.hashes, references, objects, missing, orphans,
    duplicates: references.filter(r => r.duplicate).length,
    missingMetadata: references.filter(r => r.missingMetadata).length,
    bytes: [...objects, ...orphans].reduce((n, o) => n + o.size, 0),
    breakdown: Object.fromEntries(['full', 'thumbnail', 'original', ...objects.some(o => o.variant === 'original-optimized') ? ['original-optimized'] : []].map(v => [v, objects.filter(o => o.variant === v).reduce((n, o) => n + o.size, 0)])),
    warning: 'Private manifest. Counts and byte hashes are measured; provider billing is not measured.' };
}

// SQLite's online backup API copies a coherent database, including committed WAL.
// Pausing all writers also makes that DB snapshot coherent with the media copy.
export async function makeBackup(source, destination, { writesPaused = false } = {}) {
  if (!writesPaused) throw new Error('Stop all writers and explicitly acknowledge writes-paused.');
  separate(source, destination);
  await mkdir(destination, { recursive: false }); // Never overwrite an earlier backup.
  const db = new DatabaseSync(join(source, 'portfolio.sqlite'), { readOnly: true });
  try { inspectDatabase(db); await backup(db, join(destination, 'portfolio.sqlite')); }
  finally { db.close(); }
  const manifest = await inventory(join(destination, 'portfolio.sqlite'), join(source, 'media'));
  if (manifest.missing.length || manifest.missingMetadata) throw new Error('Backup incomplete: missing artwork or metadata. Keep source untouched and investigate.');
  await mkdir(join(destination, 'media'));
  for (const object of [...manifest.objects, ...manifest.orphans]) {
    await copyFile(join(source, 'media', object.key), join(destination, 'media', object.key), 1);
    const found = await fileDigest(join(destination, 'media', object.key));
    if (found.sha256 !== object.sha256 || found.size !== object.size) throw new Error('Backup checksum verification failed.');
  }
  await writeFile(join(destination, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx', mode: 0o600 });
  return manifest;
}

export async function verifyBackup(source) {
  const expected = JSON.parse(await readFile(join(source, 'manifest.json'), 'utf8'));
  const current = await inventory(join(source, 'portfolio.sqlite'), join(source, 'media'));
  for (const field of ['counts', 'rowHashes', 'objects', 'orphans', 'missing', 'references', 'bytes']) {
    if (JSON.stringify(expected[field]) !== JSON.stringify(current[field])) throw new Error('Backup parity verification failed.');
  }
  return current;
}

export async function restoreBackup(source, destination, options) {
  await verifyBackup(source);
  return makeBackup(source, destination, options);
}

export function databasePlan(source) {
  const db = new DatabaseSync(source, { readOnly: true });
  try { return inspectDatabase(db); } finally { db.close(); }
}

export async function importDatabase(source, destination, { invalidateSessions = true, manifest } = {}) {
  const plan = databasePlan(source);
  const copyTables = [...tables, ...persistentOptionalTables.filter(table => plan.rows[table])];
  if (manifest && JSON.stringify(plan.hashes) !== JSON.stringify(manifest.rowHashes)) throw new Error('Inventory does not match the source snapshot.');
  if ((await destination.prepare('PRAGMA foreign_keys').get()).foreign_keys !== 1) throw new Error('Enable foreign keys on the destination before importing.');
  // One atomic import. Reject any user schema, even if its tables appear empty.
  await destination.transaction(async () => {
    if ((await destination.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()).length) throw new Error('Destination is not empty; import refused.');
    const statements = [];
    const enqueue = (sql, args = []) => statements.push({ sql, args });
    for (const entry of plan.schema.filter(e => e.type === 'table')) enqueue(entry.sql);
    for (const table of copyTables) {
      if (table === 'sessions' && invalidateSessions) continue;
      for (const row of plan.rows[table]) {
        const columns = Object.keys(row);
        enqueue(`INSERT INTO ${identifier(table)}(${columns.map(identifier).join(',')}) VALUES(${columns.map(() => '?').join(',')})`, columns.map(c => row[c]));
      }
    }
    for (const entry of plan.schema.filter(e => e.type === 'index')) enqueue(entry.sql);
    for (const sql of cloudSchema) enqueue(sql);
    // Transfers/reservations are deliberately invalidated at cutover. Rebuild the
    // ledger from verified byte inventory, including otherwise orphaned objects.
    if (manifest) {
      if (manifest.missing.length || manifest.missingMetadata) throw new Error('Incomplete inventory.');
      for (const object of [...manifest.objects, ...manifest.orphans]) enqueue('INSERT INTO storage_objects VALUES(?,?,?,?)', [object.key, object.size, object.sha256, object.variant || 'orphan']);
      enqueue("INSERT OR REPLACE INTO meta VALUES('storageInventoryVerified','1')");
    }
    const result = await destination.batch([...statements, { sql: 'PRAGMA foreign_key_check' }, ...copyTables.map(t => ({ sql: `SELECT * FROM ${identifier(t)}` }))]);
    if (result[statements.length].rows.length) throw new Error('Imported relationships failed verification.');
    for (const table of copyTables) {
      const expected = table === 'sessions' && invalidateSessions ? [] : plan.rows[table];
      const actual = result[statements.length + 1 + copyTables.indexOf(table)].rows;
      // New cloud metadata is an explicitly reported schema/budget addition.
      const compare = table === 'meta' ? actual.filter(row => !['cloudSchema', 'storageInventoryVerified'].includes(row.key)) : actual;
      const original = table === 'meta' ? expected.filter(row => !['cloudSchema', 'storageInventoryVerified'].includes(row.key)) : expected;
      if (hashRows(compare) !== hashRows(original)) throw new Error('Imported row parity failed.');
    }
  });
  return { tablesVerified: copyTables.length, sessionsInvalidated: invalidateSessions, sourceDeleted: false };
}

// No delete is used, including on interruption. Re-read and hash every claimed
// completed object on resume; progress files are hints, never proof of integrity.
export async function copyMedia(manifest, source, destination, { apply = false, progressPath, maxBytes = 8500000000 } = {}) {
  const objects = [...manifest.objects, ...manifest.orphans];
  if (manifest.missing.length || manifest.missingMetadata || objects.reduce((n, o) => n + o.size, 0) > maxBytes) throw new Error('Incomplete inventory or configured migration budget exceeded.');
  const summary = { objects: objects.length, bytes: objects.reduce((n, o) => n + o.size, 0), copied: 0, matched: 0,
    estimatedRequests: { classA: objects.length, classB: objects.length * 3 }, mode: apply ? 'apply' : 'dry-run', sourceDeleted: false };
  if (!apply) return summary;
  const progress = { version: 1, completed: [] };
  for (const object of objects) { // Concurrency one: bounded memory, requests and spend.
    const input = await source.read(object.key);
    if (input.size !== object.size || digest(input.bytes) !== object.sha256) throw new Error('Source checksum mismatch.');
    let existing;
    try { existing = await destination.read(object.key); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (!existing) {
      try { await destination.put(object.key, input.bytes); summary.copied++; }
      catch (error) { if (error.code !== 'EEXIST') throw error; }
      existing = await destination.read(object.key);
    } else summary.matched++;
    if (existing.size !== object.size || digest(existing.bytes) !== object.sha256) throw new Error('Destination collision or checksum mismatch; no objects overwritten.');
    progress.completed.push(object.key);
    if (progressPath) {
      await writeFile(progressPath + '.tmp', JSON.stringify(progress), { mode: 0o600 });
      await rename(progressPath + '.tmp', progressPath);
    }
  }
  return summary;
}

export async function reconcile(manifest, destination) {
  const result = { checked: 0, missing: [], changed: [], retainedOrphans: manifest.orphans.length, garbageCollection: 'disabled' };
  for (const object of [...manifest.objects, ...manifest.orphans]) {
    try {
      const found = await destination.read(object.key);
      if (found.size !== object.size || digest(found.bytes) !== object.sha256) result.changed.push(object.key);
    } catch (error) { if (error.code !== 'ENOENT') throw error; result.missing.push(object.key); }
    result.checked++;
  }
  return result;
}

export { createLocalMediaStorage };
