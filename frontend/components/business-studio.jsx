'use client';
import {useEffect,useRef,useState} from 'react';
import {rightsCopy} from '../lib/acquisition-copy.js';
import {acquisitionState} from '../lib/acquisition.js';
import {Prospects,LeadEditor,LeadRow,Source} from './prospects';
import ReviewEditor from './review-editor';
import Sales from './sales';
import {sources,reasons,localDay} from '../lib/sales.js';
import Proposal from './proposal-dialog';
import Simulator from './commission-simulator';
import {ChartNoAxesCombined,UserPlus,FileText,Calculator,Archive,CalendarDays,Inbox,Users,Trash2,ReceiptText,ChevronLeft,ChevronRight,X} from 'lucide-react';
import {useAdminPreferences} from './admin-language';
import {quoteCopy} from '../lib/quote-copy.js';
import {visualService} from '../lib/quote-brief.js';
import {inquiryServices,inquiryServiceLabel} from '../lib/studio-content.js';
import {stages,currencies,active,clients,quote,money,replyText,toEditor,changedFields,events,totals,monthDays,todayInTurkey,unreadCount} from '../lib/business-studio.js';
import './business-studio.css';

const api='/api/admin/business';
const tabs={
  inbox:[Inbox,'Inbox','Gelen kutusu'],prospects:[UserPlus,'Prospects','Adaylar'],clients:[Users,'Clients','Müşteriler'],quotes:[ReceiptText,'Quotes','Teklifler'],
  sales:[ChartNoAxesCombined,'Sales','Satışlar'],calendar:[CalendarDays,'Delivery calendar','Teslim takvimi'],archive:[Archive,'Archive','Arşiv'],trash:[Trash2,'Trash','Çöp kutusu']
};
function useCopy(){
  const {locale,t}=useAdminPreferences();
  const tr=locale==='tr';
  return {locale,t,l:(en,turkish)=>tr?turkish:en,date:value=>value?new Date(value.length===10?value+'T12:00:00Z':value)
    .toLocaleDateString(tr?'tr-TR':'en-GB',{timeZone:'Europe/Istanbul',dateStyle:'medium'}):'—'};
}

export function useBusiness(){
  const [rows,setRows]=useState([]),[state,setState]=useState('loading'),[refresh,setRefresh]=useState(0);
  const [today,setToday]=useState('');
  useEffect(()=>{
    const tick=()=>setToday(todayInTurkey());
    tick();
    const timer=setInterval(tick,60000);
    return ()=>clearInterval(timer);
  },[]);
  useEffect(()=>{
    const task=new AbortController();
    async function load(){
      const results=[];
      let before='';
      do{
        const r=await fetch(api+(before?'?before='+encodeURIComponent(before):''),{cache:'no-store',signal:task.signal});
        if(!r.ok)throw Error();
        const {items,next}=await r.json();
        results.push(...items);
        before=next;
      }while(before&&!task.signal.aborted);
      if(!task.signal.aborted){setRows(results);setState('ready');}
    }
    load().catch(()=>{if(!task.signal.aborted)setState('failed');});
    return ()=>task.abort();
  },[refresh]);
  return {rows,setRows,state,today,reload:()=>{setState('loading');setRefresh(n=>n+1);}};
}

function Ledger({rows}){
  const {l,locale}=useCopy();
  return totals(rows).map(([code,sum])=><div className="biz-ledger" key={code}>
    <span>{l('Quoted','Teklif')} <b>{money(sum.quoted,code,locale)}</b></span>
    <span>{l('Received','Tahsil edilen')} <b>{money(sum.received,code,locale)}</b></span>
    <span>{l('Unpaid on quotes','Tekliflerden kalan')} <b>{money(sum.balance,code,locale)}</b></span>
  </div>);
}

function Calendar({items,today,open}){
  const {l,locale,date}=useCopy();
  const [month,setMonth]=useState(today.slice(0,7)),[day,setDay]=useState('');
  const start=new Date(month+'-01T12:00:00Z');
  function move(offset){
    start.setUTCMonth(start.getUTCMonth()+offset);
    setMonth(start.toISOString().slice(0,7));setDay('');
  }
  const agenda=items.filter(e=>day?e.date===day:e.date.startsWith(month));
  return <>
    <div className="biz-line">
      <button aria-label={l('Previous month','Önceki ay')} onClick={()=>move(-1)}><ChevronLeft/></button>
      <h2 aria-live="polite">{start.toLocaleDateString(locale==='tr'?'tr-TR':'en-GB',{month:'long',year:'numeric',timeZone:'UTC'})}</h2>
      <button aria-label={l('Next month','Sonraki ay')} onClick={()=>move(1)}><ChevronRight/></button>
      <button onClick={()=>{setMonth(today.slice(0,7));setDay(today);}}>{l('Today','Bugün')}</button>
      {day&&<button onClick={()=>setDay('')}>{l('Full month','Tüm ay')}</button>}
    </div>
    <div className="biz-grid">
      {l('Mon Tue Wed Thu Fri Sat Sun','Pzt Sal Çar Per Cum Cmt Paz').split(' ').map(d=><small key={d}>{d}</small>)}
      {monthDays(month).map((key,i)=>{
        if(!key)return <span key={i}/>;
        const n=items.filter(e=>e.date===key).length;
        return <button key={key} aria-pressed={key===day} aria-current={key===today?'date':undefined}
          aria-label={date(key)+' · '+n} onClick={()=>setDay(key===day?'':key)}>
          {Number(key.slice(-2))}{n>0&&<b>{n}</b>}
        </button>;
      })}
    </div>
    <small>{l('Türkiye time · Active jobs and prospect follow-ups. Reminders appear in the panel.','Türkiye saati · Açık işler ve aday takipleri. Hatırlatmalar panelde görünür.')}</small>
    {agenda.length?<Agenda items={agenda} open={open} today={today}/>:<p>{l('Nothing scheduled.','Planlanmış iş yok.')}</p>}
  </>;
}

function Agenda({items,open,today}){
  const {l,date}=useCopy();
  return <div className="biz-agenda">{items.map(({row,key,date:when})=>
    <button key={row.id+key} onClick={()=>open(row)}>
      <b className={when<today?'biz-late':''}>{date(when)}</b>
      <span>{row.prospect?l('Follow-up','Aday takibi'):key==='due'?l('Delivery','Teslim'):l('Reminder','Hatırlatma')}</span>
      <span>{row.name} · {row.workTitle||row.company||row.service}</span>
    </button>)}</div>;
}

function Modal({children,close,busy,dirty,title,titleId="biz-title"}){
  const ref=useRef(null),{l}=useCopy();
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  useEffect(()=>{
    if(!dirty)return;
    const leave=e=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',leave);
    return ()=>window.removeEventListener('beforeunload',leave);
  },[dirty]);
  const dismiss=()=>{if(!busy&&(!dirty||window.confirm(l('Discard unsaved edits?','Kaydedilmemiş değişiklikler silinsin mi?'))))close();};
  return <dialog className="krm-dialog biz-dialog" ref={ref} aria-labelledby={titleId}
    onCancel={e=>{e.preventDefault();dismiss();}} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s')e.preventDefault();}}>
    <div className="krm-heading"><h2 id={titleId}>{title}</h2><button disabled={busy} aria-label={l('Close','Kapat')} onClick={dismiss}><X size={17}/></button></div>
    {children}
  </dialog>;
}

function NewJob({client,save,busy,close,error}){
  const {l,t}=useCopy();
  const [form,set]=useState({name:client?.name||'',email:client?.email||'',company:client?.company||'',message:'',service:client?.rights?inquiryServices[0].id:client?.service||inquiryServices[0].id});
  const [dirty,touch]=useState(false);
  const field=k=>({value:form[k],onChange:e=>{touch(true);set({...form,[k]:e.target.value});}});
  return <Modal title={l('Add client job','Müşteri işi ekle')} close={close} busy={busy} dirty={dirty}>
    <form onSubmit={e=>{e.preventDefault();save(form);}}>
      <fieldset disabled={busy} className="biz-fields">
        <label>{l('Name','Ad soyad')}<input {...field('name')} required maxLength={120}/></label>
        <label>{l('Email','E-posta')}<input {...field('email')} type="email" required maxLength={200}/></label>
        <label>{l('Company','Kurum')}<input {...field('company')} maxLength={150}/></label>
        <label>{l('Service','Hizmet')}<select {...field('service')}>{inquiryServices.map(s=><option key={s.id} value={s.id}>{t(s.label)}</option>)}</select></label>
        <label className="biz-wide">{l('Brief','İş özeti')}<textarea {...field('message')} rows="4" maxLength={8000}/></label>
      </fieldset>
      <footer>{error&&<span role="alert">{error}</span>}<button className="krm-primary" disabled={busy||!form.name.trim()}>{l('Create job','İşi oluştur')}</button></footer>
    </form>
  </Modal>;
}

function Reply({form}){
  const {l,locale}=useCopy();
  const [lang,setLang]=useState(locale),[kind,setKind]=useState('brief');
  const [edited,setEdited]=useState(null),[result,setResult]=useState('');
  const generated=replyText(form,kind,lang);
  const body=edited??generated;
  const change=(setter,value)=>{
    if(edited!==null&&!window.confirm(l('Replace edited reply?','Düzenlenen yanıt değiştirilsin mi?')))return;
    setter(value);setEdited(null);setResult('');
  };
  return <details className="biz-reply"><summary>{l('Reply templates','Yanıt şablonları')}</summary>
    <div className="biz-line">
      <select aria-label={l('Reply language','Yanıt dili')} value={lang} onChange={e=>change(setLang,e.target.value)}>
        <option value="en">EN</option><option value="tr">TR</option>
      </select>
      <select aria-label={l('Template','Şablon')} value={kind} onChange={e=>change(setKind,e.target.value)}>
        <option value="brief">{l('Ask for details','Detay iste')}</option><option value="offer">{l('Quote','Teklif')}</option>
        <option value="follow">{l('Follow up','Takip')}</option><option value="decline">{l('Decline','Reddet')}</option>
      </select>
    </div>
    {!generated?<p>{l('Enter a valid quote first.','Önce geçerli bir teklif gir.')}</p>:<>
      <textarea aria-label={l('Reply preview','Yanıt önizlemesi')} rows={7} value={body} onChange={e=>{setEdited(e.target.value);setResult('');}}/>
      <small>{l('Temporary text. Copy before closing. No automatic sending.','Geçici metin. Kapatmadan önce kopyala. Otomatik gönderim yok.')}</small>
      <div className="biz-line">
        {edited!==null&&<button onClick={()=>change(setKind,kind)}>{l('Reset template','Şablonu sıfırla')}</button>}
        <button onClick={async()=>{try{await navigator.clipboard.writeText(body);setResult(l('Copied','Kopyalandı'));}catch{setResult(l('Select and copy manually.','Metni seçip kopyala.'));}}}>{l('Copy','Kopyala')}</button>
        <a href={'mailto:'+encodeURIComponent(form.email).replace('%40','@')+'?subject=KRM%20Design&body='+encodeURIComponent(body)}>{l('Open mail app','E-posta uygulamasında aç')} ↗</a>
        <span role="status">{result}</span>
      </div>
    </>}
  </details>;
}

function BriefPreview({row,apply}) {
  const {locale,l,t}=useCopy();
  const {brief,suggestion}=row;
  if(!brief)return null;
  const copy=quoteCopy(locale);
  const audience={club:t('Club'),brand:copy.brand,esports:'Esports',individual:copy.individual};
  const units=row.service===visualService?copy.images:copy.designs;
  const eur=cents=>money(cents,'EUR',locale);
  return <section className="biz-intake">
    <b>{audience[brief.client]} · {units} × {brief.count} · {copy[brief.timing]}</b>
    {suggestion && <>
      <div className="biz-line">
        <span>{l('Suggested quote','Önerilen teklif')} <strong>{eur(suggestion.total)}</strong></span>
        <span>{l('50% deposit','%50 ön ödeme')} <strong>{eur(Math.ceil(suggestion.total/2))}</strong></span>
      </div>
      <small>{suggestion.quantity} × {eur(suggestion.unit)}{suggestion.extras>0?' + '+eur(suggestion.extras)+' ('+copy.priority+')':''}</small>
      {apply && <button type="button" onClick={apply}>{l('Use suggestion','Öneriyi kullan')}</button>}
    </>}
  </section>;
}

function Job({reviewUrl,share,projects,row,busy,close,save,remove,draft,error,saved}){
  const {l,t,locale,date}=useCopy();
  const [pdf,showPDF]=useState(false);
  const [sim,showSim]=useState(false);
  const [form,set]=useState(()=>toEditor(row));
  const [paymentDate,setPaymentDate]=useState(()=>localDay(new Date()));
  const changes=changedFields(row,form),dirty=Object.keys(changes).length>0;
  if('paid' in changes)changes.paymentDate=paymentDate;
  const field=k=>({value:form[k],onChange:e=>set({...form,[k]:e.target.value})});
  const q=quote(form),cost=n=>money(n,form.currency,locale);
  const reference = row.referenceSlug && projects.find(p=>p.slug===row.referenceSlug && p.published && !p.deleted);
  const trash=row.folder==='trash';
  const issue='paid' in changes&&(!paymentDate||paymentDate>localDay(new Date())||paymentDate<'1000-01-01')?l('Check the payment date.','Ödeme tarihini kontrol et.'):!q?l('Check amounts, quantity and payments. Use up to two decimal places.','Tutarları, adedi ve ödemeyi kontrol et. En fazla iki ondalık basamak kullan.'):
    form.reminder&&form.due&&form.reminder>form.due?l('Reminder must be on or before delivery.','Hatırlatma teslimden sonra olamaz.'):'';
  const title=row.name+(row.company?' / '+row.company:'');
  const move=folder=>save({folder},true);
  return <><Modal title={title} close={close} busy={busy} dirty={dirty}>
    <div className="biz-brief">
      <b>{row.email}</b> · {date(row.created)}
      {row.originLead&&<Source info={row.originLead} {...{l,date}}/>}
      {row.rights&&<section className="biz-intake">
        <b>{l('Design rights','Tasarım hakları')} · {rightsCopy(locale)[row.rights]}</b>
        <small>{l('Current availability','Güncel durum')} · {rightsCopy(locale)[acquisitionState(reference)]||rightsCopy(locale).unavailable}</small>
        <small>{rightsCopy(locale).scope}</small>
      </section>}
      <p>{[row.rights?'':t(inquiryServiceLabel(row.service)),t(row.budget),row.deadline].filter(Boolean).join(' · ')}</p>
      {row.referenceTitle && <p className="biz-reference">
        {l('Design reference','Tasarım referansı')} · {reference
          ? <a href={'/projects/'+encodeURIComponent(reference.slug)} target="_blank" rel="noopener noreferrer"><bdi>{row.referenceTitle}</bdi> ↗</a>
          : <bdi>{row.referenceTitle}</bdi>}
      </p>}
      <p>{row.message}</p>
      <BriefPreview row={row} apply={row.suggestion && !row.quoteScope && !trash && !busy && !dirty && !row.unit && !row.extras && !row.discount && !row.paid && row.quantity===1 && row.currency==='EUR'
        ? ()=>set({...form,quantity:row.suggestion.quantity,unit:(row.suggestion.unit/100).toFixed(2),extras:(row.suggestion.extras/100).toFixed(2)})
        : null}/>
    </div>
    <div className="biz-line">
      {!trash&&<button disabled={busy||dirty} onClick={()=>save({read:!row.read},true)}>
        {row.read?l('Mark unread','Okunmadı işaretle'):l('Mark read','Okundu işaretle')}
      </button>}
      {row.folder!=='inbox'&&<button disabled={busy||dirty} onClick={()=>move('inbox')}>{l('Restore to inbox','Gelen kutusuna taşı')}</button>}
      {row.folder==='inbox'&&<button disabled={busy||dirty} onClick={()=>move('archive')}>{l('Archive','Arşivle')}</button>}
      {!trash?<button disabled={busy||dirty} onClick={()=>move('trash')}>{l('Move to trash','Çöpe taşı')}</button>:
        <button className="biz-danger" disabled={busy} onClick={()=>{if(window.confirm(title+' · '+row.email+'\n'+l('Permanently delete this inquiry and its notes and payment records? This cannot be undone.','Bu talep, notları ve ödeme kayıtları kalıcı olarak silinsin mi? Bu işlem geri alınamaz.')))remove();}}>{l('Delete permanently','Kalıcı olarak sil')}</button>}
    </div>
    <ReviewEditor row={row} send={share} locked={busy||dirty} url={reviewUrl} l={l} date={date}/>
    <fieldset disabled={busy||trash} className="biz-fields">
      <label>{l('Status','Durum')}<select aria-label={l('Status','Durum')} {...field('status')}>{Object.entries(stages).map(([key,label])=><option value={key} key={key}>{l(...label)}</option>)}</select></label>
      {form.status==='declined'&&<label>{l('Loss reason','Kayıp nedeni')}<select aria-label={l('Loss reason','Kayıp nedeni')} {...field('lossReason')}>
        <option value="">{l('Unspecified','Belirtilmedi')}</option>
        {Object.entries(reasons).map(([k,v])=><option key={k} value={k}>{l(...v)}</option>)}
      </select></label>}
      <label>{l('Source','Kaynak')}<select aria-label={l('Source','Kaynak')} {...field('salesSource')}>
        <option value="">{l('Automatic','Otomatik')}</option>
        {Object.entries(sources).map(([k,v])=><option key={k} value={k}>{l(...v)}</option>)}
      </select></label>
      <label>{l('Project title','Proje başlığı')}<input {...field('workTitle')} maxLength={150} placeholder="Sweden - Blomsterkrans"/></label>
      <label>{l('Team','Takım')}<input {...field('team')} maxLength={100}/></label>
      <label>{l('Delivery date','Teslim tarihi')}<input type="date" {...field('due')} min="1000-01-01" max="9999-12-31"/></label>
      <label>{l('Panel reminder','Panel hatırlatması')}<input type="date" {...field('reminder')} min="1000-01-01" max={form.due||'9999-12-31'}/></label>
      <label className="biz-wide">{l('Instagram campaign · confirmed source only','Instagram kampanyası · yalnızca kaynak belliyse')}
        <select {...field('campaign')}>
          <option value="">{l('Not attributed','Eşleştirilmedi')}</option>
          {form.campaign&&!projects.some(p=>p.slug===form.campaign)&&<option value={form.campaign}>{form.campaign}</option>}
          {projects.map(p=><option value={p.slug} key={p.slug}>{p.title}</option>)}
        </select>
      </label>
      <label className="biz-wide">{l('Private notes','Özel notlar')}<textarea rows={3} maxLength={5000} {...field('notes')}/></label>
      <div className="biz-wide biz-line">
        <h3>{l('Quote & payments','Teklif ve ödemeler')}</h3>
        {!row.rights&&form.currency==='EUR'&&<button type="button" onClick={()=>showSim(true)}><Calculator size={16}/>{l('Commission Simulator','Teklif simülatörü')}</button>}
        <button className="biz-primary" disabled={!q?.total||!!issue} onClick={()=>showPDF(true)}><FileText size={16}/>{l('PDF proposal','PDF teklif')}</button>
      </div>
      <label>{l('Currency','Para birimi')}<select {...field('currency')} disabled={row.paid>0}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>{row.rights?l('Quantity','Adet'):l('Designs','Tasarım adedi')}<input type="number" min="1" max="100" {...field('quantity')}/></label>
      {Object.entries({unit:['Unit price','Birim fiyat'],extras:['Extras','Ek hizmetler'],discount:['Discount','İndirim'],paid:['Received to date','Toplam tahsilat']}).map(([key,label])=>
        <label key={key}>{l(...label)}<input inputMode="decimal" placeholder="0.00" {...field(key)}/></label>)}
      {'paid' in changes&&<label className="biz-wide">{l('Payment date','Ödeme tarihi')}
        <input type="date" value={paymentDate} min="1000-01-01" max={localDay(new Date())} onChange={e=>setPaymentDate(e.target.value)}/>
        {q&&<small>{l('Change in receipts','Tahsilat farkı')} · {cost(q.received-row.paid)}</small>}
      </label>}
      {row.paid>0&&<small className="biz-wide">{l('Currency locked while payments are recorded.','Tahsilat kayıtlıyken para birimi değiştirilemez.')}</small>}
      {q&&<div className="biz-ledger biz-wide" aria-live="polite">
        <span>{l('Total','Toplam')} <b>{cost(q.total)}</b></span>
        <span>{l('50% deposit','%50 ön ödeme')} <b>{cost(q.deposit)}</b></span>
        <span>{l('Balance','Kalan')} <b>{cost(q.balance)}</b></span>
      </div>}
    </fieldset>
    {!trash&&<>
      <Reply form={form}/>
      <small>{l('Only the title, team and quantity enter the project editor. Add artwork and review before saving.','Proje editörüne yalnızca başlık, takım ve adet aktarılır. Kaydetmeden önce görselleri ekleyip kontrol et.')}</small>
    </>}
    <footer>
      {saved&&!dirty&&!error&&<span role="status">{l('Job saved.','İş kaydedildi.')}</span>}
      {(issue||error)&&<span role="alert">{issue||error}</span>}
      {!trash&&<>
        <button disabled={busy||dirty} onClick={()=>draft(row)}>{l('Start project draft','Proje taslağı aç')}</button>
        <button className="krm-primary" disabled={busy||!!issue||!dirty} onClick={()=>save(changes,false)}>{l('Save job','İşi kaydet')}</button>
      </>}
    </footer>
  </Modal>
  {pdf&&<Proposal Modal={Modal} form={form} copy={{l,locale}} close={()=>showPDF(false)}/>}
  {sim&&<Simulator Modal={Modal} copy={{l,t,locale}} close={()=>showSim(false)} job={form}
    apply={fields=>{set({...form,...fields});showSim(false);}}/>}</>;
}

export default function BusinessStudio({projects,model,draft,busy,setBusy,notify}){
  const {l,t,date,locale}=useCopy();
  const {rows,setRows,today,state,reload}=model;
  const [view,setView]=useState('inbox'),[query,setQuery]=useState(''),[stage,setStage]=useState('all');
  const [modal,setModal]=useState(null),[error,setError]=useState('');
  const lock=useRef(false);
  const selected=rows.find(r=>r.id===modal?.id);
  function close(){setModal(null);setError('');}
  async function mutate(row,changes,after='stay'){
    if(lock.current||busy)return;
    lock.current=true;setBusy(true);setError('');
    const erase=after==='delete';
    try{
      const response=await fetch(api+(row?'/'+row.id:'')+(erase?'?revision='+row.revision:''),{
        method:erase?'DELETE':row?'PATCH':'POST',headers:{'Content-Type':'application/json'},
        body:erase?undefined:JSON.stringify(row?{revision:row.revision,changes}:changes)
      });
      if(!response.ok){
        const stale=[404,409].includes(response.status);
        setError(stale?l('Record changed. Copy any edits, close and refresh the inbox.','Kayıt değişti. Düzenlemelerini kopyala, kapat ve kutuyu yenile.'):
          l('Save failed. Check the fields and try again.','Kaydedilemedi. Alanları kontrol edip tekrar dene.'));
        return;
      }
      const {reviewKey,...updated}=await response.json();
      setRows(all=>erase?all.filter(r=>r.id!==row.id):row?all.map(r=>r.id===row.id?updated:r):[updated,...all]);
      if(after==='review')setModal({id:updated.id,reviewUrl:reviewKey?location.origin+'/review#'+updated.id+'.'+reviewKey:null});
      else if(after==='convert'){setView('inbox');setQuery('');setStage('all');setModal({id:updated.id});}
      else if(erase||after==='close'){
        close();
        if(updated.prospect&&updated.folder==='inbox'){setView('prospects');notify(l('Prospect saved','Aday kaydedildi'));}
      }
      else if(!row){setView('inbox');setQuery('');setStage('all');setModal({id:updated.id});}
      if(row&&after==='stay')setModal(m=>({...m,id:updated.id,saved:true}));
      if(erase)notify(l('Inquiry deleted.','Talep silindi.'));
    }catch{setError(l('Action unconfirmed. Refresh before retrying.','İşlem doğrulanamadı. Tekrar denemeden önce yenile.'));}
    finally{setBusy(false);lock.current=false;}
  }
  function open(row){
    setModal({id:row.id});
    if(!row.read&&row.folder!=='trash')mutate(row,{read:true},'read');
  }
  const scheduled=events(rows),alerts=scheduled.filter(e=>e.date<=today);
  const search=query.trim().toLowerCase();
  const matches=row=>[row.name,row.email,row.company,row.workTitle,row.team,row.service,row.message,row.referenceTitle,row.referenceSlug,row.notes,row.prospect?.handle,rightsCopy(locale)[row.rights],t(inquiryServiceLabel(row.service))]
    .some(value=>value?.toLowerCase().includes(search));
  const customers=clients(rows).filter(group=>group.some(matches));
  const quotes=rows.filter(r=>r.folder!=='trash'&&r.status!=='declined'&&quote(toEditor(r))?.total>0);
  const visible=(view==='quotes'?quotes:rows.filter(r=>r.folder===view&&(!r.prospect||view==='trash'))).filter(r=>matches(r)&&
    (stage==='all'||(stage==='unread'?!r.read:stage==='rights'?!!r.rights:r.status===stage)));
  function card(row){
    if(row.prospect)return <LeadRow key={row.id} {...{row,open,today}} copy={{l,date}}/>;
    const q=quote(toEditor(row));
    return <button className="biz-row" key={row.id} onClick={()=>open(row)}>
      <span>{!row.read&&<b className="biz-dot" aria-label={l('Unread','Okunmadı')}>● </b>}<b>{row.name}</b>
        <small>{row.company||row.email}</small>
        {row.review&&<small>V{row.review.version} · {row.review.response?.action==='approve'?l('Approved','Onaylandı'):row.review.response?l('Changes requested','Revizyon istendi'):row.review.expires>Date.now()?l('Awaiting review','Yanıt bekleniyor'):l('Closed','Kapalı')}</small>}</span>
      <span>{row.rights?rightsCopy(locale)[row.rights]+' · '+row.referenceTitle:row.workTitle||t(inquiryServiceLabel(row.service))}<small>{date(row.created)} · {l(...(stages[row.status]||stages.new))}</small></span>
      <span>{q?.total?money(q.total,row.currency,locale):t(row.budget)||'—'}
        {q?.total>0&&<small>{l('Balance','Kalan')} {money(q.balance,row.currency,locale)}</small>}
        {row.due&&<small className={active(row)&&row.due<today?'biz-late':''}>{l('Due','Teslim')} · {date(row.due)}</small>}
      </span>
    </button>;
  }
  const empty=<p>{l('No matching records.','Eşleşen kayıt yok.')}</p>;
  const ready=state==='ready';
  return <section className="business">
    <div className="biz-line">
      <h1>Business Studio</h1>
      <button disabled={busy} onClick={()=>setModal({sim:true})}><Calculator size={16}/>{l('Commission Simulator','Teklif simülatörü')}</button>
      <button onClick={reload} disabled={busy||state==='loading'}>{l('Refresh','Yenile')}</button>
      <button className="biz-primary" onClick={()=>setModal({new:true})} disabled={busy||!ready}>+ {l('Add job','İş ekle')}</button>
    </div>
    {!ready?<p role="status">{state==='loading'?l('Loading…','Yükleniyor…'):l('Inbox unavailable. Try refreshing.','Kutu yüklenemedi. Yenilemeyi dene.')}</p>:<>
      <div className="biz-summary">
        <span><b>{unreadCount(rows)}</b>{l('Unread','Okunmadı')}</span>
        <span><b>{rows.filter(r=>active(r)&&r.status==='in_progress').length}</b>{l('In progress','Devam ediyor')}</span>
        <span><b>{clients(rows).length}</b>{l('Clients','Müşteri')}</span>
        <span><b>{alerts.length}</b>{l('Due or overdue','Bugün veya geciken')}</span>
      </div>
      {alerts.length>0&&<details className="biz-alerts"><summary>{l('Deliveries and reminders','Teslimler ve hatırlatmalar')} · {alerts.length}</summary>
        <Agenda items={alerts} open={open} today={today}/></details>}
      <div className="biz-line biz-tabs">
        {Object.entries(tabs).map(([key,[Icon,en,tr]])=><button key={key} aria-pressed={view===key} onClick={()=>{setView(key);setStage('all');setQuery('');}}><Icon size={16}/>{l(en,tr)}</button>)}
      </div>
      {view==='sales'?<Sales copy={{l,locale,date}} {...{rows,open}}/>:view==='prospects'?<Prospects copy={{l,date}} {...{rows,today,open,busy}} add={()=>setModal({lead:true})}/>:view==='calendar'?<Calendar items={scheduled} open={open} today={today}/>:<>
        <div className="biz-line biz-search">
          <input type="search" aria-label={l('Search jobs','İşlerde ara')} placeholder={l('Search clients, briefs or notes','Müşteri, iş özeti veya not ara')} value={query} onChange={e=>setQuery(e.target.value)}/>
          {view!=='clients'&&<select aria-label={l('Filter status','Duruma göre filtrele')} value={stage} onChange={e=>setStage(e.target.value)}>
            <option value="all">{l('All statuses','Tüm durumlar')}</option><option value="unread">{l('Unread','Okunmadı')}</option><option value="rights">{l('Design rights','Tasarım hakları')}</option>
            {Object.entries(stages).map(([id,label])=><option key={id} value={id}>{l(...label)}</option>)}
          </select>}
        </div>
        {view==='clients'?customers.length?customers.map(group=>{
          const first=group[0];
          return <details className="biz-client" key={first.email}>
            <summary>{first.name} · {first.email} ({group.length})</summary>
            <Ledger rows={group}/>
            {group.map(card)}
            <button onClick={()=>setModal({new:true,client:first})}>+ {l('New job for client','Müşteriye yeni iş ekle')}</button>
          </details>;
        }):empty:<>
          {view==='quotes'&&<><small>{l('Includes archived jobs. Declined and trashed jobs are excluded. Quoted amounts are not revenue.','Arşiv dahil. Reddedilen ve çöpteki işler hariç. Teklif tutarları gelir sayılmaz.')}</small><Ledger rows={visible}/></>}
          {visible.length?visible.map(card):empty}
        </>}
      </>}
    </>}
    {modal?.sim&&<Simulator Modal={Modal} copy={{l,t,locale}} close={close}/>}
    {modal?.new&&<NewJob client={modal.client} save={data=>mutate(null,data)} close={close} error={error} busy={busy}/>}
    {(modal?.lead||selected?.prospect)&&<LeadEditor projects={projects} Modal={Modal} copy={{l,t}} row={selected} {...{rows,close,error,busy}}
      save={(changes,after)=>mutate(selected,changes,after)} remove={()=>mutate(selected,null,'delete')}/>}
    {selected&&!selected.prospect&&<Job reviewUrl={modal?.reviewUrl} share={review=>mutate(selected,{review},'review')} projects={projects} saved={modal.saved} key={selected.id+':'+selected.revision} row={selected} busy={busy} close={close} error={error}
      save={(changes,dismiss)=>mutate(selected,changes,dismiss?'close':'stay')} remove={()=>mutate(selected,null,'delete')}
      draft={row=>{if(draft(row))close();}}/>}
  </section>;
}
