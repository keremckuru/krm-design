import {readableInk} from './creative.js';
export const colors=['#0F4C81','#FF6F61','#5F4B8B','#88B04B','#F7CAC9','#91A8D0','#939597','#F5DF4D','#6667AB','#BE3455','#FFBE98'];
export function dayColor(date=new Date()){return colors[Math.floor((date.getTime()+10800000)/86400000)%colors.length];}
export function dayColorStyles(paper=dayColor()){const ink=readableInk(paper);return {'--paper':paper,'--ink':ink,'--line':ink,'--muted':ink,'--surface':paper,'--logo-filter':ink==='#000000'?'brightness(0)':'brightness(0) invert(1)','--acid':ink,'--acid-contrast':paper};}
