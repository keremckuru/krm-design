'use client';
import {useAdminPreferences} from './admin-language';
export default function PeriodComparison({data,period}){
 const {locale}=useAdminPreferences(),tr=locale==='tr';
 if(period==='all')return null;
 const c=data.comparison;
 return <section className="studio-comparison" aria-label={tr?'Önceki dönem':'Previous period'}>
 <h2>{tr?'Önceki dönemle karşılaştırma':'Compare with previous period'}</h2>
 {!c||!c.recordedDays?<p>{tr?'Önceki dönem için yeterli kayıt yok.':'No recorded data for the previous period yet.'}</p>:<>
 <small>{c.from} — {c.to} · {tr?'Kayıt bulunan gün':'Days with records'}: {c.recordedDays}/{period}</small>
 <div className="studio-comparison-grid">{[[tr?'Sayfa görüntülenmeleri':'Page views',data.views,c.views],[tr?'Proje görüntülenmeleri':'Project views',data.projectViews,c.projectViews]].map(([label,current,previous])=>{
 const delta=current-previous,percent=previous>0?Math.round(delta/previous*100):null;
 return <div key={label}><small>{label}</small><strong>{previous.toLocaleString(locale)} → {current.toLocaleString(locale)}</strong><span>{delta>0?'+':''}{delta.toLocaleString(locale)}{percent!==null?' ('+(percent>0?'+':'')+percent+'%)':''}</span></div>})}</div>
 <p className="admin-hint">{tr?'Yalnızca kaydedilen görüntülenmeler karşılaştırılır. Bugün henüz tamamlanmadı; kayıt olmayan günler veya eksik ölçümler sonucu etkileyebilir.':'Recorded views only. Today is incomplete; missing days or incomplete collection may affect the comparison.'}</p>
 </>}
 </section>
}
