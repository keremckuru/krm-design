import { z } from 'zod';
import {loadPublicationNotes,withPublicationNotes} from './publication-notes.js';
import { mediaObject } from './media-storage.js';
import { projectImageSources } from './project-content.js';

const slugSchema = z.string().regex(/^[a-z0-9-]{1,100}$/);
const text = z.string();
const translations = z.record(z.string().regex(/^[a-z]{2}(?:-[A-Za-z0-9]+)?$/), z.object({
  title: text.optional(), description: text.optional(),
  contentBlocks: z.array(z.object({heading: text.optional(), description: text.optional()})).optional(),
}));
// Export stored values verbatim instead of applying the editor's normalization
// and current write constraints to historical records.
const projectExport = z.object({
  slug: slugSchema, title: text, description: text.optional(), images: z.array(text).optional(),
  team: text.optional(), country: text.optional(), kind: text.optional(), brand: text.optional(),
  brandIdentity: z.object({primary:text,collaborations:z.array(text)}).nullable().optional(),
  kitCollection: z.object({id:text,title:text,role:text}).nullable().optional(),
  year: text.optional(), status: text.optional(), category: text.optional(), featured: z.boolean().optional(), homepage: z.boolean().optional(),
  published: z.boolean(), revision: z.number().int(),
  designDate: text.nullable().optional(),
  scheduledAt: text.nullable().optional(),
  publicationNotes: z.object({caption:text,music:text}).optional(),
  descriptionEmphasis: z.object({lead:z.boolean(),closing:z.boolean()}).optional(),
  designCount: z.number().int().nullable().optional(),
  palette: z.object({primary: text.optional(), secondary: text.optional(), additional:z.array(text).nullable().optional()}).nullable().optional(),
  contentBlocks: z.array(z.object({
    heading: text.optional(), description: text.optional(), category: text.optional(),
    images: z.array(z.object({src:text, alt:text.optional(), decorative:z.boolean().optional()})),
  })).nullable().optional(),
  renderViews: z.object({front:text.optional(),back:text.optional()}).nullable().optional(),
  instagramUrl: text.nullable().optional(),
  imageDimensions: z.record(z.string(), z.object({width:z.number(), height:z.number()})).nullable().optional(),
  translations: translations.optional(),
  deleted: z.boolean(), order: z.number().int(), updated: text,
  createdAt: text.optional(), archiveId: text.optional(),
});
const archiveExport = z.object({
  format: z.literal('krm-archive-metadata'),
  version: z.literal(1),
  generatedAt: z.iso.datetime(),
  projects: z.array(projectExport),
  mediaAssociations: z.array(z.object({slug: slugSchema, key: text})),
  media: z.array(z.object({key: text, created: text})),
  identifiers: z.array(z.object({slug: slugSchema, id: z.number().int().positive()})),
  settings: z.object({email: text.optional(), terms: text.optional(),
    homepageHero: slugSchema.nullable().optional(), homepageHeroMode: z.enum(['manual', 'daily-random']).optional()}),
});

export function summarizeDesignCounts(projects) {
  let confirmed = 0;
  let recorded = 0;
  for (const project of projects) {
    if (!Number.isSafeInteger(project.designCount) || project.designCount < 0 || project.designCount > 10000) continue;
    confirmed += project.designCount;
    recorded++;
  }
  return {confirmed, recorded, unknown: projects.length - recorded};
}

export function inspectMedia({projects, revisions, associations, registered, objects, mappings, reservations}) {
  const entries = new Map();
  const tagged = new Set();
  const entry = key => {
    if (!entries.has(key)) entries.set(key, {key, bytes: null, flags: new Set(), references: new Set()});
    return entries.get(key);
  };
  const projectBySlug = new Map(projects.map(row => [row.slug, row]));
  const registeredKeys = new Set(registered.map(row => row.key));
  const objectParents = new Map(mappings.map(row => [row.key.slice(13), JSON.parse(row.value).key]));
  function tag(key, slug, flag) {
    const item = entry(key);
    item.flags.add(flag);
    if (slug) item.references.add(slug);
  }
  function mark(key, slug, flag) {
    if (!/^[a-f0-9-]+\.webp$/.test(key)) return;
    tagged.add(key);
    const keys = ['full', 'thumbnail', 'original'].map(variant => mediaObject(key, variant));
    if (objectParents.get(key)) keys.push(objectParents.get(key));
    for (const object of keys) {
      tag(object, slug, flag);
      if (!registeredKeys.has(key)) tag(object, slug, 'Missing registration');
    }
  }
  function scan(rows, classify) {
    for (const row of rows) {
      for (const src of projectImageSources(JSON.parse(row.data))) {
        if (typeof src === 'string' && src.startsWith('/api/media/')) mark(src.slice(11), row.slug, classify(row));
      }
    }
  }
  for (const {key, size} of objects) entry(key).bytes = size;
  const visibility = row => row.deleted ? 'Trashed project' : row.published ? 'Published project' : 'Draft project';
  scan(projects, visibility);
  scan(revisions, () => 'Revision retained');
  for (const row of associations) {
    const project = projectBySlug.get(row.slug);
    mark(row.key, row.slug, project ? visibility(project) : 'Uncertain association');
  }
  for (const row of registered) {
    if (!tagged.has(row.key)) mark(row.key, null, 'Registered, no known reference');
  }
  const totals = {};
  const rows = [...entries.values()].map(item => {
    if (item.references.size > 1) item.flags.add('Shared references');
    if (item.bytes === null) item.flags.add('Missing size metadata');
    if (!item.flags.size) item.flags.add('Ledger only, uncertain');
    for (const flag of item.flags) {
      totals[flag] ??= {objects: 0, bytes: 0};
      totals[flag].objects++;
      totals[flag].bytes += item.bytes ?? 0;
    }
    return {...item, flags: [...item.flags], references: [...item.references].slice(0, 20), referenceCount: item.references.size};
  });
  return {rows, totals, reservations};
}

export function createAdminArchiveTools({db, auth, json, fail, clock = Date.now}) {
  async function download() {
    const archive = await db.transaction(async () => {
      const projects = await db.prepare(`SELECT p.*, i.id AS archive_id FROM projects p
        LEFT JOIN project_identifiers i ON i.slug=p.slug ORDER BY p.position,p.slug`).all();
      const settings = await db.prepare('SELECT data FROM settings WHERE id=1').get();
      const notes=await loadPublicationNotes(db);
      return archiveExport.parse({
        format: 'krm-archive-metadata', version: 1, generatedAt: new Date(clock()).toISOString(),
        projects: projects.map(row => withPublicationNotes({
          ...JSON.parse(row.data), slug: row.slug, deleted: Boolean(row.deleted), published: Boolean(row.published),
          order: row.position, updated: row.updated, revision: row.revision,
          archiveId: row.archive_id ? 'KRM—' + String(row.archive_id).padStart(3, '0') : undefined,
        },notes.get(row.slug))),
        settings: JSON.parse(settings.data),
        mediaAssociations: await db.prepare('SELECT slug,key FROM project_media ORDER BY slug,key').all(),
        media: await db.prepare('SELECT key,created FROM media ORDER BY key').all(),
        identifiers: await db.prepare('SELECT id,slug FROM project_identifiers ORDER BY id').all(),
      });
    });
    return json(archive, 200, {'Content-Disposition': 'attachment; filename="krm-archive-v1.json"'});
  }

  let snapshot, pending;
  async function scan() {
    if (snapshot && clock() - Date.parse(snapshot.updated) < 300000) return snapshot;
    if (!pending) pending = db.transaction(async () => {
      const read = async (sql, textBudget = false) => {
        if (textBudget) {
          const size = await db.prepare(`SELECT SUM(length(CAST(data AS BLOB))) AS bytes FROM (${sql} LIMIT 10001)`).get();
          if (size.bytes > 16000000) fail(413, 'Inspection exceeds the safe snapshot size; no partial findings were drawn.');
        }
        const rows = await db.prepare(sql + ' LIMIT 10001').all();
        if (rows.length > 10000) fail(413, 'Inspection exceeds the safe snapshot limit; no partial orphan conclusions were drawn.');
        return rows;
      };
      const result = inspectMedia({
        projects: await read('SELECT slug,data,published,deleted FROM projects', true),
        revisions: await read('SELECT slug,data FROM revisions', true),
        associations: await read('SELECT slug,key FROM project_media'),
        registered: await read('SELECT key FROM media'),
        objects: await read('SELECT key,size FROM storage_objects'),
        mappings: await read("SELECT key,value FROM meta WHERE key LIKE 'originalWebp:%'"),
        reservations: await read('SELECT id,size,created FROM storage_reservations ORDER BY created'),
      });
      snapshot = {...result, updated: new Date(clock()).toISOString()};
      return snapshot;
    }).finally(() => { pending = null; });
    return pending;
  }

  return async function handle(req, path) {
    await auth.requireAdmin(req);
    if (req.method !== 'GET') fail(405, 'Method not allowed.');
    if (path.endsWith('/export')) return download();
    const params = new URL(req.url).searchParams;
    const page = Number(params.get('page') ?? 1);
    const filter = params.get('category') || '';
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || filter.length > 80) fail(400, 'Invalid inspection filter.');
    const report = await scan();
    const rows = filter ? report.rows.filter(row => row.flags.includes(filter)) : report.rows;
    const reservationBytes = report.reservations.reduce((sum, row) => sum + row.size, 0);
    return json({updated: report.updated, totals: report.totals, count: rows.length,
      rows: rows.slice((page - 1) * 50, page * 50),
      reservations: {count: report.reservations.length, bytes: reservationBytes, examples: report.reservations.slice(0, 50)}});
  };
}
