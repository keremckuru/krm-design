import { createHash, randomBytes } from 'node:crypto';
const hash = token => createHash('sha256').update(token).digest('hex');
const cookieToken = req => req.headers.get('cookie')?.match(/(?:^|;\s*)krm-session=([a-f0-9]{64})(?:;|$)/)?.[1];

export function createTransfers({ db, auth, media, config, fail, json, parseBody }) {
  async function check(req, consume = false) {
    const token = req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (!token) fail(401, 'Transfer authorization expired. Request a new transfer.');
    return db.transaction(async () => {
      const row = await db.prepare('SELECT t.* FROM transfers t JOIN sessions s ON s.token=t.session WHERE t.token=? AND t.expires>? AND s.expires>?').get(hash(token), Date.now(), Date.now());
      const purpose = new URL(req.url).pathname === '/api/transfers/upload' && req.method === 'POST' ? 'upload' :
        new URL(req.url).pathname === '/api/transfers/download' && req.method === 'GET' ? 'download' : null;
      if (!row || row.purpose !== purpose) fail(401, 'Transfer authorization expired. Request a new transfer.');
      if (consume) await db.prepare('DELETE FROM transfers WHERE token=?').run(hash(token));
      return row;
    });
  }
  return {
    check,
    async issue(req) {
      await auth.requireAdmin(req);
      // Cookie-bearing grants always require the exact frontend Origin.
      if (req.headers.get('origin') !== config.origin) fail(403, 'Request origin is not allowed.');
      const input = await parseBody(req);
      const { purpose, object = null, size = 0 } = input || {};
      if (!['upload', 'download'].includes(purpose) || !Number.isSafeInteger(size) ||
          (purpose === 'upload' && (size < 1 || size > 12 * 1024 * 1024 || object !== null)) ||
          (purpose === 'download' && (size !== 0 || !/^[a-f0-9-]+\.original$/.test(object)))) fail(400, 'Invalid transfer request.');
      const token = randomBytes(32).toString('hex');
      await db.transaction(async () => {
        // Recheck revocation under the same primary transaction as ticket creation.
        await auth.requireAdmin(req);
        if (purpose === 'download' && !(await db.prepare('SELECT 1 FROM media WHERE key=?').get(object.replace(/\.original$/, '.webp')))) fail(404, 'Image not found.');
        await db.prepare('DELETE FROM transfers WHERE expires<?').run(Date.now());
        const pending = (await db.prepare('SELECT COUNT(*) AS n FROM transfers WHERE session=?').get(hash(cookieToken(req)))).n;
        if (pending >= 10) fail(429, 'Too many pending transfers. Please wait.');
        await db.prepare('INSERT INTO transfers VALUES(?,?,?,?,?,?)').run(hash(token), hash(cookieToken(req)), purpose, object, size, Date.now() + 120000);
      });
      return json({ token, expiresIn: 120, url: `${config.publicBackend || ''}/api/transfers/${purpose}` });
    },
    async upload(req) {
      const grant = await check(req, true);
      return media.upload(req, true, grant.size);
    },
    async download(req) {
      const grant = await check(req, true);
      return media.serve(req, '/api/media/' + grant.object, true);
    },
  };
}
