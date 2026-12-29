import {z} from 'zod';
import {designYear} from '../../../frontend/lib/design-date.js';
import {projectBrands} from '../../../frontend/lib/brand-identity.js';

const input=z.object({revision:z.number().int().nonnegative(),publish:z.boolean(),
  picks:z.array(z.string().min(1).max(200)).max(5).refine(a=>new Set(a).size===a.length)}).strict();

async function ranking(db,year,eligible){
  const days=await db.prepare('SELECT day,data FROM analytics_days WHERE day>=? AND day<=? ORDER BY day').all(year+'-01-01',year+'-12-31');
  const counts=new Map();
  for(const row of days){
    for(const [key,n] of Object.entries(JSON.parse(row.data))){
      const path=key.split('|')[0],slug=path.slice(10);
      if(path.startsWith('/projects/')&&eligible.has(slug)&&n>0)counts.set(slug,(counts.get(slug)||0)+n);
    }
  }
  if(!counts.size)return null;
  return {from:days[0].day,to:days.at(-1).day,slugs:[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)).slice(0,5)};
}

export async function annual(req,year,admin,{db,auth,json,fail,parseBody}){
  if(admin)await auth.requireAdmin(req);
  const write=admin&&req.method==='POST';
  if(!write&&req.method!=='GET')fail(405,'Not allowed');
  const body=write?input.parse(await parseBody(req)):null;
  const key='annual:'+year;
  return db.transaction(async()=>{
    const stored=await db.prepare('SELECT value FROM meta WHERE key=?').get(key);
    const state=stored?JSON.parse(stored.value):{revision:0,picks:[],published:false};
    if(!admin&&!state.published)fail(404,'Unavailable');
    const rows=await db.prepare("SELECT slug,data FROM projects WHERE published=1 AND deleted=0 AND substr(json_extract(data,'$.designDate'),1,4)=? ORDER BY position,slug").all(year);
    const projects=[];
    for(const row of rows){
      const p=JSON.parse(row.data);
      if(designYear(p.designDate)!==year)continue;
      projects.push({slug:row.slug,title:p.title,image:p.images?.[0],date:p.designDate,team:p.team,country:p.country,
        count:p.designCount,brands:projectBrands(p),colors:[p.palette?.primary,p.palette?.secondary,...(p.palette?.additional||[])].filter(Boolean)});
    }
    if(!admin&&!projects.length)fail(404,'Unavailable');
    const eligible=new Set(projects.map(p=>p.slug));
    let live=state;
    if(write){
      if(body.revision!==state.revision||body.publish&&(!projects.length||body.picks.some(s=>!eligible.has(s))))fail(409,'Refresh annual');
      live={revision:state.revision+1,published:body.publish,picks:body.picks.filter(s=>eligible.has(s)),
        popular:body.publish?await ranking(db,year,eligible):null};
      await db.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(live));
    }
    const popular=admin&&!write?await ranking(db,year,eligible):live.popular;
    return json({year,projects,picks:live.picks.filter(s=>eligible.has(s)),
      popular:popular?{...popular,slugs:popular.slugs.filter(s=>eligible.has(s))}:null,
      ...(admin?{published:live.published,revision:live.revision}:{})});
  });
}
