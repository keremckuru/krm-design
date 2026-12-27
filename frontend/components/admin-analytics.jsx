'use client';
import {useAdminPreferences} from './admin-language';
import GrowthReport,{WorldReach,Ranking} from './growth-report';
import PeriodComparison from './period-comparison';
import CountryBreakdown from './country-breakdown';
import {useEffect,useState} from 'react';
import {mediaThumbnailUrl} from '@/lib/media';
export default function AdminAnalytics({business}){
 const {t,locale}=useAdminPreferences(),tr=locale==='tr';
 const [tab,show]=useState('overview');
 const [period,setPeriod]=useState('7'),[data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;setData(null);setError('');fetch('/api/admin/analytics?period='+period+'&growth=1',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Analytics unavailable. Please retry.');const value=await r.json();if(active)setData(value);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[period]);
 const trend=data?.trend||[],peak=Math.max(1,...trend.map(row=>row.views));
 const date=iso=>new Date(iso).toLocaleDateString(locale,{day:'numeric',month:'short',timeZone:'UTC'});
 const labels=tr?['Genel bakış','Ülkeler','Tasarımlar']:['Overview','Countries','Designs'];
 return <section className="archive-statistics studio-analytics insights">
  <div className="ins-head">
   <h1>{t('Website performance')}</h1>
   <div className="ins-range">{['7','30','all'].map(id=><button key={id} aria-pressed={period===id} onClick={()=>setPeriod(id)}>{t((id==='all'?'90':id)+' days')}</button>)}</div>
  </div>
  <div className="ins-tabs">{['overview','countries','designs'].map((id,i)=>
   <button key={id} aria-pressed={tab===id} onClick={()=>show(id)}>{labels[i]}</button>)}</div>
  {error&&<p role="alert">{t(error)}</p>}
  {!data&&!error&&<p role="status">{t('Loading analytics…')}</p>}
  {data&&!data.enabled&&<p role="status">{data.reason||t('Analytics is not enabled.')}</p>}
  {data?.enabled&&<>
   {tab==='overview'&&<>
    <GrowthReport data={data} business={business} period={period}/>
    <div className="ins-pair">
     <section className="ins-panel">
      <h2>{tr?'Günlük görüntüleme':'Daily views'}</h2>
      {trend.length?<><div className="ins-bars">{trend.map(row=>
       <div key={row.day} tabIndex={0} aria-label={date(row.day)+' · '+row.views} style={{height:Math.max(1,100*row.views/peak)+'%'}}>
        <span>{date(row.day)} · {row.views}</span>
       </div>)}</div>
       <div className="ins-axis"><span>{date(trend[0].day)}</span><span>{tr?'En yüksek':'Peak'} · {peak}</span><span>{date(trend.at(-1).day)}</span></div></>:<p>{t('No recorded activity.')}</p>}
     </section>
     <Ranking title={tr?'Sayfa görüntülemeleri':'Views by page'} rows={[
      [tr?'Ana sayfa':'Home',data.growth?.pages.home],[tr?'Proje detayları':'Project details',data.projectViews],
      [tr?'Arşiv':'Archive',data.growth?.pages.portfolio],[tr?'İletişim':'Contact',data.growth?.pages.contact],[tr?'Hizmetler':'Services',data.growth?.pages.info]
     ]}/>
    </div>
    <div className="ins-pair">{[['Traffic sources',data.sources],['Devices',data.devices]].map(([name,values])=>
      <Ranking key={name} title={t(name)} rows={Object.entries(values||{}).map(([key,n])=>[t(key.replace(/[-_]/g,' ').replace(/^./,v=>v.toUpperCase())),n])} share/>)}</div>
    {period!=='all'&&<details className="ins-panel"><summary>{tr?'Önceki dönemle karşılaştır':'Compare periods'}</summary><PeriodComparison data={data} period={period}/></details>}
   </>}
   {tab==='countries'&&(data.countries?.known>0?<WorldReach countries={data.countries}/>:<CountryBreakdown data={data.countries}/>)}
   {tab==='designs'&&<>
    <div className="ins-pair">
     <section className="ins-panel"><h2>{t('Most popular projects')}</h2>
      {!data.projects?.length&&<p>{t('No project views recorded.')}</p>}
      {data.projects?.map(p=><a className="ins-project" href={'/projects/'+p.slug} key={p.slug} target="_blank" rel="noopener noreferrer">
       {p.thumbnail&&<img src={mediaThumbnailUrl(p.thumbnail)} width="36" height="44" alt="" loading="lazy"/>}
       <span>{p.title}</span><b>{p.views}</b></a>)}
     </section>
     <section className="ins-panel"><h2>{tr?'Yükselen projeler':'Trending projects'}</h2>
      {period==='all'?<p>{tr?'Artışı görmek için 7 veya 30 günü seç.':'Select 7 or 30 days to compare.'}</p>:<>
       <p>{tr?'Önceki dönem → Bu dönem':'Previous → Current'}</p>
       {data.growth?.trending.map(row=><a className="ins-project" key={row.slug} href={'/projects/'+row.slug} target="_blank" rel="noopener noreferrer">
        <span>{row.title}</span><b>{row.before} → {row.views} (+{row.views-row.before})</b></a>)}
       {!data.growth?.trending.length&&<p>{tr?'Henüz karşılaştırılabilir artış yok.':'No comparable increase yet.'}</p>}
       {data.growth&&<small>{tr?'Veri olan günler':'Recorded days'} · {data.growth.priorDays}/{period} → {data.growth.days}/{period}</small>}
      </>}
     </section>
    </div>
    <div className="ins-pair">{[['teams',tr?'Takımlar':'Teams'],['brands',tr?'Markalar':'Primary brands']].map(([id,title])=>
     <Ranking key={id} title={title} rows={(data.growth?.[id]||[]).map(r=>[r.name,r.views])}/>)}</div>
   </>}
   <details className="ins-note"><summary>{t('About these numbers')}</summary>
    <p>{tr?'Görüntülemeler tekil ziyaretçi sayısı değildir. Aynı kişi birden çok kez sayılabilir. Ülke ve cihaz bilgileri tahminidir. Kaynağı bilinmeyen ziyaretler doğrudan trafik olarak görünebilir.':'Views include repeat visits. Country and device are estimates. Unknown sources may appear as direct visits.'}</p>
    <p>{tr?'Talepler bu dönemde siteden gelen, çöp kutusunda olmayan formlardır. İşe dönüşenler bunların içinden devam eden veya tamamlananlardır. Formlar ziyaretçilerle eşleştirilmez.':'Inquiries exclude manual and trashed entries. Won work includes ongoing and completed inquiries from this period. Views and inquiries are independent.'}</p>
    <p>{tr?'Son 90 gün UTC saatine göre tutulur. Engellenen ölçümler eksik sayılabilir. IP adresi, kimlik, tam yönlendirme adresi veya sorgu bilgileri saklanmaz.':'Up to 90 UTC days are retained. Blocking and limits can reduce counts. No IPs, identifiers, full referrers or query parameters are stored.'}</p>
    {!!data.overflow&&<p>{tr?'Dağılıma eklenemeyen':'Excluded events'} · {data.overflow}</p>}
    <small>{tr?'Güncelleme':'Updated'} · {new Date(data.updated).toLocaleString(locale)}</small>
   </details>
  </>}
 </section>;
}
