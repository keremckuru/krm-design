import {kitCollectionOptions,publicKitCollection} from './kit-collections.js';
export const editableCollectionLimit=200,collectionProjectLimit=1000;
export const collectionAssetPath=/^\/(images\/[a-zA-Z0-9_-]+\.(webp|png|jpg)|api\/media\/[a-f0-9-]+\.webp)$/;
export function collectionRecord(id,kind='editorial',title=''){
 return {id,kind,title,description:'',enabled:false,featured:false,slugs:[],thumbnail:null,banner:null};
}
export function collectionRecords(settings,projects){
 const records=Array.isArray(settings.collections)?settings.collections.map(c=>({...c})):settings.exhibition?[
 {...collectionRecord('featured'),title:settings.exhibition.title,description:settings.exhibition.description||'',enabled:!!settings.exhibition.enabled,featured:true,slugs:settings.exhibition.slugs||[]}
 ]:[];
 const ids=new Set(records.map(c=>c.id));
 for(const group of kitCollectionOptions(projects)){
  if(ids.has(group.id)||settings.removeKitCollections?.includes(group.id))continue;
  records.push({...collectionRecord(group.id,'kit',group.title),enabled:true});
 }
 return records;
}
export function resolveCollectionRecords(records,projects){
 const eligible=projects.filter(p=>p.published===true&&!p.deleted&&p.images?.[0]),bySlug=new Map(eligible.map(p=>[p.slug,p]));
 const groups=new Map(kitCollectionOptions(eligible).map(g=>[g.id,g]));
 return records.flatMap(record=>{
  if(!record.enabled||!record.title?.trim())return [];
  let members=[];
  if(record.kind==='kit'){
   const group=groups.get(record.id);
   if(!group||group.members.some(p=>p.kitCollection.title!==group.title))return [];
   const kit=publicKitCollection(group.members[0],eligible);
   if(!kit)return [];
   const byMember=new Map(kit.members.map(p=>[p.slug,p]));
   members=[...new Set(record.slugs||[])].map(s=>byMember.get(s)).filter(Boolean);
   const selected=new Set(members.map(p=>p.slug));
   members.push(...kit.members.filter(p=>!selected.has(p.slug)));
  }else members=[...new Set(record.slugs||[])].map(s=>bySlug.get(s)).filter(Boolean);
  if(members.length<2)return [];
  return [{id:record.id,kind:record.kind,title:record.title,description:record.description||'',featured:!!record.featured,thumbnail:record.thumbnail||null,banner:record.banner||null,slugs:members.map(p=>p.slug)}];
 }).sort((a,b)=>Number(b.featured)-Number(a.featured));
}
export function collectionMediaSources(records=[]){return Array.isArray(records)?[...new Set(records.flatMap(c=>[c.thumbnail,c.banner]).filter(s=>typeof s==='string'&&collectionAssetPath.test(s)))]:[];}
