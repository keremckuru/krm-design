'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Artwork, Credit, Empty, useStageKeys, useDimensions } from './shared';
import {usePreferences} from '@/components/preferences';
import { containRect, wrap } from '@/lib/creative';
import {thumbScrollDelta} from '@/lib/mobile-gallery-touch';

export default function Darkroom({projects,initialIndex=0,onClose,onIndexChange}) {
  const {t}=usePreferences();
  const [index,setIndex]=useState(initialIndex),[open,setOpen]=useState(true),[view,setView]=useState({z:1,x:0,y:0}),[size,setSize]=useState({width:1000,height:680});
  const ref=useRef(null),viewport=useRef(null),pan=useRef(null),zoomLabel=useRef(null),reopen=useRef(null),thumbs=useRef([]),pointers=useRef(new Map()),gesture=useRef(null),lastTap=useRef(0),pointerType=useRef('mouse'),moved=useRef(false),live=useRef(view),p=projects[index];
  const dimensions=useDimensions(p?.images[0]);
  const fit=p?containRect({left:0,top:0,...size},dimensions.width,dimensions.height):{width:0,height:0};
  const apply=(value,commit=false)=>{
    const z=Math.max(1,Math.min(5,value.z)),mx=Math.max(0,(fit.width*z-size.width)/2),my=Math.max(0,(fit.height*z-size.height)/2);
    const next={z,x:Math.max(-mx,Math.min(mx,value.x)),y:Math.max(-my,Math.min(my,value.y))};live.current=next;
    if(pan.current)pan.current.style.transform=`translate3d(${next.x}px,${next.y}px,0) scale(${next.z})`;
    if(zoomLabel.current)zoomLabel.current.textContent=`${Math.round(z*100)}%`;
    if(commit)setView(next);
  };
  const select=useCallback(i=>{setIndex(i);setView({z:1,x:0,y:0});live.current={z:1,x:0,y:0};pointers.current.clear();gesture.current=null;},[]);
  const previous=useCallback(()=>select(wrap(index-1,projects.length)),[index,projects.length,select]),next=useCallback(()=>select(wrap(index+1,projects.length)),[index,projects.length,select]);
  useStageKeys(ref,previous,next,true,{horizontalOnly:true,ignoreControls:true});
  useEffect(()=>{onIndexChange?.(index);},[index,onIndexChange]);
  useEffect(()=>{if(open)ref.current?.focus({preventScroll:true});else reopen.current?.focus({preventScroll:true});},[open]);
  useEffect(()=>{if(!viewport.current)return;const ro=new ResizeObserver(([entry])=>{setSize({width:entry.contentRect.width,height:entry.contentRect.height});setView({z:1,x:0,y:0});live.current={z:1,x:0,y:0};});ro.observe(viewport.current);return()=>ro.disconnect();},[open,!!p]);
  useEffect(()=>{
    const thumbnail=thumbs.current[index],strip=thumbnail?.parentElement;
    if(!strip||!open)return;
    const delta=thumbScrollDelta(strip.getBoundingClientRect(),thumbnail.getBoundingClientRect());
    if(delta)strip.scrollBy({left:delta,behavior:'instant'});
  },[index,open]);
  if(!p)return <Empty/>;
  if(!open)return <div className="creative-empty"><h2>Image gallery</h2><button ref={reopen} onClick={()=>setOpen(true)}>{t('Reopen darkroom')}</button></div>;
  const zoomAt=(z,cx=0,cy=0,commit=true)=>{const v=live.current,ratio=z/v.z;apply({z,x:cx-(cx-v.x)*ratio,y:cy-(cy-v.y)*ratio},commit);};
  const startGesture=()=>{
    const points=[...pointers.current.values()],v={...live.current};
    if(points.length===2){const [a,b]=points;gesture.current={v,distance:Math.hypot(a.x-b.x,a.y-b.y),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};}
    else if(points.length===1)gesture.current={v,start:points[0]};
  };
  return <div className="creative-darkroom creative-darkroom-refined" ref={ref} tabIndex={0} role="region" aria-label={t('Darkroom image inspection')} onKeyDown={e=>{
    if(e.key==='Escape'){e.preventDefault();if(live.current.z>1)apply({z:1,x:0,y:0},true);else onClose?onClose():setOpen(false);}
    if(!e.target.closest('input,select')&&['+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0')apply({z:1,x:0,y:0},true);else zoomAt(Math.max(1,Math.min(5,live.current.z+(e.key==='-'?-.5:.5))));}
  }}>
    <header><span>{t('Image gallery')} / {String(index+1).padStart(2,'0')} / {projects.length}</span><span className="creative-darkroom-help">{t('Delivered image only')} · + − 0 · Esc</span><button onClick={()=>onClose?onClose():setOpen(false)}>{t('Close viewer')} ×</button></header>
    <div className="creative-darkroom-viewport" ref={viewport} onDoubleClick={e=>{if(pointerType.current==='touch')return;const r=viewport.current.getBoundingClientRect();zoomAt(live.current.z>1?1:2.5,e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);}} onPointerDown={e=>{
      pointerType.current=e.pointerType;e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();pointers.current.set(e.pointerId,{x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2});moved.current=false;startGesture();
    }} onPointerMove={e=>{
      if(!pointers.current.has(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect(),point={x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};pointers.current.set(e.pointerId,point);
      const g=gesture.current;if(!g)return;const points=[...pointers.current.values()];
      if(points.length===2&&g.distance){const [a,b]=points,z=Math.max(1,Math.min(5,g.v.z*Math.hypot(a.x-b.x,a.y-b.y)/g.distance)),ratio=z/g.v.z;apply({z,x:(a.x+b.x)/2-(g.cx-g.v.x)*ratio,y:(a.y+b.y)/2-(g.cy-g.v.y)*ratio});moved.current=true;}
      else if(g.start){const dx=point.x-g.start.x,dy=point.y-g.start.y;if(Math.hypot(dx,dy)>5)moved.current=true;apply({...g.v,x:g.v.x+dx,y:g.v.y+dy});}
    }} onPointerUp={e=>{
      pointers.current.delete(e.pointerId);
      if(e.pointerType==='touch'&&!moved.current&&!pointers.current.size){const now=performance.now();if(now-lastTap.current<300){zoomAt(live.current.z>1?1:2.5);lastTap.current=0;}else lastTap.current=now;}
      if(pointers.current.size)startGesture();else {gesture.current=null;apply(live.current,true);}
    }} onPointerCancel={e=>{pointers.current.delete(e.pointerId);gesture.current=null;apply(live.current,true);}}>
      <div className="creative-darkroom-pan" ref={pan} style={{width:fit.width,height:fit.height,transform:`translate3d(${view.x}px,${view.y}px,0) scale(${view.z})`}}><Artwork key={p.id} project={p} large={view.z>1} previewOnly loading="eager"/></div>
    </div>
    <div className="creative-darkroom-desk"><Credit project={p}/><div className="creative-controls"><button onClick={previous} disabled={projects.length<2} aria-label={t('Previous image')}>←</button><button aria-label={t('Zoom out')} onClick={()=>zoomAt(Math.max(1,live.current.z-.5))}>−</button><span ref={zoomLabel} aria-live="polite">{Math.round(view.z*100)}%</span><button aria-label={t('Zoom in')} onClick={()=>zoomAt(Math.min(5,live.current.z+.5))}>+</button><button onClick={()=>apply({z:1,x:0,y:0},true)}>{t('Fit image')}</button><button onClick={next} disabled={projects.length<2} aria-label={t('Next image')}>→</button></div></div>
    {view.z>1&&<div className="creative-pan-controls" aria-label={t('Pan image')}>{[['Pan left',60,0],['Pan up',0,60],['Pan down',0,-60],['Pan right',-60,0]].map(([label,x,y])=><button key={label} onClick={()=>apply({...live.current,x:live.current.x+x,y:live.current.y+y},true)}>{t(label)}</button>)}</div>}
    <div className="creative-darkroom-strip" aria-label={t('Photographic contact sheet')}>{projects.map((s,i)=><button ref={el=>thumbs.current[i]=el} key={s.id} aria-label={`${t('Inspect image')} ${i+1}: ${s.title}`} aria-pressed={index===i} onClick={()=>select(i)}><Artwork project={s} previewOnly/><span>{String(i+1).padStart(2,'0')}</span></button>)}</div>
  </div>;
}
