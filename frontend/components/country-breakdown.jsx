'use client';
import {useState} from 'react';
import {useAdminPreferences} from './admin-language';
export default function CountryBreakdown({data}){
 const {locale,t}=useAdminPreferences(),[expanded,setExpanded]=useState(false);
 const display=new Intl.DisplayNames(locale,{type:'region'});
 const rows=Object.entries(data?.values||{}).map(([code,count])=>[code,display.of(code)||code,count]).sort((a,b)=>b[2]-a[2]||a[0].localeCompare(b[0]));
 const format=n=>Number(n).toLocaleString(locale);
 const known=data?.known??0, unknown=data?.unknown??0,total=known+unknown;
 const row=([code,name,count])=><div className="studio-breakdown" key={code}><span>{name}</span><meter min={0} max={Math.max(1,total)} value={count}/><strong>{format(count)} · {total?Math.round(count/total*100):0}%</strong></div>;
 return <section className="studio-chart-card">
 <h2>{t('Visitor countries')}</h2>
 {!data?<p>{t('Country collection is not configured.')}</p>:<>
 <p className="admin-hint">{t('Estimated country-level page views, not unique visitors.')}</p>
 {!data.configured&&<p className="admin-hint">{t('Country collection is currently disabled; recorded totals remain visible.')}</p>}
 <p>{format(known)} / {format(total)} {t('page views with country information')}</p>
 {!known&&<p>{t('No country attribution recorded yet.')}</p>}
 {rows.slice(0,expanded?rows.length:10).map(row)}
 {rows.length>10&&<button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{t(expanded?'Show less':'Show all countries')}</button>}
 {unknown>0&&row(['unknown',t('Unknown / earlier views'),unknown])}
 </>}
 </section>;
}
