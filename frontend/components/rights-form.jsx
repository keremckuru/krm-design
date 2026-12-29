'use client';
import {useRef,useState} from 'react';
import {ArrowRight,Check} from 'lucide-react';
import MediaImage from './media-image';
import {usePreferences} from './preferences';
import {acquisitionService,rightsTypes} from '../lib/acquisition.js';
import {rightsCopy} from '../lib/acquisition-copy.js';
import {inquiryBudgets} from '../lib/studio-content.js';
import './quote-builder.css';
import './rights.css';

export default function RightsForm({project}){
  const {locale,t,ready}=usePreferences(),copy=rightsCopy(locale);
  const [state,setState]=useState('idle');
  const lock=useRef(false);
  const busy=state==='sending';
  async function submit(e){
    e.preventDefault();
    if(lock.current||!project)return;
    const form=e.currentTarget;
    const body=Object.fromEntries(new FormData(form));
    if(body.name.trim().length<2||body.message.trim().length<20){
      form.elements.namedItem(body.name.trim().length<2?'name':'message').focus();
      setState('invalid');return;
    }
    lock.current=true;setState('sending');
    try{
      const response=await fetch('/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...body,service:acquisitionService,referenceSlug:project.slug,deadline:''})});
      if(response.status===409){setState('closed');return;}
      if(!response.ok||!(await response.json()).ok)throw Error();
      setState('sent');
    }catch{setState('error');}finally{lock.current=false;}
  }
  const back=<a className="qb-link" href="/projects?availability=available">{t('Portfolio')} ↗</a>;
  if(!project)return <section className="section-wrap rights-closed"><h1>{copy.unavailable}</h1>{back}</section>;
  return <section className="qb rights-form" inert={!ready}>
    <aside className="qb-art" data-empty={!project.image}>
      {project.image&&<MediaImage className="qb-cover" src={project.image} alt="" width={1100} height={1350} priority/>}
      <div className="qb-caption"><div><a href={'/projects/'+project.slug}><bdi>{project.title}</bdi> ↗</a></div></div>
    </aside>
    <div className="qb-panel">
      <div className="qb-top"><span>{project.title}</span>{back}</div>
      {state==='sent'?<div className="qb-success" role="status"><Check size={38}/><h1>{t('Your inquiry has been received. Thank you — we’ll review your brief.')}</h1></div>:<>
        <h1>{copy.inquire}</h1>
        <form className="qb-submit" onSubmit={submit} aria-busy={busy}>
          <p>{copy.scope}</p>
          <fieldset disabled={busy}>
            <label>{t('What do you need?')}
              <select name="rights" required defaultValue=""><option value="" disabled>{t('Select service')}</option>
                {rightsTypes.map(id=><option key={id} value={id}>{copy[id]}</option>)}
              </select>
            </label>
            <div className="qb-fields">
              <label>{t('Your name')}<input name="name" required minLength={2} maxLength={120} autoComplete="name"/></label>
              <label>{t('Email')}<input name="email" type="email" required maxLength={200} autoComplete="email"/></label>
              <label>{t('Club / company')}<input name="company" maxLength={150} autoComplete="organization"/></label>
              <label>{t('Budget')}<select name="budget" defaultValue="I would like a quote">{inquiryBudgets.map(v=><option key={v} value={v}>{t(v)}</option>)}</select></label>
            </div>
            <label>{copy.use}<textarea rows={4} name="message" minLength={20} maxLength={8000} required/></label>
            <small>{t('Please enter at least {min} characters.',{min:20})}</small>
            <input className="honeypot" name="website" aria-hidden="true" tabIndex={-1} autoComplete="off"/>
            <small>{t('Your details are used only to review and respond to this inquiry.')}</small>
          </fieldset>
          {state==='closed'?<p role="alert">{copy.unavailable}</p>:<>
            {state==='error'&&<p role="alert">{t('Unable to send right now. Your details are still here; please try again.')}</p>}
            {state==='invalid'&&<p role="alert">{t('Please check this field.')}</p>}
            <button type="submit" className="qb-primary" disabled={busy}>{busy?t('Sending…'):t('Send project inquiry ')} <ArrowRight size={18}/></button>
          </>}
        </form>
      </>}
    </div>
  </section>;
}
