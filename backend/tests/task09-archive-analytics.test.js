import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase} from '../src/database.js';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createClient} from '@libsql/client';
import {createApp} from '../src/app.js';
import {archiveCounts} from '../../frontend/lib/public-archive.js';
import {task09Copy,task09Locales} from '../../frontend/lib/task09-copy.js';
import {translate} from '../../frontend/lib/translations.js';
import {createVisitorAnalytics} from '../src/visitor-analytics.js';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {importDatabase} from '../src/migration.js';

test('archive metrics exclude drafts/trash and do not count gallery/content images as designs',()=>{
 assert.deepEqual(archiveCounts([{published:true,country:'France',team:'A',brand:'Nike',images:['a','b']},{published:true,country:'France',team:'B',brand:'Nike'},{published:false,country:'Private'},{published:true,deleted:true,country:'Trash'}]),{projects:2,country:1,team:2,brand:1});
});
test('new public labels and existing concept disclosure cover every supported locale',()=>{
 for(const [key,values] of Object.entries(task09Copy)){assert.equal(values.length,14,key);for(const locale of task09Locales)assert.equal(translate(key,locale),values[task09Locales.indexOf(locale)],`${key}/${locale}`);}
});
test('analytics batches writes, caps ingestion, and expires only analytics aggregates',async t=>{
 const db=localDatabase(openDatabase(':memory:'));let clock=Date.UTC(2026,11,14,12);
 const analytics=createVisitorAnalytics({db,enabled:true,now:()=>clock,auth:{getUser:async()=>null},json:Response.json,parseBody:r=>r.json()});
 t.after(()=>{analytics.close();db.close();});
 await db.prepare('INSERT INTO analytics_days VALUES(?,?)').run('2026-01-01','{}');
 const projectCount=(await db.prepare('SELECT count(*) AS n FROM projects').get()).n;
 for(let i=0;i<501;i++){
  const response=await analytics.collect(new Request('http://localhost/api/analytics/view',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:'/',device:'desktop',source:'direct'})}));
  assert.equal((await response.json()).accepted,i<500);
 }
 assert.equal((await db.prepare('SELECT count(*) AS n FROM analytics_days').get()).n,1,'no event-level database writes');
 await analytics.flush();const rows=await db.prepare('SELECT * FROM analytics_days').all();assert.equal(rows.length,1);assert.equal(JSON.parse(rows[0].data)['/|desktop|direct'],500);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM projects').get()).n,projectCount);
 clock+=60000;assert.equal((await (await analytics.collect(new Request('http://localhost/api/analytics/view',{method:'POST',body:JSON.stringify({path:'/',device:'desktop',source:'direct'})}))).json()).accepted,true);
});
test('existing database import preserves assigned identifiers and reserved tombstones',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'krm-task09-')),file=join(directory,'portfolio.sqlite');
 const source=openDatabase(file);source.prepare("UPDATE project_identifiers SET id=900 WHERE slug='fenerbahce-adidas'").run();source.prepare('INSERT INTO project_identifiers VALUES(?,?)').run(991,'reserved-removed-project');source.close();
 const target=new DatabaseSync(':memory:');target.exec('PRAGMA foreign_keys=ON');const destination=localDatabase(target);
 t.after(()=>{destination.close();rmSync(directory,{recursive:true,force:true});});
 await importDatabase(file,destination);
 assert.equal((await destination.prepare("SELECT id FROM project_identifiers WHERE slug='fenerbahce-adidas'").get()).id,900);
 assert.equal((await destination.prepare("SELECT id FROM project_identifiers WHERE slug='reserved-removed-project'").get()).id,991);
});
for(const mode of ['sqlite','libsql'])test(`${mode}: private bounded analytics and stable nonchronological archive identifiers`,async t=>{
 let raw=openDatabase(':memory:'),db=localDatabase(raw);
 if(mode==='libsql'){
  const client=createClient({url:':memory:'});
  const statements=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(r=>({sql:r.sql}));
  for(const table of ['projects','settings','meta','project_identifiers'])for(const row of raw.prepare('SELECT * FROM '+table).all())statements.push({sql:'INSERT INTO '+table+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')',args:Object.values(row)});
  await client.batch(statements,'write');raw.close();db=remoteDatabase(client);
 }
 const token='c'.repeat(64),origin='http://localhost:3000';
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'qa@example.invalid',Date.now()+60000);
 const app=createApp({db,origin,mediaDir:process.cwd(),config:{analyticsEnabled:true}});
 t.after(()=>{app.analytics.close();db.close();});
 const call=async(path,method='GET',body,owner=false,headers={})=>app(new Request(origin+'/api/'+path,{method,headers:{origin,'Content-Type':'application/json',...(owner?{cookie:'krm-session='+token}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})}));
 assert.equal((await call('admin/analytics')).status,401);
 let list=await (await call('projects','GET',null,true)).json();assert.equal(new Set(list.map(p=>p.archiveId)).size,list.length);assert(list.every(p=>/^KRM—\d+$/.test(p.archiveId)));
 const original=list[0];let copy=await (await call('projects/duplicate','POST',{slug:original.slug,revision:original.revision},true)).json();assert.notEqual(copy.archiveId,original.archiveId);
 await call('projects','DELETE',{slug:copy.slug,revision:copy.revision},true);
 copy=await (await call('projects/restore','POST',{slug:copy.slug,revision:copy.revision+1},true)).json();assert(copy.archiveId);assert.notEqual(copy.archiveId,original.archiveId);
 const event={path:'/projects/'+original.slug,device:'mobile',source:'linkedin'};
 for(const invalid of [{...event,path:'/admin'},{...event,path:'/projects/'+copy.slug},{...event,path:event.path+'?secret=yes'}])assert.equal((await (await call('analytics/view','POST',invalid)).json()).accepted,false);
 assert.equal((await call('analytics/view','POST',{...event,ip:'127.0.0.1'})).status,400);
 assert.equal((await call('analytics/view','POST',event,false,{origin:'https://evil.invalid'})).status,403);
 assert.equal((await (await call('analytics/view','POST',event,true)).json()).accepted,false);
 assert.equal((await (await call('analytics/view','POST',event,false,{dnt:'1'})).json()).accepted,false);
 assert.equal((await (await call('analytics/view','POST',event,false,{'sec-gpc':'1'})).json()).accepted,false);
 assert.equal((await (await call('analytics/view','POST',event)).json()).accepted,true);
 const report=await (await call('admin/analytics','GET',null,true)).json();assert.equal(report.views,1);assert.equal(report.projectViews,1);assert.equal(report.sources.linkedin,1);assert.equal(report.visitors,null);assert.equal(report.countries,null);assert.equal(report.projects[0].slug,original.slug);
 const geoKey='ef'.repeat(32);
 const geoApp=createApp({db,origin,mediaDir:process.cwd(),config:{analyticsEnabled:true,analyticsGeoSecret:geoKey}});
 t.after(()=>geoApp.analytics.close());
 const geoCall=(path,method='GET',body,owner=false,headers={})=>geoApp(new Request(origin+'/api/'+path,{method,headers:{origin,'Content-Type':'application/json',...(owner?{cookie:'krm-session='+token}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})}));
 const proof={'x-krm-analytics-key':geoKey,'x-krm-analytics-country':'TR'};
 assert.equal((await geoCall('admin/analytics')).status,401);
 assert.equal((await (await geoCall('analytics/view','POST',event,false,{...proof,'sec-gpc':'1'})).json()).accepted,false);
 assert.equal((await (await geoCall('analytics/view','POST',event,false,proof)).json()).accepted,true);
 assert.equal((await (await geoCall('analytics/view','POST',event,false,{'x-krm-analytics-key':'wrong','x-krm-analytics-country':'DE'})).json()).accepted,true);
 const geoReport=await (await geoCall('admin/analytics','GET',null,true)).json();
 assert.equal(geoReport.views,3);assert.equal(geoReport.projectViews,3);
 assert.deepEqual(geoReport.countries,{configured:true,known:1,unknown:2,values:{TR:1}});
 assert(!JSON.stringify(await db.prepare('SELECT * FROM analytics_days').all()).includes(geoKey));
 assert.equal((await db.prepare('SELECT * FROM analytics_days').all()).length,1);
 assert(!JSON.stringify(await db.prepare('SELECT * FROM analytics_days').all()).includes('secret'));
 await db.prepare('UPDATE projects SET published=0 WHERE slug=?').run(original.slug);
 assert.equal((await (await call('admin/analytics','GET',null,true)).json()).views,0);
 const off=createApp({db,origin,mediaDir:process.cwd()});t.after(()=>off.analytics.close());
 assert.equal((await (await off(new Request(origin+'/api/admin/analytics',{headers:{cookie:'krm-session='+token}}))).json()).enabled,false);
});
