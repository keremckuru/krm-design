'use client';
import dynamic from 'next/dynamic';
import {useEffect,useRef,useState} from 'react';
import {usePreferences} from '@/components/preferences';
import {useAutonomousMotion} from '@/components/motion-preferences';
import {Artwork,Empty,delivered,thumbnail,extractPalette,resolvePalette} from './shared';
import {readableInk,validHex,wrap} from '@/lib/creative';
import './creative.css';
const Viewer=dynamic(()=>import('./darkroom-dialog'),{ssr:false});
const Desktop=dynamic(()=>import('@/components/desktop-gallery').then(m=>m.DesktopGallery));
const Stack=dynamic(()=>import('@/components/stack-gallery').then(m=>m.StackGallery));
// Production comparison measured a 90ms first-filter gap on desktop. Keep the
// decoded crossfade default; the isolated lab retains the liquid comparison.
let liquidAllowed=false;
export default function ProjectGallery({project}){
 const {t,theme}=usePreferences(),ref=useRef(null),running=useAutonomousMotion(ref),[index,setIndex]=useState(0),[incoming,setIncoming]=useState(null),[busy,setBusy]=useState(false),[inspect,setInspect]=useState(null),[mode,setMode]=useState('gallery'),[colors,setColors]=useState([]),[filterOn,setFilterOn]=useState(false),[error,setError]=useState('');
 const layer=useRef(null),warp=useRef(null),animation=useRef(null),frame=useRef(0),alive=useRef(true),generation=useRef(0),runningRef=useRef(running);runningRef.current=running;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;cancelAnimationFrame(frame.current);animation.current?.cancel();};},[]);
 useEffect(()=>{let active=true;extractPalette(project.images?.[0]).then(value=>{if(active)setColors(value);});return()=>{active=false;};},[project.images?.[0]]);
 useEffect(()=>{if(!running){animation.current?.cancel();cancelAnimationFrame(frame.current);setFilterOn(false);setBusy(false);if(incoming!==null){setIndex(incoming);setIncoming(null);}}},[running]);
 useEffect(()=>{
  if(incoming===null)return;const token=generation.current;let live=true,currentAnimation;
  const prepare=async()=>{
   const target=layer.current;if(!target){setIncoming(null);setBusy(false);return;}
   try{await target.querySelector('img')?.decode();}catch{if(live&&alive.current&&token===generation.current){setIncoming(null);setFilterOn(false);setBusy(false);setError('Image unavailable');}return;}
   if(!live||!alive.current||token!==generation.current)return;
   if(!runningRef.current){setIndex(incoming);setIncoming(null);setBusy(false);return;}
   setFilterOn(liquidAllowed&&typeof SVGFETurbulenceElement!=='undefined');const start=performance.now();let last=start;
   currentAnimation=target.animate([{opacity:0},{opacity:1}],{duration:560,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'});animation.current=currentAnimation;
   const tick=now=>{if(!live||!alive.current)return;if(now-last>32){liquidAllowed=false;setFilterOn(false);}last=now;const progress=Math.min(1,(now-start)/560);warp.current?.setAttribute('scale',String(liquidAllowed?Math.sin(progress*Math.PI)**2*3:0));if(progress<1&&liquidAllowed)frame.current=requestAnimationFrame(tick);};if(liquidAllowed)frame.current=requestAnimationFrame(tick);
   currentAnimation.finished.catch(()=>{}).finally(()=>{if(!live||!alive.current||token!==generation.current)return;cancelAnimationFrame(frame.current);warp.current?.setAttribute('scale','0');setFilterOn(false);setIndex(incoming);setIncoming(null);setBusy(false);});
  };prepare();return()=>{live=false;cancelAnimationFrame(frame.current);currentAnimation?.cancel();};
 },[incoming]);
 if(!project.images?.length)return <div ref={ref} data-project-hero={project.slug}><Empty/></div>;
 const palette=resolvePalette(project.palette,colors),bg=theme==='dark'?((colors.length||validHex(project.palette?.primary||''))?palette.primary:'#171817'):palette.secondary;
 const move=async direction=>{
  if(busy)return;const token=++generation.current,next=wrap(index+direction,project.images.length);if(next===index)return;setBusy(true);setError('');
  const image=new Image();image.src=window.innerWidth<768?thumbnail(project.images[next]):delivered(project.images[next]);try{await image.decode();}catch{if(alive.current&&token===generation.current){setBusy(false);setError('Image unavailable');}return;}
  if(!alive.current||token!==generation.current)return;
  if(!runningRef.current){setIndex(next);setBusy(false);return;}
  // Start only after React has committed the incoming layer, including warm-cache decodes.
  setIncoming(next);
 };
 return <section className="creative-project creative-surface" ref={ref} data-project-hero={project.slug} style={{'--project-mat':bg,'--project-ink':readableInk(bg)}}>
 <div className="creative-mode-bar" role="group" aria-label={t('Image gallery')}><button aria-pressed={mode==='gallery'} onClick={()=>setMode('gallery')}>{t('Image gallery')}</button><button aria-pressed={mode==='spatial'} onClick={()=>setMode('spatial')}>{t('Spatial')}</button></div>
 {mode==='spatial'?<><div className="desktop-only-gallery"><Desktop images={project.images} title={project.title}/></div><div className="mobile-only-gallery"><Stack images={project.images} title={project.title}/></div><button className="creative-inspect" onClick={e=>setInspect({index,trigger:e.currentTarget})}>{t('Inspect image')} ↗</button></>:<>
 <div className="creative-project-frame" data-liquid={filterOn?'on':'off'} style={{filter:filterOn?'url(#project-liquid-'+project.slug+')':undefined}}><button className="creative-project-image" aria-label={t('Inspect image')+' '+(index+1)} onClick={e=>setInspect({index,trigger:e.currentTarget})}><Artwork key={project.images[index]} project={project} index={index} large/></button>{incoming!==null&&<div className="creative-project-incoming" ref={layer}><Artwork project={project} index={incoming} large/></div>}</div>
 <svg className="creative-filter-def" width="0" height="0" aria-hidden="true"><filter id={'project-liquid-'+project.slug} x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".004 .008" numOctaves="2" seed="8"/><feDisplacementMap ref={warp} in="SourceGraphic" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
 <div className="creative-controls"><button aria-label={t('Previous image')} onClick={()=>move(-1)} disabled={busy||project.images.length<2}>←</button><span aria-live="polite">{index+1} / {project.images.length}</span><button className="creative-inspect" onClick={e=>setInspect({index,trigger:e.currentTarget})}>{t('Inspect image')} ↗</button><button aria-label={t('Next image')} onClick={()=>move(1)} disabled={busy||project.images.length<2}>→</button></div></>}
 {inspect&&<Viewer project={project} initialIndex={inspect.index} trigger={inspect.trigger} onClose={()=>setInspect(null)}/>}
 {error&&<p role="status">{t(error)}</p>}
 </section>;
}
