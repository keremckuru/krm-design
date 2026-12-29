'use client';
import {rightsCopy} from '../lib/acquisition-copy.js';
import {rightsStates,acquisitionHref} from '../lib/acquisition.js';

export default function RightsEditor({project,locale,disabled,onChange,current}){
  if(project.status!=='Concept')return null;
  const copy=rightsCopy(locale);
  const l=(en,tr)=>locale==='tr'?tr:en;
  const state=project.acquisition?.state||'';
  function change(e){
    const next=e.target.value;
    if(next==='available'&&!window.confirm(l(
      'Confirm that you can offer this original design and have removed third-party crests, logos and other protected elements from the artwork offered. Open rights inquiries when you save?',
      'Teklif edeceğin tasarımın özgün olduğunu, kullanım hakkını sunabildiğini ve üçüncü taraf armalarını, logolarını ve diğer korunan unsurları çıkardığını onaylıyor musun? Kaydettiğinde talep formu açılacak.'
    )))return;
    onChange(next?{state:next,original:next==='available'}:null);
  }
  return <section className="wide rights-editor">
    <label>{l('Design rights','Tasarım hakları')}
      <select value={state} disabled={disabled} onChange={change}>
        <option value="">{l('Concept only','Sadece konsept')}</option>
        {rightsStates.map(id=><option key={id} value={id}>{copy[id]}</option>)}
      </select>
    </label>
    <small>{state==='available'?copy.scope:l('Only published, available designs accept inquiries. Reservations and transfers are managed here.','Sadece yayındaki teklife açık tasarımlar talep alır. Rezervasyon ve devir durumunu buradan yönetebilirsin.')}</small>
    {current&&state==='available'&&<a target="_blank" rel="noopener noreferrer" href={acquisitionHref(project.slug)}>{l('View rights form','Talep formunu aç')} ↗</a>}
  </section>;
}
