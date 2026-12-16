import {renderViewEntries} from '../../frontend/lib/render-views.js';
// Pure shared validation, also bundled by the editor; no server/runtime imports.
export function instagramPostUrl(value){
  if(typeof value!=='string'||value.length>500)return null;
  try{const u=new URL(value.trim());if(u.protocol!=='https:'||!['instagram.com','www.instagram.com'].includes(u.hostname)||u.username||u.password||u.port||!/^\/(p|reel|share)\/[A-Za-z0-9_-]{1,100}\/?$/.test(u.pathname))return null;return 'https://www.instagram.com'+u.pathname.replace(/\/?$/,'/');}catch{return null;}
}
export function projectImageSources(project){return [...(project.images||[]),...(project.contentBlocks||[]).flatMap(block=>block.images.map(image=>image.src)),...renderViewEntries(project).map(item=>item.src)];}
