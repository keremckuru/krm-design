import { z } from 'zod';
import { stringField, integerField } from '../validation.js';

export function createSettingsModule({ db, auth, fail, json, parseBody }) {
  async function publicSettings() {
    return json(JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data));
  }

  async function get(req) {
    await auth.requireAdmin(req);
    const row = (await db.prepare('SELECT * FROM settings WHERE id=1').get());
    return json({ ...JSON.parse(row.data), revision: row.revision });
  }

  async function save(req) {
    await auth.requireAdmin(req);
    const { revision, ...data } = z.object({
      email: z.email().max(200),
      terms: stringField({ max: 30000 }),
      revision: integerField(),
    }).parse(await parseBody(req));
    const changed = (await db.prepare('UPDATE settings SET data=?,revision=revision+1 WHERE id=1 AND revision=?').run(
      JSON.stringify(data),
      revision
    ));
    if (!changed.changes) fail(409, 'Settings changed in another session. Reload before saving.');
    return json({ ...data, revision: revision + 1 });
  }

  return { publicSettings, get, save };
}
