'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {usePreferences} from '../preferences';
import {useMotionPreferences} from '../motion-preferences';
import {projectIdentity} from '../../lib/project-identity';
import {paletteRoleLabel} from '../../lib/palette-colours';
import {renderPresentation} from '../../lib/render-presentation';
import {renderSideLabels} from '../../lib/render-views';
import {createGalleryLoader} from '../../lib/gallery-navigation';
import {mediaImageUrl,publicMediaRecoveryUrl} from '../../lib/media';
import './render-view.css';

// Request only the chosen render, and keep a successfully decoded frame visible
// until its replacement is ready. The loader reuses native decoded nodes.
export default function RenderView({entries,title,palette,manualPalette,year,country}){
 const {t,theme,locale}=usePreferences(),{running}=useMotionPreferences(),[selected,setSelected]=useState(entries[0].side),[shown,setShown]=useState(null),[pending,setPending]=useState(true),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [loader]=useState(()=>createGalleryLoader(()=>new Image(),2,{recoveryUrl:publicMediaRecoveryUrl}));
 const target=entries.find(entry=>entry.side===selected)||entries[0];
 const slot=useRef(null),lens=useRef(null),[magnify,setMagnify]=useState(false),copyRequest=useRef(0),animation=useRef(null),[feedback,setFeedback]=useState('');
 const presentation=renderPresentation(palette,theme),{colors}=projectIdentity(manualPalette);
 const activeSide=shown?.side||target.side;
 const activeIndex=entries.findIndex(entry=>entry.side===activeSide);
 const number=n=>n.toLocaleString(locale,{minimumIntegerDigits:2,useGrouping:false});
 const alt=shown?title+' — '+t(renderSideLabels[shown.side]):'';
 useEffect(()=>{if(!feedback)return;const timer=setTimeout(()=>setFeedback(''),2500);return()=>clearTimeout(timer);},[feedback]);
 useEffect(()=>()=>{copyRequest.current++;},[]);
 async function copy(hex){const token=++copyRequest.current;try{await navigator.clipboard.writeText(hex);if(token===copyRequest.current)setFeedback('HEX copied.');}catch{if(token===copyRequest.current)setFeedback('Copy unavailable. Select the HEX value.');}}
 useEffect(()=>{
   let active=true;
   setError(false);setPending(true);
   // Full persisted WebP, on demand rather than loading both renders on entry.
   const source={src:mediaImageUrl(target.src,1200),srcSet:'',sizes:'',viewport:''};
   loader(source,'high').then(node=>{if(active){setShown({side:target.side,src:target.src,node});setPending(false);}},()=>{if(active){setPending(false);setError(true);}});
   return()=>{active=false;};
 },[target.src,target.side,retry,loader]);
 useEffect(()=>()=>loader.clear(),[loader]);
 useLayoutEffect(()=>{
   if(!shown||!slot.current)return;
   const node=shown.node;node.draggable=false;
   slot.current.append(node);
   if(running&&typeof node.animate==='function')animation.current=node.animate([{opacity:.72,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.2,.75,.25,1)'});
   return()=>{animation.current?.cancel();animation.current=null;node.remove();};
 },[shown]);
 useLayoutEffect(()=>{if(shown)shown.node.alt=alt;},[shown,alt]);
 useEffect(()=>{if(!running){animation.current?.cancel();animation.current=null;}},[running]);
 function hideLens(){if(lens.current)lens.current.hidden=true;}
 useEffect(()=>{hideLens();},[shown,magnify]);
 function moveLens(e){
   const overlay=lens.current,node=shown?.node;
   if(!magnify||!overlay||!node?.naturalWidth||e.pointerType!=='mouse'){hideLens();return;}
   const r=slot.current.getBoundingClientRect(),scale=Math.min(r.width/node.naturalWidth,r.height/node.naturalHeight);
   const w=node.naturalWidth*scale,h=node.naturalHeight*scale;
   const x=e.clientX-r.left-(r.width-w)/2,y=e.clientY-r.top-(r.height-h)/2;
   if(x<0||y<0||x>w||y>h){hideLens();return;}
   const size=Math.min(176,r.width,r.height),zoom=2.35,stage=r.left-slot.current.parentElement.getBoundingClientRect().left,top=r.top-slot.current.parentElement.getBoundingClientRect().top;
   overlay.style.width=size+'px';overlay.style.height=size+'px';
   overlay.style.left=(stage+Math.max(0,Math.min(r.width-size,e.clientX-r.left-size/2)))+'px';
   overlay.style.top=(top+Math.max(0,Math.min(r.height-size,e.clientY-r.top-size/2)))+'px';
   overlay.style.backgroundImage='url('+JSON.stringify(node.currentSrc||node.src)+')';
   overlay.style.backgroundSize=(w*zoom)+'px '+(h*zoom)+'px';
   overlay.style.backgroundPosition=(size/2-x*zoom)+'px '+(size/2-y*zoom)+'px';
   overlay.hidden=false;
 }
 return <section className="render-view render-object" data-motion={running?'on':'off'} aria-label={t('Render view')} style={{'--rv-primary':presentation.primary,'--rv-primary-ink':presentation.accentInk,'--rv-mat':presentation.mat,'--rv-stage-primary':presentation.stagePrimary,'--rv-stage-secondary':presentation.stageSecondary,'--rv-edge':presentation.edge,'--rv-ink':presentation.ink,'--rv-edge-ink':presentation.edgeInk}}>
   <div className="render-object-header"><span className="render-object-kicker">{t('Render view')}</span><div className="render-object-tools"><button type="button" className="render-magnify-toggle" aria-pressed={magnify} aria-label={t(magnify?'Zoom out':'Zoom in')} title={t(magnify?'Zoom out':'Zoom in')} disabled={!shown} onClick={()=>setMagnify(v=>!v)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M7.5 10.5h6"/>{!magnify&&<path d="M10.5 7.5v6"/>}</svg></button><span className="render-object-index">{number(activeIndex+1)} <i/> {number(entries.length)}</span></div></div>
   <div className="project-viewer-stage render-view-stage" aria-busy={pending} data-shown-side={shown?.side||undefined}>
     <div className="render-object-frame" aria-hidden="true"/>
     <div className="render-view-image" ref={slot} data-magnify={magnify?'true':undefined} onPointerMove={moveLens} onPointerLeave={hideLens}/>
     <div className="render-view-lens" ref={lens} hidden aria-hidden="true"/>
     {!shown&&pending&&<span className="render-view-initial-status" role="status">{t('Loading image…')}</span>}
     {!shown&&error&&<span className="render-view-initial-status" role="status">{t('Image unavailable')}</span>}
     <div className="render-object-caption"><span>{t(renderSideLabels[activeSide])}</span><span>{number(activeIndex+1)} / {number(entries.length)}</span></div>
   </div>
   <div className="render-object-dock">
     <div className="render-object-identity"><span>{[country?t(country):'',year||''].filter(Boolean).join(' / ')}</span><h3>{title}</h3></div>
     <div className="render-view-controls" role="group" aria-label={t('Render view')} onKeyDown={e=>{
       if(entries.length<2||!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
       e.preventDefault();const rtl=getComputedStyle(e.currentTarget).direction==='rtl';const step=(e.key==='ArrowRight'?1:-1)*(rtl?-1:1);
       const next=entries[(entries.findIndex(entry=>entry.side===target.side)+step+entries.length)%entries.length];setSelected(next.side);e.currentTarget.querySelector('[data-render-side="'+next.side+'"]')?.focus();
     }}>
       {entries.map(entry=><button type="button" key={entry.side} data-render-side={entry.side} data-pending={pending&&entry.side===target.side&&entry.side!==activeSide?'true':undefined} aria-pressed={entry.side===activeSide} onClick={()=>setSelected(entry.side)}><span>{t(renderSideLabels[entry.side])}</span></button>)}
     </div>
     {colors.length>0&&<div className="render-object-palette" aria-label={t('Project palette')}><span className="render-object-palette-label">{t('Project palette')}</span><div className="render-object-swatches">{colors.map(({role,hex})=><button type="button" key={role} title={t(paletteRoleLabel(role))+' — '+hex} aria-label={t(paletteRoleLabel(role))+' — '+t('Copy HEX')+' '+hex} onClick={()=>copy(hex)}><span style={{background:hex}} aria-hidden="true"/><code>{hex}</code></button>)}</div></div>}
   </div>
   <div className="render-view-feedback" role="status">{error?<>{shown&&<span>{t('Image unavailable')}</span>} <button type="button" onClick={()=>setRetry(n=>n+1)}>{t('Try again')}</button></>:pending&&shown?t('Loading image…'):feedback?t(feedback):null}</div>
 </section>;
}
