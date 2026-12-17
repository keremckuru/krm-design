import {collectionMediaSources} from '../../frontend/lib/collection-studio.js';
import {renderViewEntries} from '../../frontend/lib/render-views.js';
import {brandOptions} from '../../frontend/lib/brand-identity.js';
import {summarizeDesignCounts} from './admin-archive-tools.js';
import {mediaObject} from './media-storage.js';
import {projectImageSources} from './project-content.js';

const sources = p => projectImageSources(p).filter(s=>typeof s==='string');
const unique = values => new Set(values);
const uploadedKey = src => /^\/api\/media\/[a-f0-9-]+\.webp$/.test(src)?src.slice(11):null;
const distinct = (projects,field) => unique(projects.map(p=>p[field]?.trim().normalize('NFC').toLocaleLowerCase('en-US')).filter(Boolean)).size;

export function usageWarning(bytes,limit,thresholds=[75,90,100]) {
  if(!Number.isSafeInteger(limit)||limit<=0)return {limit:null,percent:null,level:'unavailable',thresholds};
  const percent=bytes/limit*100;
  return {limit,percent,level:percent>=thresholds[2]?'reached':percent>=thresholds[1]?'high':percent>=thresholds[0]?'approaching':'normal',thresholds};
}

// Pure accounting: ledger keys, not checksums, are physical identities. Equal bytes
// stored under two different keys still consume storage twice.
export function calculateArchiveStatistics({rows,media,objects,revisions,meta,collections=[]}) {
  const projects=rows.map(row=>({...JSON.parse(row.data),slug:row.slug,published:!!row.published,deleted:!!row.deleted}));
  const active=projects.filter(p=>!p.deleted), ledger=new Map(objects.map(o=>[o.key,o]));
  const mappings=new Map(meta.filter(m=>m.key.startsWith('originalWebp:')).map(m=>[m.key.slice(13),JSON.parse(m.value)]));
  const bytes = keys => [...keys].reduce((sum,key)=>sum+(ledger.get(key)?.size||0),0);
  const assetObjects = src => {
    const key=uploadedKey(src);if(!key)return [];
    const result=['full','thumbnail','original'].map(v=>mediaObject(key,v));
    const mapped=mappings.get(key)?.key;
    if(typeof mapped==='string'&&/^[a-f0-9-]+\.webp$/.test(mapped))result.push(mapped);
    return result;
  };
  const keysFor = urls => unique([...urls].flatMap(assetObjects));
  const sum = urls => {
    const keys=keysFor(urls),missing=[...keys].filter(key=>!ledger.has(key));
    return {bytes:bytes(keys),knownObjects:[...keys].filter(key=>ledger.has(key)).length,missingObjects:missing.length,untrackedImages:[...urls].filter(src=>!uploadedKey(src)).length,complete:!missing.length&&![...urls].some(src=>!uploadedKey(src))};
  };
  const owners=new Map(),current=new Set(),history=new Set(),gallery=new Set(),inspiration=new Set(),other=new Set();
  function own(slug,urls,target){for(const key of keysFor(urls)){target.add(key);if(!owners.has(key))owners.set(key,new Set());owners.get(key).add(slug);}}
  for(const p of projects){
    own(p.slug,sources(p),current);
    for(const key of keysFor(p.images||[]))gallery.add(key);
    for(const block of p.contentBlocks||[])for(const key of keysFor(block.images.map(i=>i.src)))(block.category==='Inspiration'?inspiration:other).add(key);
    for(const key of keysFor(renderViewEntries(p).map(i=>i.src)))other.add(key);
  }
  const collectionUrls=collectionMediaSources(collections);own('collection-studio',collectionUrls,current);for(const key of keysFor(collectionUrls))other.add(key);
  for(const row of revisions)own(row.slug,sources(JSON.parse(row.data)),history);
  const projectStats=projects.map(p=>{
    const galleryUrls=unique(p.images||[]), inspirationUrls=unique((p.contentBlocks||[]).filter(b=>b.category==='Inspiration').flatMap(b=>b.images.map(i=>i.src)));
    const otherUrls=unique([...(p.contentBlocks||[]).filter(b=>b.category!=='Inspiration').flatMap(b=>b.images.map(i=>i.src)),...renderViewEntries(p).map(i=>i.src)]),all=unique(sources(p));
    const keys=keysFor(all),exclusive=unique([...keys].filter(k=>owners.get(k)?.size===1));
    const uploaded=[...all].filter(uploadedKey).map(src=>({src,bytes:ledger.get(uploadedKey(src))?.size??null})).filter(i=>i.bytes!==null).sort((a,b)=>b.bytes-a.bytes);
    return {slug:p.slug,title:p.title,team:p.team,country:p.country,brand:p.brand,thumbnail:p.images?.[0]||null,deleted:p.deleted,published:p.published,
      images:all.size,galleryImages:galleryUrls.size,inspirationImages:inspirationUrls.size,otherImages:otherUrls.size,
      associated:sum(all),exclusiveBytes:bytes(exclusive),sharedBytes:bytes(unique([...keys].filter(k=>(owners.get(k)?.size||0)>1))),
      gallery:sum(galleryUrls),inspiration:sum(inspirationUrls),other:sum(otherUrls),
      coverBytes:p.images?.[0]?ledger.get(uploadedKey(p.images[0]))?.size??null:null,largestImage:uploaded[0]||null};
  }).sort((a,b)=>b.associated.bytes-a.associated.bytes||a.slug.localeCompare(b.slug));
  const allUrls=unique([...projects.flatMap(sources),...media.map(m=>'/api/media/'+m.key)]);
  const allKeys=unique(objects.map(o=>o.key));
  const unknownMedia=media.filter(m=>!['full','thumbnail','original'].every(v=>ledger.has(mediaObject(m.key,v)))).length;
  const historyOnly=unique([...allKeys].filter(k=>history.has(k)&&!current.has(k)));
  const unreferenced=unique([...allKeys].filter(k=>!history.has(k)&&!current.has(k)));
  const fullImages=media.map(m=>ledger.get(m.key)).filter(Boolean);
  const largestFile=[...objects].sort((a,b)=>b.size-a.size||a.key.localeCompare(b.key))[0];
  return {
    archive:{totalProjects:projects.length,activeProjects:active.length,published:active.filter(p=>p.published).length,drafts:active.filter(p=>!p.published).length,trashed:projects.length-active.length,
      designs:null,designCounts:summarizeDesignCounts(active),uniqueImages:allUrls.size,uploadedImages:media.length,countries:distinct(active,'country'),teams:distinct(active,'team'),brands:brandOptions(active).length},
    storage:{trackedBytes:bytes(allKeys),trackedFiles:allKeys.size,registeredImages:media.length,imagesMissingMetadata:unknownMedia,
      inventoryVerified:meta.some(m=>m.key==='storageInventoryVerified'&&m.value==='1'),untrackedStaticImages:[...allUrls].filter(src=>!uploadedKey(src)).length,
      averageImageBytes:fullImages.length?fullImages.reduce((n,o)=>n+o.size,0)/fullImages.length:null,averageSampleImages:fullImages.length,
      largestFile:largestFile?{key:largestFile.key,bytes:largestFile.size,variant:largestFile.variant}:null,
      galleryBytes:bytes(gallery),inspirationBytes:bytes(inspiration),otherContentBytes:bytes(other),
      sharedRoleBytes:bytes(unique([...allKeys].filter(k=>Number(gallery.has(k))+Number(inspiration.has(k))+Number(other.has(k))>1))),
      historyOnlyBytes:bytes(historyOnly),unreferencedBytes:bytes(unreferenced),unreferencedFiles:unreferenced.size},
    projects:projectStats,
  };
}

export function createArchiveStatistics({db,auth,json,config={},diagnostics=()=>({}),clock=()=>Date.now()}) {
  let cached=null,pending=null,lastRefresh=-Infinity;
  const startedAt=new Date(Date.now()-process.uptime()*1000).toISOString();
  async function collect(){
    return db.transaction(async()=>{
      const rows=await db.prepare('SELECT slug,data,published,deleted FROM projects').all();
      const media=await db.prepare('SELECT key FROM media').all();
      const objects=await db.prepare('SELECT key,size,variant FROM storage_objects').all();
      const revisions=await db.prepare('SELECT slug,data FROM revisions').all();
      const meta=await db.prepare("SELECT key,value FROM meta WHERE key='storageInventoryVerified' OR key LIKE 'originalWebp:%'").all();
      const settings=JSON.parse((await db.prepare('SELECT data FROM settings WHERE id=1').get()).data);
      const result=calculateArchiveStatistics({rows,media,objects,revisions,meta,collections:settings.collections});
      const reservations=await db.prepare('SELECT COUNT(*) AS count,COALESCE(SUM(size),0) AS bytes FROM storage_reservations').get();
      result.storage.pendingReservationBytes=reservations.bytes;
      result.storage.pendingReservations=reservations.count;
      let databaseBytes=null;
      if(db.mode==='local'){
        const pages=await db.prepare('PRAGMA page_count').get(),size=await db.prepare('PRAGMA page_size').get();
        databaseBytes=pages.page_count*size.page_size;
      }
      const computedAt=new Date(clock()).toISOString();
      return {...result,computedAt,expiresAt:new Date(clock()+300000).toISOString(),
        warnings:{...usageWarning(result.storage.trackedBytes,config.statisticsMediaLimit,config.statisticsWarningPercentages),source:'operator-configured application target; not a provider quota',informationalOnly:true},
        infrastructure:{databaseMode:db.mode,storageMode:config.storageMode||'local',databaseAllocatedBytes:databaseBytes,
          databaseSource:databaseBytes===null?'Local database allocation unavailable for this adapter.':'SQLite page_count × page_size; allocated main database pages, excludes WAL/SHM and filesystem overhead.',
          r2BucketBytes:null,providerOperations:null,providerLimits:null,providerSource:'See the separate provider snapshots below.',
          operationsSinceStart:diagnostics(),processStartedAt:startedAt}};
    });
  }
  async function get(req){
    await auth.requireAdmin(req); // Always authenticate, including cache hits and future subroutes.
    const force=new URL(req.url).searchParams.get('refresh')==='1';
    if(!pending&&(!cached||clock()-Date.parse(cached.computedAt)>=300000||(force&&clock()-lastRefresh>=30000))){
      lastRefresh=clock();pending=collect().then(value=>(cached=value)).finally(()=>{pending=null;});
    }
    const result=pending?await pending:cached;
    return json(result);
  }
  return {get};
}
