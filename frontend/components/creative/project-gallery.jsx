'use client';
import dynamic from 'next/dynamic';
import {useCallback,useEffect,useRef,useState} from 'react';
import {usePreferences} from '@/components/preferences';
import {useAutonomousMotion} from '@/components/motion-preferences';
import {Empty,extractPalette,resolvePalette} from './shared';
import {GalleryArtwork,gallerySource} from './gallery-artwork';
import {readableInk,validHex} from '@/lib/creative';
import {publicMediaRecoveryUrl} from '@/lib/media';
import {renderViewEntries} from '@/lib/render-views';
import RenderView from './render-view';
import {projectTransitionName} from '@/lib/project-transition';
import {adjacentIndices,createGalleryLoader,createGalleryNavigation,GALLERY_FADE_MS,galleryIndex,swipeAxis,swipeDirection} from '@/lib/gallery-navigation';
import './creative.css';
import './project-gallery.css';
const Viewer=dynamic(()=>import('./darkroom-dialog'),{ssr:false});
const Desktop=dynamic(()=>import('@/components/desktop-gallery').then(m=>m.DesktopGallery));

export default function ProjectGallery({project}){
 const {t,theme,locale}=usePreferences(),ref=useRef(null),running=useAutonomousMotion(ref);
 const [selectedIndex,setIndex]=useState(0),[outgoing,setOutgoing]=useState(null),[busy,setBusy]=useState(false),[inspect,setInspect]=useState(null),[mode,setMode]=useState('gallery'),[mobile,setMobile]=useState(true),[colors,setColors]=useState([]),[error,setError]=useState(''),[swiped,setSwiped]=useState(false);
 const stage=useRef(null),current=useRef(null),gesture=useRef(null),pointers=useRef(new Set()),suppressClick=useRef(0),navigation=useRef(null),displayed=useRef(0);
 const [loader]=useState(()=>createGalleryLoader(()=>new Image(),8,{recoveryUrl:publicMediaRecoveryUrl}));
 const count=project.images?.length||0;
 const renders=renderViewEntries(project),renderActive=mode==='render'&&renders.length>0;
 const index=galleryIndex(selectedIndex,count);
 const imagesKey=JSON.stringify(project.images);
 useEffect(()=>{const query=matchMedia('(max-width: 767px)'),update=()=>setMobile(query.matches);update();query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
 useEffect(()=>{let live=true;extractPalette(project.images?.[0]).then(value=>{if(live)setColors(value);});return()=>{live=false;};},[project.images?.[0]]);
 useEffect(()=>{
  const initial=galleryIndex(displayed.current,count);
  displayed.current=initial;setIndex(initial);setOutgoing(null);setBusy(false);setError('');
  const controller=createGalleryNavigation({count,initial,prepare:i=>loader(gallerySource(project.images[i]),'high'),pending:setBusy,error:setError,commit:i=>{
   setOutgoing(project.images[displayed.current]===project.images[i]?null:displayed.current);displayed.current=i;setIndex(i);
  }});
  navigation.current=controller;
  return()=>{controller.dispose();loader.clear();};
 },[imagesKey,count,loader]);
 useEffect(()=>{
  if(!running||outgoing===null){setOutgoing(null);return;}
  const direction=(index-outgoing+count)%count===1?1:-1;
  const animation=current.current?.animate(mobile?[{opacity:0,transform:'translateX('+(direction*8)+'%)'},{opacity:1,transform:'translateX(0)'}]:[{opacity:0},{opacity:1}],{duration:GALLERY_FADE_MS,easing:'ease-out'});
  animation?.finished.then(()=>setOutgoing(null)).catch(()=>{});
  return()=>animation?.cancel();
 },[index,outgoing,running,mobile,count]);
 useEffect(()=>{
  if(!count||renderActive)return;
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting))for(const i of adjacentIndices(index,count,navigator.connection))loader(gallerySource(project.images[i]),'low').catch(()=>{});
  },{rootMargin:'100px'});
  if(ref.current)observer.observe(ref.current);
  return()=>observer.disconnect();
 },[index,count,imagesKey,loader,renderActive]);
 const move=useCallback(direction=>navigation.current?.move(direction),[]);
 const syncInspect=useCallback(i=>navigation.current?.select(i),[]);
 const resetDrag=()=>{if(stage.current){stage.current.style.removeProperty('--gallery-drag');stage.current.removeAttribute('data-dragging');}};
 const finishGesture=(e,cancelled=false)=>{
  pointers.current.delete(e.pointerId);
  const g=gesture.current;if(!g||g.id!==e.pointerId)return;
  gesture.current=null;
  if(g.axis==='x'){
   suppressClick.current=performance.now()+500;
   const direction=cancelled?0:swipeDirection(e.clientX-g.x,performance.now()-g.time,stage.current.clientWidth);
   if(direction){move(direction);setSwiped(true);}
  }
  resetDrag();
 };
 if(!count)return <div ref={ref} data-project-hero={project.slug}><Empty/></div>;
 const palette=resolvePalette(project.palette,colors),bg=theme==='dark'?((colors.length||validHex(project.palette?.primary||''))?palette.primary:'#171817'):palette.secondary;
 const neighbors=mobile?adjacentIndices(index,count,typeof navigator==='undefined'?undefined:navigator.connection).filter(i=>project.images[i]!==project.images[index]):[];
 const spatial=mode==='spatial'&&!mobile;
 const number=n=>n.toLocaleString(locale);
 return <section className={'creative-project creative-surface project-viewer'+(renders.length?' has-render-views':'')} ref={ref} tabIndex={0} aria-label={t('Image gallery')} data-project-hero={project.slug} data-image-index={index} data-render-active={renderActive?'true':undefined} data-view-mode={renderActive?'render':spatial||mobile?'spatial':'gallery'} style={{'--project-mat':bg,'--project-ink':readableInk(bg)}} onKeyDown={e=>{
  if(renderActive||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  if(e.target!==e.currentTarget&&!e.target.classList.contains('creative-project-image'))return;
  e.preventDefault();move(e.key==='ArrowRight'?1:-1);
 }}>
 <div className="creative-mode-bar project-viewer-modes" role="group" aria-label={t('Image gallery')}>
  <button type="button" aria-pressed={mode==='gallery'||(mobile&&mode==='spatial')} onClick={()=>setMode('gallery')}>{t('Image gallery')}</button>
  <button type="button" className="project-mode-spatial" aria-pressed={mode==='spatial'} onClick={()=>setMode('spatial')}>{t('Spatial')}</button>
  {renders.length>0&&<button type="button" aria-pressed={renderActive} onClick={()=>setMode('render')}>{t('Render view')}</button>}
 </div>
 {renderActive?<RenderView entries={renders} title={project.title} palette={palette} manualPalette={project.palette} country={project.country} year={project.year}/>:<>
 {spatial?<Desktop project={project} index={index} onNavigate={move} running={running&&!inspect&&!busy} loader={loader}/>:<div className="creative-project-frame project-viewer-stage" ref={stage} aria-busy={busy} onPointerDown={e=>{
  if(!mobile||e.pointerType==='mouse'||count<2)return;
  pointers.current.add(e.pointerId);
  if(pointers.current.size>1){gesture.current=null;suppressClick.current=performance.now()+500;resetDrag();return;}
  gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),axis:null};
 }} onPointerMove={e=>{
  const g=gesture.current;if(!g||g.id!==e.pointerId||pointers.current.size!==1)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.axis)g.axis=swipeAxis(dx,dy);
  if(g.axis==='x'){
   if(e.cancelable)e.preventDefault();
   stage.current.setPointerCapture(e.pointerId);
   stage.current.dataset.dragging='true';
   stage.current.style.setProperty('--gallery-drag',`${Math.max(-stage.current.clientWidth*.4,Math.min(stage.current.clientWidth*.4,dx))}px`);
  }else if(g.axis==='y')suppressClick.current=performance.now()+500;
 }} onPointerUp={e=>finishGesture(e)} onPointerCancel={e=>finishGesture(e,true)} onLostPointerCapture={e=>{if(e.target===e.currentTarget)finishGesture(e,true);}}>
  {neighbors.map((i,position)=><span key={i} className="mobile-spatial-preview" data-side={position===0?'left':'right'} aria-hidden="true"><img src={gallerySource(project.images[i],true).src} alt="" loading="lazy" decoding="async"/></span>)}
  <button type="button" className="creative-project-image" aria-label={`${t('Inspect image')} ${number(index+1)}`} onClick={e=>{
   if(performance.now()<suppressClick.current){e.preventDefault();return;}
   setInspect({index,trigger:e.currentTarget});
  }}>
   {[...new Set([outgoing,index].filter(i=>i!==null&&i>=0&&i<count))].map(i=><span key={project.images[i]} ref={i===index?current:undefined} data-transition-cover={i===0&&i===index?project.slug:undefined} style={i===0&&i===index?{'--krm-cover-transition':projectTransitionName(project.slug)}:undefined} className={'project-viewer-layer'+(i!==index?' is-outgoing':'')} aria-hidden={i!==index?true:undefined}>
    <GalleryArtwork project={project} index={i} loader={loader}/>
   </span>)}
  </button>
 </div>}
 <div className="project-viewer-toolbar">
  <button type="button" className="project-image-arrow" aria-label={t('Previous image')} onClick={()=>move(-1)} disabled={count<2}>←</button>
  <span className="project-image-position" aria-live="polite" aria-atomic="true">{number(index+1)} / {number(count)}</span>
  <button type="button" className="project-image-inspect" onClick={e=>setInspect({index,trigger:e.currentTarget})}>{t('Inspect image')} ↗</button>
  <button type="button" className="project-image-arrow" aria-label={t('Next image')} onClick={()=>move(1)} disabled={count<2}>→</button>
 </div>
 <div className="project-viewer-feedback" aria-live="polite">{error?<><span>{t(error)}</span> <button type="button" onClick={()=>navigation.current?.retry()}>{t('Try again')}</button></>:busy?t('Loading image…'):mobile&&count>1&&!swiped?<span>{t('Swipe to view')}</span>:null}</div>
 </>}
 {inspect&&!renderActive&&<Viewer project={project} initialIndex={inspect.index} trigger={inspect.trigger} onClose={()=>setInspect(null)} onIndexChange={syncInspect}/>}
 </section>;
}
