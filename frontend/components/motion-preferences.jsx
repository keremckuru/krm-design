'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { usePreferences } from './preferences';
import { MotionConfig } from 'framer-motion';
const MotionContext = createContext({running:false});
export function MotionPreferences({children}) {
 const {t} = usePreferences();
 const [playKeys, setPlayKeys] = useState(false);
 useEffect(() => {
   document.documentElement.dataset.playKeys = playKeys ? 'on' : 'off';
 }, [playKeys]);
 useEffect(() => {
   const exit = e => { if (e.key === 'Escape' && !e.isComposing) setPlayKeys(false); };
   window.addEventListener('keydown', exit);
   return () => window.removeEventListener('keydown', exit);
 }, []);
 const [paused,setPaused]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(true);
 useEffect(()=>{
   const media=matchMedia('(prefers-reduced-motion: reduce)');
   const update=()=>setReduced(media.matches), visibility=()=>setVisible(!document.hidden);
   update(); visibility(); try { setPaused(localStorage.getItem('krm-motion-paused')==='true'); } catch {}
   media.addEventListener('change',update); document.addEventListener('visibilitychange',visibility);
   return ()=>{media.removeEventListener('change',update);document.removeEventListener('visibilitychange',visibility);};
 },[]);
 const running=!paused&&!reduced&&visible;
 useEffect(()=>{document.documentElement.dataset.motionPaused=String(!running);},[running]);
 useEffect(()=>{
   // CSS autonomous animation is paused offscreen; no transform/transition interception.
   const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
      target.style.animationPlayState=isIntersecting?'':'paused';
   }));
   const watch=e=>{if(e.target instanceof Element)observer.observe(e.target);};
   document.addEventListener('animationstart',watch);
   document.getAnimations().forEach(a=>{if(a.effect?.target instanceof Element)observer.observe(a.effect.target);});
   return ()=>{observer.disconnect();document.removeEventListener('animationstart',watch);};
 },[]);
 return <MotionContext.Provider value={{running}}><MotionConfig reducedMotion="user">
 <div className="experience-controls" role="group" aria-label={t("Motion and creative shortcuts")}>
 <button className="motion-toggle" type="button" aria-pressed={paused} disabled={reduced} onClick={()=>setPaused(value=>{try { localStorage.setItem('krm-motion-paused',String(!value)); } catch {}return !value;})}>{t(reduced?'Reduced motion':paused?'Resume motion':'Pause motion')}</button>
 <button type="button" className="play-keys-control" aria-pressed={playKeys} onClick={() => setPlayKeys(v => !v)} title={t("Enable creative key sequences outside forms; Escape exits")}>{t(playKeys ? 'Play keys on (Esc exits)' : 'Play keys off')}</button>
 </div>
 {children}
 </MotionConfig></MotionContext.Provider>;
}
export function useAutonomousMotion(ref, enabled = true) {
 const {running}=useContext(MotionContext),[onscreen,setOnscreen]=useState(false);
 useEffect(()=>{const observer=new IntersectionObserver(entries=>setOnscreen(entries.some(e=>e.isIntersecting)));if(enabled && ref.current)observer.observe(ref.current);else setOnscreen(false);return ()=>observer.disconnect();},[ref,enabled]);
 return enabled&&running&&onscreen;
}

export function useMotionRunning() { return useContext(MotionContext).running; }
