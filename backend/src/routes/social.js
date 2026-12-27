import {z} from 'zod';
import {instagramPostUrl} from '../project-content.js';

const slugPattern=/^[a-z0-9-]{1,100}$/;
const plan=z.object({
  slug:z.string().regex(slugPattern),revision:z.number().int().nonnegative(),
  state:z.enum(['draft','planned','posted']),date:z.union([z.literal(''),z.iso.date()]),
  title:z.string().max(160),emoji:z.string().max(24),caption:z.string().max(2200),
  music:z.array(z.string().max(140)).length(3),location:z.string().max(160),
  tags:z.string().max(500),order:z.array(z.string().max(300)).max(30),
  destination:z.enum(['project','info','contact']),placement:z.enum(['bio','story','dm']),
  taps:z.number().int().nonnegative().max(1000000000).nullable(),
  post:z.string().max(500).refine(value=>!value||!!instagramPostUrl(value))
}).strict();
const prefix='studioSocial:';
export function createSocialModule({db,auth,parseBody,json,fail}){
  return async function social(req){
    await auth.requireAdmin(req);
    if(req.method==='GET'){
      const rows=await db.prepare("SELECT m.value FROM meta m JOIN projects p ON m.key=?||p.slug WHERE p.deleted=0").all(prefix);
      return json(rows.map(r=>JSON.parse(r.value)));
    }
    if(req.method!=='POST')fail(405,'Method not allowed.');
    const data=plan.parse(await parseBody(req));
    if(data.state!=='draft'&&!data.date)fail(400,'Choose a date.');
    if(data.post)data.post=instagramPostUrl(data.post);
    return db.transaction(async()=>{
      const key=prefix+data.slug;
      const row=await db.prepare('SELECT data FROM projects WHERE slug=? AND deleted=0').get(data.slug);
      if(!row)fail(404,'Project unavailable.');
      const images=JSON.parse(row.data).images||[];
      if(new Set(data.order).size!==data.order.length||data.order.some(src=>!images.includes(src)))fail(409,'Gallery changed.');
      const previous=await db.prepare('SELECT value FROM meta WHERE key=?').get(key);
      if((previous?JSON.parse(previous.value).revision:0)!==data.revision)fail(409,'Plan changed.');
      data.revision++;
      await db.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(data));
      return json(data);
    });
  };
}
