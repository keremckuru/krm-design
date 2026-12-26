import { AsyncLocalStorage } from 'node:async_hooks';
import { openDatabase } from './database.js';

export class DatabaseUnavailable extends Error {
  constructor(ambiguous = false) {
    super('Database operation could not be confirmed.');
    this.ambiguous = ambiguous;
  }
}

// One asynchronous contract for both drivers. Local callers share a mutex so
// awaiting inside a transaction cannot expose uncommitted state on its connection.
export function localDatabase(raw) {
  if (raw.asyncDatabase) return raw;
  const context = new AsyncLocalStorage();
  let tail = Promise.resolve();
  async function locked(fn) {
    if (context.getStore()) return fn();
    const previous = tail;
    let release;
    tail = new Promise(resolve => { release = resolve; });
    await previous;
    try { return await context.run(true, fn); } finally { release(); }
  }
  return {
    asyncDatabase: true,
    mode: 'local',
    prepare(sql) {
      return Object.fromEntries(['get', 'all', 'run'].map(method => [method,
        (...args) => locked(() => raw.prepare(sql)[method](...args)),
      ]));
    },
    transaction(fn) {
      if (context.getStore()) return fn();
      return locked(async () => {
        raw.exec('BEGIN IMMEDIATE');
        try { const result = await fn(); raw.exec('COMMIT'); return result; }
        catch (error) { raw.exec('ROLLBACK'); throw error; }
      });
    },
    batch(statements) { return locked(() => statements.map(({ sql, args = [] }) => ({ rows: raw.prepare(sql).all(...args) }))); },
    close: () => raw.close(),
  };
}

// Write transactions are forwarded to libSQL's primary. Even read-only decisions
// use this mode: no embedded replica, sync interval, read replica or auth cache.
export function remoteDatabase(client) {
  const context = new AsyncLocalStorage();
  let tail = Promise.resolve();
  const usage = { statements: 0, rowsReturned: 0, rowsAffected: 0 };
  const adapter = {
    asyncDatabase: true,
    mode: 'turso',
    usage,
    prepare(sql) {
      async function execute(args) {
        const run = async () => {
          try {
            const result = await context.getStore().execute({ sql, args });
            usage.statements++;
            usage.rowsReturned += result.rows.length;
            usage.rowsAffected += result.rowsAffected;
            return result;
          } catch { throw new DatabaseUnavailable(); }
        };
        return context.getStore() ? run() : adapter.transaction(run);
      }
      return {
        async all(...args) { return (await execute(args)).rows.map(row => ({ ...row })); },
        async get(...args) { const row = (await execute(args)).rows[0]; return row && { ...row }; },
        async run(...args) { const r = await execute(args); return { changes: r.rowsAffected, lastInsertRowid: r.lastInsertRowid }; },
      };
    },
    async transaction(fn) {
      if (context.getStore()) return fn();
      const previous = tail;
      let release;
      tail = new Promise(resolve => { release = resolve; });
      // Bound queue admission without allowing later transactions to bypass the lock.
      let timer;
      try {
        await Promise.race([
          previous,
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new DatabaseUnavailable()), 3000);
          }),
        ]);
      } catch (error) {
        // Keep our place in the chain until the predecessor actually completes.
        previous.then(release, release);
        throw error;
      } finally { clearTimeout(timer); }
      let tx;
      try { tx = await client.transaction('write'); }
      catch { release(); throw new DatabaseUnavailable(); }
      try {
        const value = await context.run(tx, fn);
        try { await tx.commit(); }
        catch { throw new DatabaseUnavailable(true); }
        return value;
      } catch (error) {
        try { await tx.rollback(); } catch { /* Never retry an uncertain mutation. */ }
        throw error;
      } finally { tx.close(); release(); }
    },
    async batch(statements) {
      const run = async () => {
        try {
          const results = await context.getStore().batch(statements);
          usage.statements += statements.length;
          return results.map(r => ({ rows: r.rows.map(row => ({ ...row })) }));
        } catch { throw new DatabaseUnavailable(); }
      };
      return context.getStore() ? run() : adapter.transaction(run);
    },
    close: () => client.close(),
  };
  return adapter;
}

export async function remoteClient(config) {
  const { createClient } = await import('@libsql/client');
  return createClient({ url: config.databaseUrl, authToken: config.databaseToken,
    intMode: 'number', concurrency: 4, fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(4500) }) });
}

export async function configuredDatabase(config) {
  if (config.databaseMode === 'local') return localDatabase(openDatabase(config.databasePath));
  const client = await remoteClient(config);
  const db = remoteDatabase(client);
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await db.transaction(() => validateRemoteSchema(db));
        return db;
      } catch (error) {
        if (attempt === 1) throw error;
        await new Promise(resolve => setTimeout(resolve, 400));
      }
    }
  } catch (error) {
    client.close();
    throw error;
  }
}

// Fixed diagnostic codes only. Never log provider errors, credentials or URLs.
// Startup remains fail-closed and performs no schema/data changes.
export async function validateRemoteSchema(db) {
  let stage = 'schema-inventory';
  try {
    const tables = ['project_identifiers', 'analytics_days', 'projects', 'media', 'project_media', 'revisions', 'settings', 'meta', 'users', 'sessions', 'inquiries', 'rate_limits', 'transfers', 'storage_objects', 'storage_reservations'];
    const inventory = await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const names = new Set(inventory.map(row => row.name));
    for (const table of tables) {
      if (!names.has(table)) { stage = 'missing-table:' + table; throw new DatabaseUnavailable(); }
      stage = 'table-read:' + table;
      await db.prepare(`SELECT 1 FROM ${table} LIMIT 1`).all();
    }
    stage = 'cloud-schema-marker';
    if (!(await db.prepare("SELECT value FROM meta WHERE key='cloudSchema'").get())) throw new DatabaseUnavailable();
    stage = 'seeded-marker';
    if (!(await db.prepare("SELECT value FROM meta WHERE key='seeded'").get())) throw new DatabaseUnavailable();
    stage = 'foreign-keys';
    if ((await db.prepare('PRAGMA foreign_keys').get()).foreign_keys !== 1) throw new DatabaseUnavailable();
  } catch {
    const error = new DatabaseUnavailable();
    error.startupStage = stage;
    throw error;
  }
}

