import {money,quote,todayInTurkey} from './business-studio.js';
import {kitServices,visualService} from './quote-brief.js';
import {inquiryServiceLabel} from './studio-content.js';

export function proposalDraft(form,lang){
  const tr=lang==='tr',scope=form.quoteScope;
  const service=scope?.service||form.service;
  const n=kitServices.indexOf(service);
  const images=scope?.images??(service===visualService?form.brief?.count:0);
  const packageName=tr?(['Forma tasarımı','Üretim paketi','Kampanya paketi','Tam yaratıcı paket'][n]||
    (service===visualService?'Kampanya görselleri':'Özel proje')):inquiryServiceLabel(service);
  const lines=[];
  if(n>=0){
    lines.push(tr?form.quantity+' özgün forma tasarımı, önden ve arkadan CLO 3D görselleri ve iki tur revizyon.':
      form.quantity+' original jersey design'+(Number(form.quantity)===1?'':'s')+', front and back CLO 3D renders and two revision rounds.');
    if(n===1||n===3)lines.push(tr?'Üretime hazır grafikler, renk referansları ve logo yerleşimi.':'Production artwork, colour references and logo placement.');
    if(n>=2)lines.push(tr?'Her tasarım için 10 seçilmiş yapay zekâ destekli kampanya görseli.':'10 curated AI-assisted campaign images per design.');
  }
  if(images)lines.push((n>=0?(tr?'Ek olarak ':'Plus '):'')+images+(tr?' yapay zekâ destekli kampanya görseli.':' AI-assisted campaign image'+(images===1?'':'s')+'.'));
  if(scope?.priority)lines.push(tr?'Öncelikli teslimat.':'Priority delivery.');
  return {client:[form.name,form.company].filter(Boolean).join('  /  '),
    title:form.workTitle||form.team||(n>=0?(tr?'Forma tasarımı':'Jersey design'):packageName),packageName,details:lines.join('\n'),due:form.due||''};
}

// Only these public-facing fields can reach the renderer. Never serialize a job.
export function proposalData(form,draft,lang,now=new Date()){
  const q=quote(form);
  if(!q?.total||![draft.client,draft.title,draft.packageName,draft.details].every(v=>v.trim()))return null;
  const date=todayInTurkey(now);
  const fmt=v=>new Intl.DateTimeFormat(lang==='tr'?'tr-TR':'en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z'));
  const cost=n=>money(n,form.currency,lang);
  return {lang,code:'KRM-'+date.replaceAll('-','')+'-'+form.id.slice(0,8).toUpperCase(),
    date:fmt(date),client:draft.client.trim(),title:draft.title.trim(),packageName:draft.packageName.trim(),
    details:draft.details.trim(),due:draft.due?fmt(draft.due):(lang==='tr'?'Birlikte belirlenecek':'To be agreed'),
    hasPayments:q.received>0,total:cost(q.total),deposit:cost(q.deposit),paid:cost(q.received),balance:cost(q.balance),
    dueNow:cost(Math.max(0,q.deposit-q.received)),final:cost(Math.min(q.balance,q.total-q.deposit))};
}
