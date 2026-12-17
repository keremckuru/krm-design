'use client';
import {useState} from 'react';
import {useAdminPreferences as usePreferences} from './admin-language';
import {EXHIBITION_MAX,EXHIBITION_MIN,exhibitionChoices} from '../lib/exhibition';
import './creative/home-exhibition.css';
export default function ExhibitionSettings({settings,onChange,projects,ready,disabled}){
 const {t,locale}=usePreferences(),[query,setQuery]=useState(''),[candidate,setCandidate]=useState(''),[collection,setCollection]=useState('');
 const value=settings.exhibition||{enabled:false,title:'',description:'',slugs:[]},locked=!ready||disabled;
 const {eligible,groups}=exhibitionChoices(projects,locale),bySlug=new Map(eligible.map(p=>[p.slug,p]));
 const selected=groups.find(g=>g.id===collection),remaining=EXHIBITION_MAX-value.slugs.length;
 const additions=selected?.members.filter(p=>!value.slugs.includes(p.slug))||[];
 const update=patch=>onChange({...settings,exhibition:{...value,...patch}});
 const move=(i,d)=>{const slugs=[...value.slugs];[slugs[i],slugs[i+d]]=[slugs[i+d],slugs[i]];update({slugs});};
 const matches=p=>[p.title,p.country,p.team,p.brand,p.kitCollection?.title].some(x=>String(x||'').toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale)));
 const available=(selected?selected.members:eligible).filter(p=>!value.slugs.includes(p.slug)&&matches(p));
 const valid=value.title.trim()&&value.slugs.length>=EXHIBITION_MIN&&value.slugs.every(s=>bySlug.has(s));
 return <details className="editor-section studio-exhibition-settings"><summary>{t('Portfolio collection')}</summary>
 <p className="admin-hint">{t('Choose 4–6 published projects. The exhibition is hidden when disabled.')}</p>
 <label className="studio-exhibition-toggle"><input type="checkbox" checked={value.enabled} disabled={locked||(!valid&&!value.enabled)} onChange={e=>update({enabled:e.target.checked})}/><span>{t('Show exhibition')}</span></label>
 <div className="studio-exhibition-source">
 <label>{t('Existing kit collections')}<select value={selected?.id||''} disabled={locked} onChange={e=>{setCollection(e.target.value);setQuery('');setCandidate('');}}><option value="">{t('All projects')}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.title} ({g.members.length})</option>)}</select></label>
 {selected&&<><p className="admin-hint">{t('Published projects in this collection: {count}',{count:selected.members.length})}</p>
 <button type="button" disabled={locked||!additions.length||additions.length>remaining} onClick={()=>{update({title:value.title.trim()?value.title:selected.title.slice(0,100),slugs:[...value.slugs,...additions.map(p=>p.slug)]});setCandidate('');}}>{t('Add collection projects')} ({additions.length})</button>
 {additions.length>remaining&&<p className="admin-hint">{t('Not enough space for the whole collection. Select individual projects below.')}</p>}</>}
 <p className="admin-hint">{t('Add projects from one or more existing collections, or choose manually. The selection is saved independently.')}</p>
 </div>
 <label>{t('Exhibition title')}<input maxLength={100} value={value.title} disabled={locked} onChange={e=>update({title:e.target.value})}/></label>
 <label>{t('Exhibition description')}<textarea maxLength={500} rows={3} value={value.description} disabled={locked} onChange={e=>update({description:e.target.value})}/></label>
 <p className="admin-hint">{t('Selected projects: {count} / 6',{count:value.slugs.length})}</p>
 <ol className="studio-exhibition-order">{value.slugs.map((slug,i)=><li key={slug}><span>{bySlug.get(slug)?.title||slug} {!bySlug.has(slug)&&' — '+t('Unavailable')}</span><div><button type="button" disabled={locked||i===0} aria-label={t('Move image earlier')} onClick={()=>move(i,-1)}>↑</button><button type="button" disabled={locked||i===value.slugs.length-1} aria-label={t('Move image later')} onClick={()=>move(i,1)}>↓</button><button type="button" disabled={locked} aria-label={t('Remove')} onClick={()=>update({slugs:value.slugs.filter(s=>s!==slug)})}>×</button></div></li>)}</ol>
 <input aria-label={t('Search projects')} placeholder={t('Search projects')} value={query} onChange={e=>{setQuery(e.target.value);setCandidate('');}} disabled={locked}/>
 <select aria-label={t('Selected project /')} value={available.some(p=>p.slug===candidate)?candidate:''} disabled={locked||remaining<=0} onChange={e=>setCandidate(e.target.value)}><option value="">—</option>{available.map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}</select>
 <button type="button" disabled={locked||!available.some(p=>p.slug===candidate)||remaining<=0} onClick={()=>{update({slugs:[...value.slugs,candidate],...(!value.title.trim()&&selected?{title:selected.title.slice(0,100)}:{})});setCandidate('');}}>{t('Add project')}</button>
 {value.enabled&&!valid&&<p role="alert">{t('An active exhibition needs a title and 4–6 projects.')}</p>}
 </details>;
}
