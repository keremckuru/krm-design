 'use client';
import {ProviderUsage, MediaInspection} from './archive-tools';
import SystemHealth from './system-health';
import {useCallback,useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import {mediaThumbnailUrl} from '@/lib/media';

export function formatBytes(value) {
  if(value===null||value===undefined)return 'Unavailable';
  if(!value)return '0 B';
  const unit=Math.min(4,Math.floor(Math.log(value)/Math.log(1024)));
  return `${(value/1024**unit).toLocaleString(undefined,{maximumFractionDigits:1})} ${['B','KiB','MiB','GiB','TiB'][unit]}`;
}
export function useArchiveStatistics() {
  const [data,setData]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
  const pending=useRef(false);
  const load=useCallback(async(refresh=false)=>{
    if(pending.current||(!refresh&&data&&Date.now()<Date.parse(data.expiresAt)))return;
    pending.current=true;setLoading(true);setError('');
    try{
      const response=await fetch('/api/admin/statistics'+(refresh?'?refresh=1':''),{cache:'no-store'});
      if(!response.ok)throw new Error('Could not load archive statistics.');
      setData(await response.json());
    }catch(err){setError(err.message);}finally{pending.current=false;setLoading(false);}
  },[data]);
  return {data,loading,error,load};
}
function Metrics({items}) {return <dl className="archive-metrics">{items.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;}
function Refresh({state}) {return <div className="statistics-toolbar"><button disabled={state.loading} onClick={()=>state.load(true)}>{state.loading?'Refreshing…':'Refresh statistics'}</button>{state.data&&<small>Snapshot: <time dateTime={state.data.computedAt}>{new Date(state.data.computedAt).toLocaleString()}</time> · Cached up to 5 minutes; manual refresh limited to once per 30 seconds.</small>}{state.error&&<p role="alert">{state.error} {state.data?'Previous snapshot remains visible.':''}</p>}</div>;}
const amount = value => value.complete?formatBytes(value.bytes):value.bytes?`≥ ${formatBytes(value.bytes)} known`:'Unknown — metadata missing';

export function ProjectStorageInfo({slug,dirty,state}) {
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(open)state.load();},[open,state.load]);
  const item=state.data?.projects.find(p=>p.slug===slug);
  return <details className="editor-section" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Project storage · saved snapshot</summary>
    {open&&<><Refresh state={state}/>{dirty&&<p className="admin-hint">Unsaved editor changes are not included. Save, then refresh to update these figures.</p>}{!slug?<p>Save this project before measuring associated media.</p>:item?<>
      <Metrics items={[
        ['Associated storage',amount(item.associated)],['Gallery images',item.galleryImages],['Inspiration images',item.inspirationImages],['Other content images',item.otherImages],
        ['Cover · full image',formatBytes(item.coverBytes)],['Gallery storage',amount(item.gallery)],['Inspiration storage',amount(item.inspiration)],['Other content storage',amount(item.other)],
        ['Largest full image · known',item.largestImage?formatBytes(item.largestImage.bytes):'Unavailable'],['Exclusive project-reference storage · known',formatBytes(item.exclusiveBytes)],['Shared-reference storage · known',formatBytes(item.sharedBytes)],
      ]}/><p className="admin-hint">Associated size includes retained full, thumbnail, original and mapped optimized-original objects, deduplicated within this project. Shared files are associated with every referencing project, but counted once globally. Exclusive means no other current or historical project reference; it is not a safe-to-delete figure. Gallery/inspiration totals can overlap.</p>
      {!item.associated.complete&&<p role="status">Partial coverage: {item.associated.missingObjects} expected objects lack size records; {item.associated.untrackedImages} static images have no tracked size.</p>}
    </>:<p>{state.loading?'Loading saved project statistics…':'Project is absent from this snapshot. Refresh after saving.'}</p>}</>}
  </details>;
}

export function ArchiveStatistics({state,onChoose}) {
  const [query,setQuery]=useState(''),[includeTrash,setIncludeTrash]=useState(false),[limit,setLimit]=useState(50);
  useEffect(()=>{state.load();},[state.load]);
  const data=state.data;
  const results=data?.projects.filter(p=>(includeTrash||!p.deleted)&&(!query||[p.title,p.team,p.country,p.brand].some(v=>v?.toLocaleLowerCase().includes(query.toLocaleLowerCase()))))||[];
  return <section className="archive-statistics"><h1>Storage & System</h1><SystemHealth/><details className="studio-disclosure"><summary>Export archive data</summary><p><a href="/api/admin/archive/export" download>Download archive metadata JSON</a></p><p className="admin-hint">Includes drafts and trash, order, image references and non-sensitive site settings. No media bytes, accounts, sessions or revision history. Not a complete backup.</p></details><Refresh state={state}/>{!data?<p role="status">{state.loading?'Loading statistics…':'Statistics unavailable. Use Refresh to retry.'}</p>:<>
    <h2>Archive overview</h2><Metrics items={[
      ['Total projects · including trash',data.archive.totalProjects],['Active projects',data.archive.activeProjects],['Published',data.archive.published],['Drafts',data.archive.drafts],['Trashed',data.archive.trashed],
      ['Unique images · archive & uploads',data.archive.uniqueImages],['Countries',data.archive.countries],['Teams',data.archive.teams],['Brands',data.archive.brands],['Confirmed designs · active projects',data.archive.designCounts?.confirmed??'Unavailable'],['Counts recorded',data.archive.designCounts?.recorded??'Unavailable'],['Counts unknown',data.archive.designCounts?.unknown??'Unavailable'],
    ]}/><p className="admin-hint">Country, team and brand counts use active project metadata. Explicit brand collaborations count each distinct brand; other aliases remain separate. Images are not jersey designs. Unique images include registered uploads and static URLs referenced by current active/trashed projects, deduplicated by identity.</p>
    <h2>Media storage</h2><p>Recorded storage: <strong>{formatBytes(data.storage.trackedBytes)}</strong></p><details className="studio-disclosure"><summary>Detailed storage information</summary><Metrics items={[
      ['Tracked object bytes',formatBytes(data.storage.trackedBytes)],['Unique physical files · ledger',data.storage.trackedFiles],['Registered uploaded images',data.storage.registeredImages],
      ['Average full-image size · known',formatBytes(data.storage.averageImageBytes)],['Largest tracked file',formatBytes(data.storage.largestFile?.bytes)],
      ['Gallery media · known',formatBytes(data.storage.galleryBytes)],['Inspiration media · known',formatBytes(data.storage.inspirationBytes)],['Other content media · known',formatBytes(data.storage.otherContentBytes)],
      ['Shared across content roles',formatBytes(data.storage.sharedRoleBytes)],['History-only media',formatBytes(data.storage.historyOnlyBytes)],['Unreferenced tracked media',formatBytes(data.storage.unreferencedBytes)],
    ]}/><p className="admin-hint">Application ledger, not provider-wide bucket usage or billing. All retained variants count once by object key. Role totals include trashed projects, can overlap and must not be added together. Inspiration means content explicitly categorized as Inspiration. Unreferenced means no current or revision-history reference; not permission to delete.</p>
    <p role="status" className="admin-hint">Inventory baseline: {data.storage.inventoryVerified?'previously verified; not rechecked against storage now':'not verified — totals may be incomplete'}. {data.storage.imagesMissingMetadata} uploads lack one or more expected size records; {data.storage.untrackedStaticImages} static images have no tracked size. Average sampled from {data.storage.averageSampleImages} known full images. Storage existence is not probed. {data.storage.pendingReservations} pending reservations ({formatBytes(data.storage.pendingReservationBytes)}) are not confirmed physical usage and are excluded from tracked bytes.</p>
    {data.storage.largestFile&&<p className="admin-hint">Largest tracked file: {data.storage.largestFile.key} · {data.storage.largestFile.variant}</p>}
    </details><h2>Storage usage</h2>{data.warnings.limit?<><p role="status">{data.warnings.percent.toFixed(1)}% of an operator-configured application target · {data.warnings.level}</p><progress aria-label="Tracked media application target usage" max="100" value={Math.min(100,data.warnings.percent)}/><p className="admin-hint">{formatBytes(data.storage.trackedBytes)} tracked / {formatBytes(data.warnings.limit)} target. Thresholds: {data.warnings.thresholds.join(' / ')}%. Informational only; not a provider quota, and incomplete metadata can understate consumption.</p></>:<p className="admin-hint">No application media warning target is configured. Provider allowances, if available, are shown separately.</p>}
    <details className="studio-disclosure"><summary>Advanced infrastructure & maintenance</summary><Metrics items={[
      ['Database adapter',data.infrastructure.databaseMode],['Storage adapter',data.infrastructure.storageMode],['Allocated database pages',formatBytes(data.infrastructure.databaseAllocatedBytes)],
    ]}/><p className="admin-hint">{data.infrastructure.databaseSource} {data.infrastructure.providerSource} Existing database and S3 credentials do not configure management analytics. No universal free-tier quota or pricing is assumed.</p>
    <ProviderUsage/>
    <MediaInspection/>
    <details className="editor-section"><summary>Application operations · current process</summary><p className="admin-hint">Partial adapter counters since adapter creation at this snapshot, not billed/scanned rows, monthly operations, worker/CDN traffic or provider totals. Process started {new Date(data.infrastructure.processStartedAt).toLocaleString()}; counters reset on adapter/process restart. Local counters may be unavailable.</p>
      {['database','storage'].map(kind=><div key={kind}><h3>{kind}</h3>{data.infrastructure.operationsSinceStart[kind]?<Metrics items={Object.entries(data.infrastructure.operationsSinceStart[kind])}/>:<p>Unavailable in this adapter.</p>}</div>)}
    </details>
    </details><h2>Storage by project</h2><div className="statistics-filters"><label>Search projects<input value={query} onChange={e=>{setQuery(e.target.value);setLimit(50);}} placeholder="Project, team, country, brand"/></label><label><input type="checkbox" checked={includeTrash} onChange={e=>{setIncludeTrash(e.target.checked);setLimit(50);}}/> Include trash</label></div>
    <p className="admin-hint">{results.length} results · Largest associated known storage first. Project totals overlap when media is shared; they cannot be summed into bucket usage. Unknown bytes are not ranked as measured zero.</p>
    <div className="storage-project-list">{results.slice(0,limit).map(p=><div className="storage-project-row" key={p.slug}>{p.thumbnail&&<Image src={mediaThumbnailUrl(p.thumbnail)} alt="" width={36} height={44} sizes="36px" loading="lazy" unoptimized={p.thumbnail.startsWith('/api/media/')}/>}<div><strong>{p.title}</strong><small>{p.deleted?'Trashed':p.published?'Published':'Draft'} · {p.images} unique images</small></div><span>{amount(p.associated)}</span><button disabled={p.deleted} onClick={()=>onChoose(p.slug)}>{p.deleted?'Restore in Trash first':'Edit project'}</button></div>)}</div>
    {limit<results.length&&<button onClick={()=>setLimit(v=>v+50)}>Show 50 more projects</button>}
  </>}</section>;
}
