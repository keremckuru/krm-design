import {validHex,readableInk} from './creative.js';
const safe=(hex,fallback)=>typeof hex==='string'&&validHex(hex)?hex.toUpperCase():fallback;
function mix(a,b,weight){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*weight+parseInt(b.slice(i,i+2),16)*(1-weight)).toString(16).padStart(2,'0')).join('').toUpperCase();}
export function renderPresentation(palette={},theme='light'){
 const primary=safe(palette?.primary,'#252923'),secondary=safe(palette?.secondary,'#EEECE5'),dark=theme==='dark';
 // Independent matte studio surface: a pale garment needs a slightly deeper
 // background, while a dark garment benefits from a luminous neutral. Only a
 // restrained secondary tint touches the stage; the surrounding dock stays calm.
 const pale=readableInk(primary)==='#000000';
 const neutral=pale?(dark?'#B8C0C9':'#D2D9E0'):(dark?'#DCDCD9':'#F1F0EC');
 const mat=mix(secondary,neutral,pale?.23:.12),edge=mix(primary,dark?'#242629':'#F2F1EE',.045);
 return {primary,secondary,mat,edge,ink:readableInk(mat),edgeInk:readableInk(edge),accentInk:readableInk(primary)};
}
