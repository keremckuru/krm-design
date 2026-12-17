'use client';
import {useEffect,useRef,useState} from 'react';
import {usePreferences} from '../preferences';
import {useMotionPreferences} from '../motion-preferences';
import {Artwork,Empty} from './shared';
import {safeRead,safeWrite} from '../../lib/portfolio-session';
import {exploreSelection} from '../../lib/exhibition';
import {renderPresentation} from '../../lib/render-presentation';
import './archive-explore.css';
const PAGE_SIZE=20;
export default function ArchiveExplore({projects,onExit,initialPage=1,onPage}){
 const {t,locale,theme}=usePreferences(),{running}=useMotionPreferences();
 const [selected,setSelected]=useState(''),root=useRef(null),preview=useRef(null),timer=useRef(null);
 const page=Math.min(Math.max(1,initialPage),Math.max(1,Math.ceil(projects.length/PAGE_SIZE)));
 const {items,start,selected:project}=exploreSelection(projects,page,selected,PAGE_SIZE);
 const key=()=> 'krm-explore-selection:'+location.pathname+location.search;
 useEffect(()=>{let saved;try{saved=safeRead(sessionStorage,key());}catch{}setSelected(typeof saved==='string'?saved:'');return()=>clearTimeout(timer.current);},[page,projects]);
 const choose=(p,scroll=false)=>{clearTimeout(timer.current);setSelected(p.slug);try{safeWrite(sessionStorage,key(),p.slug);}catch{}if(scroll&&matchMedia('(max-width:767px)').matches){const rect=preview.current?.getBoundingClientRect();if(rect&&rect.bottom<120)preview.current.scrollIntoView({block:'start',behavior:'instant'});}};
 const hover=(e,p)=>{if(e.pointerType!=='mouse'||!matchMedia('(hover:hover)').matches)return;clearTimeout(timer.current);timer.current=setTimeout(()=>choose(p),100);};
 if(!project)return <Empty/>;
 const num=n=>n.toLocaleString(locale,{minimumIntegerDigits:2,useGrouping:false});
 const colors=renderPresentation(project.palette,theme),activeIndex=items.indexOf(project);
 const movePreview=step=>{const next=items[activeIndex+step];if(next)choose(next);};
 return <section ref={root} className="archive-editorial-explore creative-surface" aria-label={t('Explore')} data-motion={running?'on':'off'} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();onExit();}}}>
 <header className="explore-editorial-header"><span>{t('The archive')} / {t('Explore')}</span><span>{num(start+items.indexOf(project)+1)} / {num(projects.length)}</span></header>
 <div className="explore-editorial-layout">
 <div className="explore-editorial-list"><div className="explore-editorial-rows" role="group" aria-label={t('Explore')} onPointerLeave={()=>clearTimeout(timer.current)} onKeyDown={e=>{if(!['ArrowDown','ArrowUp'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();const i=items.findIndex(p=>p.slug===project.slug),n=Math.max(0,Math.min(items.length-1,i+(e.key==='ArrowDown'?1:-1)));choose(items[n]);e.currentTarget.querySelectorAll('button')[n]?.focus();}}>
 {items.map((p,i)=><button type="button" key={p.slug} aria-pressed={p.slug===project.slug} tabIndex={p.slug===project.slug?0:-1} onPointerEnter={e=>hover(e,p)} onFocus={()=>choose(p)} onClick={()=>choose(p,true)}><span className="explore-row-number">{num(start+i+1)}</span><span className="explore-row-text"><strong>{p.title}</strong><small>{t(p.country||'')} / {p.year}</small></span><span className="explore-row-arrow" aria-hidden="true">↗</span></button>)}
 </div></div>
 <div className="explore-editorial-preview" ref={preview} style={{'--explore-mat':colors.mat,'--explore-mat-ink':colors.ink}}>
 <a className="explore-editorial-art" href={'/projects/'+project.slug} aria-label={t('View project')+' — '+project.title} data-project-cover={project.slug}><Artwork key={project.slug} project={project} large loading="eager"/><span aria-hidden="true">{num(start+items.indexOf(project)+1)}</span></a>
 <div className="explore-preview-mobile-nav" role="group" aria-label={t('Explore')}><button type="button" disabled={activeIndex===0} aria-label={t('Previous image')} onClick={()=>movePreview(-1)}>←</button><span>{num(start+activeIndex+1)} / {num(projects.length)}</span><button type="button" disabled={activeIndex===items.length-1} aria-label={t('Next image')} onClick={()=>movePreview(1)}>→</button></div>
 <div className="explore-editorial-caption"><div><p>{t(project.country||'')} / {project.year}</p><h2>{project.title}</h2></div><a href={'/projects/'+project.slug}>{t('View project')} ↗</a></div>
 </div>
 </div>
 {projects.length>PAGE_SIZE&&<nav className="explore-editorial-pages" aria-label={t('Pagination')}><button type="button" disabled={page===1} onClick={()=>onPage?.(page-1)} aria-label={t('Previous page')}>←</button><span>{page} / {Math.ceil(projects.length/PAGE_SIZE)}</span><button type="button" disabled={page*PAGE_SIZE>=projects.length} onClick={()=>onPage?.(page+1)} aria-label={t('Next page')}>→</button></nav>}
 </section>;
}
