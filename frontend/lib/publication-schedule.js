// Shared, deterministic publication contract. This module does not activate scheduling.
export const validPublicationTime = value => {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))return false;
  const time=Date.parse(value);
  return Number.isFinite(time)&&new Date(time).toISOString()===value;
};
export function publicationState({published=false,deleted=false,scheduledAt=null}={},now=new Date()){
  if(deleted)return 'trashed';
  if(published)return 'published';
  if(!validPublicationTime(scheduledAt))return 'draft';
  const instant=now instanceof Date?now.getTime():Number(now);
  return Number.isFinite(instant)&&Date.parse(scheduledAt)<=instant?'due':'scheduled';
}
export function isEffectivelyPublished(project,now=new Date()){
  return publicationState(project,now)==='published';
}
// Explicit Türkiye time input; never interpret it using a browser's local timezone.
// Istanbul is UTC+03:00 for the supported future scheduling horizon.
export function istanbulPublicationTime(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return null;
  const time=Date.parse(value+':00.000+03:00');
  if(!Number.isFinite(time))return null;
  const normalized=new Date(time+3*3600000).toISOString().slice(0,16);
  return normalized===value?new Date(time).toISOString():null;
}
export function publicationCalendarEntries(projects){
  return projects.filter(p=>!p.deleted&&!p.published&&validPublicationTime(p.scheduledAt))
    .map(p=>({slug:p.slug,title:p.title,scheduledAt:p.scheduledAt}))
    .sort((a,b)=>a.scheduledAt.localeCompare(b.scheduledAt)||a.slug.localeCompare(b.slug));
}

// Monday-first month cells, using UTC arithmetic for local calendar dates.
export function publicationMonthGrid(month){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return [];
 const first=new Date(month+'-01T00:00:00Z');
 if(!Number.isFinite(first.getTime()))return [];
 const offset=(first.getUTCDay()+6)%7;
 const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1,0);
 const total=Math.ceil((offset+last.getUTCDate())/7)*7;
 return Array.from({length:total},(_,i)=>{
  const date=new Date(first);date.setUTCDate(1-offset+i);
  const day=date.toISOString().slice(0,10);
  return {day,number:date.getUTCDate(),inMonth:day.slice(0,7)===month};
 });
}
