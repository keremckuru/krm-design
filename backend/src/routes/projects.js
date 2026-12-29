import {rightsStates} from '../../../frontend/lib/acquisition.js';
import {kitCollectionId,kitCollectionTitleLimit,kitRoles} from '../../../frontend/lib/kit-collections.js';
import {applyBrandChange,brandIdentityError,MAX_COLLABORATIONS} from '../../../frontend/lib/brand-identity.js';
import {validDesignDate} from '../../../frontend/lib/design-date.js';
import { z } from 'zod';
import {MAX_EXTRA_COLOURS} from '../../../frontend/lib/palette-colours.js';
import {validPublicationTime} from '../../../frontend/lib/publication-schedule.js';
import { initializeHomepageHero } from '../homepage-hero.js';
import { projectFromRow } from '../database.js';
import { stringField, integerField } from '../validation.js';
import {instagramPostUrl,projectImageSources} from '../project-content.js';

const imagePath = z.string().regex(/^\/(images\/[a-zA-Z0-9_-]+\.(webp|png|jpg)|api\/media\/[a-f0-9-]+\.webp)$/);
const contentBlock=z.object({heading:stringField({trim:true,max:200}).optional(),description:stringField({max:10000}).optional(),category:z.enum(['Inspiration','Design Details','Design Process','Behind the Scenes','Custom']).optional(),images:z.array(z.object({src:imagePath,alt:stringField({max:300}).optional(),decorative:z.boolean().optional()}).strict()).min(1).max(12)}).strict();
const paletteColor=z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).transform(value=>value.toUpperCase()).nullable().optional();
const additionalPaletteColor=z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).transform(value=>value.toUpperCase());
export const paletteSchema=z.object({primary:paletteColor,secondary:paletteColor,additional:z.array(additionalPaletteColor).max(MAX_EXTRA_COLOURS).nullable().optional()}).strict().nullable().optional();
export function mergePalette(previous,change){
  if(change===null)return undefined;
  const next={...(previous||{})};
  for(const key of ['primary','secondary'])if(change&&Object.hasOwn(change,key)){if(change[key]===null)delete next[key];else if(change[key]!==undefined)next[key]=change[key];}
  if(change&&Object.hasOwn(change,'additional')){if(change.additional?.length)next.additional=change.additional;else if(change.additional!==undefined)delete next.additional;}
  return Object.keys(next).length?next:undefined;
}

export const projectSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,100}$/),
  title: stringField({ trim: true, min: 1, max: 150 }),
  team: stringField({ trim: true, min: 1, max: 100 }),
  country: stringField({ trim: true, min: 1, max: 100 }),
  kind: z.enum(['Club', 'National']),
  brand: stringField({ max: 150 }),
  brandIdentity: z.object({
    primary: stringField({trim:true,max:150}),
    collaborations: z.array(stringField({trim:true,min:1,max:150})).max(MAX_COLLABORATIONS),
  }).strict().refine(value=>!brandIdentityError(value),'Invalid brand identity.').nullable().optional(),
  kitCollection: z.object({id:z.string().regex(kitCollectionId),title:stringField({trim:true,min:1,max:kitCollectionTitleLimit}),role:z.enum(kitRoles)}).strict().nullable().optional(),
  year: z.string().regex(/^\d{4}$/),
  description: stringField({ max: 10000 }),
  images: z.array(imagePath).min(1).max(30),
  acquisition:z.object({state:z.enum(rightsStates),original:z.boolean()}).strict()
    .refine(a=>a.state!=='available'||a.original,'Confirm original artwork before listing.').nullable().optional(),
  status: z.enum(['Concept', 'Commissioned', 'Produced']),
  designDate: z.string().refine(validDesignDate, 'Use a real date: YYYY, YYYY-MM or YYYY-MM-DD.').nullable().optional(),
  descriptionEmphasis: z.object({lead:z.boolean(),closing:z.boolean()}).strict().optional(),
  designCount: z.number().int().min(0).max(10000).nullable().optional(),
  published: z.boolean(),
  scheduledAt: z.string().refine(validPublicationTime,'Choose a valid UTC publication time.').nullable().optional(),
  featured: z.boolean(),
  homepage: z.boolean().default(true),
  revision: integerField().positive().optional(),
  originalSlug: z.string().optional(),
  palette: paletteSchema,
  renderViews:z.object({front:imagePath.optional(),back:imagePath.optional()}).strict().transform(value=>Object.keys(value).length?value:null).nullable().optional(),
  imageDimensions:z.record(imagePath,z.object({width:integerField().positive().max(40000),height:integerField().positive().max(40000)}).strict()).refine(value=>Object.keys(value).length<=272).nullable().optional(),
  contentBlocks:z.array(contentBlock).max(20).nullable().optional(),
  instagramUrl:z.string().trim().max(500).refine(value=>!!instagramPostUrl(value),'Use an HTTPS Instagram post, reel or share URL.').transform(instagramPostUrl).nullable().optional(),
});

export function createProjectsModule({ db, fail, json, parseBody, clock = () => new Date() }) {
  const orderRevision = async () =>
    Number((await db.prepare("SELECT value FROM meta WHERE key='orderRevision'").get()).value);

  const bumpOrder = async () =>
    (await db.prepare("UPDATE meta SET value=CAST(value AS INTEGER)+1 WHERE key='orderRevision'").run());

  const selection='SELECT p.*, i.id AS archive_id FROM projects p LEFT JOIN project_identifiers i ON i.slug=p.slug';
  const record = async (slug) => (await db.prepare(selection+' WHERE p.slug=?').get(slug));

  const checkRevision = (row, revision) => {
    if (!row) fail(404, 'Project not found.');
    if (row.revision !== revision) fail(409, 'This project changed in another session. Reload it before saving.');
  };

  const snapshot = async (row) =>
    (await db.prepare('INSERT INTO revisions(slug,data,created) VALUES(?,?,?)').run(
      row.slug,
      JSON.stringify(projectFromRow(row)),
      new Date().toISOString()
    ));

  // Stored in the existing project JSON; no schema migration or inferred membership.
  // Serialize consistency checks with the same revision-guarded write transaction.
  async function validateKitMembership(data,previous) {
    if(data.kitCollection===null){delete data.kitCollection;return;}
    const collection=data.kitCollection;
    if(!collection||JSON.stringify(collection)===JSON.stringify(previous.kitCollection))return;
    const conflicting=await db.prepare("SELECT 1 FROM projects WHERE slug<>? AND json_extract(data,'$.kitCollection.id')=? AND json_extract(data,'$.kitCollection.title') IS NOT ? LIMIT 1").get(data.slug,collection.id,collection.title);
    if(conflicting)fail(409,'Collection name differs from its existing members. Reload the project list.');
  }

  async function mediaRefs(p) {
    (await db.prepare('DELETE FROM project_media WHERE slug=?').run(p.slug));
    for (const url of new Set(projectImageSources(p))) {
      if (url.startsWith('/api/media/')) {
        const key = url.split('/').pop();
        if (!(await db.prepare('SELECT 1 FROM media WHERE key=?').get(key))) {
          fail(400, 'An uploaded image is missing. Upload it again.');
        }
        (await db.prepare('INSERT INTO project_media(slug,key) VALUES(?,?)').run(p.slug, key));
      }
    }
  }

  // A single durable transition, serialized with all revision-guarded mutations.
  // No background cron, no early visibility, no change to Worker authorization.
  async function publishDue() {
    const now=clock().toISOString();
    return db.transaction(async()=>{
      const rows=await db.prepare(selection+" WHERE p.deleted=0 AND p.published=0 AND json_extract(p.data,'$.scheduledAt') IS NOT NULL AND json_extract(p.data,'$.scheduledAt')<=? ORDER BY p.slug").all(now);
      for(const row of rows){
        const data=JSON.parse(row.data);
        if(!validPublicationTime(data.scheduledAt)||data.scheduledAt>now)continue;
        await snapshot(row);
        delete data.scheduledAt;
        data.published=true;
        await db.prepare('UPDATE projects SET data=?,published=1,revision=revision+1,updated=? WHERE slug=? AND revision=? AND deleted=0 AND published=0').run(JSON.stringify(data),now,row.slug,row.revision);
      }
    });
  }
  function normalizeSchedule(data, schedule, previousSchedule) {
    delete data.scheduledAt;
    if(schedule==null)return;
    if(data.published)fail(400,'A published project cannot have a pending schedule.');
    // An unchanged, already-authorized schedule can cross its due instant while the editor is open.
    // Preserve it until the atomic due read; still reject any newly chosen past timestamp.
    if(!validPublicationTime(schedule)||(schedule<=clock().toISOString()&&schedule!==previousSchedule))fail(400,'Choose a publication time in the future.');
    data.scheduledAt=schedule;
  }
  async function catalog() {
    return db.transaction(async()=>{
    await publishDue();
    return json((await db.prepare(selection+' WHERE p.deleted=0 AND p.published=1 ORDER BY p.position,p.slug').all()).map(row=>{
      const project=projectFromRow(row);
      delete project.scheduledAt;
      return project;
    }));
    });
  }

  async function list(url) {
    return db.transaction(async () => {
    await publishDue();
    const trash = url.searchParams.get('trash') === '1';
    return json(
      (await db.prepare(selection+' WHERE p.deleted=? ORDER BY p.position,p.slug').all(+trash)).map(projectFromRow),
      200,
      { 'X-Order-Revision': String(await orderRevision()) }
    );
    });
  }

  async function save(req) {
    const p = projectSchema.parse(await parseBody(req));
    if (p.originalSlug && p.originalSlug !== p.slug) fail(400, 'An existing project URL cannot be changed.');
    const result = await db.transaction(async () => {
      const existing = await record(p.slug);
      if (existing) {
        checkRevision(existing, p.revision);
        if (existing.deleted) fail(409, 'Restore this project from the trash first.');
        await snapshot(existing);
      } else if (p.revision || p.originalSlug) {
        fail(409, 'This project no longer exists.');
      }
      const { revision, originalSlug, ...fields } = p;
      const previous = existing ? JSON.parse(existing.data) : {};
      const data = applyBrandChange({ ...previous, ...fields },previous,fields);
      if(data.status!=='Concept'||!data.acquisition)delete data.acquisition;
      await validateKitMembership(data,previous);
      normalizeSchedule(data,p.scheduledAt===undefined?(p.published?null:previous.scheduledAt):p.scheduledAt,previous.scheduledAt);
      // Creation is immutable and server-owned; never infer it from modification time.
      if (!existing) data.createdAt = new Date().toISOString();
      const palette=mergePalette(existing?JSON.parse(existing.data).palette:undefined,p.palette);
      if(palette)data.palette=palette;else delete data.palette;
      for(const key of ['contentBlocks','instagramUrl','imageDimensions','renderViews']){const value=p[key]===undefined?(existing?JSON.parse(existing.data)[key]:undefined):p[key];if(value!==null&&value!==undefined)data[key]=value;else delete data[key];}
      if (existing) {
        (await db.prepare('UPDATE projects SET data=?,published=?,revision=revision+1,updated=? WHERE slug=?').run(
          JSON.stringify(data),
          +p.published,
          new Date().toISOString(),
          p.slug
        ));
      } else {
        (await db.prepare('INSERT INTO projects(slug,data,published,position,updated) VALUES(?,?,?,?,?)').run(
          p.slug,
          JSON.stringify(data),
          +p.published,
          (await db.prepare('SELECT COALESCE(MAX(position),-1)+1 AS n FROM projects').get()).n,
          new Date().toISOString()
        ));
        await bumpOrder();
      }
      await db.prepare('INSERT OR IGNORE INTO project_identifiers(slug) VALUES(?)').run(p.slug);
      await mediaRefs(data);
      return projectFromRow(await record(p.slug));
    });
    return json(result);
  }

  async function patch(req,slug){
    const raw=await parseBody(req);
    const input=projectSchema.omit({slug:true,originalSlug:true}).partial().strict().parse(raw);
    // Preserve the existing revision/conflict transaction, including for partial writes.
    return db.transaction(async()=>{
      const existing=await record(slug);checkRevision(existing,input.revision);
      if(existing.deleted)fail(409,'Restore this project from the trash first.');
      const fields=Object.fromEntries(Object.entries(input).filter(([key])=>Object.hasOwn(raw,key)));
      const merged=projectSchema.parse({...JSON.parse(existing.data),...fields,slug});
      const {revision,originalSlug,...fieldsToSave}=merged;
      const previous=JSON.parse(existing.data);
      const data=applyBrandChange({...previous,...fieldsToSave},previous,fields);
      if(data.status!=='Concept'||!data.acquisition)delete data.acquisition;
      await validateKitMembership(data,previous);
      normalizeSchedule(data,Object.hasOwn(fields,'scheduledAt')?fields.scheduledAt:Object.hasOwn(fields,'published')?null:previous.scheduledAt,previous.scheduledAt);
      const palette=mergePalette(JSON.parse(existing.data).palette,Object.hasOwn(fields,'palette')?fields.palette:undefined);
      if(palette)data.palette=palette;else delete data.palette;
      await snapshot(existing);
      for(const key of ['contentBlocks','instagramUrl','imageDimensions','renderViews'])if(data[key]===null)delete data[key];
      await db.prepare('UPDATE projects SET data=?,published=?,revision=revision+1,updated=? WHERE slug=?').run(JSON.stringify(data),+data.published,new Date().toISOString(),slug);
      await mediaRefs(data);
      return json(projectFromRow(await record(slug)));
    });
  }

  async function reorder(req) {
    const input = z.object({ slugs: z.array(z.string()).max(10000), orderRevision: integerField() }).parse(await parseBody(req));
    const updatedOrder = await db.transaction(async () => {
      await initializeHomepageHero(db);
      if (input.orderRevision !== await orderRevision()) fail(409, 'Project order changed. Reload the project list.');
      const current = (await db.prepare('SELECT slug FROM projects WHERE deleted=0').all()).map(r => r.slug);
      if (input.slugs.length !== current.length || new Set(input.slugs).size !== current.length || input.slugs.some(s => !current.includes(s))) {
        fail(409, 'Project list changed. Reload before reordering.');
      }
      for (const [index, slug] of input.slugs.entries()) await db.prepare('UPDATE projects SET position=? WHERE slug=?').run(index, slug);
      await bumpOrder();
      return orderRevision();
    });
    return json({ orderRevision: updatedOrder });
  }

  async function remove(req) {
    const p = z.object({ slug: z.string(), revision: integerField() }).parse(await parseBody(req));
    await db.transaction(async () => {
      const row = await record(p.slug);
      checkRevision(row, p.revision);
      await snapshot(row);
      const data=JSON.parse(row.data);delete data.scheduledAt;delete data.acquisition;data.published=false;
      (await db.prepare('UPDATE projects SET data=?,deleted=1,published=0,revision=revision+1,updated=? WHERE slug=?').run(
        JSON.stringify(data),new Date().toISOString(),
        p.slug
      ));
      await bumpOrder();
    });
    return json({ ok: true });
  }

  async function restore(req) {
    const p = z.object({ slug: z.string(), revision: integerField() }).parse(await parseBody(req));
    const restored = await db.transaction(async () => {
      const row = await record(p.slug);
      checkRevision(row, p.revision);
      if (!row.deleted) fail(409, 'Project is already active.');
      await snapshot(row);
      const data=JSON.parse(row.data);delete data.scheduledAt;delete data.acquisition;data.published=false;
      (await db.prepare('UPDATE projects SET data=?,deleted=0,published=0,revision=revision+1,updated=? WHERE slug=?').run(
        JSON.stringify(data),new Date().toISOString(),
        p.slug
      ));
      await bumpOrder();
      return projectFromRow(await record(p.slug));
    });
    return json(restored);
  }

  async function duplicate(req) {
    const input=z.object({slug:z.string().regex(/^[a-z0-9-]{1,100}$/),revision:integerField().positive()}).strict().parse(await parseBody(req));
    return db.transaction(async()=>{
      const source=await record(input.slug); checkRevision(source,input.revision);
      if(source.deleted)fail(409,'Restore this project before duplicating.');
      let slug; let suffix=1;
      do { slug=input.slug.slice(0,85)+'-copy-'+suffix++; } while(await record(slug));
      const now=new Date().toISOString();
      const data={...JSON.parse(source.data),slug,published:false,featured:false,designCount:null,designDate:null,createdAt:now};
      // Duplicating a project must not silently create another kit in a set.
      delete data.kitCollection;
      delete data.acquisition;
      delete data.scheduledAt;
      data.title=(data.title+' — Copy').slice(0,150);
      await db.prepare('INSERT INTO projects(slug,data,published,position,updated) VALUES(?,?,?,?,?)').run(slug,JSON.stringify(data),0,(await db.prepare('SELECT COALESCE(MAX(position),-1)+1 AS n FROM projects').get()).n,now);
      await db.prepare('INSERT OR IGNORE INTO project_identifiers(slug) VALUES(?)').run(slug);
      await mediaRefs(data); await bumpOrder();
      return json(projectFromRow(await record(slug)));
    });
  }
  async function assignDesignYear(req) {
    const input = z.object({
      year: z.string().regex(/^[1-9]\d{3}$/),
      overwritePrecise: z.boolean(),
      projects: z.array(z.object({slug:z.string().regex(/^[a-z0-9-]{1,100}$/),revision:integerField().positive()})).min(1).max(100),
    }).parse(await parseBody(req));
    if (new Set(input.projects.map(item=>item.slug)).size!==input.projects.length) fail(400,'Select each project once.');
    return db.transaction(async () => {
      const records = [];
      for (const item of input.projects) {
        const row = await record(item.slug);
        checkRevision(row,item.revision);
        if (row.deleted) fail(409,'Restore trashed projects before assigning dates.');
        const data = JSON.parse(row.data);
        if (data.designDate?.length > 4 && !input.overwritePrecise) fail(409,'Assignment would replace a more precise date.');
        records.push({row,data});
      }
      const updated = new Date().toISOString();
      for (const {row,data} of records) {
        await snapshot(row);
        await db.prepare('UPDATE projects SET data=?,revision=revision+1,updated=? WHERE slug=?')
          .run(JSON.stringify({...data,designDate:input.year}),updated,row.slug);
      }
      return json({updated:records.length});
    });
  }
  // Read only. Restoring uses the normal save path and its revision guard.
  async function versions(slug,before) {
    if (before !== null && (!/^[1-9]\d*$/.test(before) || !Number.isSafeInteger(Number(before)))) {
      fail(400,'Invalid version cursor.');
    }
    const current = await record(slug);
    if (!current || current.deleted) fail(404,'Project not found.');
    const rows = await db.prepare(
      'SELECT id,data,created FROM revisions WHERE slug=? AND id<? ORDER BY id DESC LIMIT 5'
    ).all(slug, before === null ? Number.MAX_SAFE_INTEGER : Number(before));
    const items = rows.slice(0,4).map(row=>({id:row.id, created:row.created, project:JSON.parse(row.data)}));
    return json({revision:current.revision, items, next:rows.length>4 ? items.at(-1).id : null});
  }
  return { versions, assignDesignYear, catalog, list, save, patch, reorder, remove, restore, duplicate, publishDue };
}
