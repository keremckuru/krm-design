export const reasons={
  budget:['Budget','Bütçe'],timing:['Timing','Takvim'],scope:['Scope','Kapsam'],
  silent:['No response','Yanıt yok'],other:['Other','Diğer']
};
export const sources={
  instagram:['Instagram','Instagram'],linkedin:['LinkedIn','LinkedIn'],email:['Email','E-posta'],
  referral:['Referral','Tavsiye'],site:['Website','Web sitesi'],manual:['Manual entry','Elle girildi'],other:['Other','Diğer']
};
const istanbul=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'});
export const localDay=now=>istanbul.format(now);
export const sourceOf=r=>r.salesSource||(r.campaign?'instagram':r.originLead?.channel)||(r.manual?'manual':'site');
export const value=r=>r.unit*r.quantity+r.extras-r.discount;
export const won=r=>['in_progress','completed'].includes(r.status);
export function history(row){
  return row.receipts??(row.paid?[{date:'',amount:row.paid,currency:row.currency}]:[]);
}
export function sales(rows,currency,source){
  const jobs=rows.filter(r=>r.folder!=='trash'&&!r.prospect&&(!source||sourceOf(r)===source));
  const current=jobs.filter(r=>r.currency===currency);
  const quotes=current.filter(r=>value(r)>0);
  const accepted=quotes.filter(won);
  const lost=current.filter(r=>r.status==='declined');
  const decided=accepted.length+lost.filter(r=>value(r)>0).length;
  const payments=jobs.flatMap(row=>history(row).filter(p=>p.currency===currency).map(p=>({...p,row})));
  const totals=new Map();
  for(const p of payments){
    const month=p.date.slice(0,7);
    totals.set(month,(totals.get(month)||0)+p.amount);
  }
  return {current,quotes,accepted,lost,decided,payments,totals,
    outstanding:accepted.reduce((n,r)=>n+value(r)-r.paid,0),
    received:payments.reduce((n,p)=>n+p.amount,0)};
}
export function shiftMonth(month,n){
  const date=new Date(month+'-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+n);
  return date.toISOString().slice(0,7);
}
