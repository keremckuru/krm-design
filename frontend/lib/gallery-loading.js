'use client';
import { useEffect, useRef, useState } from 'react';

// CSS-hidden alternate galleries must not preload or fetch their images. Start
// autoplay and byte requests only near the viewport on the matching layout.
export function useGalleryVisibility(query) {
  const ref=useRef(null),[active,setActive]=useState(false);
  useEffect(()=>{
    const media=window.matchMedia(query);
    let near=false;
    const update=()=>setActive(near && media.matches);
    const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{near=entries.some(e=>e.isIntersecting);update();},{rootMargin:'200px'});
    if(observer && ref.current)observer.observe(ref.current);else {near=true;update();}
    media.addEventListener('change',update);
    return ()=>{observer?.disconnect();media.removeEventListener('change',update);};
  },[query]);
  return {ref,active};
}
