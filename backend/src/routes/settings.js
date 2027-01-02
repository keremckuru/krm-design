import {gallerySchema,galleryContext,weeklyGallery,validateGallery} from '../gallery-rotation.js';
import {collectionsSchema,validateCollections,publicCollectionCatalog} from '../collection-settings.js';
import { z } from 'zod';
import {kitCollectionId} from '../../../frontend/lib/kit-collections.js';
import {projectFromRow} from '../database.js';
import {exhibitionSchema,exhibitionProjects,publicExhibition} from '../exhibition-settings.js';
import {locales} from '../../../frontend/lib/locale-registry.js';
import { initializeHomepageHero, resolveHomepageHero } from '../homepage-hero.js';
import { stringField, integerField } from '../validation.js';


const seasonalIds=[
    'valentine','eid-fitr','spring','easter',
    'children','eid-adha','norway','summer',
    'autumn','republic','halloween','remembrance',
    'christmas','newyear','ireland','oranje',
    'football','croatia','midsommar','muertos',
    'anniversary'
];

const seasonalLocales=locales.map(([code])=>code);

const seasonalDateRange=z.object({
    start:z.iso.date(),
    end:z.iso.date()
}).strict().refine(
    r=>r.start<=r.end &&
       r.start.slice(0,4)===r.end.slice(0,4),
    {message:'Choose an ordered date range within one year.'}
);

const seasonalSchema=z.object({
    dates:z.partialRecord(
        z.enum(seasonalIds),
        z.array(seasonalDateRange).max(20)
    ).optional(),

    ticker:z.partialRecord(
        z.enum(seasonalIds),
        z.partialRecord(
            z.enum(seasonalLocales),
            z.string().trim().min(1).max(160)
        )
    ).optional(),

    mode:z.enum(['auto','off',...seasonalIds]),
    motion:z.boolean(),
    disabled:z.array(z.enum(seasonalIds)).max(21),
    heroes:z.partialRecord(
        z.enum(seasonalIds),
        z.string().regex(/^[a-z0-9-]{1,100}$/)
    ).optional()
}).strict();

const defaultSeasonal={
    mode:'auto',
    motion:true,
    disabled:[]
};

export function createSettingsModule({ db, auth, fail, json, parseBody, clock=()=>new Date(), analytics=false }) {
  async function studioPreview(req) {
    if (!req?.url || new URL(req.url,'http://localhost').searchParams.get('gallery')!=='1') return {};
    return {galleryContext:await galleryContext(db,clock(),analytics)};
  }

  async function publicSettings() {
    const data=JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data);
    delete data.gallery;
    const exhibition=await publicExhibition(db,data.exhibition);delete data.exhibition;if(exhibition)data.exhibition=exhibition;
    const collectionCatalog=await publicCollectionCatalog(db,data);delete data.collections;if(collectionCatalog!==undefined)data.collectionCatalog=collectionCatalog;
    return json(data);
  }

  async function get(req) {
    await auth.requireAdmin(req);
    await initializeHomepageHero(db);
    const row = (await db.prepare('SELECT * FROM settings WHERE id=1').get());
    return json({ seasonal:defaultSeasonal, ...JSON.parse(row.data), revision: row.revision, collectionStudioVersion:1, ...await studioPreview(req) });
  }

  async function save(req) {
    await auth.requireAdmin(req);
    return db.transaction(async()=>{
    const { revision, removeKitCollections, ...fields } = z.object({
      email: z.email().max(200),
      terms: stringField({ max: 30000 }),
      revision: integerField(),
      homepageHero: z.string().regex(/^[a-z0-9-]{1,100}$/).nullable().optional(),
      homepageHeroMode: z.enum(['manual','daily-random']).optional(),
      gallery: gallerySchema,
      seasonal: seasonalSchema.optional(),
      exhibition: exhibitionSchema,
      collections: collectionsSchema,
      removeKitCollections:z.array(z.string().regex(kitCollectionId)).max(200).optional(),
    }).parse(await parseBody(req));
    const previous=JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data);
    if(fields.seasonal?.heroes){
      for(const [id,slug] of Object.entries(fields.seasonal.heroes)){
        if(slug===previous.seasonal?.heroes?.[id])continue;

        const project=await db.prepare(
          'SELECT 1 FROM projects WHERE slug=? AND published=1 AND deleted=0'
        ).get(slug);

        if(!project)fail(400,'Choose a published seasonal hero project.');
      }
    }
    if(fields.exhibition&&JSON.stringify(fields.exhibition)!==JSON.stringify(previous.exhibition)){
      // Disabling or editing a saved draft must remain possible after a project is unpublished.
      const retained=new Set(previous.exhibition?.slugs||[]);
      const validateSlugs=fields.exhibition.enabled?fields.exhibition.slugs:fields.exhibition.slugs.filter(slug=>!retained.has(slug));
      const available=await exhibitionProjects(db,validateSlugs);
      if(available.filter(p=>p.images?.[0]).length!==validateSlugs.length)fail(400,'Choose existing published exhibition projects.');
    }
    await validateGallery(db,fields.gallery,previous.gallery,fail);
    await validateCollections(db,fields.collections,previous,fail);
    const data={...previous,...fields};
    for(const id of new Set(removeKitCollections||[])){
      if(!Array.isArray(fields.collections)||fields.collections.some(c=>c.id===id))fail(400,'Remove the collection record before deleting membership.');
      const rows=await db.prepare("SELECT * FROM projects WHERE json_extract(data,'$.kitCollection.id')=?").all(id);
      for(const row of rows){
        const now=new Date().toISOString(), project=JSON.parse(row.data);delete project.kitCollection;
        await db.prepare('INSERT INTO revisions(slug,data,created) VALUES(?,?,?)').run(row.slug,JSON.stringify(projectFromRow(row)),now);
        await db.prepare('UPDATE projects SET data=?,revision=revision+1,updated=? WHERE slug=?').run(JSON.stringify(project),now,row.slug);
      }
    }
    if(fields.homepageHero && fields.homepageHero!==previous.homepageHero && !(await db.prepare('SELECT 1 FROM projects WHERE slug=? AND published=1 AND deleted=0').get(fields.homepageHero))) fail(400,'Choose an existing published project.');
    const changed = (await db.prepare('UPDATE settings SET data=?,revision=revision+1 WHERE id=1 AND revision=?').run(
      JSON.stringify(data),
      revision
    ));
    if (!changed.changes) fail(409, 'Settings changed in another session. Reload before saving.');
    return json({ ...data, revision: revision + 1, collectionStudioVersion:1, ...await studioPreview(req) });
    });
  }

  async function hero() { return json({...await resolveHomepageHero(db),gallery:await weeklyGallery(db,clock(),analytics)}); }
  return { publicSettings, get, save, hero };
}
