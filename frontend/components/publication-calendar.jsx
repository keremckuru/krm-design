'use client';
import {useState} from 'react';
import {useAdminPreferences} from './admin-language';
import {publicationCalendarEntries,publicationMonthGrid} from '../lib/publication-schedule';
const dayOf=at=>new Date(Date.parse(at)+10800000).toISOString().slice(0,10);
export default function PublicationCalendar({projects,onChoose,disabled}){
 const {t,locale}=useAdminPreferences();
 const today=dayOf(new Date().toISOString());
 const [month,setMonth]=useState(()=>today.slice(0,7)),[selected,setSelected]=useState(null);
 const move=delta=>{setSelected(null);setMonth(current=>{const [y,m]=current.split('-').map(Number);return new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7);});};
 const dateFormat=new Intl.DateTimeFormat(locale,{timeZone:'Europe/Istanbul',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const monthLabel=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));
 const weekday=new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'});
 const dayLabel=new Intl.DateTimeFormat(locale,{dateStyle:'full',timeZone:'UTC'});
 const entries=publicationCalendarEntries(projects).filter(e=>dayOf(e.scheduledAt).slice(0,7)===month);
 const counts=new Map();for(const e of entries){const day=dayOf(e.scheduledAt);counts.set(day,(counts.get(day)||0)+1);}
 const visible=selected?entries.filter(e=>dayOf(e.scheduledAt)===selected):entries;
 return <section className="studio-publication-calendar" aria-label={t('Publication calendar')}>
  <header><h2>{t('Publication calendar')}</h2><div className="studio-calendar-nav"><button type="button" onClick={()=>move(-1)} aria-label={t('Previous month')}>←</button><span aria-live="polite">{monthLabel}</span><button type="button" onClick={()=>move(1)} aria-label={t('Next month')}>→</button></div></header>
  <div className="studio-calendar-meta"><small>Europe/Istanbul</small><button type="button" onClick={()=>{setMonth(today.slice(0,7));setSelected(null);}}>{t('Today')}</button></div>
  <div className="studio-calendar-grid">
   {Array.from({length:7},(_,i)=><span className="studio-calendar-weekday" key={i}>{weekday.format(new Date(Date.UTC(2024,0,1+i)))}</span>)}
   {publicationMonthGrid(month).map(cell=><button type="button" key={cell.day} disabled={!cell.inMonth} aria-pressed={selected===cell.day} aria-current={today===cell.day?'date':undefined} aria-label={dayLabel.format(new Date(cell.day+'T12:00:00Z'))+', '+(counts.get(cell.day)||0)+' '+t('Scheduled').toLocaleLowerCase(locale)} onClick={()=>setSelected(current=>current===cell.day?null:cell.day)}><span>{cell.number}</span>{!!counts.get(cell.day)&&<strong>{counts.get(cell.day)}</strong>}</button>)}
  </div>
  {selected&&<div className="studio-calendar-meta"><span>{dayLabel.format(new Date(selected+'T12:00:00Z'))}</span><button type="button" onClick={()=>setSelected(null)}>{t('Show entire month')}</button></div>}
  <div className="studio-calendar-list">{visible.length?visible.map(entry=><button type="button" disabled={disabled} key={entry.slug} onClick={()=>onChoose(projects.find(p=>p.slug===entry.slug))}><span>{entry.title}</span><time dateTime={entry.scheduledAt}>{dateFormat.format(new Date(entry.scheduledAt))}</time></button>):<p>{t(selected?'No scheduled publications on this day.':'No scheduled publications this month.')}</p>}</div>
 </section>;
}
