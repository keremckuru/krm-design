'use client';
import {useLayoutEffect,useRef,useState} from 'react';
import {Artwork,delivered,thumbnail} from './shared';
export const gallerySizes='(max-width: 767px) calc(100vw - 48px), (max-width: 1024px) 90vw, 1200px';
export const gallerySource=(src,preview=false)=>({src:preview?thumbnail(src):delivered(src),srcSet:preview?'':`${thumbnail(src)} 600w, ${delivered(src)} 1200w`,sizes:gallerySizes,viewport:typeof window==='undefined'?'':`${window.innerWidth}:${window.devicePixelRatio}`});

// Reuse the decoded HTMLImageElement itself. The authenticated API intentionally
// uses no-store; mounting a second <img src> after preload would fetch it twice.
// This working set is per mounted project, never a blob/persistent/auth cache.
export function GalleryArtwork({project,index,loader,preview=false}) {
 const descriptor=gallerySource(project.images[index],preview),slot=useRef(null);
 const [ready]=useState(()=>loader.peek(descriptor));
 useLayoutEffect(()=>{
  if(!ready||!slot.current)return;
  ready.alt=project.title;ready.draggable=false;
  const shape=project.imageDimensions?.[project.images[index]];
  if(shape){ready.width=shape.width;ready.height=shape.height;}
  slot.current.append(ready);
  return()=>ready.remove();
 },[ready,project,index]);
 return ready?<span className="project-native-artwork" ref={slot}/>:<Artwork project={project} index={index} large={!preview} previewOnly={preview} sizes={gallerySizes} onLoad={e=>loader.remember(descriptor,e.currentTarget)}/>;
}
