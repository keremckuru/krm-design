import {z} from 'zod';
import {EXHIBITION_MIN,EXHIBITION_MAX,resolveExhibition} from '../../frontend/lib/exhibition.js';
const slug=z.string().regex(/^[a-z0-9-]{1,100}$/);
export const exhibitionSchema=z.object({enabled:z.boolean(),title:z.string().trim().max(100),description:z.string().trim().max(500),slugs:z.array(slug).max(EXHIBITION_MAX)}).strict().refine(x=>new Set(x.slugs).size===x.slugs.length,'Choose each project once.').refine(x=>!x.enabled||x.title.length>0&&x.slugs.length>=EXHIBITION_MIN,'An active exhibition needs a title and 4–6 projects.').nullable().optional();
export async function exhibitionProjects(db,slugs){
 const unique=[...new Set(slugs||[])].filter(s=>typeof s==='string'&&/^[a-z0-9-]{1,100}$/.test(s)).slice(0,EXHIBITION_MAX);
 if(!unique.length)return [];
 const rows=await db.prepare('SELECT slug,data FROM projects WHERE published=1 AND deleted=0 AND slug IN ('+unique.map(()=>'?').join(',')+')').all(...unique);
 return rows.map(row=>({...JSON.parse(row.data),slug:row.slug,published:true,deleted:false}));
}
export async function publicExhibition(db,config){
 if(!config?.enabled)return null;
 const valid=exhibitionSchema.safeParse(config);if(!valid.success)return null;
 const resolved=resolveExhibition(config,await exhibitionProjects(db,config.slugs));
 return resolved?{enabled:true,title:resolved.title,description:resolved.description,slugs:resolved.projects.map(p=>p.slug)}:null;
}
