import { randomUUID } from 'node:crypto';

export function createUsage({ db, storage, config, fail }) {
  const enforced = !!config?.enforceBudget;
  async function totals() {
    const rows = await db.prepare('SELECT variant,COUNT(*) AS objects,COALESCE(SUM(size),0) AS bytes FROM storage_objects GROUP BY variant').all();
    const reserved = (await db.prepare('SELECT COALESCE(SUM(size),0) AS bytes FROM storage_reservations').get()).bytes;
    return { rows, reserved, bytes: rows.reduce((n, r) => n + r.bytes, 0) };
  }
  return {
    diagnostics() {
      const numbers=(value,keys)=>value?Object.fromEntries(keys.filter(key=>Number.isFinite(value[key])).map(key=>[key,value[key]])):null;
      return {database:numbers(db.usage,['statements','rowsReturned','rowsAffected']),storage:numbers(storage.usage,['put','get','head','remove','list','bytesRead','bytesWritten'])};
    },
    async reserve(size) {
      if (!enforced) return null;
      return db.transaction(async () => {
        if ((await db.prepare("SELECT value FROM meta WHERE key='storageInventoryVerified'").get())?.value !== '1') fail(503, 'Storage inventory must be verified before uploading.');
        const { bytes, reserved } = await totals();
        if (bytes + reserved + size > config.uploadBudget) fail(507, 'The configured artwork storage budget has been reached.');
        const id = randomUUID();
        await db.prepare('INSERT INTO storage_reservations VALUES(?,?,?)').run(id, size, Date.now());
        return id;
      });
    },
    async release(id) { if (id) await db.prepare('DELETE FROM storage_reservations WHERE id=?').run(id); },
    async record(objects, reservation) {
      for (const o of objects) await db.prepare('INSERT INTO storage_objects VALUES(?,?,?,?)').run(o.key, o.size, o.sha256, o.variant);
      if (reservation) await db.prepare('DELETE FROM storage_reservations WHERE id=?').run(reservation);
    },
    async report() {
      const result = await totals();
      return { ...result, source: 'application ledger; verified import baseline required',
        complete: (await db.prepare("SELECT value FROM meta WHERE key='storageInventoryVerified'").get())?.value === '1',
        warning: result.bytes >= (config?.warningBytes ?? 7000000000), budget: config?.uploadBudget ?? 8500000000,
        projects: (await db.prepare('SELECT COUNT(*) AS count FROM projects').get()).count,
        operationsSinceStart: { database: db.usage || 'not measured in local mode', storage: storage.usage || 'not measured in local mode' },
        billing: 'Not provider billing. Returned rows differ from scanned/billed rows; storage differs from GB-month. External objects and requests are not included.' };
    },
  };
}
