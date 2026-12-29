import {slugify} from './studio-tools.js';

export const stages={
  new:['New','Yeni'],contacted:['Contacted','İletişime geçildi'],negotiating:['Negotiating','Görüşülüyor'],
  in_progress:['In progress','Devam ediyor'],completed:['Completed','Tamamlandı'],declined:['Declined','Reddedildi']
};
export const currencies=['EUR','USD','TRY','GBP'];
export const active=row=>row.folder==='inbox'&&row.prospect?.stage!=='closed'&&!['completed','declined'].includes(row.status);
export const unreadCount=rows=>rows.filter(row=>row.folder==='inbox'&&!row.read).length;

export function todayInTurkey(now=new Date()){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
export function monthDays(month){
  const start=new Date(month+'-01T00:00:00Z');
  const count=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  return [...Array((start.getUTCDay()+6)%7).fill(''),...Array.from({length:count},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))];
}
export function events(rows){
  return rows.filter(active).flatMap(row=>['due','reminder'].filter(key=>row[key]).map(key=>({row,key,date:row[key]})))
    .sort((a,b)=>a.date.localeCompare(b.date));
}
export function clients(rows){
  const groups=new Map();
  for(const row of rows){
    if(row.prospect||row.folder==='trash')continue;
    const key=row.email.toLowerCase().trim();
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  return Array.from(groups.values());
}
export function cents(value,maxDigits=8){
  const text=String(value).trim().replace(',','.');
  if(!text)return 0;
  if(!/^\d{1,11}(\.\d{1,2})?$/.test(text)||text.split('.')[0].length>maxDigits)return NaN;
  const [whole,fraction='']=text.split('.');
  return Number(whole)*100+Number(fraction.padEnd(2,'0'));
}
export function quote({unit,quantity,extras,discount,paid}){
  const values=[cents(unit),cents(extras),cents(discount),cents(paid,11)];
  const [base,extra,off,received]=values;
  const total=base*Number(quantity)+extra-off;
  if(!values.every(Number.isSafeInteger)||!Number.isInteger(Number(quantity))||quantity<1||quantity>100||total<received)return null;
  return {total,deposit:Math.ceil(total/2),received,balance:total-received};
}
export function money(amount,currency,locale){
  return new Intl.NumberFormat(locale==='tr'?'tr-TR':'en-GB',{style:'currency',currency}).format(amount/100);
}
export function replyText(row,kind,lang){
  const tr=lang==='tr',q=quote(row);
  const hello=tr?'Merhaba '+row.name+',':'Hi '+row.name+',';
  const price=q?.total?money(q.total,row.currency,lang):'';
  const date=row.due?new Date(row.due+'T12:00:00Z').toLocaleDateString(tr?'tr-TR':'en-GB',{dateStyle:'long',timeZone:'UTC'}):'';
  const copy={
    brief:tr?'İlginiz için teşekkür ederim. Kapsamı netleştirmek için tasarım adedini, kullanım amacını, varsa görsel referansları ve hedef teslim tarihinizi paylaşabilir misiniz?':
      'Thank you for reaching out. Could you share the number of designs, intended use, any visual references and your target delivery date?',
    offer:tr?'Görüştüğümüz kapsam için teklifim '+price+'. Çalışmaya başlamak için %50 ön ödeme alıyorum. Kalan tutar nihai teslimden önce ödenir.'+(date?' Önerdiğim teslim tarihi '+date+'.':''):
      'My quote for the scope we discussed is '+price+'. A 50% initial payment is required to begin, with the balance due before final delivery.'+(date?' I propose delivery on '+date+'.':''),
    follow:tr?'Teklifimi inceleme fırsatınız oldu mu? Kapsam veya takvimle ilgili sorularınızı yanıtlamaktan memnuniyet duyarım.':
      'Have you had a chance to review the proposal? I would be happy to discuss any questions about the scope or timeline.',
    decline:tr?'Projeniz için beni düşündüğünüzden dolayı teşekkür ederim. Şu anda bu çalışmayı üstlenemiyorum. Projenizde başarılar dilerim.':
      'Thank you for considering me for this project. I’m unable to take it on at the moment. Wishing you every success with it.'
  };
  if(kind==='offer'&&!price)return '';
  return [hello,copy[kind],tr?'Saygılarımla,\nKerem Can Kuru':'Best regards,\nKerem Can Kuru'].join('\n\n');
}

// A public project must never inherit a contact name, message, email, notes or fee.
export function commissionDraft({workTitle,team,quantity},year){
  const title=workTitle.trim()||[team.trim(),'Commission'].filter(Boolean).join(' - ');
  return {title,team:team.trim(),slug:slugify(title),status:'Commissioned',year,designCount:Number(quantity),
    images:[],description:'',featured:false,published:false,homepage:false};
}

const priceFields=['unit','extras','discount','paid'];
export function toEditor(row){
  const result={...row};
  for(const key of priceFields)result[key]=row[key]?(row[key]/100).toFixed(2):'';
  return result;
}
export function changedFields(row,form){
  const changes={};
  for(const key of ['lossReason','salesSource','campaign','team','workTitle','status','notes','due','reminder','currency','read','quantity',...priceFields]){
    const value=priceFields.includes(key)?cents(form[key],key==='paid'?11:8):key==='quantity'?Number(form[key]):form[key];
    if(value!==row[key])changes[key]=value;
  }
  if(form.quoteScope&&form.quoteScope!==row.quoteScope)changes.quoteScope=form.quoteScope;
  return changes;
}
export function totals(rows){
  const sums=new Map();
  for(const row of rows){
    if(row.folder==='trash'||row.status==='declined')continue;
    const q=quote(toEditor(row));
    if(!q?.total)continue;
    const sum=sums.get(row.currency)||{quoted:0,received:0,balance:0};
    sum.quoted+=q.total;sum.received+=q.received;sum.balance+=q.balance;
    sums.set(row.currency,sum);
  }
  return [...sums];
}
