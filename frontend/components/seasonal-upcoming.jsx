'use client';
import {useEffect,useState} from 'react';
import {upcomingEditions} from '@/lib/seasonal-upcoming';
import {editionMetadata,editionPalettes} from '@/lib/seasonal-admin-catalog';
import {useAdminPreferences} from './admin-language';
export default function SeasonalUpcoming({config,onChoose,limit=3}){
 const {locale,t}=useAdminPreferences(),tr=locale==='tr';
 const [now,setNow]=useState(null);
 useEffect(()=>{const update=()=>setNow(new Date());update();const timer=setInterval(update,60000);return()=>clearInterval(timer)},[]);
 if(!now)return null;
 const rows=upcomingEditions(now,config||{},limit),mode=config?.mode||'auto';
 const format=iso=>new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(iso+'T12:00:00Z'));
 return <section className="studio-upcoming"><h2>{tr?'Yaklaşan özel günler':'Upcoming editions'}</h2>{mode!=='auto'&&<p>{tr?'Otomatik takvim önizlemesi; sitenin şu anki modu farklı.':'Automatic calendar preview; the website is currently in a different mode.'}</p>}<div className="studio-upcoming-list">{rows.map(row=><button type="button" key={row.id+row.start} onClick={()=>onChoose?.(row.id)}><span className="studio-upcoming-swatches">{Object.values(editionPalettes[row.id]?.light||{}).map((color,i)=><i key={i} style={{background:color}}/>)}</span><span><strong>{t(editionMetadata[row.id]?.[0]||row.id)}</strong><small>{format(row.start)}{row.end!==row.start?' – '+format(row.end):''}</small></span>{row.active&&<small>{tr?'Bugün':'Today'}</small>}<span aria-hidden="true">↗</span></button>)}</div>{!rows.length&&<p>{tr?'Önümüzdeki 400 gün için etkin tema yok.':'No enabled editions in the next 400 days.'}</p>}<small>{tr?'KRM takvimine göre · İstanbul saati':'Based on the KRM calendar · Istanbul time'}</small></section>
}
