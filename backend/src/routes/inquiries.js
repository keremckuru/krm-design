import {acquisitionService,rightsTypes,canAcquire} from '../../../frontend/lib/acquisition.js';
import {rateBook} from '../commission-rates.js';
import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';
import {briefSchema,validBrief,suggestQuote} from '../quote-suggestion.js';
import { stringField } from '../validation.js';

const hash = (value) => createHash('sha256').update(value).digest('hex');

export const inquirySchema = z.object({
  name: stringField({ trim: true, min: 2, max: 120 }),
  email: z.email().max(200),
  company: stringField({ max: 150 }),
  service: stringField({ min: 1, max: 80 }),
  budget: stringField({ min: 1, max: 80 }),
  deadline: stringField({ max: 100 }),
  message: stringField({ trim: true, min: 20, max: 8000 }),
  website: stringField({ max: 0 }),
  brief: briefSchema.optional(),
  rights:z.enum(rightsTypes).optional(),
  referenceSlug: z.string().regex(/^[a-z0-9-]{1,100}$/).optional(),
}).refine(validBrief, 'Invalid project details.')
  .refine(d=>d.service===acquisitionService?!!d.rights&&!!d.referenceSlug&&!d.brief:!d.rights,'Invalid rights request.');

export function createInquiriesModule({ db, auth, json, parseBody }) {
  async function list(req) {
    await auth.requireAdmin(req);
    const rows=await db.prepare('SELECT id,data,created,status FROM inquiries WHERE json_extract(data,\'$.studio.prospect\') IS NULL ORDER BY created DESC LIMIT 200').all();
    return json(rows.map(row=>{
      const data=JSON.parse(row.data);
      if(!Object.hasOwn(data,'studio'))return row;
      delete data.studio;
      return {...row,data:JSON.stringify(data)};
    }));
  }

  async function submit(req) {
    const data = inquirySchema.parse(await parseBody(req));
    const fingerprint = hash(JSON.stringify(data));
    const result = await db.transaction(async () => {
    const previous = (await db.prepare('SELECT id FROM inquiries WHERE fingerprint=?').get(fingerprint));
    if (previous) return json({ ok: true, id: previous.id });
    // Commit counted attempts even when a later throttle rejects, as before.
    try {
      await auth.rateLimit('inquiries-total', 60, 3600000);
      await auth.rateLimit('inquiry:' + hash(data.email.toLowerCase()), 3, 3600000);
    } catch (error) { if (error.status === 429) return error; throw error; }
    // Keep the visitor's brief and campaign attribution independent. Snapshot
    // only a public title, after deduplication, so retries survive catalog edits.
    if (data.rights) {
      // The cached page may predate a reservation. Serialize this check with the insert.
      const row=await db.prepare('SELECT data FROM projects WHERE slug=? AND published=1 AND deleted=0').get(data.referenceSlug);
      const project=row&&{...JSON.parse(row.data),published:true};
      if(!canAcquire(project))return json({error:'Unavailable'},409);
      data.referenceTitle=project.title;
    }else if (data.referenceSlug) {
      const project = await db.prepare(
        "SELECT json_extract(data,'$.title') AS title FROM projects WHERE slug=? AND published=1 AND deleted=0"
      ).get(data.referenceSlug);
      if (project?.title) data.referenceTitle = project.title;
      else delete data.referenceSlug;
    }
    // Persist the suggestion as a snapshot. Never include it in a public receipt,
    // the deduplication fingerprint, or financial totals until the owner opts in.
    if (data.brief) {
      const {rates} = await rateBook(db);
      const suggestion = suggestQuote(data,JSON.stringify(rates));
      if (suggestion) data.suggestion = suggestion;
    }
    const id = randomUUID();
    (await db.prepare('INSERT INTO inquiries(id,data,created,fingerprint) VALUES(?,?,?,?)').run(
      id,
      JSON.stringify(data),
      new Date().toISOString(),
      fingerprint
    ));
    return json({ ok: true, id });
    });
    if (result instanceof Error) throw result;
    return result;
  }

  async function remove(req, id) {
    await auth.requireAdmin(req);
    if (!z.uuid().safeParse(id).success) return json({ error: 'Invalid inquiry ID.' }, 400);
    async function erase(){
      const result = await db.prepare('DELETE FROM inquiries WHERE id=?').run(id);
      return json({ ok: true, removed: Number(result.changes) === 1 });
    }
    // Managed records must use the trash flow, even with an old admin tab.
    if(!db.transaction)return erase();
    return db.transaction(async()=>{
      const row=await db.prepare('SELECT data FROM inquiries WHERE id=?').get(id);
      if(row&&JSON.parse(row.data).studio)return json({error:'Use Business Studio trash.'},409);
      return erase();
    });
  }

  return { list, submit, remove };
}
