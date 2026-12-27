'use client';
import {useEffect,useRef,useState} from 'react';
import {useAdminPreferences} from './admin-language';
import {issues,restoreVersion,similarProjects,suggestions} from '../lib/content-intelligence.js';
import {collectionRecords,collectionProjectLimit,editableCollectionLimit} from '../lib/collection-studio.js';
import {mediaThumbnailUrl} from '../lib/media.js';
import './content-intelligence.css';

function useCopy(){
  const {locale}=useAdminPreferences();
  return (...pair)=>pair[locale==='tr'?1:0];
}

function checkImage(src,signal){
  return new Promise(resolve=>{
    const image=new Image();
    const stop=()=>finish(false);
    const timer=setTimeout(stop,15000);
    function finish(ok){
      clearTimeout(timer);
      image.onload=image.onerror=null;
      signal.removeEventListener('abort',stop);
      if(!ok)image.removeAttribute('src');
      resolve(ok);
    }
    signal.addEventListener('abort',stop);
    image.onload=()=>finish(true);
    image.onerror=stop;
    image.src=src;
  });
}

export function HealthCenter({rows,issue,filter,open,scan,setScan,ready}){
  const l=useCopy(),[query,setQuery]=useState(''),[limit,setLimit]=useState(30);
  const [progress,setProgress]=useState(null),controller=useRef(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const sources=[...new Set(rows.flatMap(row=>row.sources))];
  const scanned=scan&&sources.every(src=>scan.checked.has(src));
  async function run(){
    const task=new AbortController();
    controller.current=task;
    const failed=new Set();
    let cursor=0,done=0;
    setProgress(0);
    async function worker(){
      while(!task.signal.aborted&&cursor<sources.length){
        const src=sources[cursor++];
        if(!await checkImage(src,task.signal))failed.add(src);
        if(!task.signal.aborted)setProgress(++done);
      }
    }
    await Promise.all([worker(),worker(),worker()]);
    if(!task.signal.aborted){
      setScan({failed,checked:new Set(sources)});
      setProgress(null);
      filter('broken');setQuery('');setLimit(30);
    }
  }
  const labels={all:['Needs review','Kontrol edilecek'],...issues};
  const matches=(row,key)=>key==='all'?row.missing.length:row.missing.includes(key);
  const results=rows.filter(row=>matches(row,issue)&&[row.project.title,row.project.team,row.project.slug]
    .some(value=>value?.toLowerCase().includes(query.trim().toLowerCase())));
  const running=progress!==null;
  return <section className="ci-center">
    <h1>{l('Content health','İçerik sağlığı')}</h1>
    <p>{l('Suggestions across saved projects, including drafts. These checks never block publishing.',
      'Taslaklar dahil kayıtlı projeler için öneriler. Eksikler yayını engellemez.')}</p>
    <div className="ci-tiles">{Object.entries(labels).map(([key,label])=>
      <button key={key} disabled={!ready||running} aria-pressed={key===issue} onClick={()=>{filter(key);setQuery('');setLimit(30);}}>
        <strong>{key==='broken'&&!scanned?'—':ready?rows.filter(row=>matches(row,key)).length:'…'}</strong>{l(...label)}
      </button>)}</div>
    <div className="ci-actions">
      {running?<><span role="status">{progress} / {sources.length}</span>
        <button onClick={()=>{controller.current.abort();setProgress(null);}}>{l('Stop','Durdur')}</button></>:
        <button disabled={!sources.length} onClick={run}>{l('Check images','Görselleri kontrol et')} ({sources.length})</button>}
      <small>{l('Loads original images. Repeats are based on the same file path.','Orijinal görselleri yükler. Aynı dosya yolunu kullanan görseller tekrar sayılır.')}</small>
    </div>
    <div className="ci-actions"><h2>{l(...labels[issue])} · {results.length}</h2>
      <input type="search" aria-label={l('Search results','Sonuçlarda ara')} placeholder={l('Search results','Sonuçlarda ara')} value={query} onChange={e=>{setQuery(e.target.value);setLimit(30);}}/>
    </div>
    {!ready?<p>{l('Loading…','Yükleniyor…')}</p>:issue==='broken'&&!scanned?<p>{l('Run an image check to verify this archive.','Arşivi doğrulamak için görselleri kontrol et.')}</p>:
      !results.length?<p>{l('No matching projects.','Eşleşen proje yok.')}</p>:
      results.slice(0,limit).map(({project:p,missing,duplicate,broken})=>
        <button className="ci-row" disabled={running} key={p.slug} onClick={()=>open(p)}>
          {p.images?.[0]&&<img loading="lazy" width="44" height="54" src={mediaThumbnailUrl(p.images[0])} alt=""/>}
          <span><strong>{p.title}</strong><small>{p.published?l('Published','Yayında'):p.scheduledAt?l('Scheduled','Planlandı'):l('Draft','Taslak')} · {missing.map(key=>l(...issues[key])).join(' · ')}</small>
          {(issue==='broken'?broken:issue==='duplicate'?duplicate:[]).map((src,i)=><small key={i}>{src}</small>)}</span>
          <span aria-hidden="true">↗</span>
        </button>)}
    {results.length>limit&&<button onClick={()=>setLimit(n=>n+30)}>{l('Show more','Daha fazla göster')}</button>}
  </section>;
}

export function VersionPanel({original,project,apply}){
  const l=useCopy(),[page,setPage]=useState(null),[cursors,setCursors]=useState(['']);
  const [error,setError]=useState(false);
  const cursor=cursors.at(-1);
  useEffect(()=>{
    const task=new AbortController();
    fetch('/api/projects/'+encodeURIComponent(original)+'/versions'+(cursor?'?before='+cursor:''),{signal:task.signal,cache:'no-store'})
      .then(async r=>{
        if(!r.ok)throw Error();
        const result=await r.json();
        if(!Array.isArray(result.items))throw Error();
        if(!task.signal.aborted)setPage(result);
      }).catch(()=>{if(!task.signal.aborted)setError(true);});
    return ()=>task.abort();
  },[cursor,original]);
  function move(value){setPage(null);setCursors(value);}
  if(error)return <p role="alert">{l('Could not load versions. Reopen to retry.','Sürümler yüklenemedi. Tekrar açıp dene.')}</p>;
  if(!page)return <p>{l('Loading…','Yükleniyor…')}</p>;
  if(page.revision!==project.revision)return <p role="alert">{l('Project changed. Reload before restoring.','Proje değişti. Geri yüklemeden önce sayfayı yenile.')}</p>;
  const names={title:['Title','Başlık'],team:['Team','Takım'],country:['Country','Ülke'],kind:['Type','Tür'],year:['Year','Yıl'],status:['Status','Durum'],brand:['Brand','Marka'],designDate:['Design date','Tasarım tarihi'],designCount:['Designs','Tasarım sayısı'],instagramUrl:['Instagram','Instagram'],description:['Description','Açıklama'],descriptionEmphasis:['Emphasis','Vurgu'],palette:['Palette','Renkler'],images:['Gallery','Galeri'],contentBlocks:['Story','Hikâye'],renderViews:['Renders','Renderlar']};
  return <>
    <p>{l('Compare with the editor. Applying replaces editable content only. The URL, kit membership, placement and publication schedule stay unchanged. Review media before saving.',
      'Editörle karşılaştır. Uyguladığında yalnızca içerik değişir. URL, forma seti, sıralama ve yayın planı korunur. Kaydetmeden önce görselleri kontrol et.')}</p>
    {!page.items.length&&<p>{l('No previous versions.','Önceki sürüm yok.')}</p>}
    {page.items.map(({project:old,created,id})=>{
      const changes=Object.keys(names).filter(key=>JSON.stringify(project[key]??null)!==JSON.stringify(old[key]??null));
      return <details className="ci-version" key={id}>
        <summary>v{old.revision} · {new Date(old.updated||created).toLocaleString()} · {old.title}</summary>
        <div className="ci-preview">{old.images?.map((src,i)=><img loading="lazy" src={mediaThumbnailUrl(src)} key={i} width="54" height="66" alt={String(i+1)}/>)}</div>
        {!changes.length&&<p>{l('Same content','İçerik aynı')}</p>}
        {changes.map(key=><div key={key}><strong>{l(...names[key])}</strong>
          <div className="ci-compare">{[project,old].map((p,i)=><div key={i}>
            <small>{i?'v'+old.revision:l('Editor','Editör')}</small>
            <div>{typeof p[key]==='object'&&p[key]?JSON.stringify(p[key],null,2):p[key]??'—'}</div>
          </div>)}</div></div>)}
        <button disabled={!changes.length} onClick={()=>apply(restoreVersion(project,old))}>{l('Apply version to editor','Sürümü editöre uygula')}</button>
      </details>;
    })}
    <footer>
      {cursors.length>1&&<button onClick={()=>move(cursors.slice(0,-1))}>{l('Newer','Daha yeni')}</button>}
      {page.next&&<button onClick={()=>move([...cursors,page.next])}>{l('Older','Daha eski')}</button>}
    </footer>
  </>;
}

export function SmartPanel({original,list,settings,stageCollection,openProject}){
  const l=useCopy(),project=list.find(p=>p.slug===original);
  if(!project)return <p>{l('Reload the project list.','Proje listesini yenile.')}</p>;
  const groups=suggestions(project,list),related=similarProjects(project,list);
  const records=collectionRecords(settings,list);
  return <>
    <p>{l('Based on saved projects. Review each group before adding it to the collection editor. Save settings separately.',
      'Kayıtlı projelerden önerilir. Grubu kontrol edip koleksiyon editörüne aktar. Ayarları ayrıca kaydet.')}</p>
    {groups.length===0&&<p>{l('No matching groups yet.','Henüz eşleşen grup yok.')}</p>}
    {groups.map(({title,members})=>{
      const existing=records.find(r=>r.kind==='editorial'&&r.title.trim().toLowerCase()===title.toLowerCase());
      const additions=members.filter(p=>!existing?.slugs.includes(p.slug));
      const blocked=settings.collectionStudioVersion!==1||(!existing&&records.length>=editableCollectionLimit)||
        additions.length+(existing?.slugs.length||0)>collectionProjectLimit||title.length>120;
      return <details key={title} className="ci-version"><summary>{title} · {members.length}</summary>
        <div className="ci-members">{members.map(p=><div key={p.slug}>{p.title} · {p.published?l('Published','Yayında'):l('Unpublished','Yayında değil')}</div>)}</div>
        {blocked?<p>{l('Check collection limits and settings.','Koleksiyon sınırlarını ve ayarları kontrol et.')}</p>:
          <button disabled={!additions.length} onClick={()=>stageCollection(title,additions,existing)}>
            {existing?l('Add missing projects','Eksikleri ekle')+' · '+additions.length:l('Create collection draft','Koleksiyon taslağı oluştur')}
          </button>}
      </details>;
    })}
    <h3>{l('Similar projects','Benzer projeler')}</h3>
    {!related.length&&<p>{l('No matches.','Eşleşme yok.')}</p>}
    {related.map(p=><button className="ci-related" key={p.slug} onClick={()=>openProject(p)}>{p.title} ↗</button>)}
  </>;
}
