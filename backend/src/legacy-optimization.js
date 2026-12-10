import sharp from 'sharp';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile, readFile, rename, realpath } from 'node:fs/promises';
import { join, resolve, dirname, basename, relative, isAbsolute, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { verifyBackup, fileDigest } from './migration.js';
import { mediaObject } from './media-storage.js';
import { digest } from './r2-storage.js';

export const originalMappingKey = key => 'originalWebp:' + key;
const hashRows = rows => digest(Buffer.from(JSON.stringify(rows.map(r => Object.fromEntries(Object.entries(r).sort())).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))))));
const protectedTables = ['projects','media','project_media','revisions','settings'];
export const destinationFingerprint = identity => createHash('sha256').update(identity).digest('hex').slice(0,24);
export async function separateLegacyPaths(source,target) {
  const archive=await realpath(source);
  let destination;
  try {destination=await realpath(target);}
  catch(error){if(error.code!=='ENOENT')throw error;destination=join(await realpath(dirname(resolve(target))),basename(resolve(target)));}
  const inside=(a,b)=>{const part=relative(a,b);return !part || (part!=='..' && !part.startsWith('..'+sep) && !isAbsolute(part));};
  if(inside(archive,destination)||inside(destination,archive))throw Error('Archive and destination must be separate directories.');
}
async function identityRows(db) {
  const result = {};
  for (const table of protectedTables) result[table] = hashRows(await db.prepare(`SELECT * FROM ${table}`).all());
  result.orderRevision = (await db.prepare("SELECT value FROM meta WHERE key='orderRevision'").get())?.value;
  return result;
}
const check = (condition, message) => { if (!condition) throw new Error(message); };
async function verifiedObject(storage, object) {
  const found = await storage.read(object.key);
  check(found.size === object.size && digest(found.bytes) === object.sha256, 'Object checksum mismatch.');
  return found;
}
async function verifiedWebp(storage, entry) {
  const found = await verifiedObject(storage, entry.output);
  const meta = await sharp(found.bytes, { limitInputPixels: 40000000 }).metadata();
  check(meta.format === 'webp' && meta.width === entry.output.width && meta.height === entry.output.height && (meta.hasAlpha || false) === entry.output.alpha, 'Optimized metadata mismatch.');
  if (storage.mode === 'r2') check(found.contentType === 'image/webp', 'Optimized MIME mismatch.');
  return found;
}
async function progress(planDir, value) {
  const file = join(planDir,'progress.json');
  await writeFile(file+'.tmp',JSON.stringify(value,null,2),{mode:0o600});
  await rename(file+'.tmp',file);
}

// Planning reads only a verified frozen archive and writes a NEW private plan
// directory. It never changes the archive, database or destination objects.
export async function planLegacyOptimization(source, planDir) {
  await separateLegacyPaths(source,planDir);
  sharp.concurrency(1);
  sharp.cache(false);
  const archive = await realpath(source);
  const manifest = await verifyBackup(archive);
  await mkdir(planDir,{recursive:false});
  const raw = new DatabaseSync(join(archive,'portfolio.sqlite'),{readOnly:true});
  let identity, rows, mapped;
  try {
    const db={prepare:sql=>({all:()=>raw.prepare(sql).all(),get:()=>raw.prepare(sql).get()})};
    identity=await identityRows(db); rows=raw.prepare('SELECT * FROM media ORDER BY key').all();
    mapped=new Set(raw.prepare("SELECT key FROM meta WHERE key LIKE 'originalWebp:%'").all().map(r=>r.key));
  } finally { raw.close(); }
  const plan={version:1,id:randomUUID(),archive,archiveManifest:await fileDigest(join(archive,'manifest.json')),identity,
    policy:{max:2400,quality:90,pixels:40000000,maxInputBytes:64*1024*1024},entries:[],skipped:[],blocked:[],beforeBytes:manifest.bytes};
  const byKey=new Map(manifest.objects.map(o=>[o.key,o]));
  for(const row of rows) {
    const input=byKey.get(mediaObject(row.key,'original'));
    if(mapped.has(originalMappingKey(row.key))) { plan.skipped.push({key:row.key,reason:'already mapped'});continue; }
    check(input,'Missing archived original.');
    if(input.size>plan.policy.maxInputBytes) {plan.blocked.push({key:row.key,reason:'input byte limit'});continue;}
    try {
      const path=join(archive,'media',input.key);
      const metadata=await sharp(path,{limitInputPixels:plan.policy.pixels}).metadata();
      check(['jpeg','png','webp'].includes(metadata.format)&&!(metadata.pages>1),'Unsupported still-image format.');
      if(metadata.format==='webp' && Math.max(metadata.width,metadata.height)<=2400) {plan.skipped.push({key:row.key,reason:'existing bounded WebP'});continue;}
      const bytes=await sharp(path,{limitInputPixels:plan.policy.pixels}).timeout({seconds:20}).rotate()
        .resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp({quality:90,alphaQuality:100}).toBuffer();
      if(bytes.length>=input.size){plan.skipped.push({key:row.key,reason:'no byte saving'});continue;}
      const meta=await sharp(bytes).metadata();
      const output={key:randomUUID()+'.webp',size:bytes.length,sha256:digest(bytes),width:meta.width,height:meta.height,alpha:meta.hasAlpha||false,mime:'image/webp'};
      await writeFile(join(planDir,output.key),bytes,{flag:'wx',mode:0o600});
      plan.entries.push({key:row.key,created:row.created,input,output,
        variants:['full','thumbnail'].map(v=>byKey.get(mediaObject(row.key,v)))});
    } catch { plan.blocked.push({key:row.key,reason:'image decode/format/pixel/time limit'}); }
  }
  await writeFile(join(planDir,'plan.json'),JSON.stringify(plan,null,2),{flag:'wx',mode:0o600});
  return plan;
}

export function legacySummary(plan) {
  const old=plan.entries.reduce((n,e)=>n+e.input.size,0), optimized=plan.entries.reduce((n,e)=>n+e.output.size,0);
  return {eligible:plan.entries.length,skipped:plan.skipped.length,blocked:plan.blocked.length,
    beforePhysicalBytes:plan.beforeBytes,eligibleOriginalBytes:old,optimizedOriginalBytes:optimized,
    potentialSavingBytes:old-optimized,physicalBytesBeforeCleanup:plan.beforeBytes+optimized,
    physicalBytesAfterOptionalCleanup:plan.beforeBytes-old+optimized,sourceDeleted:false};
}

export async function loadLegacyPlan(planDir) {
  const plan=JSON.parse(await readFile(join(planDir,'plan.json'),'utf8'));
  check(plan.version===1 && /^[a-f0-9-]{36}$/.test(plan.id),'Invalid plan.');
  check(plan.policy.max===2400 && plan.policy.quality===90,'Invalid policy.');
  const names=new Set();
  for(const entry of plan.entries) {
    check(/^[a-f0-9-]+\.webp$/.test(entry.key) && /^[a-f0-9-]{36}\.webp$/.test(entry.output.key),'Invalid object key.');
    check(!names.has(entry.output.key) && entry.output.key!==entry.key,'Repeated output key.');names.add(entry.output.key);
    check(entry.input.key===mediaObject(entry.key,'original') && entry.variants.length===2 && entry.variants.every((v,i)=>v?.key===mediaObject(entry.key,i?'thumbnail':'full')),'Invalid retained objects.');
  }
  const archiveDigest=await fileDigest(join(plan.archive,'manifest.json'));
  check(archiveDigest.sha256===plan.archiveManifest.sha256,'Archive identity changed.');
  return plan;
}

async function checkIdentity(db,plan) {
  check(JSON.stringify(await identityRows(db))===JSON.stringify(plan.identity),'Destination project/media identity differs from archive.');
}
function mapping(plan,entry) { return JSON.stringify({version:1,operation:plan.id,...entry.output}); }

export async function applyLegacyOptimization({plan,planDir,db,storage,budget=8500000000,apply=false}) {
  if(!apply)return {...legacySummary(plan),mode:'dry-run'};
  check(plan.blocked.length===0,'Plan has blocked originals; review before applying.');
  await db.transaction(()=>checkIdentity(db,plan));
  // The offline archive is verified independently, not merely trusted by name.
  await verifyBackup(plan.archive);
  const done=[];
  for(const entry of plan.entries) {
    const expected=mapping(plan,entry), reservation='legacy:'+plan.id+':'+entry.key;
    const current=(await db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(entry.key)))?.value;
    if(current!==undefined) {
      check(current===expected,'Conflicting original mapping.');await verifiedWebp(storage,entry);
      const ledger=await db.prepare('SELECT * FROM storage_objects WHERE key=?').get(entry.output.key);
      check(ledger?.size===entry.output.size && ledger.sha256===entry.output.sha256,'Missing optimized accounting.');
      done.push(entry.key);await progress(planDir,{operation:plan.id,verified:done});continue;
    }
    // All old objects remain unchanged and present, including draft/history media.
    for(const object of [entry.input,...entry.variants]) await verifiedObject(storage,object);
    const oldLedger=await db.prepare('SELECT key,size,sha256 FROM storage_objects WHERE key IN (?,?,?)').all(entry.input.key,...entry.variants.map(o=>o.key));
    for(const object of [entry.input,...entry.variants])check(oldLedger.some(r=>r.key===object.key && r.size===object.size && r.sha256===object.sha256),'Retained-object ledger mismatch.');
    const staged=await readFile(join(planDir,entry.output.key));
    check(staged.length===entry.output.size && digest(staged)===entry.output.sha256,'Staged checksum mismatch.');
    check(!(await db.prepare('SELECT 1 FROM media WHERE key=?').get(entry.output.key)),'Optimized object key collides with public media identity.');
    await db.transaction(async()=>{
      check((await db.prepare("SELECT value FROM meta WHERE key='storageInventoryVerified'").get())?.value==='1','Verified storage ledger required.');
      const retained=await db.prepare('SELECT * FROM storage_objects WHERE key=?').get(entry.output.key);
      if(retained){check(retained.size===entry.output.size && retained.sha256===entry.output.sha256,'Retained optimized ledger mismatch.');return;}
      const existing=await db.prepare('SELECT size FROM storage_reservations WHERE id=?').get(reservation);
      if(existing){check(existing.size===entry.output.size,'Reservation mismatch.');return;}
      const stored=(await db.prepare('SELECT COALESCE(SUM(size),0) AS n FROM storage_objects').get()).n;
      const reserved=(await db.prepare('SELECT COALESCE(SUM(size),0) AS n FROM storage_reservations').get()).n;
      check(stored+reserved+entry.output.size<=budget,'Storage budget exceeded.');
      await db.prepare('INSERT INTO storage_reservations VALUES(?,?,?)').run(reservation,entry.output.size,Date.now());
    });
    // Exclusive creation only; no overwrite, and no destructive failure cleanup.
    try { await storage.put(entry.output.key,staged); }
    catch(error){if(error.code!=='EEXIST')throw error;}
    await verifiedWebp(storage,entry);
    await db.transaction(async()=>{
      const rows=await db.batch([
        {sql:'SELECT created FROM media WHERE key=?',args:[entry.key]},
        {sql:'SELECT value FROM meta WHERE key=?',args:[originalMappingKey(entry.key)]},
        {sql:'SELECT * FROM storage_objects WHERE key=?',args:[entry.output.key]},
        {sql:'SELECT 1 FROM media WHERE key=?',args:[entry.output.key]},
      ]);
      const media=rows[0].rows[0];
      check(rows[3].rows.length===0,'Optimized object key became public media.');
      check(media?.created===entry.created,'Media identity changed.');
      const previous=rows[1].rows[0]?.value;
      check(previous===undefined || previous===expected,'Concurrent mapping conflict.');
      const accounted=rows[2].rows[0];
      const writes=[];
      if(accounted)check(accounted.size===entry.output.size && accounted.sha256===entry.output.sha256,'Ledger collision.');
      else writes.push({sql:'INSERT INTO storage_objects VALUES(?,?,?,?)',args:[entry.output.key,entry.output.size,entry.output.sha256,'original-optimized']});
      if(previous===undefined)writes.push({sql:'INSERT INTO meta VALUES(?,?)',args:[originalMappingKey(entry.key),expected]});
      writes.push({sql:'DELETE FROM storage_reservations WHERE id=?',args:[reservation]});
      await db.batch(writes);
    });
    storage.releaseReceipts?.([entry.output.key]);
    done.push(entry.key);await progress(planDir,{operation:plan.id,verified:done});
  }
  return {...legacySummary(plan),mode:'apply',verified:done.length};
}

export async function reconcileLegacyOptimization({plan,db,storage}) {
  await db.transaction(()=>checkIdentity(db,plan));
  await verifyBackup(plan.archive);
  let mapped=0, pending=0, retainedPendingObjects=0, cleanedOriginals=0;
  for(const entry of plan.entries) {
    const current=(await db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(entry.key)))?.value;
    for(const object of entry.variants)await verifiedObject(storage,object);
    try {await verifiedObject(storage,entry.input);}
    catch(error){
      if(error.code!=='ENOENT' || current!==mapping(plan,entry) || await db.prepare('SELECT 1 FROM storage_objects WHERE key=?').get(entry.input.key))throw error;
      cleanedOriginals++;
    }
    if(current===undefined){
      pending++;
      try {await verifiedWebp(storage,entry);retainedPendingObjects++;}
      catch(error){if(error.code!=='ENOENT')throw error;}
      continue;
    }
    check(current===mapping(plan,entry),'Conflicting mapping.');await verifiedWebp(storage,entry);
    const ledger=await db.prepare('SELECT * FROM storage_objects WHERE key=?').get(entry.output.key);
    check(ledger?.size===entry.output.size && ledger.sha256===entry.output.sha256,'Optimized accounting mismatch.');mapped++;
  }
  return {mapped,pending,retainedPendingObjects,cleanedOriginals,verified:mapped===plan.entries.length,garbageCollection:'disabled'};
}

// Explicit optional LOCAL rehearsal cleanup only. No remote delete facility is
// provided: the R2 adapter deliberately refuses imported-object deletion.
export async function cleanupLegacyLocal({plan,db,storage}) {
  check(storage.mode==='local','Remote cleanup is disabled.');
  await db.transaction(()=>checkIdentity(db,plan));
  await verifyBackup(plan.archive);
  let removed=0;
  for(const entry of plan.entries) {
    const expected=mapping(plan,entry);
    check((await db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(entry.key)))?.value===expected,'Cleanup mapping mismatch.');
    const replacementLedger=await db.prepare('SELECT * FROM storage_objects WHERE key=?').get(entry.output.key);
    check(replacementLedger?.size===entry.output.size && replacementLedger.sha256===entry.output.sha256,'Cleanup replacement accounting mismatch.');
    await verifiedWebp(storage,entry);
    for(const object of entry.variants)await verifiedObject(storage,object);
    const ledger=await db.prepare('SELECT * FROM storage_objects WHERE key=?').get(entry.input.key);
    if(ledger)check(ledger.size===entry.input.size && ledger.sha256===entry.input.sha256,'Cleanup ledger mismatch.');
    try {await verifiedObject(storage,entry.input);}
    catch(error){if(error.code!=='ENOENT')throw error;}
    await db.transaction(async()=>{
      check((await db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(entry.key)))?.value===expected,'Cleanup mapping changed.');
      await storage.remove(entry.input.key);
      check(!(await storage.exists(entry.input.key)),'Local deletion unconfirmed.');
      await db.prepare('DELETE FROM storage_objects WHERE key=? AND size=? AND sha256=?').run(entry.input.key,entry.input.size,entry.input.sha256);
    });
    removed++;
  }
  return {localCleanupVerified:true,removed,archiveUntouched:true};
}

export async function rollbackLegacyOptimization({plan,db,storage}) {
  await verifyBackup(plan.archive);
  for(const entry of plan.entries) {
    await verifiedObject(storage,entry.input);
    await db.transaction(async()=>{
      const current=(await db.prepare('SELECT value FROM meta WHERE key=?').get(originalMappingKey(entry.key)))?.value;
      if(current===undefined)return;
      check(current===mapping(plan,entry),'Rollback mapping conflict.');
      if(storage.mode==='local')await verifiedObject(storage,entry.input);
      await db.prepare('DELETE FROM meta WHERE key=? AND value=?').run(originalMappingKey(entry.key),current);
    });
  }
  return {rolledBack:true,objectsDeleted:0,ledgerRetained:true};
}
