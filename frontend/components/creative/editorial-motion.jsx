'use client';
import {useEffect} from 'react';
import {useMotionPreferences} from '../motion-preferences';
import './editorial-motion.css';
// Content is visible by default, including before hydration and without JS.
export default function EditorialMotion(){
 const {running}=useMotionPreferences();
 useEffect(()=>{
  if(!running)return;
  const root=document.querySelector('[data-editorial-home]');if(!root)return;
  const hero=root.querySelector('[data-editorial-hero]');
  if(hero&&!hero.dataset.entered&&window.scrollY<80){hero.dataset.entered='true';hero.dataset.entering='true';hero.dataset.motionOnce='true';}
  const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.dataset.entered='true';e.target.dataset.entering='true';e.target.dataset.motionOnce='true';observer.unobserve(e.target);}},{threshold:.12});
  for(const section of root.querySelectorAll('section[data-editorial-reveal]'))if(!section.dataset.entered){if(section.getBoundingClientRect().top>innerHeight*.9)observer.observe(section);else section.dataset.entered='true';}
  return()=>{observer.disconnect();root.querySelectorAll('[data-entering]').forEach(el=>delete el.dataset.entering);};
 },[running]);
 return null;
}
