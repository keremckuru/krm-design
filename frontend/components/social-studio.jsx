'use client';
import {useEffect,useRef,useState} from 'react';
import {useAdminPreferences} from './admin-language';
import {CopyText} from './growth-report';
import {mediaThumbnailUrl} from '../lib/media.js';
import {monthDays} from '../lib/business-studio.js';
import {socialDefaults,tagSets,shareLink,reorder,formattedPost} from '../lib/growth.js';
import {instagramPostUrl} from '../../backend/src/project-content.js';
import './growth.css';

const api='/api/admin/social';
const states={draft:['Draft','Taslak'],planned:['Planned','Planlandı'],posted:['Posted','Paylaşıldı']};
export default function SocialStudio({list,business,ready,busy,setBusy,changed,identity}){
  const {locale}=useAdminPreferences(),tr=locale==='tr',l=(en,turkish)=>tr?turkish:en;
  const [plans,setPlans]=useState(null),[failed,setFailed]=useState(false),[version,retry]=useState(0);
  const [month,setMonth]=useState(business.today.slice(0,7)),[selected,setSelected]=useState('');
  const [draft,setDraft]=useState(null),[notice,setNotice]=useState('');
  const lock=useRef(false);
  const storageKey='krm-social:'+identity;
  useEffect(()=>{try{setSelected(sessionStorage.getItem(storageKey)||'');}catch{}},[storageKey]);
  useEffect(()=>{
    const cancel=new AbortController();
    fetch(api,{cache:'no-store',signal:cancel.signal}).then(async r=>{
      if(!r.ok)throw Error();
      const records=await r.json();
      if(!cancel.signal.aborted)setPlans(records);
    }).catch(()=>{if(!cancel.signal.aborted)setFailed(true);});
    return ()=>cancel.abort();
  },[version]);
  if(failed)return <p role="alert">{l('Unable to load plans.','Planlar yüklenemedi.')} <button onClick={()=>{setFailed(false);retry(version+1);}}>{l('Retry','Tekrar dene')}</button></p>;
  if(!ready||!plans)return <p>{l('Loading…','Yükleniyor…')}</p>;
  const projects=list.filter(p=>!p.deleted).slice().sort((a,b)=>a.title.localeCompare(b.title,locale));
  if(!projects.length)return <p>{l('Save a project to start.','Başlamak için bir proje kaydet.')}</p>;
  const project=projects.find(p=>p.slug===selected)||projects[0];
  const saved=plans.find(p=>p.slug===project.slug)||socialDefaults(project);
  const plan=draft||saved,copy=formattedPost(project,plan);
  const link=plan.destination!=='project'||project.published?shareLink(plan,window.location.origin):'';
  const upcoming=plans.filter(p=>p.date.startsWith(month+'-')&&p.state!=='draft').sort((a,b)=>a.date.localeCompare(b.date));
  const attributed=business.rows.filter(row=>row.campaign===project.slug&&row.folder!=='trash');
  const available=project.images.filter(src=>!plan.order.includes(src));
  const missing=plan.order.some(src=>!project.images.includes(src));
  function choose(slug){
    if(slug===project.slug||lock.current)return;
    if(draft&&!window.confirm(l('Discard the unsaved plan?','Kaydedilmemiş plan silinsin mi?')))return;
    try{sessionStorage.setItem(storageKey,slug);}catch{}
    changed(false);setDraft(null);setSelected(slug);setNotice('');
  }
  function patch(fields){
    const next={...plan,...fields};
    const dirty=JSON.stringify(next)!==JSON.stringify(saved);
    changed(dirty);setDraft(dirty?next:null);setNotice('');
  }
  const field=key=>({value:plan[key],onChange:e=>patch({[key]:e.target.value})});
  const invalid=missing?l('Remove unavailable slides.','Kullanılamayan görselleri çıkar.'):
    plan.state!=='draft'&&!plan.date?l('Choose a date.','Tarih seç.'):
    plan.post&&!instagramPostUrl(plan.post)?l('Check the Instagram post URL.','Instagram gönderi bağlantısını kontrol et.'):
    copy.length>2200?l('Shorten the caption.','Açıklamayı kısalt.'):
    plan.taps!==null&&(!Number.isInteger(plan.taps)||plan.taps<0||plan.taps>1e9)?l('Check the tap count.','Tıklama sayısını kontrol et.'):'';
  async function save(){
    if(!draft||busy||invalid||lock.current)return;
    lock.current=true;setBusy(true);setNotice('');
    try{
      const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(plan)});
      if(r.status===409){setNotice(l('Plan or gallery changed. Copy your work and reload.','Plan veya galeri değişti. Çalışmanı kopyalayıp yenile.'));return;}
      if(!r.ok)throw Error();
      const result=await r.json();
      setPlans(rows=>[result,...rows.filter(p=>p.slug!==result.slug)]);
      if(result.date)setMonth(result.date.slice(0,7));
      changed(false);setDraft(null);setNotice(l('Plan saved.','Plan kaydedildi.'));
    }catch{setNotice(l('Save unconfirmed. Check the plan before retrying.','Kayıt doğrulanamadı. Yeniden denemeden önce planı kontrol et.'));}
    finally{lock.current=false;setBusy(false);}
  }
  function campaign(){
    if(plan.caption&& !window.confirm(l('Replace caption and tags with a campaign draft?','Açıklama ve etiketler kampanya taslağıyla değiştirilsin mi?')))return;
    patch({caption:'your club, next season.\n\nwhat should a supporter recognise before they see the crest? a colour, a street, a detail from the stands. that’s where your next kit starts.\n\ncustom kit design for clubs and brands. send your club name, the number of kits and your launch date for a tailored quote. link in bio.',
      destination:'contact',placement:'bio',tags:tagSets(project)[1]});
  }
  return <section className="growth social">
    <h1>Instagram Studio</h1>
    <p>{l('One private plan per project. Saving never posts to Instagram or changes the portfolio.','Her proje için bir özel plan. Kaydetmek Instagram’da paylaşım yapmaz ve portfolyoyu değiştirmez.')}</p>
    <fieldset disabled={busy}>
      <div className="growth-line">
        <label>{l('Project','Proje')}<select value={project.slug} onChange={e=>choose(e.target.value)}>
          {projects.map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}
        </select></label>
        <label>{l('Post status','Gönderi durumu')}<select {...field('state')}>{Object.entries(states).map(([s,label])=><option key={s} value={s}>{l(...label)}</option>)}</select></label>
        <label>{l('Post date','Paylaşım tarihi')}<input type="date" {...field('date')}/></label>
      </div>
      <div className="social-columns">
        <section className="studio-chart-card">
          <div className="growth-line"><h2>{l('Caption','Açıklama')}</h2><button onClick={campaign}>Your club, next season ↗</button></div>
          <div className="growth-line"><label>{l('Kit name','Forma adı')}<input maxLength={160} {...field('title')}/></label><label>Emoji<input maxLength={24} {...field('emoji')}/></label></div>
          <label>{l('Story','Hikâye')}<textarea aria-label={l('Story','Hikâye')} rows={7} maxLength={2200} {...field('caption')}/></label>
          <div className="growth-line">{[l('Team','Takım'),l('Clubs','Kulüpler'),l('Design','Tasarım')].map((name,i)=><button key={name} onClick={()=>patch({tags:tagSets(project)[i]})}># {name}</button>)}</div>
          <label>{l('Hashtags','Etiketler')}<textarea rows={2} maxLength={500} {...field('tags')}/></label>
          <div className="social-preview" dir="auto">{copy}</div>
          <div className="growth-line"><small>{copy.length}/2200</small><CopyText value={copy} label={l('Copy caption','Açıklamayı kopyala')}/></div>
          <label>{l('Location','Konum')}<input {...field('location')} maxLength={160}/></label>
          {plan.music.map((value,i)=><label key={i}>{i?l('Alternative ','Alternatif ')+i:l('Music · artist and track','Müzik · sanatçı ve parça')}
            <input value={value} maxLength={140} onChange={e=>patch({music:plan.music.map((song,j)=>i===j?e.target.value:song)})}/></label>)}
          <CopyText value={[plan.location,...plan.music].filter(Boolean).join('\n')} label={l('Copy location and music','Konum ve müziği kopyala')}/>
        </section>
        <div>
          <section className="studio-chart-card">
            <h2>{l('Carousel order','Kaydırmalı gönderi sırası')} · {plan.order.length}</h2>
            <ol>{plan.order.map((src,i)=><li key={src}>
              <b>{i+1}</b>{project.images.includes(src)?<img width="52" height="62" loading="lazy" src={mediaThumbnailUrl(src)} alt={'#'+(project.images.indexOf(src)+1)}/>:<span>{l('Unavailable','Kullanılamıyor')}</span>}
              <small>{project.images.includes(src)?'#'+(project.images.indexOf(src)+1):''}</small>
              {[-1,1].map(d=><button key={d} disabled={i+d<0||i+d>=plan.order.length} aria-label={(d<0?l('Move up','Yukarı'):l('Move down','Aşağı'))+' '+(i+1)} onClick={()=>patch({order:reorder(plan.order,i,d)})}>{d<0?'↑':'↓'}</button>)}
              <button aria-label={l('Remove slide ','Görseli çıkar ')+(i+1)} onClick={()=>patch({order:plan.order.filter(v=>v!==src)})}>×</button>
            </li>)}</ol>
            <div className="growth-line">{available.map(src=><button key={src} disabled={plan.order.length>=20} onClick={()=>patch({order:[...plan.order,src]})}>+ <img src={mediaThumbnailUrl(src)} loading="lazy" width="36" height="44" alt={'#'+(project.images.indexOf(src)+1)}/></button>)}</div>
            <CopyText label={l('Copy image order','Görsel sırasını kopyala')} value={missing?'':plan.order.map(src=>'#'+(project.images.indexOf(src)+1)).join(' → ')}/>
          </section>
          <section className="studio-chart-card">
            <h2>{l('Campaign link','Kampanya bağlantısı')}</h2>
            <div className="growth-line">
              <label>{l('Destination','Hedef')}<select {...field('destination')}><option value="project">{l('Project page','Proje sayfası')}</option><option value="info">{l('Services','Hizmetler')}</option><option value="contact">{l('Quote form','Teklif formu')}</option></select></label>
              <label>{l('Placement','Yerleşim')}<select {...field('placement')}><option value="story">Story</option><option value="bio">Bio</option><option value="dm">DM</option></select></label>
            </div>
            {link?<><p>{link}</p><CopyText value={link} label={l('Copy link','Bağlantıyı kopyala')}/></>:<p>{l('Publish this project or select a different destination.','Projeyi yayımla veya başka hedef seç.')}</p>}
            <small>{l('UTM tags label links. The website does not read them. Enter taps from Instagram Insights and assign confirmed inquiries in Inbox.','UTM etiketleri bağlantıları ayırt eder. Site bunları okumaz. Tıklamaları Instagram istatistiklerinden gir ve doğrulanmış talepleri gelen kutusunda eşleştir.')}</small>
            <label>{l('Instagram post URL','Instagram gönderi bağlantısı')}<input type="url" maxLength={500} {...field('post')}/></label>
            <label>{l('Link taps · manual','Bağlantı tıklamaları · elle')}<input type="number" min="0" value={plan.taps??''} onChange={e=>patch({taps:e.target.value===''?null:Number(e.target.value)})}/></label>
            {business.state==='ready'&&<p>{l('Attributed jobs · all time','Eşleşen talepler · tüm zamanlar')} <b>{attributed.length}</b> · {l('Started or completed','Başlayan veya biten')} <b>{attributed.filter(r=>['in_progress','completed'].includes(r.status)).length}</b></p>}
          </section>
        </div>
      </div>
      <div className="growth-line social-save">
        <button className="social-primary" disabled={!draft||!!invalid} onClick={save}>{l('Save plan','Planı kaydet')}</button>
        {draft&&<button onClick={()=>{changed(false);setDraft(null);setNotice('');}}>{l('Discard edits','Değişiklikleri iptal et')}</button>}
        <span role="status">{invalid||notice||(draft?l('Unsaved plan','Kaydedilmemiş plan'):'')}</span>
      </div>
      <section className="studio-chart-card">
        <div className="growth-line"><h2>{l('Post calendar','Paylaşım takvimi')}</h2><input aria-label={l('Month','Ay')} type="month" value={month} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value))setMonth(e.target.value);}}/></div>
        {month&&<div className="social-calendar">{l('Mon Tue Wed Thu Fri Sat Sun','Pzt Sal Çar Per Cum Cmt Paz').split(' ').map(day=><b key={day}>{day}</b>)}
          {monthDays(month).map((day,i)=>{
            const entries=day?upcoming.filter(p=>p.date===day):[];
            return entries.length?<button key={day} title={entries.map(p=>p.title).join(', ')} onClick={()=>choose(entries[0].slug)}>{Number(day.slice(-2))} · {entries.length}</button>:<span key={i}>{day&&Number(day.slice(-2))}</span>;
          })}
        </div>}
        {upcoming.map(p=><button key={p.slug} className="social-event" onClick={()=>choose(p.slug)}>{p.date} · {l(...states[p.state])} · {projects.find(item=>item.slug===p.slug)?.title||p.title}</button>)}
        {!upcoming.length&&<p>{l('No saved posts this month.','Bu ay için kayıtlı paylaşım yok.')}</p>}
      </section>
    </fieldset>
  </section>;
}
