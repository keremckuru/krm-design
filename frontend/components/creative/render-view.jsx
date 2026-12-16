'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {usePreferences} from '../preferences';
import {renderSideLabels} from '../../lib/render-views';
import {createGalleryLoader} from '../../lib/gallery-navigation';
import {mediaImageUrl,publicMediaRecoveryUrl} from '../../lib/media';
import './render-view.css';

// Request only the chosen render, and keep a successfully decoded frame visible
// until its replacement is ready. The loader reuses native decoded nodes.
export default function RenderView({entries,title}){
 const {t}=usePreferences(),[selected,setSelected]=useState(entries[0].side),[shown,setShown]=useState(null),[pending,setPending]=useState(true),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [loader]=useState(()=>createGalleryLoader(()=>new Image(),2,{recoveryUrl:publicMediaRecoveryUrl}));
 const target=entries.find(entry=>entry.side===selected)||entries[0];
 const slot=useRef(null);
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
   const node=shown.node;node.alt=title+' — '+t(renderSideLabels[shown.side]);node.draggable=false;
   slot.current.append(node);
   return()=>node.remove();
 },[shown,title,t]);
 return <div className="render-view">
   <div className="project-viewer-stage render-view-stage" aria-busy={pending}>
     <div className="render-view-image" ref={slot}/>
     {!shown&&pending&&<span className="render-view-initial-status" role="status">{t('Loading image…')}</span>}
     {!shown&&error&&<span className="render-view-initial-status" role="status">{t('Image unavailable')}</span>}
   </div>
   <div className="render-view-controls" role="group" aria-label={t('Render view')}>
     {entries.map(entry=><button type="button" key={entry.side} aria-pressed={entry.side===(shown?.side||target.side)} onClick={()=>setSelected(entry.side)}>{t(renderSideLabels[entry.side])}</button>)}
   </div>
   <div className="render-view-feedback" role="status">{error?<>{shown&&<span>{t('Image unavailable')}</span>} <button type="button" onClick={()=>setRetry(n=>n+1)}>{t('Try again')}</button></>:pending&&shown?t('Loading image…'):null}</div>
 </div>;
}
