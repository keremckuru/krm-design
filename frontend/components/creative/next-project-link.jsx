'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {extractPalette,resolvePalette} from './shared';

export function NextProjectLink({project,children,...props}){
 const ref=useRef(null),[colors,setColors]=useState([]),source=project.images?.[0];
 const palette=resolvePalette(project.palette,colors);
 useEffect(()=>{
  let active=true;
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(entry=>entry.isIntersecting))return;
   observer.disconnect();
   extractPalette(source).then(value=>{if(active)setColors(value);});
  });
  if(ref.current)observer.observe(ref.current);
  return()=>{active=false;observer.disconnect();};
 },[source]);
 return <Link {...props} ref={ref} href={'/projects/'+project.slug} style={{...props.style,'--next-mat':palette.secondary,'--next-ink':palette.ink,'--next-primary':palette.primary}}>{children}</Link>;
}
