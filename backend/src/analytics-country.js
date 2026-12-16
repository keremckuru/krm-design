import {timingSafeEqual} from 'node:crypto';
import {countryIso} from '../../frontend/lib/country-data.js';

// ISO 3166-1 country-level only, no addresses or finer location.
const codes=new Set([...Object.values(countryIso).filter(s=>/^[a-z]{2}$/.test(s)).map(s=>s.toUpperCase()),
 'AI','AQ','AS','AW','AX','BL','BM','BQ','BV','CC','CK','CW','CX','EH','FK','FO','GF','GG','GI','GL','GP','GS','GU','HK','HM','IM','IO','JE','KY','MF','MO','MP','MQ','MS','NC','NF','NU','PF','PM','PN','PR','RE','SH','SJ','SX','TC','TF','TK','UM','VG','VI','WF','YT']);
export const countryCode=value=>typeof value==='string'&&codes.has(value)?value:null;
export const geoPrefix='@geo|';
export const isGeoKey=key=>key.startsWith(geoPrefix);
export const geoConfigured=secret=>typeof secret==='string'&&/^[a-f0-9]{64}$/i.test(secret);
export function trustedCountry(headers,secret){
 if(!geoConfigured(secret))return null;
 const proof=headers?.get('x-krm-analytics-key')||'';
 if(!geoConfigured(proof)||!timingSafeEqual(Buffer.from(secret,'hex'),Buffer.from(proof,'hex')))return null;
 return countryCode(headers.get('x-krm-analytics-country'));
}
const overflow='other|unknown|other';
const countKeys=(data,geo)=>Object.keys(data).filter(k=>isGeoKey(k)===geo).length;
export function incrementPrimary(data,key,count=1){
 const target=Object.hasOwn(data,key)||countKeys(data,false)<512?key:overflow;
 data[target]=(data[target]||0)+count;
 return target;
}
export function incrementCountry(data,key,code,count=1){
 if(!countryCode(code)||key===overflow||!Object.hasOwn(data,key))return;
 const target=geoPrefix+key+'|'+code;
 if(Object.hasOwn(data,target)||countKeys(data,true)<1024)data[target]=(data[target]||0)+count;
}
export function mergeAnalyticsCounts(data,counts){
 // Keep existing primary cardinality limit independent of geography. Country
 // attribution is retained only when the matching primary bucket is admitted.
 const admitted=new Set();
 for(const [key,count] of Object.entries(counts)){
  if(isGeoKey(key))continue;
  if(incrementPrimary(data,key,count)===key&&key!==overflow)admitted.add(key);
 }
 for(const [key,count] of Object.entries(counts)){
  if(!isGeoKey(key))continue;
  const base=key.slice(geoPrefix.length,key.lastIndexOf('|')),code=key.slice(key.lastIndexOf('|')+1);
  if(admitted.has(base))incrementCountry(data,base,code,count);
 }
}
export function countryCounts(rows,visible,start,totalViews,configured){
 const values={};
 for(const row of rows){
  if(row.day<start)continue;
  const data=JSON.parse(row.data);
  for(const [key,count] of Object.entries(data)){
   if(!isGeoKey(key))continue;
   const base=key.slice(geoPrefix.length,key.lastIndexOf('|')),code=key.slice(key.lastIndexOf('|')+1);
   const path=base.split('|')[0];
   if(!countryCode(code)||!Number.isSafeInteger(count)||count<=0||!Number.isSafeInteger(data[base])||count>data[base]||path==='other'||(path.startsWith('/projects/')&&!visible.has(path.slice(10))))continue;
   values[code]=(values[code]||0)+count;
  }
 }
 const known=Object.values(values).reduce((a,b)=>a+b,0);
 // Invalid/inconsistent historical aggregate is not presented as a measurement.
 if(known>totalViews)return {configured,known:0,unknown:totalViews,values:{}};
 if(!configured&&!known)return null;
 return {configured,known,unknown:totalViews-known,values};
}
