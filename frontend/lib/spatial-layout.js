// Shared placement for home project covers and project gallery images.
export const SPATIAL_AUTOPLAY_MS = 3500;
export const PROJECT_SPATIAL_AUTOPLAY_MS = 2000;
export const SPATIAL_SPRING = {type:'spring',stiffness:300,damping:30};
export function spatialIndex(index,count){return count>0?((index%count)+count)%count:0;}
export function spatialCards(index,count,{mobile=false,keyForIndex=i=>i}={}){
 if(!Number.isInteger(count)||count<1)return [];
 const seen=new Set(),cards=[];
 for(const offset of mobile?[0,-1,1]:[0,-1,1,-2,2]){
  const i=spatialIndex(index+offset,count),key=keyForIndex(i);
  if(seen.has(key))continue;
  seen.add(key);
  const distance=Math.abs(offset),center=distance===0;
  cards.push({index:i,key,offset,center,pose:{x:`${center?0:Math.sign(offset)*(mobile?29:distance===1?65:120)}%`,scale:center?1:mobile?.87:distance===1?.9:.8,rotate:mobile?Math.sign(offset)*6:0,opacity:center?1:mobile?.35:1,filter:`brightness(${center||mobile?1:distance===1?.6:.3})`,zIndex:10-distance}});
 }
 return cards;
}
