import {canAcquire} from './acquisition.js';
import {brandKey,brandOptions,matchesBrand,resolveBrandFilter,shareBrand,projectBrands} from './brand-identity.js';
import {compareDesignDates,designSort} from './design-date.js';
export function sortLabels(values,locale='en',label=value=>value) {
 const collator=new Intl.Collator(locale,{sensitivity:'base',numeric:true});
 return [...values].sort((a,b)=>collator.compare(label(a),label(b))||String(a).localeCompare(String(b)));
}
export const publicProjects = projects => projects.filter(p=>p.published===true&&!p.deleted);
export function discoveryMetadata(p) {
 return {categories:[...new Set([p.category,p.kind,...(p.contentBlocks||[]).map(b=>b.category)].filter(Boolean))],
   text:(p.contentBlocks||[]).map(b=>b.heading||'').join(' ')};
}
export function portfolioOptions(projects) {
 return {country:[...new Set(projects.map(p=>p.country).filter(Boolean))],team:[...new Set(projects.map(p=>p.team).filter(Boolean))],brand:brandOptions(publicProjects(projects)),category:[...new Set(projects.flatMap(p=>(p.discovery||discoveryMetadata(p)).categories))]};
}
export const portfolioDefaults={availability:'',q:'',kind:'All',country:'All countries',team:'',brand:'',category:'',sort:'default',page:1,view:'grid'};
export function readPortfolioState(params,projects) {
 const get=key=>params instanceof URLSearchParams?params.get(key):typeof params?.[key]==='string'?params[key]:null;
 const options=portfolioOptions(projects),state={...portfolioDefaults};
 if(get('availability')==='available')state.availability='available';
 state.q=(get('q')||'').slice(0,300);
 for(const key of ['country','team','category'])if(options[key].includes(get(key)))state[key]=get(key);
 state.brand=resolveBrandFilter(publicProjects(projects),get('brand'));
 if(['All','Club','National'].includes(get('kind')))state.kind=get('kind');
 if(['default','newest','oldest','design-newest','design-oldest','a-z','z-a','country'].includes(get('sort')))state.sort=get('sort');
 if(get('view')==='explore')state.view='explore';
 if(/^\d{1,7}$/.test(get('page')||''))state.page=Math.max(1,Number(get('page')));
 return state;
}
export function portfolioQuery(state) {
 const params=new URLSearchParams();
 for(const [key,value] of Object.entries(portfolioDefaults))if(state[key]!==undefined&&state[key]!==value)params.set(key,String(state[key]));
 return params.toString();
}
export function filterPortfolio(projects,state,locale='en',translate=value=>value) {
 const q=state.q.trim().toLocaleLowerCase(locale),collator=new Intl.Collator(locale,{sensitivity:'base',numeric:true});
 const rows=publicProjects(projects).filter(p=>{
   if(state.availability==='available'&&!canAcquire(p))return false;
   const metadata=p.discovery||discoveryMetadata(p);
   return (state.kind==='All'||p.kind===state.kind)&&(state.country==='All countries'||p.country===state.country)&&(!state.team||p.team===state.team)&&(!state.brand||matchesBrand(p,state.brand))&&(!state.category||metadata.categories.includes(state.category))&&
    (!q||[p.title,p.team,p.country,translate(p.country||''),p.brand,...projectBrands(p),p.kind,p.category,...metadata.categories.map(translate),metadata.text].filter(Boolean).join(' ').toLocaleLowerCase(locale).includes(q));
 });
 if(designSort(state.sort))rows.sort((a,b)=>compareDesignDates(a.designDate,b.designDate,state.sort==='design-newest'?-1:1));
 if(['newest','oldest'].includes(state.sort))rows.sort((a,b)=>{
   const x=Date.parse(a.createdAt),y=Date.parse(b.createdAt);
   if(!Number.isFinite(x)||!Number.isFinite(y))return Number.isFinite(x)?-1:Number.isFinite(y)?1:a.slug.localeCompare(b.slug);
   return (state.sort==='newest'?y-x:x-y)||a.slug.localeCompare(b.slug);
 });
 if(['a-z','z-a'].includes(state.sort))rows.sort((a,b)=>(state.sort==='a-z'?1:-1)*collator.compare(a.title,b.title)||a.slug.localeCompare(b.slug));
 if(state.sort==='country')rows.sort((a,b)=>collator.compare(translate(a.country),translate(b.country))||a.slug.localeCompare(b.slug));
 return rows;
}
export function relatedProjects(current,projects,limit=4) {
 const same=(a,b)=>!!a&&!!b&&a.trim().toLocaleLowerCase()===b.trim().toLocaleLowerCase();
 const categories=(current.discovery||discoveryMetadata(current)).categories;
 return [...new Map(publicProjects(projects).filter(p=>p.slug!==current.slug).map(p=>[p.slug,p])).values()].map(p=>({p,score:
   (same(current.team,p.team)?100:0)+(same(current.country,p.country)?30:0)+(shareBrand(current,p)?15:0)+
   ((p.discovery||discoveryMetadata(p)).categories.some(c=>categories.includes(c))?3:0)})).filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.p.slug.localeCompare(b.p.slug)).slice(0,limit).map(item=>item.p);
}
export function recentSlugs(previous,current) {
 const valid=Array.isArray(previous)?previous.filter(s=>typeof s==='string'&&/^[a-z0-9-]{1,100}$/.test(s)):[];
 return [...new Set([current,...valid])].slice(0,6);
}
export function chooseRandomProject(projects,{current='',recent=[],random=Math.random}={}) {
 const all=publicProjects(projects),others=all.filter(p=>p.slug!==current);
 if(!others.length)return current?null:all[0]||null;
 const preferred=others.filter(p=>p.homepage!==false||p.featured),base=preferred.length?preferred:others;
 const fresh=base.filter(p=>!recent.includes(p.slug)),pool=fresh.length?fresh:base;
 return pool[Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)))];
}


export function facetedPortfolioOptions(projects,state,locale='en',translate=value=>value) {
 const result={};

 for(const key of ['country','team','brand','category','kind']){
  const candidates=filterPortfolio(
   projects,
   {...state,[key]:portfolioDefaults[key],sort:'default'},
   locale,translate
  );

  const values=key==='kind'
   ? ['All',...new Set(candidates.map(p=>p.kind).filter(Boolean))]
   : portfolioOptions(candidates)[key];

  result[key]=[...new Set([
   ...(key==='brand' && state.brand ? values.filter(value=>brandKey(value)!==brandKey(state.brand)) : values),
   ...(state[key]!==portfolioDefaults[key]?[state[key]]:[])
  ])];
 }

 return result;
}
