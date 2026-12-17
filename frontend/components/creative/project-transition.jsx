'use client';
import {useEffect,useRef} from 'react';
import {useMotionPreferences} from '../motion-preferences';
import {eligibleCoverNavigation,projectTransitionName,transitionProjectSlug} from '../../lib/project-transition';
import './project-transition.css';
// Native anchors are retained. No extra requests or artificial navigation delay.
export default function ProjectTransition(){
 const {running,paused,reduced}=useMotionPreferences(),motion=useRef({running,paused,reduced});
 motion.current={running,paused,reduced};
 useEffect(()=>{
  document.documentElement.dataset.coverTransitionDisabled=String(!!paused||!!reduced);
 },[paused,reduced]);
 useEffect(()=>{
  if(!('onpageswap' in window)||!('onpagereveal' in window))return;
  let pending=null,marked=null,timer=null;
  const clear=()=>{clearTimeout(timer);if(marked){marked.style.removeProperty('view-transition-name');marked=null;}pending=null;};
  const capture=e=>{
   clear();
   if(!motion.current.running)return;
   const link=e.target instanceof Element?e.target.closest('a[data-project-cover]'):null;
   if(!link)return;
   const slug=link.dataset.projectCover;
   if(!eligibleCoverNavigation({href:link.href,origin:location.origin,slug,defaultPrevented:e.defaultPrevented,button:e.button,modified:e.metaKey||e.ctrlKey||e.altKey||e.shiftKey,target:link.target,download:link.hasAttribute('download')}))return;
   const image=link.querySelector('img');
   if(!image?.complete||!image.naturalWidth)return;
   // Assign before native navigation begins, rather than waiting for a late event.
   marked=image;marked.style.viewTransitionName=projectTransitionName(slug);
   pending={slug,image,at:performance.now()};
   timer=setTimeout(clear,12000);
  };
  const swap=e=>{
   if(!e.viewTransition)return;
   const destination=e.activation?.entry?.url;
   if(motion.current.paused||motion.current.reduced||!pending||performance.now()-pending.at>12000||!pending.image.isConnected||transitionProjectSlug(destination,location.origin)!==pending.slug){e.viewTransition.skipTransition();clear();return;}
   clearTimeout(timer);
   e.viewTransition.finished.catch(()=>{}).finally(clear);
  };
  document.addEventListener('click',capture);
  window.addEventListener('pageswap',swap);
  window.addEventListener('pageshow',clear);
  return()=>{clear();document.removeEventListener('click',capture);window.removeEventListener('pageswap',swap);window.removeEventListener('pageshow',clear);};
 },[]);
 return null;
}
