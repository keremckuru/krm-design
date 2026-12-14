export const archiveReturnKey='krm-archive-return';
export function safeRead(storage,key,fallback=null) {try{return JSON.parse(storage.getItem(key))??fallback;}catch{return fallback;}}
export function safeWrite(storage,key,value) {try{storage.setItem(key,JSON.stringify(value));}catch{}}
export function validArchiveReturn(value) {
 if(!value||typeof value.url!=='string'||!/^\/projects(?:\?[^#]*)?$/.test(value.url)||value.url.length>3000)return null;
 return {url:value.url,y:Number.isFinite(value.y)?Math.max(0,value.y):0};
}
