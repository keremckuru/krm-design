'use client';
import dynamic from 'next/dynamic';
import {useEffect,useState} from 'react';
import {usePreferences} from '@/components/preferences';
import {useGalleryVisibility} from '@/lib/gallery-loading';
import {Artwork,Empty} from './shared';
import './creative.css';
const Editorial=dynamic(()=>import('./editorial'));
const Desktop=dynamic(()=>import('@/components/home-slider').then(m=>m.HomeSlider));
const Mobile=dynamic(()=>import('@/components/home-stack-slider').then(m=>m.HomeStackSlider));
export function HomeGallery({projects}){
 const {t}=usePreferences(),{ref,active}=useGalleryVisibility('(min-width:0px)'),[opened,setOpened]=useState(false),[mode,setMode]=useState('editorial');useEffect(()=>{if(active)setOpened(true);},[active]);
 return <div ref={ref} className="creative-home-gallery"><div className="creative-mode-bar" role="group" aria-label={t('Image gallery')}><button aria-pressed={mode==='editorial'} onClick={()=>setMode('editorial')}>{t('Editorial')}</button><button aria-pressed={mode==='spatial'} onClick={()=>setMode('spatial')}>{t('Spatial')}</button></div>
 {!projects.length?<Empty/>:!opened?<a className="creative-home-placeholder" href={'/projects/'+projects[0].slug}><Artwork project={projects[0]}/></a>:mode==='editorial'?<Editorial projects={projects}/>:<><div className="desktop-only-gallery"><Desktop projects={projects}/></div><div className="mobile-only-gallery"><Mobile projects={projects}/></div></>}
 </div>;
}
