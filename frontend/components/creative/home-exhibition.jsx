'use client';
import {useState} from 'react';
import {usePreferences} from '../preferences';
import {Artwork} from './shared';
import './home-exhibition.css';
export default function HomeExhibition({exhibition}){
 const {t}=usePreferences(),[open,setOpen]=useState(false);
 if(!exhibition)return null;
 const {title,description,projects}=exhibition;
 const card=(p,i)=><a key={p.slug} href={'/projects/'+p.slug} className="exhibition-work" data-project-cover={p.slug}><div className="exhibition-art"><Artwork project={p} large={i===0} previewOnly={i!==0} sizes={i===0?'(max-width:700px) 90vw, 48vw':'(max-width:700px) 65vw, 28vw'} loading="lazy"/></div><span>{String(i+1).padStart(2,'0')} / {p.title}<i aria-hidden="true">↗</i></span></a>;
 return <section className="home-exhibition" aria-label={t('The exhibition')} data-editorial-reveal>
 <div className="exhibition-intro"><div className="exhibition-heading"><p className="eyebrow">{t('The exhibition')} / {String(projects.length).padStart(2,'0')}</p><h3>{title}</h3></div><div className="exhibition-actions">{description&&<p>{description}</p>}{projects.length>2&&<button type="button" aria-expanded={open} aria-controls="exhibition-more" onClick={()=>setOpen(v=>!v)}>{t(open?'Close':'View collection')} <span aria-hidden="true">{open?'−':'+'}</span></button>}</div></div>
 <div className="exhibition-leads">{projects.slice(0,2).map(card)}</div>
 <div id="exhibition-more" className="exhibition-more" hidden={!open}>{open&&projects.slice(2).map((p,i)=>card(p,i+2))}</div>
 </section>;
}
