import {validHex,readableInk} from './creative.js';
const safe=(hex,fallback)=>typeof hex==='string'&&validHex(hex)?hex.toUpperCase():fallback;
export function renderPresentation(palette={},theme='light'){
 const primary=safe(palette?.primary,'#252923'),secondary=safe(palette?.secondary,'#EEECE5'),dark=theme==='dark';
 // Neutral studio surfaces stay identical for every project in each theme.
 const mat=dark?'#2B2B2B':'#E9E9E9',edge=dark?'#222222':'#F2F2F2';
 return {primary,secondary,mat,edge,ink:readableInk(mat),edgeInk:readableInk(edge),accentInk:readableInk(primary)};
}
