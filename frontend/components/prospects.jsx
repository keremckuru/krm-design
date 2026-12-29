'use client';
import Outreach,{ContactLog} from './outreach';
import {useState} from 'react';
import {inquiryServices} from '../lib/studio-content.js';

const stages={research:['To contact','Ulaşılacak'],sent:['Contacted','Yazıldı'],reply:['Replied','Yanıt geldi'],
  offer:['Proposal sent','Teklif gönderildi'],closed:['Closed','Kapandı']};
const channels={instagram:['Instagram','Instagram'],email:['Email','E-posta'],linkedin:['LinkedIn','LinkedIn'],other:['Other','Diğer']};
const clean=s=>(s||'').trim().toLowerCase().replace(/^@/,'');
export function Source({info,l,date}){
  return <><p>{[l(...channels[info.channel]),info.handle,info.country,info.last&&date(info.last),info.next].filter(Boolean).join(' · ')}</p><ContactLog log={info.outreach?.log} l={l}/></>;
}

export function LeadRow({row,open,today,copy:{date,l}}){
  const p=row.prospect,when=p.stage!=='closed'&&row.reminder;
  return <button className="biz-row" onClick={()=>open(row)}>
    <span><b>{row.company||row.name}</b><small>{[row.company&&row.name,p.country].filter(Boolean).join(' · ')}</small></span>
    <span>{p.next||l(...channels[p.channel])}<small>{p.handle||row.email}</small>
      {p.outreach?.draft&&<small>{l('Message draft','Mesaj taslağı')}</small>}</span>
    <span>{l(...stages[p.stage])}{when&&<small className={when<today?'biz-late':''}>{when===today?l('Today','Bugün'):date(when)}</small>}</span>
  </button>;
}

export function Prospects({rows,copy,today,open,add,busy}){
  const {l}=copy;
  const [query,search]=useState(''),[stage,filter]=useState('active');
  const all=rows.filter(r=>r.prospect&&r.folder==='inbox');
  const active=all.filter(r=>r.prospect.stage!=='closed');
  const due=active.filter(r=>r.reminder&&r.reminder<=today);
  const pool=stage==='active'?active:stage==='due'?due:all.filter(r=>r.prospect.stage===stage);
  const visible=pool.filter(r=>[r.name,r.company,r.email,r.notes,r.message,r.prospect.handle,r.prospect.country,r.prospect.next,r.prospect.channel,r.prospect.outreach?.draft?.body]
    .some(v=>clean(v).includes(clean(query)))).sort((a,b)=>(a.reminder||'z').localeCompare(b.reminder||'z'));
  return <>
    <div className="biz-line biz-search">
      <input type="search" aria-label={l('Search prospects','Adaylarda ara')} placeholder={l('Club, brand, handle or country','Kulüp, marka, hesap veya ülke')} value={query} onChange={e=>search(e.target.value)}/>
      <button className="biz-primary" disabled={busy} onClick={add}>+ {l('Add prospect','Aday ekle')}</button>
    </div>
    <div className="biz-line lead-stages">
      {Object.entries({active:['Active','Aktif'],due:['Follow up now','Bugün ve geciken'],...stages}).map(([id,label])=>
        <button key={id} aria-pressed={stage===id} onClick={()=>filter(id)}>{l(...label)} <b>{id==='active'?active.length:id==='due'?due.length:all.filter(r=>r.prospect.stage===id).length}</b></button>)}
    </div>
    {!all.length?<p>{l('Add a club or brand with an email or social handle. Follow-ups appear in your calendar.','E-posta veya sosyal medya hesabıyla bir kulüp ya da marka ekle. Takip tarihlerini takvimde görebilirsin.')}</p>:
      !visible.length?<p>{l('No matching prospects.','Bu filtreye uyan aday yok.')}</p>:
      visible.map(row=><LeadRow key={row.id} {...{row,open,copy,today}}/>)}
  </>;
}

export function LeadEditor({projects,Modal,row,rows,copy:{l,t},close,save,remove,busy,error}){
  const [form,set]=useState(()=>({
    name:row?.name||'',company:row?.company||'',email:row?.email||'',notes:row?.notes||'',
    service:row?.service||inquiryServices[0].id,message:row?.message||'',reminder:row?.reminder||'',
    channel:'instagram',handle:'',country:'',stage:'research',last:'',next:'',...row?.prospect
  }));
  const [dirty,touch]=useState(false);
  const field=k=>({value:form[k],onChange:e=>{touch(true);set({...form,[k]:e.target.value});}});
  const options=values=>Object.entries(values).map(([id,label])=><option key={id} value={id}>{l(...label)}</option>);
  const duplicate=rows.find(r=>r.id!==row?.id&&r.folder!=='trash'&&(
    (clean(form.email)&&clean(form.email)===clean(r.email))||
    (clean(form.handle)&&form.channel===r.prospect?.channel&&clean(form.handle)===clean(r.prospect.handle))));
  const trash=row?.folder==='trash';
  const valid=form.name.trim()&&(form.email.trim()||form.handle.trim());
  return <Modal title={row?.name||l('New prospect','Yeni aday')} {...{close,busy,dirty}}>
    <form onSubmit={e=>{
      e.preventDefault();
      if(trash||!valid||busy)return;
      const convert=e.nativeEvent.submitter?.value==='convert';
      if(convert&&!window.confirm(l('Move this prospect to an active job?','Bu aday devam eden bir işe dönüştürülsün mü?')))return;
      save({lead:{...form,email:form.email.trim()},...(row?{convert}:{})},convert?'convert':'close');
    }}>
      <fieldset className="biz-fields" disabled={busy||trash}>
        <label>{l('Contact or team','Kişi veya takım')}<input required maxLength={120} {...field('name')}/></label>
        <label>{l('Company','Kurum')}<input maxLength={150} {...field('company')}/></label>
        <label>{l('Country','Ülke')}<input maxLength={90} {...field('country')}/></label>
        <label>{l('Channel','Kanal')}<select {...field('channel')}>{options(channels)}</select></label>
        <label>{l('Handle or profile','Kullanıcı adı veya profil')}<input placeholder="@…" maxLength={200} {...field('handle')}/></label>
        <label>{l('Email','E-posta')}<input type="email" maxLength={200} {...field('email')}/></label>
        <small className="biz-wide">{duplicate?l('Also on file under ','Aynı iletişim bilgisiyle kayıtlı kişi · ')+duplicate.name:
          l('Provide a profile or email. Conversion requires an email.','Profil veya e-posta ekle. İşe dönüştürmek için e-posta gerekli.')}</small>
        <label>{l('Stage','Aşama')}<select {...field('stage')}>{options(stages)}</select></label>
        <label>{l('Service','Hizmet')}<select {...field('service')}>{inquiryServices.map(s=><option key={s.id} value={s.id}>{t(s.label)}</option>)}</select></label>
        <Outreach form={form} projects={projects} l={l} update={next=>{touch(true);set(next);}}/>
        <label>{l('Last contact','Son temas')}<input type="date" {...field('last')}/></label>
        <label>{l('Follow-up date','Takip tarihi')}<input type="date" min={form.last} {...field('reminder')}/></label>
        <label className="biz-wide">{l('Next step','Sıradaki adım')}<input maxLength={180} {...field('next')}/></label>
        <label className="biz-wide">{l('Brief','İş özeti')}<textarea rows="2" maxLength={8000} {...field('message')}/></label>
        <label className="biz-wide">{l('Private notes','Özel notlar')}<textarea rows="3" maxLength={5000} {...field('notes')}/></label>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
      <footer>
        {row&&<button type="button" disabled={busy||dirty} onClick={()=>save({folder:trash?'inbox':'trash'},'close')}>{trash?l('Restore','Geri yükle'):l('Move to trash','Çöpe taşı')}</button>}
        {trash?<button type="button" className="biz-danger" disabled={busy} onClick={()=>{if(window.confirm(row.name+' · '+l('Delete permanently?','Kalıcı olarak silinsin mi?')))remove();}}>{l('Delete permanently','Kalıcı olarak sil')}</button>:<>
          <button className="krm-primary" disabled={busy||!valid||!dirty}>{l('Save prospect','Adayı kaydet')}</button>
          {row&&form.stage!=='closed'&&<button value="convert" disabled={busy||!valid||!form.email.trim()}>{l('Convert to job','İşe dönüştür')}</button>}
        </>}
      </footer>
    </form>
  </Modal>;
}
