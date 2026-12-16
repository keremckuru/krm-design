'use client';
import {useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import {usePreferences} from './preferences';
import {useMotionRunning} from './motion-preferences';
import {publicMediaThumbnailUrl} from '@/lib/media';
const Physics=dynamic(()=>import('./heavy-physics-canvas'),{ssr:false});
export default function SecretEffects({id,catalog,onReady,onClose}){
 const {t}=usePreferences(),running=useMotionRunning(),[project]=useState(()=>catalog[Math.floor(Math.random()*catalog.length)]),[measurements,setMeasurements]=useState([]),ref=useRef(null),closeButton=useRef(null);
 useEffect(()=>{
  closeButton.current?.focus({preventScroll:true});if(!['krm','player'].includes(id))onReady();let timer,frame; if(id==='player'){const check=()=>{const node=ref.current,r=node?.getBoundingClientRect();if(r&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(node).visibility!=='hidden')onReady();};frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(check);});}
  if(['var','player','red','retro'].includes(id))timer=setTimeout(onClose,id==='red'?3500:6000);
  const root=document.documentElement;
  if(id==='fabric')root.dataset.fabric='on';
  if(id==='design'){const update=()=>setMeasurements([...document.querySelectorAll('main h1,main h2,main > section,.bento-grid > *,.portfolio-grid > *,.creative-editorial-composition > *')].filter(el=>{const r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;}).slice(0,30).map(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {left:r.left,top:r.top,width:r.width,height:r.height,label:`${el.tagName} · ${Math.round(r.width)} × ${Math.round(r.height)} · ${s.fontSize} / ${s.lineHeight}`};}));update();window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);return()=>{window.removeEventListener('scroll',update);window.removeEventListener('resize',update);};}
  return()=>{clearTimeout(timer);cancelAnimationFrame(frame);if(id==='fabric')delete root.dataset.fabric;};
 },[id]);
 return <div className={'secret-effect effect-'+id} data-secret-effect={id} data-motion={running?'on':'off'}><button ref={closeButton} className="secret-effect-close" onClick={onClose}>{t('Close')} · Esc ×</button>
 {id==='krm'&&(running?<Physics onReady={onReady}/>:<div className="gravity-static" ref={node=>{if(node)onReady();}}>K R M</div>)}
 {id==='var'&&<section className="var-review" role="status"><span className="eyebrow">KRM / {t('VAR Design Review')}</span><div className="review-viewfinder"/><h2>{t('Checking the details.')}</h2><p>{t('Verdict: creativity stands.')}</p></section>}
 {id==='player'&&<div className="pixel-runner" data-motion-once ref={ref} aria-label={t('Retro Player')}><svg viewBox="0 0 24 28" shapeRendering="crispEdges" role="img" aria-label={t('Football player')}><path fill="#f2c6a0" d="M9 2h6v6H9zM6 9h3v7H6zM16 9h3v7h-3z"/><path fill="#161a16" d="M8 1h8v3H8zM8 17h9v5H8z"/><path fill="#e8ff00" d="M8 8h9v10H8z"/><g className="pixel-legs"><path fill="#f2c6a0" d="M8 21h3v5H8zM14 21h3v5h-3z"/><path fill="#161a16" d="M6 25h5v2H6zM14 25h5v2h-5z"/></g><path fill="#fff" d="M19 22h4v4h-4z"/><path fill="#111" d="M20 23h2v2h-2z"/></svg></div>}
 {id==='lights'&&<div className="stadium-lights" aria-hidden="true"/>}
 {id==='red'&&<section className="red-card" role="status"><span>▰</span><h2>{t('Too much creativity.')}</h2><p>KRM DESIGN / {t('Red Card')}</p></section>}
 {['ticket','retro'].includes(id)&&project&&<section className={id==='ticket'?'match-ticket':'retro-broadcast'}><div className="eyebrow">KRM DESIGN / {t(id==='ticket'?'Match Ticket':'Retro Broadcast')}</div><img src={publicMediaThumbnailUrl(project.images[0])} alt={project.title}/><div><h2>{project.title}</h2><p>{t(project.country)} / {project.year}</p><a href={'/projects/'+project.slug}>{t('View project')} ↗</a></div></section>}
 {id==='design'&&<div className="design-inspection" aria-hidden="true">{measurements.map((m,i)=><div key={i} style={{left:m.left,top:m.top,width:m.width,height:m.height}}><span>{m.label}</span></div>)}</div>}
 </div>;
}
