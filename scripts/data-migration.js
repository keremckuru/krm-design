import { parseArgs } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { open, readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve, join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { makeBackup, verifyBackup, restoreBackup, databasePlan, importDatabase, copyMedia, reconcile, createLocalMediaStorage } from '../backend/src/migration.js';
import { readConfig } from '../backend/src/cloud-config.js';
import { localDatabase, remoteDatabase, remoteClient } from '../backend/src/database-adapter.js';
import { createR2Storage } from '../backend/src/r2-storage.js';

const { positionals: [command], values: options } = parseArgs({ allowPositionals: true, options: {
  source: { type: 'string' }, destination: { type: 'string' }, target: { type: 'string' }, progress: { type: 'string' },
  apply: { type: 'boolean' }, 'writes-paused': { type: 'boolean' }, 'confirm-remote-write': { type: 'string' },
  'preserve-sessions': { type: 'boolean' }, 'list-destination': { type: 'boolean' },
} });
const required = name => { if (!options[name]) throw new Error(`Explicit --${name} is required.`); return resolve(options[name]); };
const summary = manifest => ({ counts: manifest.counts, objects: manifest.objects.length, orphanObjects: manifest.orphans.length,
  bytes: manifest.bytes, breakdown: manifest.breakdown, missing: manifest.missing.length, missingMetadata: manifest.missingMetadata, duplicates: manifest.duplicates });
let close;
try {
  const source = required('source');
  if (['inventory', 'backup'].includes(command)) {
    // Inventory is saved alongside a supported coherent snapshot, never by
    // copying a possibly live main SQLite file without its WAL.
    const result = await makeBackup(source, required('target'), { writesPaused: options['writes-paused'] });
    console.log(JSON.stringify({ operation: command, ...summary(result), verified: true }, null, 2));
  } else if (command === 'verify') {
    console.log(JSON.stringify({ ...summary(await verifyBackup(source)), verified: true }, null, 2));
  } else if (command === 'restore') {
    console.log(JSON.stringify({ ...summary(await restoreBackup(source, required('target'), { writesPaused: options['writes-paused'] })), verified: true }, null, 2));
  } else if (['db-copy', 'media-copy', 'reconcile'].includes(command)) {
    const manifest = await verifyBackup(source);
    const remote = options.destination === 'turso' || options.destination === 'r2';
    if (!['local', 'turso', 'r2'].includes(options.destination)) throw new Error('Select --destination local, turso or r2.');
    if (command === 'db-copy' && options.destination === 'r2' || command !== 'db-copy' && options.destination === 'turso') throw new Error('Destination mode does not match the operation.');
    let config, fingerprint;
    if (remote) {
      config = readConfig(process.env);
      const identity = options.destination === 'turso' ? config.databaseUrl : `${config.r2?.endpoint}/${config.r2?.bucket}`;
      if (!identity || identity.includes('undefined')) throw new Error('Configure the selected remote destination.');
      fingerprint = createHash('sha256').update(identity).digest('hex').slice(0, 16);
      if (options.apply && options['confirm-remote-write'] !== fingerprint) throw new Error('Remote writes require --confirm-remote-write with the fingerprint from dry-run.');
      if (options['preserve-sessions']) throw new Error('Remote cutover must invalidate sessions.');
    }
    if (command === 'db-copy') {
      const plan = databasePlan(join(source, 'portfolio.sqlite'));
      if (!options.apply) {
        console.log(JSON.stringify({ mode: 'dry-run', tables: plan.counts, rowHashesAvailableInPrivateManifest: true,
          remoteDestinationFingerprint: fingerprint, sessionsInvalidated: !options['preserve-sessions'], sourceDeleted: false }, null, 2));
      } else {
        let db;
        if (remote) { const client = await remoteClient(config); db = remoteDatabase(client); }
        else {
          const target = required('target');
          if (!relative(source, target).startsWith('..')) throw new Error('Target must be outside the backup.');
          const file = await open(target, 'wx', 0o600); await file.close();
          const raw = new DatabaseSync(target); raw.exec('PRAGMA foreign_keys=ON'); db = localDatabase(raw);
        }
        close = () => db.close();
        console.log(JSON.stringify(await importDatabase(join(source, 'portfolio.sqlite'), db, { invalidateSessions: !options['preserve-sessions'], manifest }), null, 2));
      }
    } else if (command === 'media-copy' && !options.apply) {
      console.log(JSON.stringify({ ...await copyMedia(manifest, null, null), remoteDestinationFingerprint: fingerprint }, null, 2));
    } else {
      const target = remote ? createR2Storage(config.r2) : createLocalMediaStorage(required('target'));
      close = () => target.close?.();
      if (command === 'media-copy') {
        console.log(JSON.stringify(await copyMedia(manifest, createLocalMediaStorage(join(source, 'media')), target,
          { apply: true, progressPath: required('progress'), maxBytes: config?.uploadBudget }), null, 2));
      } else {
        const result = await reconcile(manifest, target);
        if (options['list-destination']) {
          const names = remote ? await target.listForReconciliation() : await readdir(required('target'));
          const known = new Set([...manifest.objects, ...manifest.orphans].map(o => o.key));
          result.untrackedObjects = names.filter(name => !known.has(name));
        }
        console.log(JSON.stringify(result, null, 2));
      }
    }
  } else throw new Error('Use inventory, backup, verify, restore, db-copy, media-copy or reconcile.');
} catch {
  // Driver errors may contain credentials/URLs/private row values. Never log them.
  console.error('Migration stopped. No source deletion or overwrite was performed. Check flags, private manifest, source integrity and destination configuration.');
  process.exitCode = 1;
} finally { close?.(); }
