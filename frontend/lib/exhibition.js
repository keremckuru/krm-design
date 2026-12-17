import {kitCollectionOptions,validKitCollection} from './kit-collections.js';
export const EXHIBITION_MIN=4,EXHIBITION_MAX=6;
export function resolveExhibition(config,projects){
 if(!config?.enabled||typeof config.title!=='string'||!config.title.trim()||!Array.isArray(config.slugs))return null;
 const bySlug=new Map(projects.filter(p=>p.published===true&&!p.deleted&&p.images?.[0]).map(p=>[p.slug,p]));
 const works=[...new Set(config.slugs)].slice(0,EXHIBITION_MAX).map(slug=>bySlug.get(slug)).filter(Boolean);
 if(works.length<EXHIBITION_MIN)return null;
 return {title:config.title,description:config.description||'',projects:works};
}
export function exploreSelection(projects,page,savedSlug,pageSize=20){
 const start=(Math.max(1,page)-1)*pageSize,items=projects.slice(start,start+pageSize);
 return {start,items,selected:items.find(p=>p.slug===savedSlug)||items[0]||null};
}

export function exhibitionChoices(projects,locale='en'){
 const collator=new Intl.Collator(locale,{numeric:true,sensitivity:'base'});
 const eligible=projects.filter(p=>p.published===true&&!p.deleted&&p.images?.[0]).sort((a,b)=>collator.compare(a.title||a.slug,b.title||b.slug)||collator.compare(a.slug,b.slug));
 const groups=kitCollectionOptions(projects).map(g=>({...g,members:eligible.filter(p=>p.kitCollection?.id===g.id&&p.kitCollection?.title===g.title&&validKitCollection(p.kitCollection))})).sort((a,b)=>collator.compare(a.title,b.title)||collator.compare(a.id,b.id));
 return {eligible,groups};
}
