'use client';
import {useEffect,useState} from 'react';
import {Check,ArrowRight,RotateCcw} from 'lucide-react';
import {initialSimulation,simulate,euros,bundles} from '../lib/commission.js';
import {kitServices,visualService} from '../lib/quote-brief.js';
import {inquiryServiceLabel} from '../lib/studio-content.js';
import {cents,money} from '../lib/business-studio.js';
import './commission-simulator.css';

const endpoint='/api/admin/business/rates';
const mapPrices=(keys,values,fn)=>Object.fromEntries(keys.map(k=>[k,fn(values[k])]));
const toForm=r=>({kits:mapPrices(kitServices,r.kits,euros),images:mapPrices(bundles,r.images,euros),priorityPercent:String(r.priorityPercent)});
function parseRates(form){
  const parse=v=>cents(v,6);
  const kits=mapPrices(kitServices,form.kits,parse),images=mapPrices(bundles,form.images,parse);
  if(![...Object.values(kits),...Object.values(images)].every(n=>Number.isInteger(n)&&n>0)
    ||!/^\d{1,3}$/.test(form.priorityPercent)||Number(form.priorityPercent)>100)return null;
  return {kits,images,priorityPercent:Number(form.priorityPercent)};
}

export default function Simulator({Modal,copy,close,job,apply}){
  const {l,t,locale}=copy;
  const [book,setBook]=useState(null),[form,setForm]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
  const [editing,setEditing]=useState(false),[reload,retry]=useState(0);
  const [s,set]=useState(()=>initialSimulation(job));
  const [confirm,ask]=useState(false);
  const patch=data=>{set(prev=>({...prev,...data}));ask(false);};
  const field=k=>({value:s[k],onChange:e=>patch({[k]:e.target.value})});
  const price=n=>money(n,'EUR',locale);
  const serviceLabel=k=>t(inquiryServiceLabel(k));
  const visual=s.service===visualService;
  const calc=book&&simulate(book.rates,s);
  const dirty=book&&JSON.stringify(form)!==JSON.stringify(toForm(book.rates));
  const valid=form&&parseRates(form);
  const amount=l('images','görsel');
  const overwrite=job&&[job.unit,job.discount,job.extras].some(n=>cents(n)>0);
  useEffect(()=>{
    const task=new AbortController();
    fetch(endpoint,{cache:'no-store',signal:task.signal}).then(async r=>{
      if(!r.ok)throw Error();
      const data=await r.json();
      if(task.signal.aborted)return;
      setForm(toForm(data.rates));setBook(data);setError('');
    }).catch(()=>{if(!task.signal.aborted)setError(l('Unable to load rates.','Tarife yüklenemedi.'));});
    return ()=>task.abort();
  },[reload,locale]);
  async function save(){
    if(!valid||busy||!dirty)return;
    setBusy(true);setError('');
    try{
      const response=await fetch(endpoint,{method:'PATCH',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({revision:book.revision,rates:valid})});
      if(response.status===409){
        setError(l('Rates changed elsewhere. Reopen the simulator to load them.','Tarife başka yerde değişti. Güncel fiyatlar için simülatörü yeniden aç.'));
        return;
      }
      if(!response.ok)throw Error();
      const next=await response.json();
      setBook(next);setForm(toForm(next.rates));setSaved(true);ask(false);
    }catch{setError(l('Save unconfirmed. Reopen to check.','Kayıt doğrulanamadı. Yeniden açıp kontrol et.'));}
    finally{setBusy(false);}
  }
  function rateField(group,key,label){
    return <label key={key}>{label}<input inputMode="decimal" value={form[group][key]} onChange={e=>{
      setSaved(false);setForm({...form,[group]:{...form[group],[key]:e.target.value}});
    }}/></label>;
  }
  function bundleOptions(){
    return bundles.map(n=><option key={n} value={n}>{n} {amount} · {book.rates.images[n]?price(book.rates.images[n]):'—'}</option>);
  }
  return <Modal title={l('Commission Simulator','Teklif simülatörü')} close={close} dirty={dirty} busy={busy} titleId="sim-title">
    <section className="cs">
      <div className="cs-bar">
        <button aria-pressed={!editing} onClick={()=>setEditing(false)} disabled={busy||dirty}>{l('Calculate','Hesapla')}</button>
        <button aria-pressed={editing} onClick={()=>setEditing(true)} disabled={!book||busy}>{l('Edit rates','Tarifeyi düzenle')}</button>
        <small>{l('Private','Sadece yönetici')} · EUR</small>
      </div>
      {error&&<p role="alert">{error}</p>}
      {!book?(error?<button onClick={()=>{setError('');retry(reload+1);}}>{l('Try again','Tekrar dene')}</button>:<p role="status">{l('Loading…','Yükleniyor…')}</p>):editing?
        <>
          <small>{l('New inquiries use saved rates. Existing quotes and suggestions stay unchanged.','Yeni talepler kayıtlı tarifeyi kullanır. Eski teklifler ve öneriler değişmez.')}</small>
          <fieldset disabled={busy} className="cs-rates">
            <div><h3>{l('Per design','Tasarım başına')} · €</h3>
              {kitServices.map(k=>rateField('kits',k,serviceLabel(k)))}
              <label>{l('Priority','Öncelik')} %<input inputMode="numeric" value={form.priorityPercent}
                onChange={e=>{setSaved(false);setForm({...form,priorityPercent:e.target.value});}}/></label>
            </div>
            <div><h3>{l('Image bundles','Görsel paketleri')} · €</h3>
              {bundles.map(n=>rateField('images',n,n+' '+amount))}
            </div>
          </fieldset>
          {!valid&&<small role="alert">{l('Enter positive prices and a whole percentage from 0 to 100.','Pozitif fiyatlar ve 0 ile 100 arasında tam sayı bir oran gir.')}</small>}
          <div className="cs-actions">
            {saved&&<span role="status">{l('Rates saved','Tarife kaydedildi')}</span>}
            <button disabled={busy||!dirty} onClick={()=>{setForm(toForm(book.rates));setError('');}}>{l('Undo edits','Değişiklikleri geri al')}</button>
            <button className="biz-primary" disabled={busy||!valid||!dirty} onClick={save}><Check size={16}/>{l('Save rates','Tarifeyi kaydet')}</button>
          </div>
        </>:
        <>
          <div className="cs-layout">
            <div className="cs-inputs">
              <label className="biz-wide">{l('Package','Paket')}<select {...field('service')}>
                {[...kitServices,visualService].map(k=><option key={k} value={k}>{serviceLabel(k)}</option>)}
              </select></label>
              {visual?<label className="biz-wide">{l('Images','Görseller')}<select {...field('bundle')}>{bundleOptions()}</select></label>:<>
                <label>{l('Designs','Tasarım adedi')}<input type="number" min="1" max="100" {...field('quantity')}/></label>
                <label>{l('Extra images','Ek görseller')}<select {...field('extraImages')}>
                  <option value="">{l('None','Yok')}</option>{bundleOptions()}
                </select></label>
              </>}
              <label className="biz-wide">{l('Other extras','Diğer ek hizmetler')} · €<input inputMode="decimal" placeholder="0" {...field('extra')}/></label>
              <button className="biz-wide cs-priority" aria-pressed={s.priority} onClick={()=>patch({priority:!s.priority})}>
                {s.priority&&<Check size={16}/>}{l('Priority delivery','Öncelikli teslimat')} +{book.rates.priorityPercent}%
              </button>
              <label>{l('Discount','İndirim')}<input inputMode="decimal" placeholder="0" {...field('discount')}/></label>
              <label>{l('Discount type','İndirim türü')}<select value={s.percent?'%':'€'} onChange={e=>patch({percent:e.target.value==='%',discount:''})}>
                <option>%</option><option>€</option></select></label>
              {!job&&<label className="biz-wide">{l('Already paid','Tahsil edilen')} · €<input inputMode="decimal" placeholder="0" {...field('paid')}/></label>}
            </div>
            <div className="cs-receipt" aria-live="polite">
              <small>{job?.name||l('Estimate','Tahmini teklif')}</small>
              <strong>{calc?price(calc.total):'—'}</strong>
              {calc?<><div className="cs-lines">
                <span>{calc.fields.quantity} × {price(cents(calc.fields.unit))}<b>{price(calc.base)}</b></span>
                <span>{l('Extras','Ek hizmetler')}<b>{price(calc.extra+calc.images)}</b></span>
                <span>{l('Priority','Öncelik')}<b>{price(calc.rush)}</b></span>
                <span>{l('Discount','İndirim')}<b>−{price(calc.discount)}</b></span>
              </div>
              <div className="cs-meter"><i style={{width:calc.received/calc.total*100+'%'}}/></div>
              <div className="cs-lines">
                <span>{l('50% deposit','%50 ön ödeme')}<b>{price(calc.deposit)}</b></span>
                <span>{l('On delivery','Teslimatta')}<b>{price(calc.afterDeposit)}</b></span>
                <span>{l('Received','Tahsil edilen')}<b>{price(calc.received)}</b></span>
                <span>{l('Deposit due','Eksik ön ödeme')}<b>{price(calc.depositDue)}</b></span>
                <span>{l('Balance','Kalan bakiye')}<b>{price(calc.balance)}</b></span>
              </div></>:<p role="alert">{l('Check rates, quantity, discount and payments.','Fiyat, adet, indirim ve ödemeleri kontrol et.')}</p>}
            </div>
          </div>
          {job&&<small>{confirm?l('Replace the draft amounts? Payments stay unchanged.','Taslak tutarları değiştirilsin mi? Ödemeler korunacak.'):l('Package, quantity and amounts transfer to the draft. Save the job to confirm.','Paket, adet ve tutarlar taslağa aktarılır. Onaylamak için işi kaydet.')}</small>}
          <div className="cs-actions">
            <button onClick={()=>{set(initialSimulation(job));ask(false);}}><RotateCcw size={15}/>{l('Reset','Sıfırla')}</button>
            {apply&&<button className="biz-primary" disabled={!calc} onClick={()=>overwrite&&!confirm?ask(true):apply({...calc.fields,quoteScope:{service:s.service,images:Number(visual?s.bundle:s.extraImages),priority:s.priority}})}>
              {confirm?l('Replace amounts','Tutarları değiştir'):l('Apply to draft','Taslağa aktar')}<ArrowRight size={16}/>
            </button>}
          </div>
        </>}
    </section>
  </Modal>;
}
