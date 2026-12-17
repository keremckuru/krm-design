import {validHex,readableInk} from './creative.js';
const safe=(hex,fallback)=>typeof hex==='string'&&validHex(hex)?hex.toUpperCase():fallback;
function mix(a,b,weight){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*weight+parseInt(b.slice(i,i+2),16)*(1-weight)).toString(16).padStart(2,'0')).join('').toUpperCase();}
export function renderPresentation(palette={},theme='light'){
 const primary=safe(palette?.primary,'#252923'),secondary=safe(palette?.secondary,'#EEECE5'),dark=theme==='dark';
 // Two restrained, independently tinted ends, with a neutral product stage
 // in between. Dark mode has its own graphite art direction, not a dimmed light stage.
 const pale=readableInk(primary)==='#000000';
 const neutral=dark?(pale?'#242C36':'#394550'):(pale?'#D8E0E7':'#F4F2EF');
 const mat=mix(secondary,neutral,.045);
 const stagePrimary=mix(primary,neutral,dark?(pale?.16:.22):.15);
 const stageSecondary=mix(secondary,neutral,dark?.23:.25);
 const edge=mix(primary,dark?'#242629':'#F2F1EE',.045);
 return {primary,secondary,mat,stagePrimary,stageSecondary,edge,ink:readableInk(mat),edgeInk:readableInk(edge),accentInk:readableInk(primary)};
}
