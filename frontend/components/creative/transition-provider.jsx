'use client';
import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {useMotionRunning} from '@/components/motion-preferences';
import {usePreferences} from '@/components/preferences';
import {thumbnail,delivered,extractPalette,resolvePalette} from './shared';
let LoadedLayer=null;
// Render the already imported module directly. Wrapping it in another lazy
// boundary can re-suspend and add a transition fallback delay after preparation.
const loadLayer=()=>import('./portal-layer').then(module=>(LoadedLayer=module.default)),Context=createContext(null),prepared=new Map();
function LoadingFeedback(){const {t}=usePreferences();return <div className="portal-loading-feedback" role="status" data-portal-feedback>{t('Next project')}…</div>;}
function restoreFocus(getElement,path){let attempts=0;const ready=()=>{if(location.pathname!==path)return;const element=getElement();if(!element||element.closest('[inert]')){if(attempts++<60)requestAnimationFrame(ready);return;}if(element.matches('h1,h2,main'))element.setAttribute('tabindex','-1');element.focus({preventScroll:true});};requestAnimationFrame(ready);}
export function ProjectTransitionProvider({children}){
 const router=useRouter(),pathname=usePathname(),running=useMotionRunning(),[pending,setPending]=useState(null),[Layer,setLayer]=useState(()=>LoadedLayer),active=useRef(null),sequence=useRef(0);
 const cancel=useCallback(()=>{const previous=active.current;active.current=null;setPending(null);if(!previous)return;previous.trigger?.removeAttribute('aria-busy');performance.mark('krm-portal-end');if(location.pathname===previous.href)restoreFocus(()=>document.querySelector(`[data-project-hero="${previous.project.slug}"]`)?.closest('main')?.querySelector('h1'),previous.href);else if(previous.trigger?.isConnected)restoreFocus(()=>previous.trigger,previous.from);},[]);
 const prepare=useCallback(project=>{if(!running||!project.images?.[0])return;const key=project.slug+'|'+project.images[0],previous=prepared.get(key);if(previous&&performance.now()-previous.time<120000)return;while(prepared.size>=2)prepared.delete(prepared.keys().next().value);const image=new Image(),entry={time:performance.now(),image};prepared.set(key,entry);loadLayer().then(component=>setLayer(()=>component)).catch(()=>prepared.delete(key));try{router.prefetch('/projects/'+project.slug);}catch{}extractPalette(project.images[0]);if(!navigator.connection?.saveData){image.src=innerWidth<768?thumbnail(project.images[0]):delivered(project.images[0]);entry.ready=image.decode().catch(()=>null);}},[running,router]);
 useEffect(()=>{if(pending)document.documentElement.dataset.projectTransition='on';else delete document.documentElement.dataset.projectTransition;return()=>{delete document.documentElement.dataset.projectTransition;};},[pending]);
 const start=useCallback((event,project)=>{
  if(!running||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const img=event.currentTarget.querySelector('img');if(!img?.complete||!img.naturalWidth||!project.images?.[0])return;
  const href='/projects/'+project.slug;if(href===pathname)return;
  event.preventDefault();if(active.current)return;
  const box=img.getBoundingClientRect(),scale=Math.min(box.width/img.naturalWidth,box.height/img.naturalHeight),width=img.naturalWidth*scale,height=img.naturalHeight*scale;
  for(const name of ['click','feedback','route-ready','image-ready','start','visual-complete','full','fallback','end'])performance.clearMarks('krm-portal-'+name);
  performance.mark('krm-portal-click');event.currentTarget.setAttribute('aria-busy','true');document.documentElement.dataset.projectTransition='on';
  const item={id:++sequence.current,project,href,from:pathname,source:img.currentSrc,started:performance.now(),rect:{left:box.left+(box.width-width)/2,top:box.top+(box.height-height)/2,width,height},trigger:event.currentTarget};active.current=item;setPending(item);prepare(project);
  // Navigation never waits on either a module download or full-size image decoding.
  try{router.push(href);}catch{cancel();location.assign(href);}
 },[running,pathname,router,prepare,cancel]);
 useEffect(()=>{const stop=()=>cancel(),escape=e=>{if(e.key==='Escape'&&active.current){e.preventDefault();cancel();}};window.addEventListener('keydown',escape);window.addEventListener('popstate',stop);window.addEventListener('resize',stop);return()=>{window.removeEventListener('keydown',escape);window.removeEventListener('popstate',stop);window.removeEventListener('resize',stop);};},[cancel]);
 useEffect(()=>{if(!running)cancel();},[running,cancel]);
 useEffect(()=>{if(pending&&pathname!==pending.from&&pathname!==pending.href)cancel();},[pathname,pending,cancel]);
 useEffect(()=>{if(!pending)return;const timer=setTimeout(()=>{if(active.current?.id===pending.id){if(!pending.result){pending.result='fallback';performance.mark('krm-portal-fallback');}cancel();}},Math.max(0,700-(performance.now()-pending.started)));return()=>clearTimeout(timer);},[pending,cancel]);
 return <Context.Provider value={{start,prepare}}>{children}{pending&&(Layer?<Layer key={pending.id} item={pending} arrived={pathname===pending.href} onCancel={cancel} onFinish={()=>{const path=pending.href;cancel();restoreFocus(()=>document.querySelector('main h1'),path);}}/>:<LoadingFeedback/>)}</Context.Provider>;
}
export function NextProjectLink({project,children,...props}){
 const context=useContext(Context),ref=useRef(null),[colors,setColors]=useState([]);const palette=resolvePalette(project.palette,colors);
 useEffect(()=>{const node=ref.current;if(!node||!context)return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){context.prepare(project);extractPalette(project.images?.[0]).then(value=>{setColors(value);});observer.disconnect();}},{rootMargin:'320px 0px'});observer.observe(node);return()=>observer.disconnect();},[context?.prepare,project.slug,project.images?.[0]]);
 return <a {...props} style={{...props.style,'--next-mat':palette.secondary,'--next-ink':palette.ink,'--next-primary':palette.primary}} ref={ref} href={'/projects/'+project.slug} onMouseEnter={()=>context?.prepare(project)} onFocus={()=>context?.prepare(project)} onClick={event=>context?.start(event,project)}>{children}</a>;
}
