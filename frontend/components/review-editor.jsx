'use client';
import {useState} from 'react';

async function prepare(file,limit){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>24*1024*1024)throw Error();
  const image=new Image();
  image.src=URL.createObjectURL(file);
  try{
    await image.decode();
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    for(const max of [1800,1440,1200,960,720,540]){
      const scale=Math.min(1,max/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      ctx.fillStyle='#f2f0ea';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [.88,.75,.62]){
        const url=canvas.toDataURL('image/jpeg',quality);
        if(url.length<=limit)return url;
      }
    }
    throw Error();
  }finally{URL.revokeObjectURL(image.src);}
}

export default function ReviewEditor({row,send,locked,url,l,date}){
  const [title,setTitle]=useState(row.review?.title||row.workTitle||row.team||'');
  const [note,setNote]=useState(''),[images,setImages]=useState([]);
  const [working,setWorking]=useState(false),[message,setMessage]=useState('');
  const review=row.review;
  const active=review?.hash&&review.expires>Date.now();
  const response=r=>r.action==='approve'?l('Approved','Onaylandı'):l('Changes requested','Revizyon istendi');
  async function choose(e){
    const files=[...e.target.files];
    setImages([]);setMessage('');
    if(!files.length)return;
    if(files.length>4){setMessage(l('Choose up to four files.','En fazla dört dosya seç.'));return;}
    setWorking(true);
    try{
      const result=[];
      for(const file of files)result.push(await prepare(file,750000/files.length));
      setImages(result);
    }catch{setMessage(l('Use a smaller JPEG, PNG or WebP file.','Daha küçük bir JPEG, PNG veya WebP seç.'));}
    finally{setWorking(false);}
  }
  const canShare=row.folder==='inbox'&&row.status!=='declined';
  function change(action){
    if(review?.hash&&!window.confirm(l('This disables the previous link. Continue?','Önceki bağlantı kapanacak. Devam edilsin mi?')))return;
    send(action==='publish'?{action,title,note,images}:{action});
  }
  return <details className="review-editor" open={!!review}>
    <summary>{l('Client portal','Müşteri portalı')}{review&&' · V'+review.version+' · '+(review.response?response(review.response):active?l('Awaiting review','Yanıt bekleniyor'):l('Closed','Kapalı'))}</summary>
    {review&&<>
      <p>{review.title} · {active?l('Expires ','Son gün ')+date(new Date(review.expires).toISOString()):l('Link inactive','Bağlantı kapalı')}</p>
      {review.note&&<p>{review.note}</p>}
      {review.response&&<blockquote>{date(review.response.at)} · {response(review.response)}<p>{review.response.note}</p></blockquote>}
      {!!review.history.length&&<details><summary>{l('Previous feedback','Önceki yanıtlar')}</summary>
        {review.history.map(r=><p key={r.version}>V{r.version} · {r.title} · {date(r.at)} · {response(r)}<br/>{r.note}</p>)}</details>}
    </>}
    {url&&active&&<div className="biz-line">
      <input aria-label={l('Private link','Özel bağlantı')} readOnly value={url} onFocus={e=>e.target.select()}/>
      <button onClick={async()=>{try{await navigator.clipboard.writeText(url);setMessage(l('Copied','Kopyalandı'));}catch{setMessage(l('Select and copy the link.','Bağlantıyı seçip kopyala.'));}}}>{l('Copy link','Bağlantıyı kopyala')}</button>
      <a href={url} target="_blank" rel="noreferrer">{l('Open portal','Portalı aç')} ↗</a>
    </div>}
    {canShare&&<><small>{l('Anyone with the link can respond once. Copy it before closing. A new link invalidates the old one. Archiving, declining or trashing closes access.',
      'Bağlantıya sahip herkes tek yanıt verebilir. Kapatmadan önce kopyala. Yeni bağlantı eskisini kapatır. Arşiv, ret veya çöp erişimi sonlandırır.')}</small>
      {locked&&<small>{l('Save job edits first.','Önce iş değişikliklerini kaydet.')}</small>}
      <fieldset disabled={locked||working} className="biz-fields">
        {review?.hash&&<div className="biz-line biz-wide">
          <button onClick={()=>change('rotate')}>{l('Replace link','Bağlantıyı yenile')}</button>
          <button className="biz-danger" onClick={()=>change('revoke')}>{l('Revoke access','Erişimi kapat')}</button>
        </div>}
        <label className="biz-wide">{l('Client-facing title','Müşteriye görünen başlık')}<input value={title} maxLength={150} onChange={e=>setTitle(e.target.value)}/></label>
        <label className="biz-wide">{l('Message for client','Müşteriye not')}<textarea rows="2" value={note} maxLength={1000} onChange={e=>setNote(e.target.value)}/></label>
        <label className="biz-wide">{l('Previews','Önizlemeler')} · 1–4 JPG, PNG, WebP<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={choose}/></label>
        <div className="biz-wide biz-line">{images.map((src,i)=><img key={i} alt={'#'+(i+1)} src={src} width="90"/>)}</div>
        <button className="biz-wide krm-primary" disabled={!title.trim()||!images.length} onClick={()=>change('publish')}>
          {working?l('Preparing…','Hazırlanıyor…'):l('Create private link','Özel bağlantı oluştur')} · V{(review?.version||0)+1} · {l('14 days','14 gün')}
        </button>
      </fieldset>
    </>}
    {message&&<p role="status">{message}</p>}
  </details>;
}
