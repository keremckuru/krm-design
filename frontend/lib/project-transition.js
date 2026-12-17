const slugPattern=/^[a-z0-9-]{1,100}$/;
export function projectTransitionName(slug){return typeof slug==='string'&&slugPattern.test(slug)?'krm-cover-'+slug:null;}
export function transitionProjectSlug(href,origin){
 try{const url=new URL(href,origin);if(url.origin!==origin||url.hash)return null;if(/^\/projects\/collections\/?$/.test(url.pathname))return null;return /^\/projects\/([a-z0-9-]{1,100})\/?$/.exec(url.pathname)?.[1]||null;}catch{return null;}
}
export function eligibleCoverNavigation({href,origin,slug,defaultPrevented=false,button=0,modified=false,target='',download=false}){
 return !defaultPrevented&&button===0&&!modified&&(!target||target==='_self')&&!download&&!!projectTransitionName(slug)&&transitionProjectSlug(href,origin)===slug;
}
