import {isGeoKey} from './analytics-country.js';
import {projectBrandIdentity,brandKey} from '../../frontend/lib/brand-identity.js';

// Derive admin-only breakdowns from retained aggregates. No new client events.
export function growthReport(rows,visible,start,period){
  const brands=new Map(),teams=new Map(),projects=new Map();
  const pages={home:0,portfolio:0,info:0,contact:0},social={instagram:0,linkedin:0};
  const labels=new Map([['/','home'],['/projects','portfolio'],['/info','info'],['/contact','contact']]);
  let days=0,priorDays=0;
  function add(group,name,count){
    if(!name?.trim())return;
    const key=brandKey(name),entry=group.get(key)||{name,views:0};
    entry.views+=count;group.set(key,entry);
  }
  for(const row of rows){
    const current=row.day>=start;
    if(current)days++;else priorDays++;
    for(const [key,count] of Object.entries(JSON.parse(row.data))){
      if(isGeoKey(key)||!Number.isSafeInteger(count)||count<=0)continue;
      const [path,,source]=key.split('|');
      if(current&&labels.has(path))pages[labels.get(path)]+=count;
      if(current&&path==='/contact'&&Object.hasOwn(social,source))social[source]+=count;
      if(!path.startsWith('/projects/'))continue;
      const slug=path.slice(10),p=visible.get(slug);
      if(!p)continue;
      const entry=projects.get(slug)||{slug,title:p.title,views:0,before:0};
      if(current){
        entry.views+=count;
        add(teams,p.team,count);add(brands,projectBrandIdentity(p).primary,count);
      }else entry.before+=count;
      projects.set(slug,entry);
    }
  }
  const rank=map=>[...map.values()].sort((a,b)=>b.views-a.views||a.name.localeCompare(b.name)).slice(0,10);
  const trending=period==='all'||!priorDays||!days?[]:[...projects.values()].filter(p=>p.views>p.before)
    .sort((a,b)=>(b.views-b.before)-(a.views-a.before)||b.views-a.views).slice(0,10);
  return {start,days,priorDays,pages,social,teams:rank(teams),brands:rank(brands),trending};
}
