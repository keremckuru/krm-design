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
function WorldReach({countries}){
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
  if(!features)return <p>{tr?'Harita yüklenemedi. Aşağıdaki listeyi kullan.':'Map unavailable. Use the country list below.'}</p>;
  return <section className="studio-chart-card growth-map">
    <div className="growth-line"><h2>{tr?'Dünya haritası':'World reach'}</h2>
      <select aria-label={tr?'Ülke':'Country'} value={code} onChange={e=>select(e.target.value)}>
        {ranking.map(k=><option value={k} key={k}>{names.of(k)} · {counts[k]}</option>)}
      </select>
    </div>
    <svg role="img" aria-label={tr?'Ülkelere göre sayfa görüntülemeleri':'Page views by country'} viewBox="0 0 720 350">
      {features.map(({code:k,path,name})=><path key={name} d={path} fillRule="evenodd" stroke="var(--paper)" strokeWidth=".7"
        fill={code===k?'var(--acid)':'var(--ink)'} fillOpacity={code===k?1:counts[k]?0.28+0.68*Math.sqrt(counts[k]/max):.09}
        style={{cursor:counts[k]?'pointer':'default'}} onClick={()=>{if(counts[k])select(k);}}>
        <title>{k?names.of(k):name} · {counts[k]||0}</title></path>)}
    </svg>
    <strong aria-live="polite">{names.of(code)} · {counts[code]} {tr?'görüntüleme':'views'} · {Math.round(100*counts[code]/countries.known)}%</strong>
    <small>{tr?'Ülkesi belirlenen görüntülemeler içindeki pay. Küçük bölgeler için listeyi kullan.':'Share of views with a known country. Use the list for small regions.'}</small>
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
  return <div className="growth">
    <section className="studio-chart-card">
      <div className="growth-line"><h2>{tr?'Portfolyodan teklife':'Portfolio to inquiry'}</h2>
        <CopyText value={summary} label={period==='7'?(tr?'Haftalık raporu kopyala':'Copy weekly report'):(tr?'Raporu kopyala':'Copy report')}/>
      </div>
      <div className="studio-metrics">{metrics.map(([label,n])=><div key={label}><small>{label}</small><strong>{n??'—'}</strong></div>)}</div>
      <p>{tr?'İletişim sayfasına doğrudan yönlendiren kaynaklar':'Referrals directly to Contact'} · Instagram {g.social.instagram} / LinkedIn {g.social.linkedin}</p>
      <small>{tr?'İlk dört sayı sayfa görüntülemesidir. Talepler aynı dönemde gelen, çöpte olmayan site başvurularıdır. İşe dönüşenler devam eden veya tamamlanan başvurulardır. Kişi ya da oturum eşleştirmesi yapılmaz.':'First four counts are page views. Website inquiries exclude manual and trashed jobs. Started or completed counts the current status of these inquiries. No visitor or session matching.'}</small>
      {leads?.inquiries===0&&!!g.days&&<p>{!g.pages.contact?
        (tr?'İletişim görüntülemesi kaydedilmedi. Hikâyede teklif formuna doğrudan bağlantı dene.':'No Contact views recorded. Try a direct link from a Story.'):
        (tr?'İletişim görüntülendi, kayıtlı site talebi yok. Bir sonraki denemede formu mobilde kontrol et ve istenen bilgileri sadeleştir.':'Contact received views but no recorded inquiries. Check the mobile form and test a shorter brief.')}</p>}
    </section>
    {data.countries?.known>0&&<WorldReach countries={data.countries}/>}
    <div className="studio-analytics-grid">{[[tr?'Takımlar':'Teams',g.teams],[tr?'Ana markalar':'Primary brands',g.brands]].map(([name,rows])=>
      <section className="studio-chart-card" key={name}><h2>{name}</h2>
        {!rows.length&&<small>{tr?'Henüz veri yok.':'No recorded views.'}</small>}
        {rows.map(row=><div className="studio-breakdown" key={row.name}><span>{row.name}</span><meter min="0" max={rows[0].views} value={row.views}/><b>{row.views}</b></div>)}
      </section>)}</div>
    {period!=='all'&&<section className="studio-chart-card"><h2>{tr?'Yükselen projeler':'Trending projects'}</h2>
      <small>{tr?'Önceki ve seçili dönemde veri bulunan günler':'Recorded days in previous and selected periods'} · {g.priorDays}/{period} → {g.days}/{period}</small>
      {g.trending.map(row=><a key={row.slug} className="growth-trend" href={'/projects/'+row.slug} target="_blank" rel="noopener noreferrer">
        <strong>{row.title}</strong><span>{row.before} → {row.views} (+{row.views-row.before})</span></a>)}
      {!g.trending.length&&<p>{tr?'Karşılaştırılabilir artış yok.':'No comparable increase recorded.'}</p>}
    </section>}
  </div>;
}
