'use client';
import {motion,useMotionValue,useSpring} from 'framer-motion';
import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {useMotionRunning} from './motion-preferences';

export function CustomCursor(){
 const admin=usePathname().startsWith('/admin'),running=useMotionRunning();
 const x=useMotionValue(-100),y=useMotionValue(-100),sx=useSpring(x,{damping:35,stiffness:700,mass:.1}),sy=useSpring(y,{damping:35,stiffness:700,mass:.1});
 const [visible,setVisible]=useState(false),[hover,setHover]=useState(false);
 useEffect(()=>{
  const root=document.documentElement,media=matchMedia('(hover: hover) and (pointer: fine)');
  const hide=()=>{delete root.dataset.krmCursor;setVisible(false);};
  if(admin||!running){hide();return;}
  const update=event=>{
   if(!media.matches||event.pointerType!=='mouse'||event.target?.closest?.('input,textarea,[contenteditable=true],dialog[open],[role=dialog][aria-modal=true]')){hide();return;}
   x.set(event.clientX-10);y.set(event.clientY-10);
   setHover(!!event.target?.closest?.('a,button,summary,input'));
   if(root.dataset.krmCursor!=='on'){root.dataset.krmCursor='on';setVisible(true);}
  };
  const leave=event=>{if(!event.relatedTarget)hide();};
  const change=()=>{if(!media.matches)hide();};
  window.addEventListener('pointermove',update,{passive:true});document.addEventListener('pointerout',leave);window.addEventListener('blur',hide);media.addEventListener('change',change);
  return()=>{window.removeEventListener('pointermove',update);document.removeEventListener('pointerout',leave);window.removeEventListener('blur',hide);media.removeEventListener('change',change);hide();};
 },[admin,running,x,y]);
 if(admin||!running||!visible)return null;
 return <motion.div className="custom-cursor" aria-hidden="true" style={{x:sx,y:sy,pointerEvents:'none',mixBlendMode:'difference',background:'white',zIndex:999999}} animate={{scale:hover?1.7:1}} transition={{type:'spring',mass:.1,stiffness:700,damping:35}}/>;
}
