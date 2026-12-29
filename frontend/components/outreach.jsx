'use client';
import {useRef,useState} from 'react';
import {Copy} from 'lucide-react';
import {initialDraft,recordContact,steps,writeMessage} from '../lib/outreach.js';
import {todayInTurkey} from '../lib/business-studio.js';
import './outreach.css';

export function ContactLog({log,l}){
  if(!log?.length)return null;
  return <details className="contact-log">
    <summary>{l('Recent messages','Son mesajlar')} · {log.length}</summary>
    {log.map((entry,i)=><article key={i}>
      <small>{entry.date} · {entry.channel} · {l(...steps[entry.step])}</small>
      {entry.subject&&<strong>{entry.subject}</strong>}
      <p>{entry.body}</p>
    </article>)}
  </details>;
}

export default function Outreach({form,projects,l,update}){
  const [status,notify]=useState('');
  const body=useRef(null),subject=useRef(null);
  const {draft,log=[]}=form.outreach||{};
  const config=draft||initialDraft(form);
  const published=projects.filter(p=>p.published&&!p.deleted&&p.slug&&p.slug.length<=160);
  const generated=writeMessage(form,config,published);
  const email=form.channel==='email';
  const current=draft||{...config,...generated};
  const changed=draft&&(draft.body!==generated.body||draft.subject!==generated.subject);
  const waiting=l('Save the prospect to keep your changes.','Değişiklikler için adayı kaydet.');
  const today=todayInTurkey();
  function save(next){
    update({...form,outreach:{draft:next,log}});
    notify(waiting);
  }
  function rebuild(patch){
    if(changed&&!window.confirm(l('Replace your current message with a new draft?','Mevcut mesaj yeni taslakla değiştirilsin mi?')))return;
    const next={...current,...patch};
    save({...next,...writeMessage(form,next,published)});
  }
  async function copy(ref){
    try{
      await navigator.clipboard.writeText(ref.current.value);
      notify(l('Copied. No message sent.','Kopyalandı. Mesaj gönderilmedi.'));
    }catch{
      ref.current.focus();ref.current.select();
      notify(l('Copy the selected text manually.','Seçili metni elle kopyala.'));
    }
  }
  function logContact(){
    const next=recordContact(form,{...current,subject:email?current.subject:''},today);
    if(!window.confirm(l('Record this as sent outside the app? New follow-up date','Uygulama dışında gönderdiğin mesaj kayda geçsin mi? Yeni takip tarihi')+' · '+(next.reminder||l('None','Yok'))))return;
    update(next);
    notify(l('Contact recorded in the form. Save the prospect to update your calendar.','Temas forma işlendi. Takvimi güncellemek için adayı kaydet.'));
  }
  return <details className="outreach biz-wide">
    <summary>Outreach Studio</summary>
    <small>{l('Prepare and copy a message. Nothing is sent automatically.','Mesajı hazırla ve kopyala. Otomatik gönderim yapılmaz.')}</small>
    <ContactLog log={log} l={l}/>
    {form.stage!=='closed'&&<div className="biz-fields">
      <label>{l('Message type','Mesaj türü')}
        <select value={current.step} onChange={e=>rebuild({step:e.target.value})}>
          {Object.entries(steps).map(([id,text])=><option key={id} value={id}>{l(...text)}</option>)}
        </select>
      </label>
      <label>{l('Message language','Mesaj dili')}
        <select value={current.lang} onChange={e=>rebuild({lang:e.target.value})}>
          <option value="en">English</option><option value="tr">Türkçe</option>
        </select>
      </label>
      <label className="biz-wide">{l('Portfolio example','Portföy örneği')}
        <select value={current.slug} onChange={e=>rebuild({slug:e.target.value})}>
          <option value="">{current.step==='intro'?l('Portfolio overview','Genel portföy'):l('No link','Bağlantısız')}</option>
          {current.slug&&!published.some(p=>p.slug===current.slug)&&<option disabled value={current.slug}>{l('Unavailable — update draft','Yayında değil — taslağı yenile')}</option>}
          {published.map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}
        </select>
      </label>
      <label className="biz-wide">{l('Personal opening line','Kişisel giriş cümlesi')}
        <textarea aria-label={l('Personal opening line','Kişisel giriş cümlesi')} rows={2} value={current.line} maxLength={350}
          placeholder={current.lang==='en'?'I’d love to explore a tonal version of your club’s founding crest.':'Kuruluş armanızdan ilham alan bir forma deseni önermek istiyorum.'}
          onChange={e=>{
            const line=e.target.value;
            if(!changed)rebuild({line});
            else save({...current,line});
          }}/>
      </label>
      <div className="biz-line biz-wide">
        <small>{form.channel.toUpperCase()} · {email?form.email:form.handle||form.name}</small>
        <button type="button" onClick={()=>rebuild({})}>{l('Regenerate','Yeniden oluştur')}</button>
      </div>
      {changed&&<small className="biz-wide">{l('Keeping your draft. Regenerate to apply changes from the fields above.','Mevcut taslağın korunuyor. Yukarıdaki alanları metne uygulamak için yeniden oluştur.')}</small>}
      {email&&<label className="biz-wide">{l('Subject','Konu')}<input ref={subject} maxLength={220} value={current.subject} onChange={e=>save({...current,subject:e.target.value})}/></label>}
      <label className="biz-wide">{l('Message draft','Mesaj taslağı')}
        <textarea aria-label={l('Message draft','Mesaj taslağı')} ref={body} lang={current.lang} rows={9} maxLength={2500} value={current.body} onChange={e=>save({...current,body:e.target.value})}/>
      </label>
      <div className="biz-wide biz-line">
        <small>{current.body.length} / 2500</small>
        {email&&<button type="button" disabled={!current.subject.trim()} onClick={()=>copy(subject)}>{l('Copy subject','Konuyu kopyala')}</button>}
        <button type="button" className="krm-primary" disabled={!current.body.trim()} onClick={()=>copy(body)}><Copy size={15}/>{l('Copy message','Mesajı kopyala')}</button>
      </div>
      {current.step!=='last'&&<label>{l('Follow up in','Takip aralığı')}
        <select aria-label={l('Follow up in','Takip aralığı')} value={current.days} onChange={e=>save({...current,days:Number(e.target.value)})}>
          {[3,5,7,14].map(n=><option key={n} value={n}>{n} {l('days','gün')}</option>)}
        </select>
      </label>}
      <button className="outreach-log" type="button" disabled={!current.body.trim()||!form.name.trim()||!(form.email.trim()||form.handle.trim())}
        onClick={logContact}>{l('Mark as sent today','Bugün gönderildi olarak işaretle')}</button>
      {status&&<small className="biz-wide" role="status">{status}</small>}
    </div>}
  </details>;
}
