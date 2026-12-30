'use client';
import {useEffect,useRef,useState} from 'react';
import {VersionPanel,SmartPanel} from './content-intelligence';
import {History,Layers3,FileJson, Layers, FolderUp, Undo2, Redo2, X, ArrowRight} from 'lucide-react';
import {useAdminPreferences} from './admin-language';
import {batchMetadata,createFolderDraft,droppedFiles,groupFiles,mergeImport,metadata,parseStudioJSON,projectTemplate,slugify} from '../lib/studio-tools.js';
import {optimizeArtwork} from '../lib/optimize-artwork.js';
import {uploadArtwork} from '../lib/transfers.js';
import {readProjectPackage,matchInspiration,attachInspiration} from '../lib/project-package.js';
import './studio-tools.css';

function useLabels(){
  const {locale,t}=useAdminPreferences();
  return {t,l:(en,tr)=>locale==='tr'?tr:en};
}
const sample={
  title:'Nar',slug:'turkiye-nar',team:'Türkiye',country:'Türkiye',kind:'National',
  brand:'adidas',year:'2026',status:'Concept',designDate:'2026-12',designCount:1,
  description:'A pomegranate red shirt with a fine, layered jacquard.',
  palette:{primary:'#781B31',secondary:'#F4EDE4',additional:['#B14751']},
  inspiration:[{heading:'Güllaç',description:'Fine layers of starch soften in milk, finished with pomegranate seeds.'}]
};
export function StudioBar({open,busy,stored,canSuggest,history,undo,redo,next,saveNext}){
  const {l}=useLabels();
  return <div className="krm-tools">
    <button disabled={busy} onClick={()=>open({type:'import'})}><FileJson/>{l('Import from ChatGPT','ChatGPT’den aktar')}</button>
    <button disabled={busy} onClick={()=>open({type:'templates'})}><Layers/>{l('Templates','Şablonlar')}</button>
    <button disabled={busy} onClick={()=>open({type:'bulk'})}><FolderUp/>{l('Bulk upload','Toplu yükle')}</button>
    <button disabled={busy||!history.past.length} onClick={undo} title={l('Undo unsaved edit','Kaydedilmemiş değişikliği geri al')}><Undo2/>{l('Undo','Geri al')}</button>
    <button disabled={busy||!history.future.length} onClick={redo} aria-label={l('Redo','Yinele')} title={l('Redo','Yinele')}><Redo2/></button>
    {stored&&<button disabled={busy} onClick={()=>open({type:'versions'})}><History/>{l('Version history','Sürüm geçmişi')}</button>}
    {stored&&<button disabled={busy||!canSuggest} onClick={()=>open({type:'smart'})}><Layers3/>{l('Smart collections','Akıllı koleksiyonlar')}</button>}
    {next&&<button className="krm-next" disabled={busy} title={next.title} onClick={saveNext}>{l('Save & next draft','Kaydet ve sonraki taslağa geç')}<ArrowRight/></button>}
  </div>;
}

export function StudioDialog(props){
  const {tool,busy,close}=props;
  const {l}=useLabels(),ref=useRef(null);
  const titles={versions:l('Version history','Sürüm geçmişi'),smart:l('Smart collections','Akıllı koleksiyonlar'),import:l('Import from ChatGPT','ChatGPT’den aktar'),templates:l('Project templates','Proje şablonları'),
    bulk:l('Bulk upload','Toplu yükle'),quick:l('Quick edit','Hızlı düzenle')};
  useEffect(()=>{
    const el=ref.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  const View={versions:VersionPanel,smart:SmartPanel,import:ImportPanel,templates:Templates,bulk:Batch,quick:QuickEdit}[tool.type];
  return <dialog ref={ref} className="krm-dialog" aria-labelledby="krm-tool-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
    <div className="krm-heading"><h2 id="krm-tool-title">{titles[tool.type]}</h2>
      <button disabled={busy} aria-label={l('Close','Kapat')} onClick={close}><X size={18}/></button></div>
    <View {...props}/>
  </dialog>;
}

function PackageImage({file,heading}) {
  const [src,setSrc]=useState('');
  useEffect(()=>{
    const url=URL.createObjectURL(file);
    setSrc(url);
    return ()=>URL.revokeObjectURL(url);
  },[file]);
  return <figure className="krm-package-image">
    {src&&<img src={src} alt=""/>}
    <figcaption><strong>{heading}</strong><small>{file.name}</small></figcaption>
  </figure>;
}

function ImportPanel({project,original,apply,list,trash,busy,setBusy}){
  const {l}=useLabels();
  const [raw,setRaw]=useState(''),[copied,setCopied]=useState('');
  const [pack,setPack]=useState(null),[problem,setProblem]=useState(''),[progress,setProgress]=useState('');
  const [copyStatus,setCopyStatus]=useState('');
  const locked=useRef(false),confirmed=useRef(new Map());
  let next,patch,error,files=[];
  if(raw.trim()){
    try{
      patch=parseStudioJSON(raw);
      if(pack) files=matchInspiration(patch,pack.images);
      next=mergeImport(project,patch,original);
      if(!original&&next.slug&&[...list,...trash].some(row=>row.slug===next.slug))error=l('URL is already used. Change slug.','URL kullanımda. Slug alanını değiştir.');
    }catch(e){error=l('Check field','Alanı kontrol et')+' · '+e.message;}
  }
  function reset(){
    confirmed.current.clear();setPack(null);setRaw('');setProblem('');setCopyStatus('');
  }
  async function select(items){
    if(busy||locked.current||!items.length)return;
    const file=items[0];
    if(items.length!==1||!file.name.toLowerCase().endsWith('.zip')){
      setProblem(l('Choose one ZIP file.','Tek bir ZIP dosyası seç.'));return;
    }
    locked.current=true;setBusy(true);setProblem('');
    setProgress(l('Reading package…','Paket okunuyor…'));
    try{
      const data=await readProjectPackage(file);
      const sources=matchInspiration(parseStudioJSON(data.raw),data.images);
      const images=new Map();
      for(const [i,image] of sources.entries()){
        setProgress(l('Preparing','Hazırlanıyor')+' · '+image.name);
        images.set(i+1,await optimizeArtwork(image));
      }
      setRaw(data.raw);setCopyStatus('');
      setPack({name:file.name,images,instagram:data.instagram});
    }catch(e){
      setProblem(l('Could not open package. Check the ZIP and its files.','Paket açılamadı. ZIP içeriğini kontrol et.')+' · '+e.message);
    }finally{
      setProgress('');setBusy(false);locked.current=false;
    }
  }
  async function submit(){
    if(busy||locked.current||!next||error||(!pack&&problem))return;
    if(!files.length){apply(next);return;}
    locked.current=true;setBusy(true);setProblem('');
    try{
      const result=await attachInspiration(next,files,confirmed.current,uploadArtwork,
        (i,n)=>setProgress(l('Uploading','Yükleniyor')+' · '+i+' / '+n));
      apply(result);
    }catch(e){
      setProblem(l('Editor unchanged. Retry here to reuse confirmed uploads. Closing may leave unattached files.',
        'Editör değişmedi. Yüklenenleri korumak için burada tekrar dene. Kapatırsan bazı dosyalar projeye bağlanmayabilir.')+' '+e.message);
    }finally{
      setProgress('');setBusy(false);locked.current=false;
    }
  }
  async function copyCaption(){
    const caption=pack.instagram.split(/^─{3,}.*$/m)[0].trim();
    try{await navigator.clipboard.writeText(caption);setCopyStatus(l('Copied','Kopyalandı'));}
    catch{setCopyStatus(l('Select the text below.','Aşağıdaki metni seç.'));}
  }
  return <>
    {!pack?<div className="krm-drop krm-package" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();select(e.dataTransfer.files);}}>
      <div className="krm-buttons">
        <label><FolderUp size={16}/>{l('Choose ZIP','ZIP seç')}
          <input disabled={busy} type="file" accept=".zip,application/zip" onChange={e=>{select(e.target.files);e.target.value='';}}/>
        </label>
        <span>{l('or drop it here','veya buraya bırak')}</span>
      </div>
      <small>project.json + inspiration-01.png, 02… · JPG / PNG / WebP · 48 MB</small>
    </div>:<>
      <div className="krm-buttons krm-package-name"><strong>{pack.name}</strong>
        <button disabled={busy} onClick={reset}>{l('Remove package','Paketi kaldır')}</button>
      </div>
      {files.map((file,i)=><PackageImage key={i} file={file} heading={patch.contentBlocks[i].heading}/>)}
      {pack.instagram&&<details>
        <summary>{l('Instagram notes · private','Instagram notları · özel')}</summary>
        <button disabled={busy} onClick={copyCaption}>{copyStatus||l('Copy caption','Açıklamayı kopyala')}</button>
        <pre>{pack.instagram}</pre>
      </details>}
      <p>{l('Apply to upload the images and append the new blocks. Review before saving.',
        'Uyguladığında görseller yüklenir ve yeni ilham blokları sona eklenir. Kaydetmeden önce kontrol et.')}</p>
    </>}
    {!pack&&<>
      <p>{l('Or paste JSON. Only supplied fields change. Inspiration is appended. Nothing is saved or published here.',
        'Veya JSON yapıştır. Yalnızca gönderdiğin alanlar değişir. İlham blokları sona eklenir. Bu işlem kaydetmez veya yayımlamaz.')}</p>
      <details><summary>{l('Example and supported fields','Örnek ve desteklenen alanlar')}</summary>
        <pre>{JSON.stringify(sample,null,2)}</pre>
        <p>{l('Optional Instagram post URL (instagramUrl). Separate brands with ×. ZIP images follow inspiration order, starting at 01.',
          'Instagram bağlantısı (instagramUrl) isteğe bağlıdır. Markaları × ile ayır. ZIP görsellerini ilham sırasına göre 01’den başlayarak numaralandır.')}</p>
        <button onClick={async()=>{try{await navigator.clipboard.writeText(JSON.stringify(sample,null,2));setCopied(l('Copied','Kopyalandı'));}catch{setCopied(l('Select and copy the example above.','Yukarıdaki örneği seçip kopyala.'));}}}>{copied||l('Copy example','Örneği kopyala')}</button>
      </details>
    </>}
    <details open={!pack||!!error||!raw.trim()} className="krm-package-source">
      <summary>{l('Edit JSON','JSON düzenle')}</summary>
      <label>JSON<textarea disabled={busy} rows={7} value={raw} maxLength={250001} spellCheck={false} placeholder={'{ "title": "Nar", "brand": "adidas" }'} onChange={e=>{setRaw(e.target.value);setProblem('');}}/></label>
    </details>
    {problem&&<p role="alert">{problem}</p>}
    {error&&<p role="alert">{error}</p>}
    {next&&!error&&<div className="krm-preview">
      <strong>{next.title} · /{next.slug}</strong>
      {Object.entries(patch).filter(([key])=>!['brandIdentity','slug'].includes(key)).map(([key,value])=>
        <div key={key}><small>{key}</small><span>{key==='palette'?Object.values(value).flat().map((hex,i)=><span key={i}><i style={{backgroundColor:hex}}/>{hex} </span>)
        :key==='contentBlocks'?value.map(b=>b.heading+' — '+b.description).join('\n'):key==='kitCollection'?value.title+' / '+value.role:String(value)}</span></div>)}
      {patch.contentBlocks&&!pack&&<p>{l('Add an image to each new inspiration block before saving.','Kaydetmeden önce her yeni ilham bloğuna bir görsel ekle.')}</p>}
      {original&&patch.slug&&<p>{l('Existing URL stays unchanged.','Mevcut URL korunur.')}</p>}
    </div>}
    <footer>
      <span role="status">{progress}</span>
      <button className="krm-primary" disabled={busy||!next||!!error||(!pack&&!!problem)} onClick={submit}>{l('Apply to editor','Editöre uygula')}</button>
    </footer>
  </>;
}

function Templates({identity,project,apply}){
  const {l}=useLabels(),key='krm:templates:'+identity;
  const [name,setName]=useState(''),[error,setError]=useState('');
  const [items,setItems]=useState(()=>{
    try{
      const values=JSON.parse(localStorage.getItem(key)||'[]');
      return values.filter(v=>typeof v?.name==='string').map(v=>({name:v.name,fields:projectTemplate(v.fields)}));
    }catch{return [];}
  });
  function write(values){
    try{localStorage.setItem(key,JSON.stringify(values));setItems(values);setName('');setError('');}
    catch{setError(l('Browser storage unavailable.','Tarayıcı depolamasına erişilemiyor.'));}
  }
  function add(){
    try{write([...items,{name:name.trim(),fields:projectTemplate(project)}]);}
    catch(e){setError(l('Check field','Alanı kontrol et')+' · '+e.message);}
  }
  return <>
    <p>{l('Choose a brand preset or reuse team, country, type, brand, year and status. Images and publishing settings stay unchanged.',
      'Bir marka seç veya takım, ülke, tür, marka, yıl ve durum bilgilerini tekrar kullan. Görseller ve yayın ayarları korunur.')}</p>
    <div className="krm-buttons">{['Nike','adidas','Jordan'].map(brand=><button key={brand} onClick={()=>apply({...project,...metadata({brand})})}>{brand}</button>)}</div>
    <h3>{l('On this browser','Bu tarayıcıda')}</h3>
    {items.map((item,i)=><div key={item.name} className="krm-template">
      <button onClick={()=>apply({...project,...item.fields})}><strong>{item.name}</strong><small>{[item.fields.team,item.fields.country,item.fields.brand,item.fields.year].filter(Boolean).join(' · ')}</small></button>
      <button onClick={()=>{if(window.confirm(l('Remove template?','Şablon kaldırılsın mı?')))write(items.filter((_,j)=>j!==i));}}>{l('Remove','Kaldır')}</button>
    </div>)}
    <label>{l('Save current fields as a template','Mevcut alanları şablon olarak kaydet')}<input maxLength={64} placeholder="Türkiye × adidas" value={name} onChange={e=>setName(e.target.value)}/></label>
    {error&&<p role="alert">{error}</p>}
    <footer><button disabled={!name.trim()||items.some(i=>i.name===name.trim())} onClick={add} className="krm-primary">{l('Save template','Şablonu kaydet')}</button></footer>
  </>;
}

function Fields({values,change,title=false,disabled=false}){
  const {t,l}=useLabels();
  const fields=[['team',l('Team','Takım'),100],['country',l('Country','Ülke'),100],['brand',l('Brand','Marka')+' (×)',150],['year',l('Year','Yıl'),4]];
  if(title)fields.unshift(['title',l('Title','Başlık'),150]);
  return <div className="krm-fields">
    {fields.map(([key,label,max])=><label key={key}>{label}
      <input disabled={disabled} value={values[key]??''} maxLength={max} onChange={e=>change({[key]:e.target.value})}/></label>)}
    <label>{t('Type')}<select disabled={disabled} value={values.kind} onChange={e=>change({kind:e.target.value})}>{['Club','National'].map(k=><option key={k} value={k}>{t(k)}</option>)}</select></label>
  </div>;
}

function QuickEdit({tool,busy,patchProject}){
  const {l}=useLabels(),{item}=tool;
  const {title,team,country,brand,year,kind}=item;
  const [data,setData]=useState({title,team,country,brand,year,kind}),[error,setError]=useState('');
  async function submit(e){
    e.preventDefault();
    try{
      const changed=Object.fromEntries(Object.entries(data).filter(([key,value])=>item[key]!==value));
      if(Object.keys(changed).length)await patchProject(item,metadata(changed));
    }catch(err){setError(l('Could not save. Check','Kaydedilemedi. Kontrol et')+' · '+err.message);}
  }
  return <form onSubmit={submit}>
    <p>/{item.slug} · {item.published?l('Changes will be visible immediately.','Değişiklikler hemen yayımlanacak.'):l('Publication settings stay unchanged.','Yayın ayarları korunur.')}</p>
    <Fields values={data} change={patch=>setData({...data,...patch})} title disabled={busy}/>
    {error&&<p role="alert">{error}</p>}
    <footer><button type="submit" className="krm-primary" disabled={busy||!Object.entries(data).some(([key,value])=>item[key]!==value)}>{l('Save changes','Değişiklikleri kaydet')}</button></footer>
  </form>;
}

function Batch({project,busy,setBusy,list,trash,load,postDraft,close}){
  const {l}=useLabels();
  const [defaults,setDefaults]=useState({team:project.team,country:project.country,year:project.year,brand:project.brand,kind:project.kind});
  const [rows,setRows]=useState([]),[error,setError]=useState(''),[progress,setProgress]=useState('');
  const cache=useRef(new Map()),stop=useRef(false),lock=useRef(false);
  const taken=new Set([...list,...trash].map(p=>p.slug));
  const pending=rows.filter(r=>!r.done);
  const conflicts=new Set(rows.filter((r,i)=>rows.some((v,j)=>i!==j&&r.slug===v.slug)).map(r=>r.slug));
  function issue(row){
    if(row.done)return '';
    if(taken.has(row.slug)||conflicts.has(row.slug))return l('URL in use','URL kullanımda');
    try{batchMetadata(row,defaults);return '';}catch(e){return l('Check','Kontrol et')+' · '+e.message;}
  }
  function change(index,patch){
    setRows(current=>current.map((row,i)=>index===i?{...row,...patch}:row));
  }
  async function select(entries){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{
      const groups=groupFiles(await entries);
      if(rows.length+groups.length>50)throw new Error(l('Select up to 50 folders per batch.','Bir seferde en fazla 50 klasör seç.'));
      setRows(current=>[...current,...groups]);
    }catch(e){setError(e.message==='Choose JPG, PNG or WebP files.'?l(e.message,'JPG, PNG veya WebP seç.'):e.message);}
    finally{lock.current=false;setBusy(false);}
  }
  async function start(){
    if(lock.current||busy||!pending.length||rows.some(issue))return;
    lock.current=true;stop.current=false;setBusy(true);setError('');
    try{
      for(const [i,row] of rows.entries()){
        if(stop.current)break;
        if(row.done)continue;
        const data=batchMetadata(row,defaults);
        await createFolderDraft(data,row.files,cache.current,
          async file=>uploadArtwork(await optimizeArtwork(file)),postDraft,
          name=>setProgress((i+1)+' / '+rows.length+' · '+row.title+' · '+name));
        change(i,{done:true});
      }
    }catch(e){
      setError(l('Stopped. Check the archive before retrying. Uploaded files may be unattached.',
        'İşlem durdu. Tekrar denemeden önce arşivi kontrol et. Yüklenen dosyalar projeye bağlanmamış olabilir.')+' '+e.message);
    }finally{
      await load();
      setProgress('');setBusy(false);lock.current=false;
    }
  }
  return <>
    <p>{l('Each image folder creates one unpublished draft. Files are ordered by name, with the first image as cover. Only JPG, PNG and WebP are included.',
      'Görsel içeren her klasör ayrı bir taslak oluşturur. Dosyalar ada göre sıralanır, ilk görsel kapak olur. Yalnızca JPG, PNG ve WebP alınır.')}</p>
    <div className="krm-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)select(droppedFiles(e.dataTransfer));}}>
      <strong>{l('Drop folders here','Klasörleri buraya bırak')}</strong>
      <div className="krm-buttons">
        <label>{l('Choose folder','Klasör seç')}<input disabled={busy} type="file" webkitdirectory="" multiple onChange={e=>{
          select(Array.from(e.target.files,file=>({file,path:file.webkitRelativePath||file.name})));e.target.value='';
        }}/></label>
        <label>{l('Images as one draft','Görselleri tek taslak yap')}<input disabled={busy} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>{
          select(Array.from(e.target.files,file=>({file,path:file.name})));e.target.value='';
        }}/></label>
      </div>
    </div>
    <h3>{l('Shared defaults','Ortak alanlar')}</h3>
    <Fields values={defaults} change={patch=>setDefaults({...defaults,...patch})} disabled={busy}/>
    {rows.map((row,i)=>{
      const problem=issue(row);
      return <div className="krm-folder" key={i}>
        <strong>{row.folder||row.files[0].name} · {row.files.length}</strong>
        {row.done?<p role="status">✓ {l('Draft saved','Taslak kaydedildi')} · /{row.slug}</p>:<>
          <div className="krm-fields">
            <label>{l('Title','Başlık')}<input disabled={busy} value={row.title} maxLength={150} onChange={e=>change(i,{title:e.target.value,...(!row.customSlug?{slug:slugify(e.target.value)}:{})})}/></label>
            <label>URL<input disabled={busy} maxLength={100} value={row.slug} onChange={e=>change(i,{slug:e.target.value,customSlug:true})}/></label>
          </div>
          <small>{l('Cover','Kapak')} · {row.files[0].name}</small>
          <details><summary>{l('Edit details and check order','Alanları düzenle ve sırayı kontrol et')}</summary>
            <Fields values={{...defaults,...row}} disabled={busy} change={patch=>change(i,patch)}/>
            <ol>{row.files.map((file,n)=><li key={n}>{file.name}</li>)}</ol>
          </details>
          {problem&&<p role="alert">{problem}</p>}
          <button disabled={busy} onClick={()=>setRows(rows.filter((_,j)=>i!==j))}>{l('Remove from queue','Sıradan çıkar')}</button>
        </>}
      </div>;
    })}
    {error&&<p role="alert">{error}</p>}
    <footer>
      <span role="status">{progress||rows.length-pending.length+' / '+rows.length}</span>
      {busy&&progress?<button onClick={()=>{stop.current=true;setProgress(l('Stopping after this draft…','Bu taslaktan sonra duracak…'));}}>{l('Stop after draft','Taslaktan sonra dur')}</button>
        :rows.length&&!pending.length?<button className="krm-primary" disabled={busy} onClick={close}>{l('Done','Bitti')}</button>
        :<button className="krm-primary" disabled={busy||!pending.length||rows.some(issue)} onClick={start}>{l('Create drafts','Taslakları oluştur')} ({pending.length})</button>}
    </footer>
  </>;
}
