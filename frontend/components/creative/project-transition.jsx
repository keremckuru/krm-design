'use client';
import {useEffect,useRef} from 'react';
import {useMotionPreferences} from '../motion-preferences';
import {eligibleCoverNavigation,transitionProjectSlug} from '../../lib/project-transition';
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
  let pending=null,timer=null;
  const clear=()=>{clearTimeout(timer);pending=null;};
  const capture=e=>{
   clear();
   if(!motion.current.running)return;
   const link=e.target instanceof Element?e.target.closest('a[href]'):null;
   if(!link)return;
   const slug=transitionProjectSlug(link.href,location.origin);
   if(!slug||slug===transitionProjectSlug(location.href,location.origin))return;
   if(!eligibleCoverNavigation({href:link.href,origin:location.origin,slug,defaultPrevented:e.defaultPrevented,button:e.button,modified:e.metaKey||e.ctrlKey||e.altKey||e.shiftKey,target:link.target,download:link.hasAttribute('download')}))return;
   // A page-level dissolve works even for text links or an undecoded cover.
   pending={slug,at:performance.now()};
   timer=setTimeout(clear,12000);
  };
  const swap=e=>{
   if(!e.viewTransition)return;
   const destination=e.activation?.entry?.url;
   if(motion.current.paused||motion.current.reduced||!pending||performance.now()-pending.at>12000||transitionProjectSlug(destination,location.origin)!==pending.slug){e.viewTransition.skipTransition();clear();return;}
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
