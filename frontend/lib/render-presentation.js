import {validHex,readableInk} from './creative.js';
const safe=(hex,fallback)=>typeof hex==='string'&&validHex(hex)?hex.toUpperCase():fallback;
function mix(a,b,weight){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*weight+parseInt(b.slice(i,i+2),16)*(1-weight)).toString(16).padStart(2,'0')).join('').toUpperCase();}
export function renderPresentation(palette={},theme='light'){
 const primary=safe(palette?.primary,'#252923'),secondary=safe(palette?.secondary,'#EEECE5'),dark=theme==='dark';
 const neutral=dark?'#20211F':'#F6F5F1';
 const mat=mix(secondary,neutral,dark?.12:.18),edge=mix(primary,neutral,dark?.20:.08);
 return {primary,secondary,mat,edge,ink:readableInk(mat),edgeInk:readableInk(edge),accentInk:readableInk(primary)};
}
