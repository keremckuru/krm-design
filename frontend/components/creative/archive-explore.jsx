'use client';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useAutonomousMotion,useMotionRunning} from '@/components/motion-preferences';
import {usePreferences} from '@/components/preferences';
import {Artwork,Credit,Empty,useStageKeys} from './shared';
import {safeRead,safeWrite} from '@/lib/portfolio-session';
import {wrap} from '@/lib/creative';
import './creative.css';
export default function ArchiveExplore({projects,onExit,initialPage=1,onPage}){
 const {t}=usePreferences(),ref=useRef(null),root=useRef(null),running=useMotionRunning(),active=useAutonomousMotion(ref),[center,setCenter]=useState(0),[page,setPage]=useState(initialPage-1),nodes=useRef([]),position=useRef(0),move=useRef(()=>{}),drag=useRef(0),n=projects.length;
 useEffect(()=>setPage(initialPage-1),[initialPage]);
 const changePage=value=>{setPage(value);onPage?.(value+1);};
 useLayoutEffect(()=>{const key='krm-explore:'+location.pathname+location.search;try{const saved=safeRead(sessionStorage,key);if(saved&&Number.isFinite(saved.fraction)){const step=ref.current?.clientWidth<700?500:330;position.current=saved.fraction*step;setCenter(Math.floor(saved.fraction));}}catch{}
  const save=()=>{try{const step=ref.current?.clientWidth<700?500:330;safeWrite(sessionStorage,key,{fraction:position.current/step});}catch{}};
  const click=e=>{if(e.target.closest('a[href^="/projects/"]'))save();};window.addEventListener('pagehide',save);ref.current?.addEventListener('click',click,true);const el=ref.current;
  return()=>{window.removeEventListener('pagehide',save);el?.removeEventListener('click',click,true);};
 },[]);
 const previous=useCallback(()=>move.current(-330),[]),next=useCallback(()=>move.current(330),[]);useStageKeys(ref,previous,next,running&&n>=5);
 const virtual=n>12,items=virtual?Array.from({length:10},(_,i)=>{const ordinal=center+i-4;return {project:projects[wrap(ordinal,n)],ordinal};}):projects.map((project,ordinal)=>({project,ordinal}));
 useLayoutEffect(()=>{nodes.current=[...ref.current?.querySelectorAll('[data-ordinal]')||[]];if(!running||n<5)nodes.current.forEach(node=>{node.inert=false;node.style.visibility='';node.style.transform='';delete node.dataset.visible;});},[center,n,running,page]);
 useEffect(()=>{ref.current?.focus({preventScroll:true});},[]);
 useLayoutEffect(()=>{const header=root.current?.closest('main')?.querySelector('.site-header');if(!header)return;const update=height=>root.current?.style.setProperty('--creative-header-offset',`${height}px`);update(header.getBoundingClientRect().height);const observer=new ResizeObserver(([entry])=>update(entry.borderBoxSize?.[0]?.blockSize||header.getBoundingClientRect().height));observer.observe(header);return()=>observer.disconnect();},[]);
 useEffect(()=>{
  if(!running||!active||n<5)return;
  const el=ref.current;let step=el.clientWidth<700?500:330,height=el.clientHeight,current=position.current,target=current,frame=0,lastTime=0,was=0,lastY=null;
  const cycle=()=>virtual?n*step:(n-1)*step+(n%2?Math.max(560,step):step);
  const paint=()=>{for(const node of nodes.current){const ordinal=Number(node.dataset.ordinal),y=virtual?ordinal*step-current:wrap(ordinal*step-current+580,cycle())-580,visible=y>-550&&y<height+100;if(visible)node.style.transform=`translate3d(0,${y}px,0)`;if(node.dataset.visible!==String(visible)){node.dataset.visible=String(visible);node.style.visibility=visible?'visible':'hidden';node.inert=!visible;}}};
  const observer=new ResizeObserver(()=>{height=el.clientHeight;const nextStep=el.clientWidth<700?500:330;if(nextStep!==step){current=current/step*nextStep;target=target/step*nextStep;step=nextStep;}paint();});observer.observe(el);
  const tick=now=>{const dt=lastTime?Math.min(50,now-lastTime):16.67;lastTime=now;current+=(target-current)*(1-Math.exp(-dt/85));position.current=current;
   const nextCenter=Math.floor(current/step);if(virtual&&nextCenter!==was){was=nextCenter;setCenter(nextCenter);}paint();
   if(Math.abs(target-current)>.1)frame=requestAnimationFrame(tick);else{frame=0;lastTime=0;}
  };
  const add=delta=>{target+=Math.max(-600,Math.min(600,delta));if(!frame)frame=requestAnimationFrame(tick);};move.current=add;
  const wheel=e=>{if(e.ctrlKey||!el.contains(document.activeElement))return;e.preventDefault();add(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?height:1));};
  const freeze=()=>{target=current;cancelAnimationFrame(frame);frame=0;lastTime=0;};
  const down=e=>{freeze();drag.current=0;if(e.pointerType!=='mouse'){el.focus({preventScroll:true});lastY=e.clientY;}},pointer=e=>{if(lastY!==null){drag.current+=Math.abs(lastY-e.clientY);add(lastY-e.clientY);lastY=e.clientY;}},up=()=>lastY=null;
  el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('pointerdown',down);el.addEventListener('pointerenter',freeze);el.addEventListener('focusin',freeze);el.addEventListener('pointermove',pointer);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('pointerleave',up);paint();
  return()=>{cancelAnimationFrame(frame);observer.disconnect();move.current=()=>{};for(const [name,fn] of [['pointerenter',freeze],['focusin',freeze],['wheel',wheel],['pointerdown',down],['pointermove',pointer],['pointerup',up],['pointercancel',up],['pointerleave',up]])el.removeEventListener(name,fn);};
 },[running,active,n,virtual]);
 if(!n)return <Empty/>;
 return <div ref={root} className="creative-explore creative-surface" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();onExit();}}}><div className="creative-exit-bar"><button onClick={onExit}>{t('Exit explore')} · Esc</button><span>{n} / {t('The archive')}</span><a href="#site-footer" onClick={onExit}>{t('Page footer')} ↓</a></div>
 <div ref={ref} className={running&&n>=5?'creative-film':'creative-finite'} tabIndex={0} role="region" aria-label={t('Explore')}>
 {(running&&n>=5?items:projects.slice(page*20,page*20+20).map((project,ordinal)=>({project,ordinal}))).map(({project:p,ordinal})=><a className={'creative-film-item creative-film-slot-'+wrap(ordinal,4)} data-ordinal={ordinal} key={p.slug} href={'/projects/'+p.slug} aria-label={t('View project')+' — '+p.title} onClick={e=>{if(drag.current>8){e.preventDefault();drag.current=0;}}}><Artwork project={p} previewOnly loading="lazy"/><Credit project={p}/></a>)}
 </div>{running&&n>=5&&<div className="creative-controls"><button aria-label={t('Previous image')} onClick={previous}>↑</button><span>{t('Explore')}</span><button aria-label={t('Next image')} onClick={next}>↓</button></div>}
 {(!running||n<5)&&n>20&&<div className="creative-controls"><button aria-label={t('Previous page')} disabled={!page} onClick={()=>changePage(page-1)}>←</button><span>{page+1} / {Math.ceil(n/20)}</span><button aria-label={t('Next page')} disabled={(page+1)*20>=n} onClick={()=>changePage(page+1)}>→</button></div>}
 </div>;
}
