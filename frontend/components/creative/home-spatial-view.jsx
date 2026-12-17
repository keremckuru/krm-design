'use client';
import {useState,useEffect,useRef} from 'react';
import Link from '../site-link';
import {usePreferences,T} from '../preferences';
import {useAutonomousMotion} from '../motion-preferences';
import {useProjectInteraction} from '../use-project-interaction';
import {useGalleryVisibility} from '@/lib/gallery-loading';
import {swipeAxis,swipeDirection} from '@/lib/gallery-navigation';
import {spatialIndex,SPATIAL_AUTOPLAY_MS} from '@/lib/spatial-layout';
import {Artwork} from './shared';
import {SpatialStage} from './spatial-stage';

export function HomeSpatialView({projects,mobile=false}){
 const {t,locale}=usePreferences(),{ref,active}=useGalleryVisibility(mobile?'(max-width: 767px)':'(min-width: 768px)');
 const running=useAutonomousMotion(ref),interaction=useProjectInteraction(),[index,setIndex]=useState(0);
 const stage=useRef(null),gesture=useRef(null),pointers=useRef(new Set()),suppressClick=useRef(0);
 const count=projects.length,current=spatialIndex(index,count),project=projects[current];
 const move=direction=>{interaction.pauseFor();setIndex(i=>spatialIndex(i+direction,count));};
 useEffect(()=>{
  if(mobile||!active||!running||count<2)return;
  const timer=setInterval(()=>{if(interaction.canAdvance())setIndex(i=>spatialIndex(i+1,count));},SPATIAL_AUTOPLAY_MS);
  return()=>clearInterval(timer);
 },[mobile,active,running,count]);
 const reset=()=>stage.current?.style.removeProperty('--krm-spatial-drag');
 const finish=(event,cancelled=false)=>{
  pointers.current.delete(event.pointerId);
  const g=gesture.current;if(!g||g.id!==event.pointerId)return;
  gesture.current=null;reset();
  if(g.axis==='x'){
   suppressClick.current=performance.now()+500;
   const direction=cancelled?0:swipeDirection(event.clientX-g.x,performance.now()-g.time,stage.current?.clientWidth||0);
   if(direction)move(direction);
  }
 };
 const gestureHandlers=mobile?{
  onPointerDown:e=>{if(e.pointerType==='mouse'||count<2)return;pointers.current.add(e.pointerId);if(pointers.current.size>1){gesture.current=null;suppressClick.current=performance.now()+500;reset();return;}gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),axis:null};},
  onPointerMove:e=>{const g=gesture.current;if(!g||g.id!==e.pointerId||pointers.current.size!==1||!stage.current)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.axis)g.axis=swipeAxis(dx,dy);if(g.axis==='x'){if(!stage.current.hasPointerCapture(e.pointerId))stage.current.setPointerCapture(e.pointerId);const limit=stage.current.clientWidth*.4;stage.current.style.setProperty('--krm-spatial-drag',`${Math.max(-limit,Math.min(limit,dx))}px`);}else if(g.axis==='y')suppressClick.current=performance.now()+500;},
  onPointerUp:e=>finish(e),onPointerCancel:e=>finish(e,true),onLostPointerCapture:e=>{if(e.target===e.currentTarget)finish(e,true);},onClickCapture:e=>{if(performance.now()<suppressClick.current){e.preventDefault();e.stopPropagation();}}
 }:{};
 if(!project)return null;
 const previousLabel=t('Previous project'),nextLabel=t('Next project');
 return <div ref={ref} className="krm-home-spatial" role="region" tabIndex={0} aria-label={t('Project gallery')} {...interaction.handlers} onKeyDown={e=>{if(e.defaultPrevented||e.target!==e.currentTarget||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}}}>
  <SpatialStage index={current} count={count} keyForIndex={i=>projects[i].slug} renderArtwork={(i,center)=><Artwork project={projects[i]} large={center} previewOnly={!center} loading={center?'eager':'lazy'}/>} renderCurrentAction={i=><Link className="krm-spatial-action" href={'/projects/'+projects[i].slug} aria-label={projects[i].title} onClick={e=>{if(performance.now()<suppressClick.current)e.preventDefault();}}/>} onNavigate={move} running={running} mobile={mobile} active={active} stageRef={stage} gestureHandlers={gestureHandlers} previousLabel={previousLabel} nextLabel={nextLabel}/>
  {count>1&&<div className="krm-spatial-toolbar"><button type="button" onClick={()=>move(-1)} aria-label={previousLabel}>←</button><span aria-live="polite" aria-atomic="true">{(current+1).toLocaleString(locale)} / {count.toLocaleString(locale)}</span><button type="button" onClick={()=>move(1)} aria-label={nextLabel}>→</button></div>}
  <div className="home-gallery-caption"><p className="eyebrow">{project.year} / <T>{project.country}</T></p><h3>{project.title}</h3><Link href={'/projects/'+project.slug} className="header-cta"><T>{'Explore Project ↗'}</T></Link></div>
 </div>;
}
