'use client';
import {useState} from 'react';
import {currencies,money} from '../lib/business-studio.js';
import {reasons,sales,shiftMonth,sourceOf,sources,value,won,localDay} from '../lib/sales.js';
import './sales.css';

export default function Sales({rows,open,copy:{l,locale,date}}){
  const now=localDay(new Date()).slice(0,7);
  const [end,setEnd]=useState(now),[detail,setDetail]=useState(null);
  const [currency,setCurrency]=useState(()=>rows.find(r=>!r.prospect&&r.folder!=='trash'&&(r.paid||value(r)))?.currency||'EUR');
  const [source,setSource]=useState('');
  const a=sales(rows,currency,source);
  const cost=n=>money(n,currency,locale);
  const fmt=new Intl.DateTimeFormat(locale==='tr'?'tr-TR':'en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
  const label=m=>m?fmt.format(new Date(m+'-01T12:00:00Z')):l('Undated','Tarihsiz');
  const months=Array.from({length:6},(_,i)=>shiftMonth(end,i-5));
  const max=Math.max(1,...months.map(m=>Math.abs(a.totals.get(m)||0)));
  const groups=Object.entries(sources).map(([key,text])=>({key,text,jobs:a.current.filter(r=>sourceOf(r)===key)}))
    .filter(g=>g.jobs.length).sort((x,y)=>y.jobs.length-x.jobs.length);
  const pending=a.accepted.filter(r=>value(r)>r.paid);
  const show=key=>setDetail(detail===key?null:key);
  const earliest=[...a.totals.keys()].filter(Boolean).sort()[0];
  const items=a.payments.filter(p=>p.date.slice(0,7)===detail).sort((x,y)=>y.date.localeCompare(x.date));
  const ratio=a.decided?new Intl.NumberFormat(locale==='tr'?'tr':'en',{style:'percent',maximumFractionDigits:1}).format(a.accepted.length/a.decided):'—';
  return <section className="sales">
    <div className="biz-line">
      <h2>{l('Sales overview','Satış özeti')}</h2>
      <select aria-label={l('Sales source','Satış kaynağı')} value={source} onChange={e=>{setSource(e.target.value);setDetail(null);}}>
        <option value="">{l('All sources','Tüm kaynaklar')}</option>
        {Object.entries(sources).map(([k,v])=><option key={k} value={k}>{l(...v)}</option>)}
      </select>
      <select aria-label={l('Reporting currency','Rapor para birimi')} value={currency} onChange={e=>{setCurrency(e.target.value);setDetail(null);}}>
        {currencies.map(c=><option key={c}>{c}</option>)}
      </select>
    </div>
    <small>{l('All time · Includes archived jobs. Excludes prospects and trash.','Tüm zamanlar · Arşiv dahil. Adaylar ve çöpteki işler hariç.')}</small>
    <div className="sales-stats">
      <div>{l('Net received','Net tahsilat')}<b>{cost(a.received)}</b></div>
      <div>{l('Outstanding on won jobs','Beklenen ödeme')}<b>{cost(a.outstanding)}</b></div>
      <div>{l('Quote acceptance','Teklif kabul oranı')}<b>{ratio}</b>{a.accepted.length} / {a.decided}</div>
      <div>{l('Lost jobs','Kaybedilen işler')}<b>{a.lost.length}</b></div>
    </div>
    <small>{l('Acceptance counts priced jobs in progress or completed out of those won or declined. Pending quotes are excluded.',
      'Kabul oranı, sonuçlanan fiyatlı teklifler içinde devam eden veya tamamlanan işlerin payıdır. Bekleyen teklifler hariçtir.')}</small>
    <div className="biz-line">
      <h3>{l('Monthly net receipts','Aylık net tahsilat')}</h3>
      <button disabled={!earliest||months[0]<=earliest} onClick={()=>{setEnd(shiftMonth(end,-6));setDetail(null);}}>← {l('Older','Önceki')}</button>
      <button disabled={end===now} onClick={()=>{setEnd(shiftMonth(end,6));setDetail(null);}}>{l('Newer','Sonraki')} →</button>
    </div>
    {months.map(m=>{
      const sum=a.totals.get(m)||0;
      return <button className="sales-month" key={m} aria-pressed={detail===m} onClick={()=>show(m)}>
        <span>{label(m)}</span><span className="sales-track"><i style={{width:Math.abs(sum)*100/max+'%'}}/></span><b>{cost(sum)}</b>
      </button>;
    })}
    {a.totals.has('')&&<button className="sales-month" aria-pressed={detail===''} onClick={()=>show('')}>
      <span>{label('')}</span><span/><b>{cost(a.totals.get(''))}</b></button>}
    <small>{l('Select a month for payment changes. Older undated balances only count toward the total.',
      'Ödeme hareketleri için ay seç. Tarihi bilinmeyen eski tahsilatlar yalnızca genel toplama dahildir.')}</small>
    {detail!==null&&<div aria-live="polite">
      <h4>{label(detail)}</h4>
      {items.length?items.map(({row,date:day,amount},i)=><button className="biz-row" key={i} onClick={()=>open(row)}>
        <span>{date(day)}</span><span>{row.name}</span><span>{cost(amount)}</span>
      </button>):<p>{l('No payments recorded.','Kayıtlı ödeme yok.')}</p>}
    </div>}
    <h3>{l('Job sources','İş kaynakları')}</h3>
    {groups.length?groups.map(({key,text,jobs})=><details key={key}>
      <summary>{l(...text)} · {jobs.length} {l('jobs','iş')} · {jobs.filter(won).length} {l('won','kazanıldı')}</summary>
      {jobs.map(r=><button className="biz-row" key={r.id} onClick={()=>open(r)}>
        <span>{r.name}</span><span>{r.workTitle||r.company}</span><span>{cost(value(r))}</span>
      </button>)}
    </details>):<p>{l('No jobs for this selection.','Bu seçimde iş bulunamadı.')}</p>}
    <h3>{l('Outstanding balances','Tahsil edilecekler')} · {pending.length}</h3>
    {pending.map(r=><button key={r.id} className="biz-row" onClick={()=>open(r)}><span>{r.name}</span><span>{r.workTitle||r.company}</span><span>{cost(value(r)-r.paid)}</span></button>)}
    <h3>{l('Lost jobs','Kaybedilen işler')} · {a.lost.length}</h3>
    {a.lost.map(r=><button key={r.id} className="biz-row" onClick={()=>open(r)}>
      <span>{r.name}</span><span>{l(...(reasons[r.lossReason]||['Reason not recorded','Neden belirtilmedi']))}</span>
      <span>{value(r)?cost(value(r)):'—'}</span>
    </button>)}
  </section>;
}
