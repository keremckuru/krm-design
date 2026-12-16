export const projectReturnKey='krm-project-return-v1';
const lifetime=2*60*60*1000;
const projectPath=/^\/projects\/[a-z0-9-]+$/;
function internal(value,origin){
 if(typeof value!=='string'||!value||value.length>3000)return null;
 try{const url=new URL(value,origin);return url.origin===origin&&!url.username&&!url.password?url:null;}catch{return null;}
}
function source(value,origin){
 const url=internal(value,origin);if(!url)return null;
 if(url.pathname==='/projects')return {href:url.pathname+url.search,kind:'archive'};
 if(url.pathname==='/')return {href:'/',kind:'home'};
 if(url.pathname==='/world')return {href:'/world',kind:'world'};
 return null;
}
export function resolveProjectReturn({referrer,current,origin,saved,now=Date.now()}){
 const previous=internal(referrer,origin),destination=internal(current,origin);
 const fallback={href:'/projects',kind:'archive',direct:false};
 if(!destination||!projectPath.test(destination.pathname)||!previous)return fallback;
 const direct=source(referrer,origin);if(direct)return {...direct,direct:true};
 if(!projectPath.test(previous.pathname)||!saved||saved.target!==previous.pathname||!Number.isFinite(saved.at)||saved.at>now||now-saved.at>lifetime)return fallback;
 const inherited=source(saved.href,origin);return inherited?{...inherited,direct:false}:fallback;
}
export function canReturnThroughHistory({href,referrer,origin,previousEntry,direct}){
 if(!direct)return false;
 const intended=internal(href,origin),previous=internal(previousEntry,origin),refer=internal(referrer,origin);
 return !!(intended&&previous&&refer&&intended.pathname===previous.pathname&&intended.search===previous.search&&previous.pathname===refer.pathname&&previous.search===refer.search);
}
