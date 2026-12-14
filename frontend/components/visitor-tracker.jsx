'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';
import {analyticsPath} from '../../backend/src/analytics-path';
export default function VisitorTracker({enabled}){
 const path=usePathname(),previous=useRef(null);
 useEffect(()=>{
  if(!enabled||!analyticsPath(path)||navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return;
  const timer=setTimeout(()=>{
   if(previous.current===path)return;previous.current=path;
   let source='direct';try{if(document.referrer){const host=new URL(document.referrer).hostname;source=host===location.hostname?'internal':/(^|\.)linkedin\.com$/.test(host)||host==='lnkd.in'?'linkedin':/(^|\.)instagram\.com$/.test(host)?'instagram':'other';}}catch{source='other';}
   const device=matchMedia('(pointer:coarse)').matches?(screen.width<768?'mobile':'tablet'):'desktop';
   fetch('/api/analytics/view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path,device,source}),keepalive:true}).catch(()=>{});
  },1000);return()=>clearTimeout(timer);
 },[enabled,path]);return null;
}
