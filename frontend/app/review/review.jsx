'use client';
import {useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,ZoomIn,ZoomOut} from 'lucide-react';

async function request(link,action,note){
  const [id,key]=link.slice(1).split('.');
  if(!id||!key)throw Error();
  const res=await fetch('/api/review',{method:'POST',credentials:'omit',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({id,key,action,note})});
  if(!res.ok)throw Error();
  return res.json();
}

export default function Review(){
  const [tr,setTr]=useState(false),[link,setLink]=useState('');
  const l=(en,turkish)=>tr?turkish:en;
  useEffect(()=>{
    setTr(navigator.language.startsWith('tr'));
    const update=()=>setLink(location.hash||'#');
    update();
    window.addEventListener('hashchange',update);
    return ()=>window.removeEventListener('hashchange',update);
  },[]);
  return <main className="client-proof" dir="ltr" lang={tr?'tr':'en'}>
    <header><img src="/krmIconLightMode.png" width="90" alt="KRM Design"/>
      <button onClick={()=>setTr(!tr)}>{tr?'English':'Türkçe'}</button></header>
    {link&&<Proof key={link} link={link} l={l}/>}
  </main>;
}

function Proof({link,l}){
  const [data,set]=useState(null),[index,select]=useState(0),[zoom,enlarge]=useState(false);
  const [action,choose]=useState(''),[note,edit]=useState(''),[busy,lock]=useState(false),[error,warn]=useState(false);
  useEffect(()=>{
    let alive=true;
    request(link,'view').then(r=>{if(alive)set(r);}).catch(()=>{if(alive)set(false);});
    return ()=>{alive=false;};
  },[link]);
  useEffect(()=>{
    if(!data)return;
    const timer=setTimeout(()=>set(false),Math.max(0,data.expires-Date.now()));
    return ()=>clearTimeout(timer);
  },[data]);
  if(!data)return <p role="status">{data===null?l('Loading preview…','Önizleme yükleniyor…'):
    l('Preview unavailable. Refresh or ask the studio for a new link.','Önizleme açılamadı. Sayfayı yenile veya yeni bağlantı iste.')}</p>;
  const {images,response}=data;
  const move=i=>{select((i+images.length)%images.length);enlarge(false);};
  const approved=l('Design approved','Tasarım onaylandı'),revised=l('Changes requested','Revizyon istendi');
  async function submit(){
    if(busy)return;
    lock(true);warn(false);
    try{
      const result=await request(link,action,note);
      set({...data,response:result});
    }catch{warn(true);}
    finally{lock(false);}
  }
  return <div className="proof-layout">
    <section>
      <div className="proof-frame" data-zoom={zoom}>
        <img key={index} src={images[index]} alt={data.title+' · '+(index+1)}/>
      </div>
      <div className="proof-nav">
        {images.length>1&&<button aria-label={l('Previous','Önceki')} onClick={()=>move(index-1)}><ChevronLeft/></button>}
        <span aria-live="polite">0{index+1} / 0{images.length}</span>
        {images.length>1&&<button aria-label={l('Next','Sonraki')} onClick={()=>move(index+1)}><ChevronRight/></button>}
        <button aria-pressed={zoom} onClick={()=>enlarge(!zoom)}>{zoom?<ZoomOut/>:<ZoomIn/>}{zoom?l('Fit','Sığdır'):l('Zoom','Büyüt')}</button>
      </div>
    </section>
    <section className="proof-copy">
      <small>{l('Design review','Tasarım incelemesi')} / V{data.version}</small>
      <h1>{data.title}</h1>
      {data.note&&<p>{data.note}</p>}
      {response?<div role="status"><h2>{response.action==='approve'?approved:revised}</h2><p>{response.note}</p></div>:<>
        <p>{l('One response per version. Approval applies only to the design shown.','Her sürüm için tek yanıt verebilirsin. Onay yalnızca gösterilen tasarımı kapsar.')}</p>
        {!action?<><button className="proof-solid" onClick={()=>choose('approve')}>{l('Approve design','Tasarımı onayla')}</button>
          <button onClick={()=>choose('revise')}>{l('Request changes','Revizyon iste')}</button></>:<>
          {action==='revise'?<label>{l('What should change? Include the image number.','Neyi değiştirelim? Görsel numarasını da belirt.')}
            <textarea rows="5" disabled={busy} value={note} maxLength={1800} onChange={e=>edit(e.target.value)}/></label>:
            <h2>{l('Approve this version?','Bu sürümü onaylıyor musun?')}</h2>}
          <button className="proof-solid" disabled={busy||(action==='revise'&&!note.trim())} onClick={submit}>{action==='revise'?l('Send feedback','Revizyonu gönder'):l('Confirm approval','Onayı kesinleştir')}</button>
          <button disabled={busy} onClick={()=>{choose('');edit('');warn(false);}}>{l('Back','Geri')}</button>
          {error&&<p role="alert">{l('Response unconfirmed. Refresh to check the status.','Yanıt doğrulanamadı. Durumu görmek için sayfayı yenile.')}</p>}
        </>}
      </>}
    </section>
  </div>;
}
