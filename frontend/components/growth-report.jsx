'use client';
import {useEffect,useState} from 'react';
import {useAdminPreferences} from './admin-language';
import {leadStats,mapFeature} from '../lib/growth.js';
import './growth.css';

export function CopyText({value,label}){
  const {locale}=useAdminPreferences(),[status,set]=useState(0);
  useEffect(()=>{set(0);},[value]);
  return <><button type="button" disabled={!value} onClick={async()=>{
    try{await navigator.clipboard.writeText(value);set(1);}catch{set(-1);}
  }}>{label}</button>
    {status===1&&<small role="status">{locale==='tr'?'Kopyalandı':'Copied'}</small>}
    {status===-1&&<textarea readOnly aria-label={label} value={value} onFocus={e=>e.target.select()}/>}
  </>;
}
export function WorldReach({countries}){
  const {locale}=useAdminPreferences(),tr=locale==='tr';
  const [features,setFeatures]=useState([]),[selected,select]=useState('');
  useEffect(()=>{
    let active=true;
    fetch('/countries.json').then(r=>r.json()).then(map=>{if(active)setFeatures(map.features.map(mapFeature));})
      .catch(()=>{if(active)setFeatures(null);});
    return ()=>{active=false;};
  },[]);
  const counts=countries.values,ranking=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);
  const code=ranking.includes(selected)?selected:ranking[0],max=counts[ranking[0]]||1;
  const names=new Intl.DisplayNames(locale,{type:'region'});
  const share=k=>Math.round(100*counts[k]/countries.known);
  return <section className="ins-panel growth-map">
    <div className="ins-head"><h2>{tr?'Ülkelere göre görüntülemeler':'Views by country'}</h2>
      <select aria-label={tr?'Ülke':'Country'} value={code} onChange={e=>select(e.target.value)}>
        {ranking.map(k=><option value={k} key={k}>{names.of(k)}</option>)}
      </select>
    </div>
    <div className="ins-geo">
     <div>
      {features?    <svg role="img" aria-label={tr?'Ülkelere göre sayfa görüntülemeleri':'Page views by country'} viewBox="0 0 720 350">
      {features.map(({code:k,path,name})=><path key={name} d={path} fillRule="evenodd" stroke="var(--paper)" strokeWidth=".7"
        fill={code===k?'var(--acid)':'var(--ink)'} fillOpacity={code===k?1:counts[k]?0.28+0.68*Math.sqrt(counts[k]/max):.09}
        style={{cursor:counts[k]?'pointer':'default'}} onClick={()=>{if(counts[k])select(k);}}>
        <title>{k?names.of(k):name} · {counts[k]||0}</title></path>)}
    </svg>
:<p>{tr?'Harita yüklenemedi.':'Map unavailable.'}</p>}
      <strong aria-live="polite">{names.of(code)} · {counts[code]} {tr?'görüntüleme':'views'} · {tr?'%'+share(code):share(code)+'%'}</strong>
     </div>
     <div className="ins-list">
      {ranking.map(k=><button key={k} aria-pressed={k===code} onClick={()=>select(k)}>
       <span>{names.of(k)}</span><b>{counts[k]}</b><small>{tr?'%'+share(k):share(k)+'%'}</small>
      </button>)}
     </div>
    </div>
    <p>{tr?'Ülkesi bilinen':'Known country'} · {countries.known}　 {tr?'Bilinmeyen':'Unknown'} · {countries.unknown||0}</p>
    <small>{tr?'Yüzdeler yalnızca ülkesi bilinen görüntülemeleri kapsar.':'Percentages use views with a known country.'}</small>
    {!countries.configured&&<p>{tr?'Ülke ölçümü kapalı. Geçmiş veriler gösteriliyor.':'Country collection is off. Showing historical data.'}</p>}
  </section>;
}
export function Ranking({title,rows,share}){
  const {locale,t}=useAdminPreferences();
  const sorted=rows.filter(([,n])=>Number.isFinite(n)).sort((a,b)=>b[1]-a[1]);
  const sum=sorted.reduce((s,r)=>s+r[1],0);
  return <section className="ins-panel"><h2>{title}</h2>
    {!sum?<p>{t('No recorded activity.')}</p>:sorted.map(([name,n])=>
      <div className="ins-row" key={name}><span>{name}</span>
       <i><i style={{width:100*n/sorted[0][1]+'%'}}/></i>
       <b>{n.toLocaleString(locale)}</b>
       {share&&<small>{(n/sum).toLocaleString(locale,{style:'percent'})}</small>}
      </div>)}
  </section>;
}
export default function GrowthReport({data,business,period}){
  const {locale}=useAdminPreferences(),tr=locale==='tr',g=data.growth;
  if(!g)return null;
  const end=data.updated.slice(0,10);
  const leads=business.state==='ready'?leadStats(business.rows,g.start,end):null;
  const metrics=[
    [tr?'Ana sayfa':'Home',g.pages.home],[tr?'Proje sayfaları':'Project pages',data.projectViews],
    [tr?'Hizmetler':'Services',g.pages.info],[tr?'İletişim':'Contact',g.pages.contact],
    [tr?'Site talepleri':'Website inquiries',leads?.inquiries],[tr?'İşe dönüşen':'Started or completed',leads?.won]
  ];
  const top=data.projects?.[0];
  const summary=['KRM Design · '+g.start+' — '+end+' UTC',
    ...metrics.map(([name,n])=>name+' · '+(n??'—')),
    'Instagram · '+(data.sources.instagram||0)+' / LinkedIn · '+(data.sources.linkedin||0),
    top&&((tr?'En çok görüntülenen':'Most viewed')+' · '+top.title+' ('+top.views+')'),
    g.trending[0]&&('↑ '+g.trending[0].title+' +'+(g.trending[0].views-g.trending[0].before)),
    tr?'Sayfa görüntülemeleri ve talep sayıları bağımsızdır.':'Page views and inquiry counts are independent.'
  ].filter(Boolean).join('\n');
  const stats=[[tr?'Toplam görüntüleme':'Total views',data.views],
    [tr?'İletişim görüntülemesi':'Contact views',g.pages.contact],
    [tr?'Teklif talebi':'Inquiries',leads?.inquiries],[tr?'İşe dönüşen':'Jobs won',leads?.won]];
  return <>
    <div className="ins-stats">{stats.map(([label,n])=>
      <div key={label}><span>{label}</span><strong>{n?.toLocaleString(locale)??'—'}</strong></div>)}
    </div>
    <div className="ins-head ins-summary">
     <div>
      {leads?.inquiries===0&&<b>{tr?'Bu dönemde siteden teklif talebi gelmedi.':'No website inquiries this period.'}</b>}
      {!leads&&<b>{tr?'Talep sayıları henüz yok.':'Inquiry counts unavailable.'}</b>}
      <small>{tr?'İletişim sayfasına doğrudan gelenler':'Direct referrals to Contact'} · Instagram {g.social.instagram} · LinkedIn {g.social.linkedin}</small>
     </div>
     <CopyText value={summary} label={period==='7'?(tr?'Haftalık raporu kopyala':'Copy weekly report'):(tr?'Raporu kopyala':'Copy report')}/>
    </div>
  </>;
}
