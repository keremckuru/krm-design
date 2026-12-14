import { z } from 'zod';
import { initializeHomepageHero, resolveHomepageHero } from '../homepage-hero.js';
import { stringField, integerField } from '../validation.js';

export function createSettingsModule({ db, auth, fail, json, parseBody }) {
  async function publicSettings() {
    return json(JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data));
  }

  async function get(req) {
    await auth.requireAdmin(req);
    await initializeHomepageHero(db);
    const row = (await db.prepare('SELECT * FROM settings WHERE id=1').get());
    return json({ ...JSON.parse(row.data), revision: row.revision });
  }

  async function save(req) {
    await auth.requireAdmin(req);
    return db.transaction(async()=>{
    const { revision, ...fields } = z.object({
      email: z.email().max(200),
      terms: stringField({ max: 30000 }),
      revision: integerField(),
      homepageHero: z.string().regex(/^[a-z0-9-]{1,100}$/).nullable().optional(),
      homepageHeroMode: z.enum(['manual','daily-random']).optional(),
    }).parse(await parseBody(req));
    const previous=JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data);
    const data={...previous,...fields};
    if(fields.homepageHero && fields.homepageHero!==previous.homepageHero && !(await db.prepare('SELECT 1 FROM projects WHERE slug=? AND published=1 AND deleted=0').get(fields.homepageHero))) fail(400,'Choose an existing published project.');
    const changed = (await db.prepare('UPDATE settings SET data=?,revision=revision+1 WHERE id=1 AND revision=?').run(
      JSON.stringify(data),
      revision
    ));
    if (!changed.changes) fail(409, 'Settings changed in another session. Reload before saving.');
    return json({ ...data, revision: revision + 1 });
    });
  }

  async function hero() { return json(await resolveHomepageHero(db)); }
  return { publicSettings, get, save, hero };
}
