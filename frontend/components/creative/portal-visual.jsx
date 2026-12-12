'use client';
import {useEffect,useRef,useState} from 'react';
import {usePreferences} from '@/components/preferences';
import {containRect} from '@/lib/creative';
import {extractPalette,resolvePalette} from './shared';
import './creative.css';
export default function PortalVisual({item,arrived,onCancel,onFinish}){
 const {t}=usePreferences(),image=useRef(null),mat=useRef(null),button=useRef(null),animation=useRef(null),arrival=useRef(arrived),[colors,setColors]=useState([]);arrival.current=arrived;
 const palette=resolvePalette(item.project.palette,colors);
 useEffect(()=>{let live=true;extractPalette(item.project.images[0]).then(value=>{if(live)setColors(value);});return()=>{live=false;};},[item.project]);
 useEffect(()=>{
  let live=true,frame;const timers=[],animations=[],mains=new Set();item.animating=true;item.visualStarted=performance.now();performance.mark('krm-portal-feedback');
  const isolate=()=>document.querySelectorAll('main').forEach(main=>{if(!main.inert){main.inert=true;mains.add(main);}});isolate();const scope=new MutationObserver(isolate);scope.observe(document.body,{childList:true,subtree:true});button.current?.focus({preventScroll:true});
  frame=requestAnimationFrame(()=>{if(!live||animation.current)return;if(!item.animationStarted){performance.mark('krm-portal-start');item.animationStarted=true;}const to=containRect({left:0,top:innerHeight*.18,width:innerWidth,height:innerHeight*.68},item.rect.width,item.rect.height),from=item.rect;const a=image.current.animate([{transform:'none'},{transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width})`}],{duration:500,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});animation.current=a;a.finished.then(()=>{if(live&&animation.current===a)performance.mark('krm-portal-visual-complete');}).catch(()=>{});});
  timers.push(setTimeout(()=>{
   if(!live)return;const hero=document.querySelector(`[data-project-hero="${item.project.slug}"] img`);
   item.result=arrival.current&&hero?'full':'fallback';performance.mark('krm-portal-'+item.result);
   animations.push(image.current.animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'}),mat.current.animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'}));
   timers.push(setTimeout(()=>{if(live)onFinish();},120));
  },500));
  return()=>{live=false;scope.disconnect();mains.forEach(main=>main.inert=false);cancelAnimationFrame(frame);timers.forEach(clearTimeout);animation.current?.cancel();animations.forEach(a=>a.cancel());};
 },[]);
 useEffect(()=>{
  if(!arrived)return;performance.mark('krm-portal-route-ready');let handled=false,titleAnimation;
  const handoff=()=>{
   const hero=document.querySelector(`[data-project-hero="${item.project.slug}"] img`);if(!hero||handled)return;handled=true;window.scrollTo({top:0,behavior:'instant'});
   const to=containRect(hero.getBoundingClientRect(),hero.naturalWidth||item.rect.width,hero.naturalHeight||item.rect.height),origin=item.rect,from=image.current?.getBoundingClientRect();
   const elapsedMovement=performance.now()-(item.visualStarted||item.started);if(from&&elapsedMovement<620){animation.current?.cancel();if(!item.animationStarted){performance.mark('krm-portal-start');item.animationStarted=true;}const a=image.current.animate([{transform:`translate(${from.left-origin.left}px,${from.top-origin.top}px) scale(${from.width/origin.width})`},{transform:`translate(${to.left-origin.left}px,${to.top-origin.top}px) scale(${to.width/origin.width})`}],{duration:Math.min(Math.max(100,500-elapsedMovement),620-elapsedMovement),easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});animation.current=a;a.finished.then(()=>{if(image.current&&animation.current===a)performance.mark('krm-portal-visual-complete');}).catch(()=>{});}
   // Late high-resolution delivery reveals within the destination, without
   // extending the portal or changing authorized image URLs/artwork pixels.
   const frame=hero.closest('.creative-project-frame');
   if(frame&&!hero.complete){frame.style.backgroundImage=`url(${JSON.stringify(item.source)})`;frame.style.backgroundSize='contain';frame.style.backgroundRepeat='no-repeat';frame.style.backgroundPosition='center';hero.style.opacity='0';}
   hero.decode().then(()=>{performance.mark('krm-portal-image-ready');hero.style.opacity='';if(frame?.style.backgroundImage)setTimeout(()=>{frame.style.backgroundImage='';},document.documentElement.dataset.motionPaused==='true'?0:180);}).catch(()=>{hero.style.opacity='';});
   const elapsed=performance.now()-(item.visualStarted||item.started);titleAnimation=document.querySelector('main h1')?.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{delay:Math.max(0,400-elapsed),duration:Math.max(0,620-Math.max(400,elapsed)),fill:'backwards'});
  };
  const observer=new MutationObserver(handoff);observer.observe(document.body,{childList:true,subtree:true});handoff();return()=>{observer.disconnect();titleAnimation?.cancel();};
 },[arrived]);
 return <div className="project-portal-layer" role="dialog" aria-modal="true" aria-label={t('Next project')} onKeyDown={event=>{if(event.key==='Tab'){event.preventDefault();button.current?.focus();}}} data-portal-active="true" style={{background:'transparent',color:palette.ink}}><div ref={mat} aria-hidden="true" style={{position:'absolute',inset:0,background:palette.secondary,borderLeft:`12px solid ${palette.primary}`}}/><img ref={image} src={item.source} alt={item.project.title} style={{position:'fixed',...item.rect,transformOrigin:'top left'}}/><button ref={button} type="button" style={{background:palette.secondary}} onClick={onCancel}>{t('Cancel transition')}</button><span role="status">{t('Next project')} / {item.project.title}</span></div>;
}
