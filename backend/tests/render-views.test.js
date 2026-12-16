import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createClient} from '@libsql/client';
import {openDatabase} from '../src/database.js';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
import {projectImageSources} from '../src/project-content.js';
import {calculateArchiveStatistics} from '../src/archive-statistics.js';
import {renderViewEntries,setRenderSide,renderDimensionsMismatch,renderSideLabels} from '../../frontend/lib/render-views.js';
import {locales,explicitCopyFor} from '../../frontend/lib/translations.js';
import {recoveryStore,restoreRecovery} from '../../frontend/lib/draft-recovery.js';

const front='/api/media/11111111-1111-4111-8111-111111111111.webp',back='/api/media/22222222-2222-4222-8222-222222222222.webp';
const key=src=>src.split('/').pop();
test('render sides are explicit, safe and independent from gallery order; size mismatch never stretches or invents dimensions',()=>{
 const p={images:['/images/cover.webp'],contentBlocks:[{images:[{src:'/images/detail.webp'}]}],renderViews:{front,back},imageDimensions:{[front]:{width:1440,height:1800},[back]:{width:1440,height:1800}}};
 assert.deepEqual(renderViewEntries(p),[{side:'front',src:front},{side:'back',src:back}]);
 assert.deepEqual(projectImageSources(p),['/images/cover.webp','/images/detail.webp',front,back]);
 assert.deepEqual(renderViewEntries({images:[front,back]}),[]);
 assert.deepEqual(renderViewEntries({renderViews:{front:'https://example.invalid/a.webp',back:'/api/media/abc.original',other:front}}),[]);
 assert.deepEqual(setRenderSide(p.renderViews,'front',back),{front:back,back});
 assert.deepEqual(setRenderSide(p.renderViews,'front',null),{back});
 assert.equal(setRenderSide({back},'back',null),null);
 assert.equal(renderDimensionsMismatch(p),false);
 assert.equal(renderDimensionsMismatch({...p,imageDimensions:{[front]:{width:1440,height:1800},[back]:{width:1200,height:1800}}}),true);
 assert.equal(renderDimensionsMismatch({...p,imageDimensions:{}}),false);
 for(const [locale] of locales)for(const label of ['Render view',...Object.values(renderSideLabels)])assert(explicitCopyFor(label,locale),locale+' '+label);
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const recovery=recoveryStore(storage,'owner');recovery.write('p',{...p,slug:'p',revision:2});assert.deepEqual(restoreRecovery({},recovery.read('p')).renderViews,p.renderViews);
 recovery.write('p',{...p,renderViews:null,revision:2});assert.equal(restoreRecovery(p,recovery.read('p')).renderViews,null);
});
test('render-only storage is counted in other content, never as additional gallery images or designs; history and shared roles deduplicate',()=>{
 const data={slug:'p',images:[front],renderViews:{front,back},designCount:1};
 const objects=[front,back].flatMap(src=>[key(src),key(src).replace('.webp','-600.webp'),key(src).replace('.webp','.original')].map(key=>({key,size:100,variant:'full'})));
 const stats=calculateArchiveStatistics({rows:[{slug:'p',data:JSON.stringify(data),published:1,deleted:0}],media:[{key:key(front)},{key:key(back)}],objects,revisions:[],meta:[]});
 assert.equal(stats.archive.uniqueImages,2);assert.equal(stats.archive.designCounts.confirmed,1);
 assert.equal(stats.projects[0].galleryImages,1);assert.equal(stats.projects[0].otherImages,2);
 assert.equal(stats.storage.trackedBytes,600);assert.equal(stats.storage.otherContentBytes,600);assert.equal(stats.storage.sharedRoleBytes,300);
});

for(const mode of ['local','libsql-memory'])test(mode+': optional render metadata, revision guards, rollback, old clients, export, duplication and private publication associations',async t=>{
 const raw=openDatabase(':memory:');let db;
 if(mode==='local')db=localDatabase(raw);else{
  const client=createClient({url:':memory:'});
  const ddl=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(({sql})=>({sql}));
  for(const table of ['projects','settings','meta','project_identifiers'])for(const row of raw.prepare('SELECT * FROM '+table).all())ddl.push({sql:'INSERT INTO '+table+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')',args:Object.values(row)});
  raw.close();await client.batch(ddl,'write');db=remoteDatabase(client);
 }
 t.after(()=>db.close());
 const token='a'.repeat(64),origin='http://localhost:3000';
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'qa@example.invalid',Date.now()+60000);
 for(const src of [front,back])await db.prepare('INSERT INTO media VALUES(?,?)').run(key(src),'2026-12-16');
 const app=createApp({db,origin,mediaDir:process.cwd()});
 async function call(path,method='GET',body,expected=200,owner=true){
  const res=await app(new Request(origin+'/api/'+path,{method,headers:{origin,...(owner?{cookie:'krm-session='+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
  assert.equal(res.status,expected,await res.clone().text());return res.json();
 }
 const src=(await call('projects')).find(p=>p.slug==='sweden-acne');
 const draft=await call('projects','POST',{...src,slug:'render-fixture',revision:undefined,published:false,renderViews:{front,back},imageDimensions:{[front]:{width:1440,height:1800},[back]:{width:1440,height:1800}}});
 assert.deepEqual(draft.images,src.images);assert.deepEqual(draft.renderViews,{front,back});
 const path='projects/'+draft.slug,associations=()=>db.prepare('SELECT key FROM project_media WHERE slug=? ORDER BY key').all(draft.slug);
 assert.deepEqual((await associations()).map(r=>r.key),[key(front),key(back)]);
 assert(!(await call('catalog','GET',undefined,200,false)).some(p=>p.slug===draft.slug));
 await call(path,'PATCH',{revision:draft.revision,renderViews:null},401,false);
 for(const renderViews of [{front:'https://example.invalid/a.webp'},{front:'/api/media/private.original'},{back:'/images/../a.webp'},{front:'/api/media/abc.webp?w=600'},{side:front},{front:null},[front]])await call(path,'PATCH',{revision:draft.revision,renderViews},400);
 const historyBefore=await db.prepare('SELECT COUNT(*) AS n FROM revisions WHERE slug=?').get(draft.slug);
 await call(path,'PATCH',{revision:draft.revision,renderViews:{front,back:'/api/media/33333333-3333-4333-8333-333333333333.webp'}},400);
 assert.deepEqual(await db.prepare('SELECT COUNT(*) AS n FROM revisions WHERE slug=?').get(draft.slug),historyBefore);
 assert.deepEqual((await associations()).map(r=>r.key),[key(front),key(back)]);
 let current=await call(path,'PATCH',{revision:draft.revision,published:true});
 assert.deepEqual((await call('catalog')).find(p=>p.slug===current.slug).renderViews,{front,back});
 await call(path,'PATCH',{revision:draft.revision,renderViews:null},409);
 const {renderViews:omitted,...legacy}=current;
 current=await call('projects','POST',{...legacy,description:'Older client'});
 assert.deepEqual(current.renderViews,{front,back});
 const copy=await call('projects/duplicate','POST',{slug:current.slug,revision:current.revision});assert.deepEqual(copy.renderViews,{front,back});assert.equal(copy.published,false);
 const exported=await call('admin/archive/export');assert.deepEqual(exported.projects.find(p=>p.slug===current.slug).renderViews,{front,back});
 current=await call(path,'PATCH',{revision:current.revision,renderViews:{back}});
 assert.deepEqual(current.renderViews,{back});assert.deepEqual((await associations()).map(r=>r.key),[key(back)]);
 current=await call(path,'PATCH',{revision:current.revision,images:[...current.images,back],renderViews:null});
 assert.equal(current.renderViews,undefined);assert.deepEqual((await associations()).map(r=>r.key),[key(back)]);
 current=await call(path,'PATCH',{revision:current.revision,renderViews:{front}});
 current=await call('projects','POST',{...current,renderViews:{}});
 assert.equal(current.renderViews,undefined);assert.deepEqual((await associations()).map(r=>r.key),[key(back)]);
 assert((await db.prepare('SELECT data FROM revisions WHERE slug=?').all(draft.slug)).some(r=>JSON.parse(r.data).renderViews?.front===front));
});
