'use client';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { usePreferences } from './preferences';
import { MotionConfig } from 'framer-motion';
const MotionContext = createContext({running:false});
export function MotionPreferences({children}) {
 const {t} = usePreferences();
 const [playKeys, updatePlayKeys] = useState(false);
 const setPlayKeys = useCallback(value => updatePlayKeys(previous => { const next=typeof value==='function'?value(previous):value;try{localStorage.setItem('krm-play-keys',String(next));}catch{}return next; }),[]);
 useEffect(()=>{try{updatePlayKeys(localStorage.getItem('krm-play-keys')==='true');}catch{}},[]);
 useEffect(() => {
   document.documentElement.dataset.playKeys = playKeys ? 'on' : 'off';
 }, [playKeys]);
 const [paused,setPaused]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(true);
 useEffect(()=>{
   const media=matchMedia('(prefers-reduced-motion: reduce)');
   const update=()=>setReduced(media.matches), visibility=()=>setVisible(!document.hidden);
   update(); visibility(); try { setPaused(localStorage.getItem('krm-motion-paused')==='true'); } catch {}
   media.addEventListener('change',update); document.addEventListener('visibilitychange',visibility);
   return ()=>{media.removeEventListener('change',update);document.removeEventListener('visibilitychange',visibility);};
 },[]);
 const [remembrance,setRemembrance]=useState(false);

 useEffect(()=>{
   const root=document.documentElement;

   const update=()=>setRemembrance(
     root.dataset.krmSeason==='remembrance' &&
     ['light','dark'].includes(root.dataset.theme)
   );

   const observer=new MutationObserver(update);

   observer.observe(root,{
     attributes:true,
     attributeFilter:['data-krm-season','data-theme']
   });

   update();

   return ()=>observer.disconnect();
 },[]);

 const running=!paused&&!reduced&&visible&&!remembrance;
 useEffect(()=>{document.documentElement.dataset.motionPaused=String(!running);},[running]);
 useEffect(()=>{
   // CSS autonomous animation is paused offscreen; no transform/transition interception.
   const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
      target.style.animationPlayState=isIntersecting?'':'paused';
   }));
   const watch=e=>{if(e.target instanceof Element&&!e.target.closest('[data-motion-once]'))observer.observe(e.target);};
   document.addEventListener('animationstart',watch);
   document.getAnimations().forEach(a=>{if(a.effect?.target instanceof Element)observer.observe(a.effect.target);});
   return ()=>{observer.disconnect();document.removeEventListener('animationstart',watch);};
 },[]);
 return <MotionContext.Provider value={{running,paused,reduced,playKeys,setPlayKeys,togglePaused:()=>setPaused(value=>{try{localStorage.setItem('krm-motion-paused',String(!value));}catch{}return !value;})}}><MotionConfig reducedMotion={remembrance||paused||reduced?"always":"user"}>
 {children}
 </MotionConfig></MotionContext.Provider>;
}
export function useAutonomousMotion(ref, enabled = true) {
 const {running}=useContext(MotionContext),[onscreen,setOnscreen]=useState(false);
 useEffect(()=>{const observer=new IntersectionObserver(entries=>setOnscreen(entries.some(e=>e.isIntersecting)));if(enabled && ref.current)observer.observe(ref.current);else setOnscreen(false);return ()=>observer.disconnect();},[ref,enabled]);
 return enabled&&running&&onscreen;
}

export function useMotionRunning() { return useContext(MotionContext).running; }
export function useMotionPreferences(){return useContext(MotionContext);}
export function MotionToggle({compact=false}){const {t}=usePreferences(),{paused,reduced,togglePaused}=useMotionPreferences();return <button className={'motion-toggle'+(compact?' compact-motion':'')} type="button" aria-pressed={paused} disabled={reduced} onClick={togglePaused}>{t(reduced?'Reduced motion':paused?'Resume motion':'Pause motion')}</button>;}
