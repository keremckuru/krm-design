import {translate} from './translations.js';
export function recordedModified(project){
 const date=project.updated||project.updatedAt;
 return typeof date==='string'&&Number.isFinite(Date.parse(date))?new Date(date).toISOString():undefined;
}
export function projectMetadata(project,locale='en'){
 if(!project||project.published!==true||project.deleted)return {title:'Project not found — KRM Design',robots:{index:false,follow:false}};
 const title=project.title+' — KRM Design',description=translate(project.description||'',locale).replace(/\s+/g,' ').trim().slice(0,160),url='/projects/'+project.slug;
 const image=project.images?.find(src=>/^\/(api\/media\/[a-f0-9-]+\.webp|images\/[a-zA-Z0-9_-]+\.(webp|png|jpg))$/.test(src));
 const images=image?[{url:image,alt:project.title}]:[{url:'/krmIconDarkMode.png',alt:'KRM Design'}];
 return {title,description,alternates:{canonical:url},openGraph:{title,description,url,images,type:'article'},twitter:{card:'summary_large_image',title,description,images:images.map(i=>i.url)}};
}
