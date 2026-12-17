'use client';
import {useState} from 'react';
import {useAdminPreferences as usePreferences} from './admin-language';
import {EXHIBITION_MAX,EXHIBITION_MIN} from '../lib/exhibition';
import './creative/home-exhibition.css';
export default function ExhibitionSettings({settings,onChange,projects,ready,disabled}){
 const {t}=usePreferences(),[query,setQuery]=useState(''),[candidate,setCandidate]=useState('');
 const value=settings.exhibition||{enabled:false,title:'',description:'',slugs:[]},locked=!ready||disabled;
 const eligible=projects.filter(p=>p.published&&!p.deleted&&p.images?.[0]),bySlug=new Map(eligible.map(p=>[p.slug,p]));
 const update=patch=>onChange({...settings,exhibition:{...value,...patch}});
 const move=(i,d)=>{const slugs=[...value.slugs];[slugs[i],slugs[i+d]]=[slugs[i+d],slugs[i]];update({slugs});};
 const available=eligible.filter(p=>!value.slugs.includes(p.slug)&&[p.title,p.country,p.team,p.brand].some(x=>String(x||'').toLowerCase().includes(query.toLowerCase())));
 const valid=value.title.trim()&&value.slugs.length>=EXHIBITION_MIN&&value.slugs.every(s=>bySlug.has(s));
 return <details className="editor-section studio-exhibition-settings"><summary>{t('Homepage exhibition')}</summary><p className="admin-hint">{t('Choose 4–6 published projects. The exhibition is hidden when disabled.')}</p>
 <label><span>{t('Show exhibition')}</span><input type="checkbox" checked={value.enabled} disabled={locked||(!valid&&!value.enabled)} onChange={e=>update({enabled:e.target.checked})}/></label>
 <label>{t('Exhibition title')}<input maxLength={100} value={value.title} disabled={locked} onChange={e=>update({title:e.target.value})}/></label>
 <label>{t('Exhibition description')}<textarea maxLength={500} rows={3} value={value.description} disabled={locked} onChange={e=>update({description:e.target.value})}/></label>
 <ol className="studio-exhibition-order">{value.slugs.map((slug,i)=><li key={slug}><span>{bySlug.get(slug)?.title||slug} {!bySlug.has(slug)&&' — '+t('Unavailable')}</span><div><button type="button" disabled={locked||i===0} aria-label={t('Move image earlier')} onClick={()=>move(i,-1)}>↑</button><button type="button" disabled={locked||i===value.slugs.length-1} aria-label={t('Move image later')} onClick={()=>move(i,1)}>↓</button><button type="button" disabled={locked} aria-label={t('Remove')} onClick={()=>update({slugs:value.slugs.filter(s=>s!==slug)})}>×</button></div></li>)}</ol>
 <input aria-label={t('Search projects')} placeholder={t('Search projects')} value={query} onChange={e=>{setQuery(e.target.value);setCandidate('');}} disabled={locked}/>
 <select aria-label={t('Selected project /')} value={available.some(p=>p.slug===candidate)?candidate:''} disabled={locked||value.slugs.length>=EXHIBITION_MAX} onChange={e=>setCandidate(e.target.value)}><option value="">—</option>{available.map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}</select>
 <button type="button" disabled={locked||!available.some(p=>p.slug===candidate)||value.slugs.length>=EXHIBITION_MAX} onClick={()=>{update({slugs:[...value.slugs,candidate]});setCandidate('');}}>{t('Add project')}</button>
 {value.enabled&&!valid&&<p role="alert">{t('An active exhibition needs a title and 4–6 projects.')}</p>}
 </details>;
}
