'use client';
import {useRef,useState} from 'react';
import {useAdminPreferences} from './admin-language';
import {collectionRecords,collectionRecord,editableCollectionLimit,collectionProjectLimit} from '../lib/collection-studio';
import {mediaThumbnailUrl} from '../lib/media';
import './collection-studio.css';
function AssetField({label,value,images,disabled,onChange,onUpload,t}){
 return <div className="collection-asset"><h3>{t(label)}</h3>
 <div className="collection-asset-preview" data-banner={label==='Banner'}>{value?<img src={mediaThumbnailUrl(value)} alt={t(label)}/>:<span>{t('Automatic preview')}</span>}</div>
 <label>{t('Choose a project image')}<select disabled={disabled} value={images.some(i=>i.src===value)?value:''} onChange={e=>{if(e.target.value)onChange(e.target.value);}}><option value="">—</option>{images.map(i=><option key={i.src} value={i.src}>{i.label}</option>)}</select></label>
 <label>{t('Upload image')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)onUpload(file,onChange);}}/></label>
 {value&&<button type="button" disabled={disabled} onClick={()=>onChange(null)}>{t('Remove')}</button>}
 </div>;
}
export default function CollectionStudio({initialId='',settings,onChange,projects,ready,disabled,onUpload,savedSettings}){
 const {t,locale}=useAdminPreferences(),[selectedId,setSelectedId]=useState(initialId),[query,setQuery]=useState(''),[candidate,setCandidate]=useState(''),drag=useRef(null);
 if(!ready)return <p>{t('Loading…')}</p>;
 if(settings.collectionStudioVersion!==1)return <p role="status">{t('Collection management is not available on this backend yet.')}</p>;
 const records=collectionRecords(settings,projects),selected=records.find(c=>c.id===selectedId)||records[0],locked=disabled;
 const bySlug=new Map(projects.filter(p=>!p.deleted).map(p=>[p.slug,p]));
 const sort=(a,b)=>String(a.title||a.slug).localeCompare(String(b.title||b.slug),locale,{sensitivity:'base',numeric:true});
 const eligible=projects.filter(p=>!p.deleted&&p.images?.[0]).slice().sort(sort);
 const kitMembers=selected?.kind==='kit'?eligible.filter(p=>p.kitCollection?.id===selected.id):[];
 const chosen=selected?(selected.kind==='kit'?[...new Set([...selected.slugs.filter(s=>kitMembers.some(p=>p.slug===s)),...kitMembers.map(p=>p.slug)])]:selected.slugs):[];
 const selectedMembers=chosen.map(s=>bySlug.get(s)).filter(Boolean);
 const available=eligible.filter(p=>!chosen.includes(p.slug)&&[p.title,p.team,p.country,p.brand,p.kitCollection?.title].some(x=>String(x||'').toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale))));
 const images=[...new Map(selectedMembers.flatMap(p=>(p.images||[]).map((src,i)=>[src,{src,label:p.title+' · '+(i+1)}]))).values()];
 const persist=next=>onChange(current=>({...current,collections:next}));
 const patch=changes=>persist(records.map(c=>c.id===selected.id?{...c,...changes}:c));
 const move=(from,to)=>{if(from===to||from<0||to<0||to>=chosen.length)return;const slugs=[...chosen];slugs.splice(to,0,slugs.splice(from,1)[0]);patch({slugs});};
 const publishedCount=selectedMembers.filter(p=>p.published&&p.images?.[0]).length,valid=!!selected?.title.trim()&&publishedCount>=2;
 function create(){const id=crypto.randomUUID();persist([...records,collectionRecord(id)]);setSelectedId(id);setQuery('');setCandidate('');}
 function remove(){if(!window.confirm(t('Remove this collection? Projects will not be deleted.')))return;onChange(current=>({...current,collections:records.filter(c=>c.id!==selected.id),...(selected.kind==='kit'?{removeKitCollections:[...new Set([...(current.removeKitCollections||[]),selected.id])]}:{})}));setSelectedId('');}
 function select(id){setSelectedId(id);setQuery('');setCandidate('');}
 let saved=[];try{const prev=JSON.parse(savedSettings);saved=collectionRecords(prev,projects).filter(c=>c.enabled);}catch{}
 return <div className="collection-studio">
 <aside className="collection-studio-list"><button type="button" className="solid-button" disabled={locked||records.length>=editableCollectionLimit} onClick={create}>+ {t('New collection')}</button>
 {records.map(c=><button type="button" className="collection-studio-item" key={c.id} aria-current={selected?.id===c.id} onClick={()=>select(c.id)} disabled={locked}>{c.thumbnail?<img src={mediaThumbnailUrl(c.thumbnail)} alt=""/>:<span className="collection-studio-icon" aria-hidden="true">▦</span>}<span><strong>{c.title||t('New collection')}</strong><small>{t(c.kind==='kit'?'Kit collection':'Editorial collection')} · {t(c.enabled?'Published':'Draft')}</small></span></button>)}</aside>
 {selected?<section className="collection-studio-editor">
 <div className="collection-studio-head"><div><h2>{selected.title||t('New collection')}</h2><small>{t(selected.kind==='kit'?'Kit collection':'Editorial collection')}</small></div>{saved.some(c=>c.id===selected.id)&&<a href={'/projects/collections?collection='+selected.id} target="_blank" rel="noopener noreferrer">{t('View published collection')} ↗</a>}</div>
 <div className="collection-studio-flags"><label><input type="checkbox" checked={selected.enabled} disabled={locked||(!valid&&!selected.enabled)} onChange={e=>patch({enabled:e.target.checked})}/>{t('Published')}</label><label><input type="checkbox" checked={selected.featured} disabled={locked} onChange={e=>patch({featured:e.target.checked})}/>{t('Featured collection')}</label></div>
 <label>{t('Collection name')}<input value={selected.title} maxLength={120} disabled={locked} onChange={e=>patch({title:e.target.value})}/></label>
 <label>{t('Exhibition description')}<textarea value={selected.description} rows={3} maxLength={2000} disabled={locked} onChange={e=>patch({description:e.target.value})}/></label>
 <div className="collection-asset-grid">{['thumbnail','banner'].map(key=><AssetField key={selected.id+key} label={key==='thumbnail'?'Thumbnail':'Banner'} value={selected[key]} images={images} disabled={locked} onChange={src=>patch({[key]:src})} onUpload={onUpload} t={t}/>)}</div>
 <details className="collection-studio-preview"><summary>{t('Preview collection')}</summary><div className="collection-preview-layout"><div className="collection-preview-card"><div>{selected.thumbnail?<img src={mediaThumbnailUrl(selected.thumbnail)} alt=""/>:selectedMembers.slice(0,3).map(p=>p.images?.[0]&&<img key={p.slug} src={mediaThumbnailUrl(p.images[0])} alt=""/>)}</div><strong>{selected.title||t('New collection')}</strong><small>{publishedCount} {t('Projects')}</small></div><div><h3>{selected.title||t('New collection')}</h3>{selected.description&&<p>{selected.description}</p>}{selected.banner&&<img className="collection-preview-banner" src={mediaThumbnailUrl(selected.banner)} alt=""/>}</div></div></details>
 <div className="collection-studio-head"><h3>{t('Projects')}</h3><small>{publishedCount} / {chosen.length} {t('Published')}</small></div>
 {selected.kind==='kit'&&<p className="admin-hint">{t('Kit membership is assigned in the project editor. Here you can change the collection presentation and order.')}</p>}
 <ol className="collection-member-list">{chosen.map((slug,i)=>{const project=bySlug.get(slug);return <li key={slug} draggable={!locked} onDragStart={()=>drag.current=i} onDragEnd={()=>drag.current=null} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(drag.current!==null)move(drag.current,i);drag.current=null;}}>{project?.images?.[0]&&<img draggable={false} src={mediaThumbnailUrl(project.images[0])} alt=""/>}<span>{project?.title||slug}<small>{t(project?.published?'Published':project?'Draft':'Unavailable')}</small></span><div><button type="button" disabled={locked||i===0} aria-label={t('Move image earlier')} onClick={()=>move(i,i-1)}>↑</button><button type="button" disabled={locked||i===chosen.length-1} aria-label={t('Move image later')} onClick={()=>move(i,i+1)}>↓</button>{selected.kind==='editorial'&&<button type="button" disabled={locked} aria-label={t('Remove')} onClick={()=>patch({slugs:chosen.filter(s=>s!==slug)})}>×</button>}</div></li>})}</ol>
 {selected.kind==='editorial'&&<div className="collection-studio-add"><input aria-label={t('Search projects')} placeholder={t('Search projects')} value={query} disabled={locked} onChange={e=>{setQuery(e.target.value);setCandidate('');}}/><select aria-label={t('Selected project /')} value={available.some(p=>p.slug===candidate)?candidate:''} disabled={locked} onChange={e=>setCandidate(e.target.value)}><option value="">—</option>{available.map(p=><option key={p.slug} value={p.slug}>{p.title}{p.published?'':' ('+t('Draft')+')'}</option>)}</select><button type="button" disabled={locked||chosen.length>=collectionProjectLimit||!available.some(p=>p.slug===candidate)} onClick={()=>{patch({slugs:[...chosen,candidate]});setCandidate('');}}>{t('Add project')}</button></div>}
 {!valid&&<p className="admin-hint">{t('A published collection needs a title and at least two published projects.')}</p>}
 <button type="button" disabled={locked} onClick={remove}>{t('Remove collection')}</button>
 </section>:<p>{t('Create new collection')}</p>}
 </div>;
}
