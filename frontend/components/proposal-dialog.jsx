'use client';
import {useEffect,useRef,useState} from 'react';
import {Download} from 'lucide-react';
import {proposalDraft,proposalData} from '../lib/proposal.js';
import {drawProposal} from '../lib/proposal-page.js';
import {proposalPDF} from '../lib/proposal-pdf.js';

export default function Proposal({form,Modal,close,copy}){
  const {l,locale}=copy;
  const [lang,choose]=useState(locale==='tr'?'tr':'en');
  const [drafts,update]=useState({});
  const draft=drafts[lang]||proposalDraft(form,lang);
  const [logo,setLogo]=useState(null),[issue,setIssue]=useState(''),[failed,fail]=useState(false),[busy,setBusy]=useState(false);
  const canvas=useRef(null);
  const field=k=>({value:draft[k],onChange:e=>update({...drafts,[lang]:{...draft,[k]:e.target.value}})});
  const data=proposalData(form,draft,lang);
  useEffect(()=>{
    const image=new Image();
    image.onload=()=>setLogo(image);image.onerror=()=>setLogo(false);
    image.src='/krmIconDarkMode.png';
    return ()=>{image.onload=image.onerror=null;};
  },[]);
  useEffect(()=>{
    fail(false);
    if(!data||logo===null)return;
    try{drawProposal(canvas.current,data,logo);setIssue('');}
    catch{setIssue(l('Shorten the project, client or scope to fit one page.','Tek sayfaya sığması için proje, müşteri veya kapsam metnini kısalt.'));}
  },[drafts,lang,logo,form]);
  async function download(){
    if(!data||busy||issue||logo===null)return;
    setBusy(true);fail(false);
    try{
      const blob=await proposalPDF(data,logo);
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download=data.code+'-'+lang.toUpperCase()+'.pdf';
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    }catch{fail(true);}finally{setBusy(false);}
  }
  return <Modal title={l('Project proposal','Proje teklifi')} titleId="proposal-title" close={close} busy={busy} dirty={false}>
    <div className="offer-sheet">
      <fieldset disabled={busy}>
        <div className="biz-line">{['en','tr'].map(k=><button key={k} aria-pressed={k===lang} onClick={()=>choose(k)}>{k==='tr'?'Türkçe':'English'}</button>)}</div>
        <label>{l('Prepared for','Müşteri')}<input maxLength={280} {...field('client')}/></label>
        <label>{l('Project','Proje')}<input maxLength={150} {...field('title')}/></label>
        <label>{l('Package','Paket')}<input maxLength={80} {...field('packageName')}/></label>
        <label>{l('Scope','Kapsam')}<textarea rows={6} maxLength={650} {...field('details')}/></label>
        <label>{l('Delivery date','Teslim tarihi')}<input type="date" min="1000-01-01" max="9999-12-31" {...field('due')}/></label>
        <small>{l('Review scope and amounts before sharing. Edits here apply only to this PDF.','Paylaşmadan önce kapsam ve tutarları kontrol et. Buradaki değişiklikler yalnızca bu PDF için geçerli.')}</small>
      </fieldset>
      <div className="offer-view">
        <canvas ref={canvas} hidden={!data||!!issue||logo===null} aria-label={l('PDF preview','PDF önizlemesi')}/>
        {!data?<p role="alert">{l('Fill in the client, project, package and scope.','Müşteri, proje, paket ve kapsam alanlarını doldur.')}</p>:issue?<p role="alert">{issue}</p>:null}
        {failed&&<p role="alert">{l('Export failed. Try a current browser.','PDF oluşturulamadı. Güncel bir tarayıcıda tekrar dene.')}</p>}
        <button className="biz-primary" disabled={!data||busy||!!issue||logo===null} onClick={download}><Download size={16}/>{l('Download PDF','PDF indir')}</button>
      </div>
    </div>
  </Modal>;
}
