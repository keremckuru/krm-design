import {projectBrands} from './brand-identity.js';
import {countryIdentifier} from './country-localization.js';

const regions={Antarctica:'AQ','French Southern and Antarctic Lands':'TF','The Bahamas':'BS',Bermuda:'BM',
  'Ivory Coast':'CI','Democratic Republic of the Congo':'CD','Republic of the Congo':'CG',
  'Falkland Islands':'FK','Guinea Bissau':'GW',Greenland:'GL','French Guiana':'GF',Macedonia:'MK',
  'New Caledonia':'NC','Puerto Rico':'PR','Western Sahara':'EH','Republic of Serbia':'RS',Swaziland:'SZ',
  'East Timor':'TL','United Republic of Tanzania':'TZ','West Bank':'PS'};
export function mapFeature(feature){
  const name=feature.properties.name;
  const code=countryIdentifier(name)?.toUpperCase()||regions[name];
  const polys=feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.coordinates;
  const path=polys.flatMap(poly=>poly.map(ring=>'M'+ring.map(([lon,lat])=>
    ((lon+180)*2).toFixed(1)+','+((90-lat)*2).toFixed(1)).join('L')+'Z')).join('');
  return {code,path,name};
}
export function leadStats(rows,start,end){
  const valid=rows.filter(r=>r.folder!=='trash'&&r.created.slice(0,10)>=start&&r.created.slice(0,10)<=end);
  const website=valid.filter(r=>!r.manual);
  return {inquiries:website.length,won:website.filter(r=>['in_progress','completed'].includes(r.status)).length};
}
export function socialDefaults(project){
  const team=project.team||'';
  const title=project.title.replace(/^.+?\s+[-–—]\s+/,'');
  const story=(project.description||'').trim().split(/\n\s*\n/)[0].slice(0,1000);
  const order=[...new Set(project.images||[])].slice(0,20);
  return {slug:project.slug,revision:0,state:project.instagramUrl?'posted':'draft',date:'',
    title,emoji:'',caption:story.toLowerCase(),tags:tagSets(project)[0],music:['','',''],
    location:project.country||team,order,destination:'project',placement:'story',post:project.instagramUrl||'',taps:null};
}
export function tagSets(project){
  const words=[project.team,...projectBrands(project)].map(s=>(s||'').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase()).filter(Boolean);
  const tag=words.map(w=>'#'+w).join(' ');
  return [(tag+' #kitdesign #footballshirt #krmdesign').trim(),'#footballkit #teamwear #footballclub #kitdesigner #krmdesign','#sportswear #artdirection #jerseydesign #krmdesign'];
}
export function formattedPost(project,plan){
  const heading=[project.team,...projectBrands(project)].filter(Boolean).join(' x ').toLowerCase();
  const name=[plan.title.trim().toLowerCase(),plan.emoji.trim()].filter(Boolean).join(' ');
  return [heading+'\nproject: '+name,plan.caption.trim(),plan.tags.trim()].filter(Boolean).join('\n\n');
}
export function shareLink(plan,origin){
  const path=plan.destination==='project'?'/projects/'+plan.slug:'/'+plan.destination;
  const url=new URL(path,origin);
  url.searchParams.set('utm_source','instagram');
  url.searchParams.set('utm_medium',plan.placement);
  url.searchParams.set('utm_campaign',plan.slug);
  return url.href;
}
export function reorder(list,index,step){
  const next=[...list],target=index+step;
  if(target<0||target>=list.length||index<0||index>=list.length)return list;
  next.splice(target,0,next.splice(index,1)[0]);return next;
}
