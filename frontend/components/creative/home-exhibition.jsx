'use client';
import {useState} from 'react';
import {usePreferences} from '../preferences';
import {Artwork} from './shared';
import './home-exhibition.css';
export default function HomeExhibition({exhibition}){
 const {t}=usePreferences(),[open,setOpen]=useState(false);
 if(!exhibition)return null;
 const {title,description,projects}=exhibition;
 const card=(p,i,preview=false)=><a key={p.slug} href={'/projects/'+p.slug} className="exhibition-work" data-project-cover={p.slug}><div className="exhibition-art"><Artwork project={p} large={false} previewOnly sizes={preview?'(max-width:700px) 45vw, 26vw':'(max-width:700px) 45vw, 22vw'} loading="lazy"/></div><span>{p.title}<i aria-hidden="true">↗</i></span></a>;
 return <section className="home-exhibition" aria-label={t('The exhibition')} data-editorial-reveal>
 <div className="exhibition-overview">
  <div className="exhibition-intro"><div className="exhibition-heading"><p className="eyebrow">{t('The exhibition')}</p><h3>{title}</h3></div>{description&&<p className="exhibition-description">{description}</p>}<button type="button" aria-expanded={open} aria-controls="exhibition-more" onClick={()=>setOpen(v=>!v)}>{t(open?'Close':'View collection')} <span aria-hidden="true">{open?'−':'↗'}</span></button></div>
  <div className="exhibition-leads">{projects.slice(0,3).map((p,i)=>card(p,i,true))}</div>
 </div>
 <div id="exhibition-more" className="exhibition-more" hidden={!open}>{open&&projects.map((p,i)=>card(p,i))}</div>
 </section>;
}
