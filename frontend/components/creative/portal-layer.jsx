'use client';
import {useEffect,useRef,useState} from 'react';
import {usePreferences} from '@/components/preferences';
import {containRect} from '@/lib/creative';
import {delivered,thumbnail,extractPalette,resolvePalette} from './shared';
import './creative.css';
export default function PortalLayer({item,arrived,onNavigate,onCancel,onFinish}){
 const {t,theme}=usePreferences(),image=useRef(null),mat=useRef(null),closeButton=useRef(null),animations=useRef([]),finished=useRef(false),[colors,setColors]=useState([]),[src,setSrc]=useState(item.source),[navigated,setNavigated]=useState(false);
 const palette=resolvePalette(item.project.palette,colors);
 useEffect(()=>{
  let live=true;const next=new Image(),timer=setTimeout(()=>{if(!live)return;finished.current=true;onCancel();if(location.pathname!==item.href)location.assign(item.href);},10000);
  const mains=new Set();const isolate=()=>document.querySelectorAll('main').forEach(main=>{if(!main.inert){main.inert=true;mains.add(main);}});isolate();const scope=new MutationObserver(isolate);scope.observe(document.body,{subtree:true,childList:true});closeButton.current?.focus({preventScroll:true});
  extractPalette(item.project.images[0]).then(value=>{if(live)setColors(value);});
  const navigate=()=>{if(!live)return;setNavigated(true);onNavigate();};
  next.onload=async()=>{try{await next.decode();}catch{if(live){onCancel();location.assign(item.href);}return;}if(live){setSrc(next.src);navigate();}};next.onerror=()=>{if(live){onCancel();location.assign(item.href);}};next.src=window.innerWidth<768?thumbnail(item.project.images[0]):delivered(item.project.images[0]);
  const escape=e=>{if(e.key==='Escape'){e.preventDefault();onCancel();if(location.pathname===item.from)item.trigger?.focus({preventScroll:true});}};window.addEventListener('keydown',escape);
  return()=>{live=false;clearTimeout(timer);scope.disconnect();mains.forEach(main=>main.inert=false);next.onload=next.onerror=null;window.removeEventListener('keydown',escape);animations.current.forEach(a=>a.cancel());};
 },[]);
 useEffect(()=>{
  if(!arrived||!navigated)return;let live=true,frame=0;
  const handoff=async()=>{
   const hero=document.querySelector(`[data-project-hero="${item.project.slug}"] img`);if(!hero?.complete||!hero.naturalWidth||finished.current)return;
   finished.current=true;try{await hero.decode();}catch{onCancel();return;}if(!live)return;
   window.scrollTo({top:0,behavior:'instant'});
   frame=requestAnimationFrame(()=>{if(!live||!image.current)return;const to=containRect(hero.getBoundingClientRect(),hero.naturalWidth,hero.naturalHeight),from=item.rect;
    const a=image.current.animate([{transform:'none'},{transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width})`}],{duration:780,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});animations.current.push(a);
    if(mat.current)animations.current.push(mat.current.animate([{opacity:1},{opacity:0}],{delay:460,duration:320,easing:'ease-out',fill:'forwards'}));
    const title=document.querySelector('main h1');if(title)animations.current.push(title.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{delay:460,duration:320,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}));
    a.finished.then(()=>{if(live)onFinish();}).catch(()=>{});
   });
  };
  const observer=new MutationObserver(handoff);observer.observe(document.body,{childList:true,subtree:true});document.addEventListener('load',handoff,true);handoff();
  return()=>{live=false;observer.disconnect();document.removeEventListener('load',handoff,true);cancelAnimationFrame(frame);};
 },[arrived,navigated]);
 const bg=theme==='dark'?palette.primary:palette.secondary,ink=theme==='dark'?palette.accentInk:palette.ink;
 return <div className="project-portal-layer" role="dialog" aria-modal="true" aria-label={t('Next project')} onKeyDown={event=>{if(event.key==='Tab'){event.preventDefault();closeButton.current?.focus();}}} data-portal-active="true" style={{background:'transparent',color:ink}}><div ref={mat} aria-hidden="true" style={{position:'absolute',inset:0,background:bg}}/><img ref={image} src={src} alt={item.project.title} style={{position:'fixed',...item.rect,transformOrigin:'top left'}}/><button ref={closeButton} type="button" style={{background:bg}} onClick={onCancel}>{t('Cancel transition')}</button><span role="status">{t('Next project')} / {item.project.title}</span></div>;
}
