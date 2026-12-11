'use client';
import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import dynamic from 'next/dynamic';
import {useMotionRunning} from '@/components/motion-preferences';
const Context=createContext(null),Layer=dynamic(()=>import('./portal-layer'),{ssr:false});
function restoreFocus(getElement,path){let attempts=0;const ready=()=>{if(location.pathname!==path)return;const element=getElement();if(!element||element.closest('[inert]')){if(attempts++<60)requestAnimationFrame(ready);return;}if(element.matches('h1,h2,main'))element.setAttribute('tabindex','-1');element.focus({preventScroll:true});};requestAnimationFrame(ready);}
export function ProjectTransitionProvider({children}){
 const router=useRouter(),pathname=usePathname(),running=useMotionRunning(),[pending,setPending]=useState(null),active=useRef(null),sequence=useRef(0);
 const cancel=useCallback(()=>{const previous=active.current;active.current=null;setPending(null);if(!previous)return;if(location.pathname===previous.href)restoreFocus(()=>document.querySelector(`[data-project-hero="${previous.project.slug}"]`)?.closest('main')?.querySelector('h1'),previous.href);else if(previous.trigger?.isConnected)restoreFocus(()=>previous.trigger,previous.from);},[]);
 useEffect(()=>{if(pending)document.documentElement.dataset.projectTransition='on';else delete document.documentElement.dataset.projectTransition;return()=>{delete document.documentElement.dataset.projectTransition;};},[pending]);
 const start=useCallback((event,project)=>{
  if(!running||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const img=event.currentTarget.querySelector('img');if(!img?.complete||!img.naturalWidth||!project.images?.[0])return;
  const href='/projects/'+project.slug;if(href===pathname)return;
  event.preventDefault();if(active.current)return;
  const box=img.getBoundingClientRect(),scale=Math.min(box.width/img.naturalWidth,box.height/img.naturalHeight),width=img.naturalWidth*scale,height=img.naturalHeight*scale;
  const item={id:++sequence.current,project,href,from:pathname,source:img.currentSrc,rect:{left:box.left+(box.width-width)/2,top:box.top+(box.height-height)/2,width,height},trigger:event.currentTarget};active.current=item;setPending(item);
  try{router.prefetch(href);}catch{}
 },[running,pathname,router]);
 useEffect(()=>{const stop=()=>cancel();window.addEventListener('popstate',stop);window.addEventListener('resize',stop);return()=>{window.removeEventListener('popstate',stop);window.removeEventListener('resize',stop);};},[cancel]);
 useEffect(()=>{if(!running)cancel();},[running,cancel]);
 useEffect(()=>{if(pending&&pathname!==pending.from&&pathname!==pending.href)cancel();},[pathname,pending,cancel]);
 const navigate=useCallback(item=>{if(active.current?.id!==item.id)return;try{router.push(item.href);}catch{cancel();location.assign(item.href);}},[router,cancel]);
 return <Context.Provider value={start}>{children}{pending&&<Layer key={pending.id} item={pending} arrived={pathname===pending.href} onNavigate={()=>navigate(pending)} onCancel={cancel} onFinish={()=>{const path=pending.href;cancel();restoreFocus(()=>document.querySelector('main h1'),path);}}/>}</Context.Provider>;
}
export function NextProjectLink({project,children,...props}){
 const start=useContext(Context);
 return <a {...props} href={'/projects/'+project.slug} onClick={event=>start?.(event,project)}>{children}</a>;
}
