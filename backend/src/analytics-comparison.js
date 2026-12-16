// Same UTC-day windows; sparse rows are not proof of complete coverage.
import {isGeoKey} from './analytics-country.js';
export function comparisonStart(start,period){
 if(!['7','30'].includes(period))return start;
 return new Date(Date.parse(start+'T00:00:00Z')-Number(period)*86400000).toISOString().slice(0,10);
}
export function recordedComparison(rows,visible,start,period){
 if(!['7','30'].includes(period))return null;
 const from=comparisonStart(start,period),to=new Date(Date.parse(start+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 const previous=rows.filter(r=>r.day>=from&&r.day<=to);
 if(!previous.length)return {from,to,recordedDays:0,views:null,projectViews:null};
 let views=0,projectViews=0;
 for(const row of previous)for(const [key,count] of Object.entries(JSON.parse(row.data))){
  if(isGeoKey(key))continue;
  const [path]=key.split('|');if(path==='other'||(path.startsWith('/projects/')&&!visible.has(path.slice(10))))continue;
  views+=count;if(path.startsWith('/projects/'))projectViews+=count;
 }
 return {from,to,recordedDays:previous.length,views,projectViews};
}
