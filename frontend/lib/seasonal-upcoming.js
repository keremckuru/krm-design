import {seasonalEdition,seasonalModes} from './seasonal-edition.js';
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'});
export function upcomingEditions(now=new Date(),config={},limit=6){
 const parts=Object.fromEntries(dayFormat.formatToParts(now).map(p=>[p.type,p.value]));
 const start=Date.UTC(+parts.year,+parts.month-1,+parts.day,12),day=86400000;
 const ranges=[];let previous='';
 for(let i=0;i<=400;i++){
  const date=new Date(start+i*day),iso=date.toISOString().slice(0,10);
  const id=seasonalEdition(date,'auto',config.disabled||[],config.dates||{});
  if(id&&id===previous)ranges[ranges.length-1].end=iso;
  else if(id){if(ranges.length>=limit)break;ranges.push({id,start:iso,end:iso,active:i===0});}
  previous=id;
 }
 return ranges;
}
export function ownerPreviewEdition(value,authenticated,pathname,mode){return authenticated&&pathname==='/'&&mode!=='off'&&value!=='off'&&seasonalModes.includes(value)?value:'';}
