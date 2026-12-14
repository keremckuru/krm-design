'use client';
import {useEffect,useRef} from 'react';
import Darkroom from './darkroom';
import {usePreferences} from '@/components/preferences';
export default function DarkroomDialog({project,initialIndex,onClose,trigger,onIndexChange}){
 const dialog=useRef(null),{t}=usePreferences();
 useEffect(()=>{const node=dialog.current,top=scrollY;node.showModal();return()=>{node.close();if(trigger?.isConnected){trigger.focus({preventScroll:true});window.scrollTo({top,behavior:'instant'});}};},[trigger]);
 const projects=project.images.map((src,index)=>({id:project.slug+'-'+index,title:project.title,country:project.country,year:project.year,images:[src]}));
 return <dialog className="creative-darkroom-dialog" ref={dialog} aria-label={t('Image gallery')} onCancel={e=>{e.preventDefault();onClose();}}><Darkroom projects={projects} initialIndex={initialIndex} onClose={onClose} onIndexChange={onIndexChange}/></dialog>;
}
