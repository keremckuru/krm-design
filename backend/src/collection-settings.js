import {z} from 'zod';
import {collectionAssetPath,collectionProjectLimit,editableCollectionLimit,collectionRecords,resolveCollectionRecords,collectionMediaSources} from '../../frontend/lib/collection-studio.js';
import {kitCollectionId} from '../../frontend/lib/kit-collections.js';
const slug=z.string().regex(/^[a-z0-9-]{1,100}$/);
const id=z.string().refine(s=>s==='featured'||kitCollectionId.test(s),'Invalid collection identifier.');
const media=z.string().regex(collectionAssetPath).nullable();
const item=z.object({id,kind:z.enum(['editorial','kit']),title:z.string().trim().max(120),description:z.string().trim().max(2000),enabled:z.boolean(),featured:z.boolean(),slugs:z.array(slug).max(collectionProjectLimit),thumbnail:media,banner:media}).strict().refine(c=>c.kind!=='kit'||c.id!=='featured','Invalid kit collection.').refine(c=>new Set(c.slugs).size===c.slugs.length,'Duplicate project.').refine(c=>!c.enabled||c.title.length>0&&(c.kind==='kit'||c.slugs.length>=2),'A published collection needs a title and at least two projects.');
export const collectionsSchema=z.array(item).max(editableCollectionLimit).refine(cs=>new Set(cs.map(c=>c.id)).size===cs.length,'Duplicate collection.').optional();
async function collectionProjects(db,publishedOnly=true){
 const rows=await db.prepare("SELECT slug,published,deleted,json_extract(data,'$.images[0]') AS cover,json_extract(data,'$.kitCollection') AS kit FROM projects WHERE deleted=0"+(publishedOnly?' AND published=1':'')).all();
 return rows.map(r=>({slug:r.slug,published:!!r.published,deleted:!!r.deleted,images:r.cover?[r.cover]:[],kitCollection:typeof r.kit==='string'?JSON.parse(r.kit):r.kit}));
}
export async function validateCollections(db,records,previous,fail){
 if(!Array.isArray(records))return;
 const prior=new Map(collectionRecords(previous,[]).map(c=>[c.id,c]));
 const projects=await collectionProjects(db,false),bySlug=new Map(projects.map(p=>[p.slug,p]));
 for(const record of records){
  const before=prior.get(record.id);
  if(before&&before.kind!==record.kind)fail(400,'Collection type cannot change.');
  if(record.kind==='kit'&&!before&&!projects.some(p=>p.kitCollection?.id===record.id))fail(400,'Choose an existing kit collection.');
  if(JSON.stringify(before)===JSON.stringify(record))continue;
  const retained=new Set(before?.slugs||[]);
  for(const slug of record.slugs){
   if(retained.has(slug))continue;
   const p=bySlug.get(slug);
   if(!p||!p.images?.[0]||(record.kind==='kit'&&p.kitCollection?.id!==record.id))fail(400,'Choose an existing project with a cover.');
  }
  if(record.enabled&&record.kind==='editorial'&&(!before?.enabled||JSON.stringify(before.slugs)!==JSON.stringify(record.slugs))&&record.slugs.filter(s=>bySlug.get(s)?.published&&bySlug.get(s)?.images?.[0]).length<2)fail(400,'Choose at least two published projects.');
 }
 for(const src of collectionMediaSources(records)){
  if(src.startsWith('/api/media/')&&!(await db.prepare('SELECT 1 FROM media WHERE key=?').get(src.slice(11))))fail(400,'Collection image not found.');
 }
}
export async function publicCollectionCatalog(db,settings){
 if(!Array.isArray(settings.collections))return undefined;
 const projects=await collectionProjects(db);
 return resolveCollectionRecords(collectionRecords(settings,projects),projects);
}
export async function collectionMediaIsPublic(db,key){
 const row=await db.prepare('SELECT data FROM settings WHERE id=1').get();
 if(!row)return false;
 const data=JSON.parse(row.data),src='/api/media/'+key;
 if(!collectionMediaSources(data.collections).includes(src))return false;
 return (await publicCollectionCatalog(db,data)||[]).some(c=>c.thumbnail===src||c.banner===src);
}
