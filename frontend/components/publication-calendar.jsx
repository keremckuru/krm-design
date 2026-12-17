'use client';
import {useState} from 'react';
import {useAdminPreferences} from './admin-language';
import {publicationCalendarEntries} from '../lib/publication-schedule';
export default function PublicationCalendar({projects,onChoose,disabled}){
 const {t,locale}=useAdminPreferences();
 const [month,setMonth]=useState(()=>new Date(Date.now()+10800000).toISOString().slice(0,7));
 const move=delta=>setMonth(current=>{const [y,m]=current.split('-').map(Number);return new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7);});
 const dateFormat=new Intl.DateTimeFormat(locale,{timeZone:'Europe/Istanbul',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const monthLabel=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));
 const entries=publicationCalendarEntries(projects).filter(e=>new Date(Date.parse(e.scheduledAt)+10800000).toISOString().slice(0,7)===month);
 return <section className="studio-publication-calendar" aria-label={t('Publication calendar')}><header><h2>{t('Publication calendar')}</h2><div className="studio-calendar-nav"><button type="button" onClick={()=>move(-1)} aria-label={t('Previous month')}>←</button><span aria-live="polite">{monthLabel}</span><button type="button" onClick={()=>move(1)} aria-label={t('Next month')}>→</button></div></header><small>Europe/Istanbul</small><div className="studio-calendar-list">{entries.length?entries.map(entry=><button type="button" disabled={disabled} key={entry.slug} onClick={()=>onChoose(projects.find(p=>p.slug===entry.slug))}><span>{entry.title}</span><time dateTime={entry.scheduledAt}>{dateFormat.format(new Date(entry.scheduledAt))}</time></button>):<p>{t('No scheduled publications this month.')}</p>}</div></section>;
}
