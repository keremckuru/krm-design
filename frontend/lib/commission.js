import {cents,quote} from './business-studio.js';
import {kitServices,visualService,imageCounts} from './quote-brief.js';

export const euros=value=>Number.isSafeInteger(value)?(value/100).toFixed(2):'';
export const bundles=imageCounts.map(String);
export function initialSimulation(row={}){
  const scope=row.quoteScope;
  const service=scope?.service||row.service;
  const count=scope?scope.images:row.brief?.count;
  const visual=service===visualService;
  return {
    service:visual||kitServices.includes(service)?service:kitServices[0],
    quantity:visual?1:(scope?row.quantity:row.brief?.count)||row.quantity||1,
    bundle:visual&&imageCounts.includes(count)?String(count):'10',
    extraImages:!visual&&scope?.images?String(scope.images):'',extra:'',priority:scope?.priority??(row.brief?.timing==='priority'),
    discount:'',percent:true,paid:row.paid||''
  };
}
export function simulate(rates,s){
  const visual=s.service===visualService;
  const quantity=visual?1:Number(s.quantity);
  const unit=visual?rates.images[s.bundle]:rates.kits[s.service];
  const images=!visual&&s.extraImages?rates.images[s.extraImages]:0;
  const extra=cents(s.extra);
  const paid=cents(s.paid,11);
  const reduction=cents(s.discount);
  if(!Number.isSafeInteger(unit)||unit<1||!Number.isSafeInteger(images)||
    !Number.isInteger(quantity)||quantity<1||quantity>100||
    ![extra,paid,reduction].every(Number.isSafeInteger)||s.percent&&reduction>10000)return null;
  const base=unit*quantity;
  const subtotal=base+images+extra;
  const rush=s.priority?Math.round(subtotal*rates.priorityPercent/100):0;
  const gross=subtotal+rush;
  const discount=s.percent?Math.round(gross*reduction/10000):reduction;
  const extras=images+extra+rush;
  if(discount>=gross||extras>9999999999||discount>9999999999)return null;
  const fields={quantity,unit:euros(unit),extras:euros(extras),discount:euros(discount)};
  const ledger=quote({...fields,paid:s.paid});
  if(!ledger)return null;
  return {...ledger,base,images,extra,rush,discount,fields,
    depositDue:Math.max(0,ledger.deposit-paid),afterDeposit:ledger.total-ledger.deposit};
}
