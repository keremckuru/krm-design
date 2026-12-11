'use client';
import {useEffect,useRef,useState} from 'react';
import {usePreferences} from '@/components/preferences';
import {containRect} from '@/lib/creative';
import {extractPalette,resolvePalette} from './shared';
import './creative.css';
export default function PortalLayer({item,arrived,onCancel,onFinish}){
 const {t,theme}=usePreferences(),image=useRef(null),mat=useRef(null),closeButton=useRef(null),animations=useRef([]),finished=useRef(false),[colors,setColors]=useState([]);
 const palette=resolvePalette(item.project.palette,colors);
 useEffect(()=>{
  let live=true;performance.mark('krm-portal-feedback');
  const mains=new Set();const isolate=()=>document.querySelectorAll('main').forEach(main=>{if(!main.inert){main.inert=true;mains.add(main);}});isolate();const scope=new MutationObserver(isolate);scope.observe(document.body,{subtree:true,childList:true});closeButton.current?.focus({preventScroll:true});
  extractPalette(item.project.images[0]).then(value=>{if(live)setColors(value);});
  const escape=e=>{if(e.key==='Escape'){e.preventDefault();onCancel();if(location.pathname===item.from)item.trigger?.focus({preventScroll:true});}};window.addEventListener('keydown',escape);
  return()=>{live=false;scope.disconnect();mains.forEach(main=>main.inert=false);window.removeEventListener('keydown',escape);animations.current.forEach(a=>a.cancel());};
 },[]);
 useEffect(()=>{
  if(!arrived)return;performance.mark('krm-portal-route-ready');let live=true,frame=0;
  const handoff=async()=>{
   const hero=document.querySelector(`[data-project-hero="${item.project.slug}"] img`);if(!hero?.complete||!hero.naturalWidth||finished.current)return;
   finished.current=true;try{await hero.decode();}catch{onCancel();return;}if(!live)return;performance.mark('krm-portal-image-ready');if(performance.now()-item.started>280){onCancel();return;}item.animating=true;
   window.scrollTo({top:0,behavior:'instant'});
   frame=requestAnimationFrame(()=>{if(!live||!image.current)return;const to=containRect(hero.getBoundingClientRect(),hero.naturalWidth,hero.naturalHeight),from=item.rect;
    const a=image.current.animate([{transform:'none'},{transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width})`}],{duration:400,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});animations.current.push(a);
    if(mat.current)animations.current.push(mat.current.animate([{opacity:1},{opacity:0}],{delay:200,duration:200,easing:'ease-out',fill:'forwards'}));
    const title=document.querySelector('main h1');if(title)animations.current.push(title.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{delay:200,duration:200,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}));
    a.finished.then(()=>{if(live)onFinish();}).catch(()=>{});
   });
  };
  const observer=new MutationObserver(handoff);observer.observe(document.body,{childList:true,subtree:true});document.addEventListener('load',handoff,true);handoff();
  return()=>{live=false;observer.disconnect();document.removeEventListener('load',handoff,true);cancelAnimationFrame(frame);};
 },[arrived]);
 const bg=theme==='dark'?palette.primary:palette.secondary,ink=theme==='dark'?palette.accentInk:palette.ink;
 return <div className="project-portal-layer" role="dialog" aria-modal="true" aria-label={t('Next project')} onKeyDown={event=>{if(event.key==='Tab'){event.preventDefault();closeButton.current?.focus();}}} data-portal-active="true" style={{background:'transparent',color:ink}}><div ref={mat} aria-hidden="true" style={{position:'absolute',inset:0,background:bg}}/><img ref={image} src={item.source} alt={item.project.title} style={{position:'fixed',...item.rect,transformOrigin:'top left'}}/><button ref={closeButton} type="button" style={{background:bg}} onClick={onCancel}>{t('Cancel transition')}</button><span role="status">{t('Next project')} / {item.project.title}</span></div>;
}
