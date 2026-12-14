'use client';
import {useEffect,useState} from 'react';
import {motion} from 'framer-motion';
import {GalleryArtwork} from './creative/gallery-artwork';
import {usePreferences} from './preferences';
import {galleryIndex,distinctGalleryIndices} from '@/lib/gallery-navigation';

// Controlled by ProjectGallery: mode switches retain the selected image.
export function DesktopGallery({project,index,onNavigate,running,loader}) {
 const {t}=usePreferences(),[held,setHeld]=useState(false),count=project.images.length;
 useEffect(()=>{
  if(!running||held||count<2)return;
  const timer=setTimeout(()=>onNavigate(1),4000);
  return()=>clearTimeout(timer);
 },[index,running,held,count,onNavigate]);
 const visible=distinctGalleryIndices([index,galleryIndex(index-1,count),galleryIndex(index+1,count)],project.images);
 return <div className="project-spatial-stage" onPointerEnter={()=>setHeld(true)} onPointerLeave={()=>setHeld(false)} onFocusCapture={()=>setHeld(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHeld(false);}}>
  {visible.map(i=>{
   const direction=i===index?0:i===galleryIndex(index+1,count)?1:-1;
   return <motion.div key={i} className={'project-spatial-card'+(!direction?' is-current':'')} initial={false} animate={{x:`${direction*65}%`,scale:direction ? .9 : 1,opacity:1,rotateY:direction*-8}} transition={{duration:running ? .22 : 0,ease:'easeOut'}} style={{zIndex:direction?1:2}}>
    <GalleryArtwork key={direction?'preview':'primary'} project={project} index={i} loader={loader} preview={!!direction}/>
    {!!direction&&<button type="button" className="project-spatial-select" aria-label={t(direction<0?'Previous image':'Next image')} onClick={()=>onNavigate(direction)}/>}
   </motion.div>;
  })}
 </div>;
}
