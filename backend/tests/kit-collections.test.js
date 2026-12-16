import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {createClient} from '@libsql/client';
import {openDatabase} from '../src/database.js';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
import {kitCollectionError,kitCollectionOptions,kitRoles,kitRoleLabels,publicKitCollection} from '../../frontend/lib/kit-collections.js';
import {locales,explicitCopyFor} from '../../frontend/lib/translations.js';
import {recoveryStore,restoreRecovery} from '../../frontend/lib/draft-recovery.js';

const id='f2771d77-9a8e-4b7f-aafe-18cc15a86eae';
const group=(role='home',extra={})=>({id,title:'2026 collection',role,...extra});
const row=(slug,role,extra={})=>({slug,title:slug,team:'Ajax',country:'Netherlands',published:true,kitCollection:group(role),...extra});

test('collections require intentional stable membership, exclude unpublished/deleted/invalid members and sort kit roles independently of portfolio order',()=>{
 const home=row('home','home'),away=row('away','away'),third=row('third','third'),duplicateTitle=row('different','away',{kitCollection:group('away',{id:randomUUID()})});
 const mismatched=row('mismatched','away',{kitCollection:group('away',{title:'Wrong name'})});
 const invalid=row('invalid','unknown'),draft=row('secret','fourth',{published:false}),trash=row('gone','goalkeeper',{deleted:true});
 const standalone={...row('standalone','home'),kitCollection:undefined};
 const catalog=[third,draft,duplicateTitle,home,trash,away,away,invalid,mismatched,standalone];
 const before=JSON.stringify(catalog);
 const result=publicKitCollection(home,catalog);
 assert.equal(result.title,'2026 collection');
 assert.deepEqual(result.members.map(p=>p.slug),['home','away','third']);
 assert.deepEqual(publicKitCollection(home,[...catalog].reverse()).members.map(p=>p.slug),['home','away','third']);
 for(const p of [draft,trash,invalid,standalone,duplicateTitle,mismatched])assert.equal(publicKitCollection(p,catalog),null);
 assert.equal(publicKitCollection(home,[home,draft,trash]),null);
 assert.equal(publicKitCollection(home,[away,third]),null);
 assert.equal(JSON.stringify(catalog),before);
});

test('admin choices include saved drafts, exclude trash and prioritize the current team without merging names or creating membership',()=>{
 const home=row('home','home'),draft=row('private','away',{published:false});
 const sameNameOther=row('other','home',{team:'Milan',kitCollection:group('home',{id:randomUUID()})});
 const differentCountry=row('elsewhere','home',{country:'France',kitCollection:group('home',{id:randomUUID()})});
 const trash=row('trash','third',{deleted:true,kitCollection:group('third',{id:randomUUID()})});
 const options=kitCollectionOptions([sameNameOther,home,draft,trash,differentCountry],home);
 assert.equal(options.length,3);assert.equal(options[0].id,id);assert.deepEqual(options[0].members.map(p=>p.slug),['home','private']);
 assert.equal(options.filter(g=>g.title===home.kitCollection.title).length,3);
});

test('kit validation, all public role translations, and unsaved draft recovery preserve explicit membership including removal',()=>{
 for(const bad of [{...group(),id:'name'},{...group(),role:'unknown'},{...group(),title:'  '},{...group(),title:'x'.repeat(121)},{...group(),extra:'unexpected'},[]])assert(kitCollectionError(bad));
 assert.equal(kitCollectionError(group()),'');assert.equal(kitCollectionError(null),'');
 for(const [locale] of locales)for(const key of ['Kit collection','Current project',...kitRoles.map(role=>kitRoleLabels[role])]){
   assert(explicitCopyFor(key,locale),locale+' '+key);
 }
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const recovery=recoveryStore(storage,'qa'),original=row('home','home');
 for(const value of [group('third'),{...group(),title:'',role:''},null]){
   recovery.write('home',{...original,kitCollection:value,revision:2});
   assert.deepEqual(restoreRecovery(original,recovery.read('home')).kitCollection,value);
 }
});

for(const mode of ['local','libsql-memory'])test(mode+': explicit kit membership is revision guarded, compatible with older clients, private, exportable and preserved on restore but not duplication',async t=>{
 const raw=openDatabase(':memory:');let db;
 if(mode==='local')db=localDatabase(raw);
 else{
   const client=createClient({url:':memory:'});
   const ddl=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(({sql})=>({sql}));
   for(const table of ['projects','settings','meta','project_identifiers'])for(const row of raw.prepare('SELECT * FROM '+table).all())ddl.push({sql:'INSERT INTO '+table+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')',args:Object.values(row)});
   raw.close();await client.batch(ddl,'write');db=remoteDatabase(client);
 }
 t.after(()=>db.close());
 const token='a'.repeat(64),origin='http://localhost:3000';
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'qa@example.invalid',Date.now()+60000);
 const app=createApp({db,origin,mediaDir:process.cwd()});
 async function call(path,method='GET',body,expected=200,owner=true){
   const res=await app(new Request(origin+'/api/'+path,{method,headers:{origin,...(owner?{cookie:'krm-session='+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
   assert.equal(res.status,expected,await res.clone().text());return res.json();
 }
 const source=(await call('projects')).find(p=>p.slug==='sweden-acne');
 const path='projects/'+source.slug;
 assert.equal(source.kitCollection,undefined);
 await call(path,'PATCH',{revision:source.revision,kitCollection:group()},401,false);
 for(const kitCollection of [{...group(),id:'wrong'},{...group(),role:'wrong'},{...group(),title:' '},{...group(),title:'x'.repeat(121)},{...group(),extra:true}])await call(path,'PATCH',{revision:source.revision,kitCollection},400);
 let saved=await call(path,'PATCH',{revision:source.revision,kitCollection:group('home',{title:' 2026 collection '})});
 assert.deepEqual(saved.kitCollection,group());assert.deepEqual(saved.images,source.images);assert.equal(saved.order,source.order);
 assert.equal(publicKitCollection(saved,await call('catalog')),null);
 await call(path,'PATCH',{revision:source.revision,kitCollection:null},409);
 const {kitCollection:omitted,...legacy}=saved;
 saved=await call('projects','POST',{...legacy,description:'Old client'});
 assert.deepEqual(saved.kitCollection,group());
 const copy=await call('projects/duplicate','POST',{slug:saved.slug,revision:saved.revision});
 assert.equal(copy.kitCollection,undefined);assert.equal(copy.published,false);
 const copyPath='projects/'+copy.slug;
 await call(copyPath,'PATCH',{revision:copy.revision,kitCollection:group('away',{title:'Different'})},409);
 let away=await call('projects','POST',{...copy,kitCollection:group('away')});
 assert.equal(publicKitCollection(saved,await call('catalog')),null);
 const publicCatalog=await call('catalog','GET',undefined,200,false);
 assert(!publicCatalog.some(p=>p.slug===away.slug));
 away=await call(copyPath,'PATCH',{revision:away.revision,published:true});
 assert.deepEqual(publicKitCollection(saved,await call('catalog')).members.map(p=>p.slug),[saved.slug,away.slug]);
 await call(path,'PATCH',{revision:saved.revision,kitCollection:group('home',{title:'Rename just one member'})},409);
 const exported=await call('admin/archive/export');assert.deepEqual(exported.projects.find(p=>p.slug===away.slug).kitCollection,group('away'));
 await call('projects','DELETE',{slug:away.slug,revision:away.revision});
 assert.equal(publicKitCollection(saved,await call('catalog')),null);
 const deleted=(await call('projects?trash=1')).find(p=>p.slug===away.slug);
 const restored=await call('projects/restore','POST',{slug:away.slug,revision:deleted.revision});
 assert.equal(restored.published,false);assert.deepEqual(restored.kitCollection,group('away'));
 away=await call(copyPath,'PATCH',{revision:restored.revision,kitCollection:null});
 assert.equal(away.kitCollection,undefined);
 saved=await call('projects','POST',{...saved,kitCollection:null});
 assert.equal(saved.kitCollection,undefined);
 const history=await db.prepare('SELECT data FROM revisions WHERE slug=? ORDER BY id').all(saved.slug);
 assert(history.some(r=>JSON.parse(r.data).kitCollection?.id===id));
 assert(history.some(r=>!JSON.parse(r.data).kitCollection));
});
