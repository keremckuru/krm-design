'use client';
import { useEffect } from 'react';

// Reflect the native load state without kicking off a separate decode for every
// image. The interactive project gallery still owns its decode-before-commit path.
export function ImageLoadingStatus() {
 useEffect(()=>{
  const update=image=>{
   const state=!image.complete?'loading':image.naturalWidth?'loaded':'failed';
   if(image.dataset.imageState!==state)image.dataset.imageState=state;
  };
  const scan=node=>{
   if(!(node instanceof Element))return;
   if(node.matches('img'))update(node);
   node.querySelectorAll('img').forEach(update);
  };
  const settle=event=>{if(event.target instanceof HTMLImageElement)update(event.target);};
  document.addEventListener('load',settle,true);document.addEventListener('error',settle,true);
  scan(document.documentElement);
  const observer=new MutationObserver(records=>{
   const images=new Set();
   for(const record of records){
    if(record.type==='childList')record.addedNodes.forEach(scan);
    else if(record.target instanceof HTMLImageElement)images.add(record.target);
    else if(record.target instanceof HTMLSourceElement){const img=record.target.parentElement?.querySelector('img');if(img)images.add(img);}
   }
   images.forEach(update);
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src','srcset','sizes','media']});
  return()=>{observer.disconnect();document.removeEventListener('load',settle,true);document.removeEventListener('error',settle,true);};
 },[]);
 return null;
}
