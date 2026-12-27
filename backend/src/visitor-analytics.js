import {growthReport} from './growth-report.js';
import {z} from 'zod';
import {comparisonStart,recordedComparison} from './analytics-comparison.js';
import {isGeoKey,geoConfigured,trustedCountry,incrementPrimary,incrementCountry,mergeAnalyticsCounts,countryCounts} from './analytics-country.js';
export const analyticsSchema='CREATE TABLE IF NOT EXISTS analytics_days(day TEXT PRIMARY KEY,data TEXT NOT NULL)';
const input=z.object({path:z.string().max(120),device:z.enum(['desktop','mobile','tablet','unknown']),source:z.enum(['direct','linkedin','instagram','other','internal'])}).strict();
import {analyticsPath} from './analytics-path.js';
export {analyticsPath} from './analytics-path.js';
export function createVisitorAnalytics({db,auth,json,parseBody,fail,enabled=false,geoSecret='',now=()=>Date.now()}){
 const pending=new Map();let timer=null,accepted=0,minute=0,flushing=null;
 async function flush(){
  if(flushing)return flushing;
  if(!pending.size)return;
  const batch=new Map(pending);pending.clear();
  flushing=db.transaction(async()=>{
   for(const [day,counts] of batch){
    const row=await db.prepare('SELECT data FROM analytics_days WHERE day=?').get(day),data=row?JSON.parse(row.data):{};
    mergeAnalyticsCounts(data,counts);
    await db.prepare('INSERT INTO analytics_days(day,data) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET data=excluded.data').run(day,JSON.stringify(data));
   }
   await db.prepare('DELETE FROM analytics_days WHERE day<?').run(new Date(now()-89*86400000).toISOString().slice(0,10));
  }).catch(()=>{ /* Loss is preferable to retrying an ambiguous write or growing an unbounded queue. */ }).finally(()=>{flushing=null;});
  await flushing;
 }
 async function collect(req){
  if(!enabled||req.headers.get('dnt')==='1'||req.headers.get('sec-gpc')==='1'||await auth.getUser(req))return json({accepted:false});
  const value=input.parse(await parseBody(req));if(!analyticsPath(value.path))return json({accepted:false});
  const current=Math.floor(now()/60000);if(current!==minute){minute=current;accepted=0;}if(accepted++>=500)return json({accepted:false});
  if(value.path.startsWith('/projects/')){const row=await db.prepare('SELECT published,deleted FROM projects WHERE slug=?').get(value.path.slice(10));if(!row?.published||row.deleted)return json({accepted:false});}
  const day=new Date(now()).toISOString().slice(0,10),counts=pending.get(day)||{},key=[value.path,value.device,value.source].join('|');
  const target=incrementPrimary(counts,key);
  if(target===key)incrementCountry(counts,key,trustedCountry(req.headers,geoSecret));
  pending.set(day,counts);
  if(!timer){timer=setTimeout(()=>{timer=null;void flush();},60000);timer.unref?.();}
  return json({accepted:true});
 }
 async function report(req){
  await auth.requireAdmin(req);
  const period=new URL(req.url).searchParams.get('period')||'7';if(!['7','30','all'].includes(period))fail(400,'Choose 7, 30 or all retained days.');
  if(!enabled)return json({enabled:false,updated:new Date(now()).toISOString(),reason:'Collection is disabled. Owner privacy review and ANALYTICS_ENABLED=true are required.',retentionDays:90});
  await flush();
  const start=new Date(now()-(period==='all'?89:Number(period)-1)*86400000).toISOString().slice(0,10);
  const rows=await db.prepare('SELECT day,data FROM analytics_days WHERE day>=? ORDER BY day').all(comparisonStart(start,period));
  const projects=await db.prepare('SELECT slug,data FROM projects WHERE published=1 AND deleted=0').all();const visible=new Map(projects.map(p=>[p.slug,JSON.parse(p.data)]));
  let views=0,projectViews=0,overflow=0;const trend=[],devices={},sources={},popular={};
  for(const row of rows.filter(r=>r.day>=start)){let total=0;for(const [key,count] of Object.entries(JSON.parse(row.data))){if(isGeoKey(key))continue;const [path,device,source]=key.split('|');if(path.startsWith('/projects/')&&!visible.has(path.slice(10)))continue;if(path==='other'){overflow+=count;continue;}total+=count;devices[device]=(devices[device]||0)+count;sources[source]=(sources[source]||0)+count;if(path.startsWith('/projects/')){projectViews+=count;popular[path.slice(10)]=(popular[path.slice(10)]||0)+count;}}views+=total;trend.push({day:row.day,views:total});}
  const growth=new URL(req.url).searchParams.get('growth')==='1'?growthReport(rows,visible,start,period):null;
  return json({enabled:true,...(growth?{growth}:{}),updated:new Date(now()).toISOString(),retentionDays:90,views,projectViews,overflow,trend,devices,sources,comparison:recordedComparison(rows,visible,start,period),visitors:null,sessions:null,countries:countryCounts(rows,visible,start,views,geoConfigured(geoSecret)),projects:Object.entries(popular).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([slug,views])=>({slug,title:visible.get(slug).title,thumbnail:visible.get(slug).images?.[0],views}))});
 }
 return {collect,report,flush,close(){clearTimeout(timer);}};
}
