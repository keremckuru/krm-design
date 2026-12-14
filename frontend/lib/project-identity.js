import {validHex,readableInk} from './creative.js';
export function projectIdentity(palette={}) {
 const colors=['primary','secondary'].flatMap(role=>typeof palette?.[role]==='string'&&validHex(palette[role])?[{role,hex:palette[role].toUpperCase()}]:[]);
 const accent=colors.find(c=>c.role==='secondary')||colors[0];
 return {colors,accent:accent?.hex||null,ink:accent?readableInk(accent.hex):null};
}
// Preserve category order and all non-inspiration content. Contiguous inspiration
// runs become editorial groups without moving intervening content categories.
export function editorialGroups(blocks=[]) {
 const groups=[];
 blocks.forEach((block,index)=>{
  const inspiration=block.category==='Inspiration',last=groups.at(-1);
  if(inspiration&&last?.inspiration)last.entries.push({block,index});
  else groups.push({inspiration,entries:[{block,index}]});
 });
 return groups;
}
