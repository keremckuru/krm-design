import {z} from 'zod';
import {heroDay} from './hero-calendar.js';
import {defaults, rotation, fits, eligible} from '../../frontend/lib/gallery-rotation.js';

const slug=z.string().regex(/^[a-z0-9-]{1,100}$/);
const slots=z.array(slug.nullable()).max(6);
export const gallerySchema=z.object({
  mode:z.enum(['weekly','manual']), pool:z.array(slug).max(500), locks:slots,
  covers:z.boolean(), seed:z.number().int().nonnegative(),
  edition:z.object({week:z.number().int(),slugs:slots}).strict().optional()
}).strict().optional();

const day=86400000;
export const weekOf=now=>Math.floor((Date.parse(heroDay(now))-4*day)/(7*day));

async function ranking(db,week) {
  const monday=(week*7+4)*day;
  const iso=time=>new Date(time).toISOString().slice(0,10);
  const rows=await db.prepare('SELECT data FROM analytics_days WHERE day>=? AND day<?').all(iso(monday-30*day),iso(monday));
  const counts=new Map();
  for(const row of rows)for(const [path,n] of Object.entries(JSON.parse(row.data))){
    const match=/^\/projects\/([a-z0-9-]+)\|/.exec(path);
    if(match)counts.set(match[1],(counts.get(match[1])||0)+n);
  }
  return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([id])=>id);
}

async function projects(db){
  const rows=await db.prepare(`SELECT slug,json_extract(data,'$.team') AS team,
    json_extract(data,'$.featured') AS featured,json_extract(data,'$.kind') AS kind,json_extract(data,'$.country') AS country,
    json_extract(data,'$.createdAt') AS createdAt,json_extract(data,'$.designDate') AS designDate,
    json_array_length(data,'$.images') AS size FROM projects
    WHERE published=1 AND deleted=0 AND coalesce(json_extract(data,'$.homepage'),1)=1
    ORDER BY position,slug`).all();
  return rows.map(p=>({...p,images:{length:p.size}}));
}

export async function validateGallery(db,value,previous,fail){
  if(!value||JSON.stringify(value)===JSON.stringify(previous))return;
  const list=(await projects(db)).filter(eligible);
  const pool=new Set(value.pool);
  if(pool.size!==value.pool.length||value.pool.some(s=>!list.some(p=>p.slug===s)&&!previous?.pool.includes(s)))
    fail(400,'Select published homepage projects with three images.');
  const chosen=[];
  for(const s of value.locks.filter(Boolean)){
    const p=list.find(p=>p.slug===s);
    if(!p||pool.size&&!pool.has(s)||!fits(p,chosen))fail(400,'Check gallery locks and pool.');
    chosen.push(p);
  }
}

export async function galleryContext(db,now,analytics){
  const week=weekOf(now);
  const row=await db.prepare("SELECT value FROM meta WHERE key='weeklyGallery'").get();
  const stored=JSON.parse(row?.value||'{}');
  if(stored.week===week)return stored;
  const history=new Map(Object.entries(stored.history||{}));
  for(const item of stored.items||[])if(item)history.set(item.slug,{week:stored.week,cover:item.cover});
  for(const [slug,last] of history)if(week-last.week>52)history.delete(slug);
  return {week,history:Object.fromEntries(history),popular:analytics?await ranking(db,week):[]};
}

// Called inside the homepage transaction. Keep the first selection stable across replicas.
export async function weeklyGallery(db,now,analytics){
  const config=JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data).gallery||defaults;
  if(config.mode==='manual')return null;
  const context=await galleryContext(db,now,analytics);
  const list=await projects(db);
  if(!list.some(eligible)&&!config.pool.length)return null;
  const items=rotation(list,config,context);
  if(!items.some(Boolean)&&!config.pool.length)return null;
  if(JSON.stringify(items)!==JSON.stringify(context.items)){
    const value=JSON.stringify({...context,items,current:items.map(p=>p?.slug||null)});
    await db.prepare("INSERT INTO meta(key,value) VALUES('weeklyGallery',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(value);
  }
  return items;
}
