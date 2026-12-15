'use client';
import {useState,useRef} from 'react';
import {useAdminPreferences} from './admin-language';
const valid=v=>v==='ok'||v==='warning'||v==='unknown';
export default function SystemHealth(){
 const {locale}=useAdminPreferences(),tr=locale==='tr';
 const [result,setResult]=useState(null),[busy,setBusy]=useState(false),lock=useRef(false);
 const check=async()=>{
  if(lock.current)return;lock.current=true;setBusy(true);setResult(null);
  try{
   const [home,api]=await Promise.allSettled([
    fetch('/',{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(async r=>{const ok=r.ok;await r.body?.cancel();return ok;}),
    fetch('/api/admin/system-health',{cache:'no-store',signal:AbortSignal.timeout(28000)}).then(async r=>{if(!r.ok)throw Error('Health unavailable');const v=await r.json();if(v.backend!=='ok'||!valid(v.database)||!valid(v.storage))throw Error('Invalid health report');return v;})
   ]);
   const backend=api.status==='fulfilled'?api.value:{};
   setResult({website:home.status==='fulfilled'&&home.value?'ok':'unknown',backend:backend.backend||'unknown',database:backend.database||'unknown',storage:backend.storage||'unknown',storageReason:backend.storageReason,checkedAt:new Date().toISOString()});
  }finally{lock.current=false;setBusy(false);}
 };
 const storageCopy={'sample-found':tr?'Bir kayıtlı görsel bulundu.':'One recorded image was found.','sample-missing':tr?'Örnek görsel bulunamadı.':'Sample image is missing.','no-sample':tr?'Kontrol edilecek görsel kaydı yok.':'No recorded image to check.','check-failed':tr?'Depolama kontrolü doğrulanamadı.':'Storage check could not be confirmed.'};
 const rows=[[tr?'Ana sayfa':'Homepage','website',tr?'Ana sayfa HTTP yanıtı':'Homepage HTTP response'],[tr?'Backend':'Backend','backend',tr?'Yetkili API yanıtı':'Authenticated API response'],[tr?'Veritabanı':'Database','database',tr?'Basit veritabanı sorgusu':'Simple database query'],[tr?'Görsel depolama':'Image storage','storage',storageCopy[result?.storageReason]||(tr?'Tek kayıtlı görsel kontrolü':'One recorded object check')]];
 return <section className="studio-system-health"><div className="studio-health-heading"><h2>{tr?'Sistem durumu':'System health'}</h2><button type="button" disabled={busy} onClick={check}>{busy?(tr?'Kontrol ediliyor…':'Checking…'):(tr?'Durumu kontrol et':'Check status')}</button></div><div className="studio-health-list">{rows.map(([label,key,note])=>{const status=result?.[key]||'unknown';return <div className="studio-health-row" key={key}><span><strong>{label}</strong><small>{note}</small></span><span className={'studio-health-state '+status}>{busy?(tr?'Kontrol ediliyor':'Checking'):!result?(tr?'Kontrol edilmedi':'Not checked'):status==='ok'?(tr?'Doğrulandı':'Verified'):status==='warning'?(tr?'Dikkat':'Attention'):(tr?'Doğrulanamadı':'Unconfirmed')}</span></div>})}</div>{result&&<small>{tr?'Son kontrol: ':'Last check: '}{new Date(result.checkedAt).toLocaleString(locale)}</small>}<details className="studio-disclosure"><summary>{tr?'Bu kontrol neyi ölçüyor?':'What is checked?'}</summary><p>{tr?'Yalnızca bu uygulamanın anlık erişimi kontrol edilir. Sağlayıcıların genel durumu, tüm görseller, yazma işlemleri veya faturalar doğrulanmaz.':'Checks only this application’s current reachability. Provider-wide status, all images, write operations and billing are not verified.'}</p></details></section>
}
