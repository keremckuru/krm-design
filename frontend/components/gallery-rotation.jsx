'use client';
import {useState} from 'react';
import {useAdminPreferences} from './admin-language';
import {mediaThumbnailUrl} from '@/lib/media';
import {defaults,eligible,rotation,fits,galleryProjects} from '@/lib/gallery-rotation';
import './gallery-rotation.css';

export default function GalleryRotation({settings,onChange,projects,disabled}){
  const {locale}=useAdminPreferences();
  const tr=(en,turkish)=>locale==='tr'?turkish:en;
  const [panel,setPanel]=useState(null),[query,setQuery]=useState('');
  const context=settings.galleryContext;
  if(!context)return null;
  const value=settings.gallery||defaults, {pool,locks,mode}=value;
  const auto=mode==='weekly';
  const candidates=projects.filter(eligible);
  const allowed=p=>!pool.length||pool.includes(p.slug);
  const items=rotation(projects,value,context);
  const slots=items.map(item=>projects.find(p=>p.slug===item?.slug));
  const preview=galleryProjects(projects,items);
  const update=patch=>onChange({...settings,gallery:{...value,...patch}});
  const open=next=>{setPanel(next);setQuery('');};
  const edition=slugs=>({week:context.week,slugs});
  const ids=slots.map(p=>p?.slug||null);
  function pin(i){
    open(null);
    const next=Array.from({length:6},(_,j)=>locks[j]||null);
    next[i]=next[i]?null:ids[i];
    update({locks:next,edition:edition(ids)});
  }
  function shuffle(){
    const seed=value.seed+1;
    const next=rotation(projects,{...value,seed,edition:edition([])},{...context,current:[]});
    update({seed,edition:edition(next.map(p=>p?.slug||null))});
    open(null);
  }
  function replace(slug){
    const other=ids.indexOf(slug);
    if(other!==-1)ids[other]=ids[panel];
    ids[panel]=slug;
    update({edition:edition(ids)});
    open(null);
  }
  function star(slug){
    const next=pool.includes(slug)?pool.filter(s=>s!==slug):[...new Set([...pool,...locks.filter(Boolean),slug])];
    update({pool:next});
  }
  const picker=panel==='pool';
  const available=candidates.filter(p=>{
    if(!picker){
      const other=ids.indexOf(p.slug);
      if(!allowed(p)||other===panel||locks.includes(p.slug))return false;
      if(other===-1&&!fits(p,slots.filter((_,i)=>i!==panel)))return false;
    }
    return [p.title,p.country,p.team,p.brand].join(' ').toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale).trim());
  }).sort((a,b)=>Number(pool.includes(b.slug))-Number(pool.includes(a.slug)));
  const missing=[...new Set([...pool,...locks.filter(Boolean)])].filter(s=>!candidates.some(p=>p.slug===s));
  return <details className="editor-section krm-rotation">
    <summary>{tr('Homepage gallery','Ana sayfa vitrini')}</summary>
    <div className="krm-rotation-tools">
      {['weekly','manual'].map(m=><button key={m} type="button" disabled={disabled} aria-pressed={mode===m} onClick={()=>{update({mode:m});open(null);}}>
        {m==='weekly'?tr('Weekly auto','Haftalık otomatik'):tr('Manual','Manuel')}</button>)}
    </div>
    <p className="admin-hint">{auto?tr('Mondays at 00:00 Istanbul time. Only published homepage projects with at least three images qualify.','Pazartesi 00.00’da İstanbul saatine göre yenilenir. Ana sayfaya açık ve en az üç görselli yayındaki projeler seçilir.'):tr('Uses the first six homepage projects in portfolio order.','Portföy sırasındaki ana sayfaya açık ilk altı proje gösterilir.')}</p>
    {auto&&<p className="admin-hint">{tr("The first slot favors featured work. Lock a project to keep it across weeks.","İlk sırada öne çıkan projelere öncelik verilir. Bir projeyi sonraki haftalarda da aynı sırada tutmak için kilitle.")}</p>}
    {auto&&<div className="krm-rotation-tools">
      <button type="button" disabled={disabled} aria-pressed={picker} onClick={()=>open(picker?null:'pool')}>☆ {tr("Editor’s pool","Editör havuzu")} · {pool.length||tr('All','Tümü')}</button>
      <button type="button" disabled={disabled||!slots.some((p,i)=>p&&!locks[i])} onClick={shuffle}>↻ {tr('Shuffle','Karıştır')}</button>
      <button type="button" disabled={disabled} aria-pressed={value.covers} onClick={()=>update({covers:!value.covers})}>{value.covers?'✓ ':''}{tr('Rotate covers','Kapakları döndür')}</button>
    </div>}
    <p className="admin-hint">{tr('Preview · Save settings to publish','Önizleme · Yayınlamak için ayarları kaydet')}</p>
    <div className="krm-rotation-grid">
      {slots.map((p,i)=>{
        const project=preview.find(q=>q.slug===p?.slug);
        return <div key={i} className="krm-rotation-card">
          <div className="krm-rotation-art">{project?.images.slice(0,3).map((src,j)=><img key={j} loading="lazy" alt="" src={mediaThumbnailUrl(src)}/>)}</div>
          <strong>0{i+1} · {p?.title||'—'}</strong>
          {auto&&<div className="krm-rotation-tools">
            <button type="button" disabled={disabled||(!locks[i]&&(!p||!eligible(p)))} aria-pressed={!!locks[i]} onClick={()=>pin(i)}>{locks[i]&&locks[i]!==p?.slug?tr('Clear old lock','Eski kilidi kaldır'):locks[i]?tr('Unlock','Kilidi aç'):tr('Lock','Kilitle')}</button>
            <button type="button" disabled={disabled||!!locks[i]} aria-pressed={panel===i} onClick={()=>open(panel===i?null:i)}>{tr('Swap','Değiştir')}</button>
          </div>}
        </div>;
      })}
    </div>
    {auto&&preview.length<6&&<p className="admin-hint">{tr('For six slots, add more teams and countries. Max two per country, one per team.','Altı sıra için daha fazla takım ve ülke ekle. Ülke başına en fazla iki, takım başına bir proje seçilir.')}</p>}
    {auto&&missing.length>0&&<button type="button" disabled={disabled} onClick={()=>update({pool:pool.filter(s=>!missing.includes(s)),locks:locks.map(s=>missing.includes(s)?null:s)})}>{tr('Remove unavailable projects','Uygun olmayan projeleri kaldır')} ({missing.length})</button>}
    {auto&&panel!==null&&<div className="krm-rotation-picker">
      <div className="krm-rotation-tools">
        <strong>{picker?tr('Star to limit the pool. No stars includes all eligible projects.','Havuzu sınırlamak için yıldızla. Yıldız yoksa tüm uygun projeler dahil edilir.'):tr('Replace or swap slot','Değiştirilecek sıra')+' 0'+(panel+1)}</strong>
        {picker&&pool.length>0&&<button type="button" disabled={disabled} onClick={()=>update({pool:[]})}>{tr('Use all','Tümünü kullan')}</button>}
        <button type="button" onClick={()=>open(null)}>{tr('Done','Bitti')}</button>
      </div>
      <input type="search" aria-label={tr('Find a project','Proje ara')} placeholder={tr('Project, team, country…','Proje, takım, ülke…')} value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="krm-rotation-options">
        {available.map(p=><button type="button" key={p.slug} disabled={disabled||(picker&&locks.includes(p.slug)&&pool.includes(p.slug))} aria-pressed={picker?pool.includes(p.slug):undefined} onClick={()=>picker?star(p.slug):replace(p.slug)}>
          <img loading="lazy" alt="" src={mediaThumbnailUrl(p.images[0])}/>
          <span>{p.title}<small>{p.country} · {p.year}</small></span>
          {picker?(pool.includes(p.slug)?'★':'☆'):ids.includes(p.slug)?'⇄':'↗'}
        </button>)}
        {!available.length&&<p>{tr('No matching projects','Uygun proje bulunamadı')}</p>}
      </div>
    </div>}
  </details>;
}
