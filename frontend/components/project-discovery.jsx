'use client';
import {useEffect,useState} from 'react';
import {usePreferences} from './preferences';
import {Artwork} from './creative/shared';
import {ProjectCards} from './archive';
import {chooseRandomProject,publicProjects,recentSlugs} from '@/lib/portfolio-discovery';
import {archiveReturnKey,safeRead,safeWrite,validArchiveReturn} from '@/lib/portfolio-session';
import {isLocale} from '@/lib/locale-registry';
import {randomProjectLabel} from '@/lib/discovery-copy';
import './portfolio-discovery.css';

const recentKey='krm-recent-projects';
export function ArchiveReturnLink(){
 const {t}=usePreferences(),[href,setHref]=useState('/projects');
 useEffect(()=>{try{const saved=validArchiveReturn(safeRead(sessionStorage,archiveReturnKey));if(saved)setHref(saved.url);}catch{}},[]);
 return <a className="eyebrow" href={href}>{t('← All projects')}</a>;
}
export function ProjectDiscovery({current,projects,previous,next,related,sharedLocale}){
 const {t,locale,setLocale}=usePreferences(),[recent,setRecent]=useState([]),[feedback,setFeedback]=useState('');
 // Apply an explicitly shared language once; subsequent language-control choices win.
 useEffect(()=>{if(isLocale(sharedLocale)&&sharedLocale!==locale)setLocale(sharedLocale);},[sharedLocale]);
 useEffect(()=>{try{const saved=safeRead(localStorage,recentKey,[]),updated=recentSlugs(saved,current.slug);setRecent(updated);safeWrite(localStorage,recentKey,updated);}catch{}},[current.slug]);
 const available=publicProjects(projects),viewed=recent.filter(slug=>slug!==current.slug).map(slug=>available.find(p=>p.slug===slug)).filter(Boolean).slice(0,4);
 async function share(){
   const url=new URL('/projects/'+current.slug,'https://krmdesign.vercel.app');if(locale!=='en')url.searchParams.set('lang',locale);
   if(navigator.share){try{await navigator.share({title:current.title,url:url.href});setFeedback(t('Shared'));return;}catch(err){if(err.name==='AbortError'){setFeedback('');return;}}}
   try{await navigator.clipboard.writeText(url.href);setFeedback(t('Link copied.'));}catch{setFeedback(t('Could not copy link.'));}
 }
 function random(){const project=chooseRandomProject(available,{current:current.slug,recent});if(project)location.assign('/projects/'+project.slug);}
 const neighbor=(project,label)=>project?<a className="project-neighbor" href={'/projects/'+project.slug}><Artwork project={project} previewOnly/><span><small>{t(label)}</small><strong>{project.title}</strong></span></a>:<span className="project-neighbor-boundary">{t(label)} —</span>;
 return <>
  <nav className="project-sequence section-wrap" aria-label={t('Project navigation')}>
   {neighbor(previous,'Previous project')}
   <div className="project-discovery-actions"><button disabled={available.length<2} onClick={random} title={randomProjectLabel(locale)} aria-label={randomProjectLabel(locale)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1"/><circle cx="16" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="8" cy="16" r="1"/><circle cx="16" cy="16" r="1"/></svg></button><button onClick={share}>{t('Share project')}</button><span role="status">{feedback}</span></div>
   {neighbor(next,'Next project')}
  </nav>
  {related.length>0&&<section className="section-wrap discovery-recommendations"><h2>{t('Related projects')}</h2><ProjectCards projects={related}/></section>}
  {viewed.length>0&&<section className="section-wrap discovery-recommendations" data-recent-projects><h2>{t('Recently viewed')}</h2><ProjectCards projects={viewed}/></section>}
 </>;
}
