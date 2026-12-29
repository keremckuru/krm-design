'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import dynamic from 'next/dynamic';
const Reader=dynamic(()=>import('./annual-reader'),{ssr:false});

export default function AnnualEditor({locale}){
  const l=(en,tr)=>locale==='tr'?tr:en;
  const [expanded,expand]=useState(false);
  const [year,choose]=useState(()=>new Date().toLocaleString('en-US',{year:'numeric',timeZone:'Europe/Istanbul'}));
  const [report,set]=useState(null),[picks,select]=useState([]),[preview,show]=useState(false);
  const [error,warn]=useState(false),[busy,lock]=useState(false),[refresh,reload]=useState(0);
  const path='/api/admin/annual/'+year;
  useEffect(()=>{
    if(!expanded||!/^[1-9]\d{3}$/.test(year))return;
    let live=true;
    warn(false);
    fetch(path,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();})
      .then(data=>{if(live){set(data);select(data.picks);}}).catch(()=>{if(live)warn(true);});
    return ()=>{live=false;};
  },[expanded,path,refresh,year]);
  async function save(publish){
    if(!confirm(publish?l('Publish this annual on the public site?','Bu yıllık herkese açık olarak yayımlansın mı?'):l('Unpublish this annual?','Yıllık yayından kaldırılsın mı?')))return;
    lock(true);warn(false);
    try{
      const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:report.revision,picks,publish})});
      if(!r.ok)throw Error();
      const result=await r.json();set(result);select(result.picks);
    }catch{warn(true);}finally{lock(false);}
  }
  return <details className="studio-disclosure annual-editor" onToggle={e=>expand(e.currentTarget.open)}>
    <summary>KRM Annual Report</summary>
    <fieldset disabled={busy} style={{border:0,padding:'16px 0',display:'grid',gap:14,minWidth:0}}>
      <label>{l('Design year','Tasarım yılı')} <input aria-label="Annual year" value={year} inputMode="numeric" maxLength={4} style={{width:100}}
        onChange={e=>{set(null);choose(e.target.value.replace(/\D/g,''));}}/></label>
      {error&&<div role="alert">{l('Could not confirm.','İşlem doğrulanamadı.')} <button onClick={()=>reload(n=>n+1)}>{l('Refresh','Yenile')}</button></div>}
      {report&&<>
        <b>{report.published?l('Published','Yayında'):l('Private preview','Özel önizleme')} · {report.projects.length} {l('published projects','yayında proje')}</b>
        <small>{l('Only published work with an original design date is included. Select up to five projects in order. The first is the cover.','Yalnızca tasarım tarihi girilmiş ve yayında olan işler dahil edilir. Sırayla en fazla beş proje seç. İlk seçim kapak olur.')}</small>
        {report.projects.length>0&&<>
          <select aria-label={l('Add an editor’s pick','Seçkiye ekle')} value="" disabled={picks.length>=5} onChange={e=>select([...picks,e.target.value])}>
            <option disabled value="">{l('Choose a project','Proje seç')} · {picks.length}/5</option>
            {report.projects.filter(p=>!picks.includes(p.slug)).map(p=><option value={p.slug} key={p.slug}>{p.title}</option>)}
          </select>
          {picks.map((slug,i)=><div key={slug}>{i+1}. {report.projects.find(p=>p.slug===slug)?.title} <button onClick={()=>select(picks.filter(v=>v!==slug))}>{l('Remove','Kaldır')}</button></div>)}
          <small>{l('Publication saves the selection and available view ranking. Other figures follow the live archive.','Yayınladığında seçki ve mevcut görüntülenme sıralaması kaydedilir. Diğer veriler güncel arşivden gelir.')}</small>
          <div><button onClick={()=>show(true)}>{l('Preview annual','Yıllığı önizle')}</button>{' '}
          <button className="krm-primary" onClick={()=>save(true)}>{report.published?l('Update annual','Yıllığı güncelle'):l('Publish annual','Yıllığı yayımla')}</button></div>
        </>}
        {report.published&&<div><a href={'/annual/'+year} target="_blank" rel="noreferrer">/annual/{year} ↗</a>{' '}<button onClick={()=>save(false)}>{l('Unpublish','Yayından kaldır')}</button></div>}
      </>}
    </fieldset>
    {preview&&report&&createPortal(<Reader report={{...report,picks}} close={()=>show(false)}/>,document.body)}
  </details>;
}
