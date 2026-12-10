import { parseArgs } from 'node:util';
import { resolve, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { writeFile, readFile, realpath } from 'node:fs/promises';
import { makeBackup } from '../backend/src/migration.js';
import { createLocalMediaStorage } from '../backend/src/media-storage.js';
import { localDatabase, remoteDatabase, remoteClient } from '../backend/src/database-adapter.js';
import { createR2Storage } from '../backend/src/r2-storage.js';
import { readConfig } from '../backend/src/cloud-config.js';
import { cloudSchema } from '../backend/src/cloud-schema.js';
import { planLegacyOptimization, loadLegacyPlan, legacySummary, destinationFingerprint, applyLegacyOptimization, reconcileLegacyOptimization, rollbackLegacyOptimization, cleanupLegacyLocal } from '../backend/src/legacy-optimization.js';
import { separateLegacyPaths } from '../backend/src/legacy-optimization.js';

const {positionals:[command='plan'],values:o}=parseArgs({allowPositionals:true,options:{
  source:{type:'string'},target:{type:'string'},plan:{type:'string'},destination:{type:'string',default:'local'},
  apply:{type:'boolean'},'writes-paused':{type:'boolean'},'allow-remote':{type:'boolean'},confirm:{type:'string'},
}});
const path=name=>{if(!o[name])throw Error('Required path absent.');return resolve(o[name]);};
let close;
try {
  if(command==='plan') {
    if(o.destination!=='local')throw Error('Planning uses only a local archive.');
    const plan=await planLegacyOptimization(path('source'),path('plan'));
    console.log(JSON.stringify({...legacySummary(plan),mode:'dry-run',destinationUntouched:true},null,2));
  } else {
    if(!['prepare','apply','reconcile','rollback','cleanup-plan','cleanup-local'].includes(command))throw Error('Unknown operation.');
    const remote=o.destination==='cloud';
    if(remote && command==='cleanup-local')throw Error('Remote cleanup is disabled.');
    if(!remote && o.destination!=='local')throw Error('Invalid destination.');
    const config=remote?readConfig(process.env):null;
    if(remote && (!config.databaseUrl || !config.r2))throw Error('Cloud configuration absent.');
    const target=remote?null:path('target');
    const fingerprint=destinationFingerprint(remote?`${config.databaseUrl}|${config.r2.endpoint}|${config.r2.bucket}`:`local:${target}`);
    const mutating=['prepare','apply','rollback','cleanup-local'].includes(command);
    if(mutating && !o.apply) {
      console.log(JSON.stringify({mode:'dry-run',operation:command,destinationFingerprint:fingerprint,
        ...(command==='apply'?legacySummary(await loadLegacyPlan(path('plan'))):{}),destinationUntouched:true},null,2));
    } else {
      if(mutating && (o.confirm!==fingerprint || !o['writes-paused']))throw Error('Confirmation and paused writers required.');
      if(remote && (!o['allow-remote'] || command==='prepare'))throw Error('Remote access disabled without separate owner authorization.');
      if(command==='prepare') {
        await separateLegacyPaths(path('source'),target);
        const manifest=await makeBackup(path('source'),target,{writesPaused:true});
        const raw=new DatabaseSync(join(target,'portfolio.sqlite'));raw.exec('PRAGMA foreign_keys=ON');
        try {
          raw.exec('BEGIN IMMEDIATE');
          for (const sql of cloudSchema) raw.exec(sql);
          const count=raw.prepare('SELECT COUNT(*) AS n FROM storage_objects').get().n;
          const objects=[...manifest.objects,...manifest.orphans];
          if(count && count!==objects.length)throw Error('Existing ledger mismatch.');
          for(const object of objects) {
            const row=raw.prepare('SELECT * FROM storage_objects WHERE key=?').get(object.key);
            if(row && (row.size!==object.size||row.sha256!==object.sha256))throw Error('Existing ledger mismatch.');
            if(!row)raw.prepare('INSERT INTO storage_objects VALUES(?,?,?,?)').run(object.key,object.size,object.sha256,object.variant||'orphan');
          }
          raw.prepare("INSERT OR REPLACE INTO meta VALUES('storageInventoryVerified','1')").run();raw.exec('COMMIT');
        } catch(error){raw.exec('ROLLBACK');throw error;}finally{raw.close();}
        await writeFile(join(target,'legacy-working-copy.json'),JSON.stringify({version:1,destinationFingerprint:fingerprint}),{flag:'wx',mode:0o600});
        console.log(JSON.stringify({prepared:true,bytes:manifest.bytes,objects:manifest.objects.length+manifest.orphans.length,destinationFingerprint:fingerprint},null,2));
      } else {
        const planDir=path('plan'),plan=await loadLegacyPlan(planDir);
        if(!remote)await separateLegacyPaths(plan.archive,target);
        if(!remote && await realpath(target)===await realpath(plan.archive))throw Error('Target cannot be the archive.');
        if(!remote && mutating) {
          const marker=JSON.parse(await readFile(join(target,'legacy-working-copy.json'),'utf8'));
          if(marker.version!==1 || marker.destinationFingerprint!==fingerprint)throw Error('Use a separately prepared working copy.');
        }
        let db, storage;
        if(remote) {db=remoteDatabase(await remoteClient(config));storage=createR2Storage(config.r2);}
        else {
          const raw=new DatabaseSync(join(target,'portfolio.sqlite'),{readOnly:!mutating});
          if(mutating){raw.exec('PRAGMA foreign_keys=ON');db=localDatabase(raw);}
          else db={prepare:sql=>({get:async(...args)=>raw.prepare(sql).get(...args),all:async(...args)=>raw.prepare(sql).all(...args)}),transaction:async fn=>{raw.exec('BEGIN');try{const result=await fn();raw.exec('COMMIT');return result;}catch(e){raw.exec('ROLLBACK');throw e;}},close:()=>raw.close()};
          storage=createLocalMediaStorage(join(target,'media'));
        }
        close=()=>{db.close();storage.close?.();};
        let result;
        if(command==='apply')result=await applyLegacyOptimization({plan,planDir,db,storage,apply:true,budget:config?.uploadBudget});
        else if(command==='cleanup-local')result=await cleanupLegacyLocal({plan,db,storage});
        else if(command==='rollback')result=await rollbackLegacyOptimization({plan,db,storage});
        else {
          result=await reconcileLegacyOptimization({plan,db,storage});
          if(command==='cleanup-plan') {
            if(!result.verified)throw Error('Complete reconciliation required.');
            await writeFile(join(planDir,'cleanup-candidates.json'),JSON.stringify({operation:plan.id,destinationFingerprint:fingerprint,automaticDeletion:false,
              candidates:plan.entries.map(e=>e.input)},null,2),{flag:'wx',mode:0o600});
          }
        }
        console.log(JSON.stringify(result,null,2));
      }
    }
  }
} catch(error) {
  // Do not log provider messages, private identifiers, URLs or image content.
  console.error(command==='cleanup-local' ? 'Local cleanup stopped; some working-copy originals may already be removed. Archive untouched. Reconcile before continuing.' : 'Legacy optimization stopped; outcome unconfirmed. Source archive and old objects were not deleted. Check configuration, confirmation, paused writers, plan integrity, budget and reconciliation.');
  process.exitCode=1;
} finally {close?.();}
