'use client';
import {useEffect,useState} from 'react';
import Image from 'next/image';
import {mediaThumbnailUrl} from '@/lib/media';
import {usePreferences} from './preferences';
import {sortLabels} from '@/lib/portfolio-discovery';
import {heroDay} from '../../backend/src/hero-calendar';

const label = mode => mode==='daily-random'?'Daily Random':'Manual Selection';
function Preview({project,empty}) {
  return project?<div className="hero-selection"><Image src={mediaThumbnailUrl(project.cover)} alt="" width={64} height={80} sizes="64px" unoptimized={project.cover.startsWith('/api/media/')}/><strong>{project.title}</strong></div>:<p className="admin-hint">{empty}</p>;
}
export default function HomepageHeroSettings({settings,onChange,ready,disabled,projects,savedSettings}) {
  const {locale}=usePreferences();
  const [query,setQuery]=useState(''),[today,setToday]=useState(null),[error,setError]=useState('');
  useEffect(()=>{
    if(!ready)return;
    let active=true,loadedDay=null;
    const refresh=async()=>{
      try{
        const response=await fetch('/api/homepage-hero',{cache:'no-store'});
        if(!response.ok)throw new Error('Could not load today’s featured project.');
        const value=await response.json();
        if(active){setToday(value);loadedDay=value.day;setError('');}
      }catch(err){if(active){setToday(null);setError(err.message);}}
    };
    refresh();
    const timer=setInterval(()=>{if(heroDay()!==loadedDay)refresh();},60000);
    return ()=>{active=false;clearInterval(timer);};
  },[ready,savedSettings,projects]);
  const manual=projects.find(p=>p.slug===settings.homepageHero&&p.published&&p.images?.[0]);
  const mode=settings.homepageHeroMode||'manual';
  const savedMode=savedSettings?JSON.parse(savedSettings).homepageHeroMode||'manual':'manual';
  return <details open className="editor-section"><summary>Homepage Hero</summary>
    <label>Hero selection mode<select disabled={!ready||disabled} value={mode} onChange={e=>onChange({...settings,homepageHeroMode:e.target.value})}><option value="manual">Manual Selection</option><option value="daily-random">Daily Random</option></select></label>
    <p className="admin-hint">Your manual selection is preserved in Daily Random mode and restored when you switch back. Save settings to apply mode or project changes. Portfolio order is unaffected.</p>
    <p role="status">Current mode: {ready?label(today?.mode||savedMode):'Loading settings…'} (saved)</p>
    <h3>Today’s featured project</h3>
    <p className="admin-hint">{today?.day} · Europe/Istanbul. Daily Random keeps one project for the calendar day; an unavailable project is replaced safely.</p>
    {error?<p role="alert">{error}</p>:<Preview project={today?.project} empty={today?'No available featured project.':'Loading today’s selection…'}/>}
    <h3>Manual selection {mode==='daily-random'?'— preserved':''}</h3>
    <input aria-label="Search homepage hero projects" placeholder="Search projects" value={query} onChange={e=>setQuery(e.target.value)}/>
    <label>Selected hero<select disabled={!ready||disabled} value={settings.homepageHero||''} onChange={e=>onChange({...settings,homepageHero:e.target.value||null})}><option value="">No hero</option>
      {settings.homepageHero&&!projects.some(p=>p.slug===settings.homepageHero&&p.published)&&<option value={settings.homepageHero}>Unavailable — choose another project</option>}
      {sortLabels(projects.filter(p=>p.published),locale,p=>p.title).filter(p=>p.slug===settings.homepageHero||[p.title,p.team,p.country,p.brand].some(v=>v?.toLowerCase().includes(query.toLowerCase()))).map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}
    </select></label>
    <Preview project={manual?{title:manual.title,cover:manual.images[0]}:null} empty={settings.homepageHero?'The preserved manual project is currently unavailable.':'No manual project selected.'}/>
  </details>;
}
