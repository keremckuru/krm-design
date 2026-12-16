import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createClient} from '@libsql/client';
import {openDatabase} from '../src/database.js';
import {localDatabase,remoteDatabase} from '../src/database-adapter.js';
import {createApp} from '../src/app.js';
import {brandOptions,projectBrandIdentity,matchesBrand,brandIdentityError,normalizeBrandIdentity} from '../../frontend/lib/brand-identity.js';
import {portfolioDefaults,filterPortfolio,readPortfolioState,facetedPortfolioOptions,relatedProjects} from '../../frontend/lib/portfolio-discovery.js';
import {archiveCounts} from '../../frontend/lib/public-archive.js';
import {calculateArchiveStatistics} from '../src/archive-statistics.js';
import {recoveryStore,restoreRecovery} from '../../frontend/lib/draft-recovery.js';

const row=(slug,brand,extra={})=>({slug,title:slug,country:'France',team:slug,kind:'Club',published:true,brand,...extra});
const catalog=[row('solo','adidas'),row('acne','Adidas x Acne Studios'),row('burberry','adidas × Burberry'),row('nike','Nike × Acne Studios'),row('multi','Nike × Jordan × Dior',{brandIdentity:{primary:'Nike',collaborations:['Jordan','Dior']}}),row('draft','Secret',{published:false}),row('trash','Gone',{deleted:true})];
test('brand suggestions are atomic, case-normalized and stable; legacy metadata is never rewritten',()=>{
  const before=JSON.stringify(catalog);
  const publicRows=catalog.filter(p=>p.published&&!p.deleted);
  const options=brandOptions(publicRows);
  assert.deepEqual(new Set(options.map(s=>s.toLowerCase())),new Set(['adidas','acne studios','burberry','nike','jordan','dior']));
  assert.deepEqual([...brandOptions([...publicRows].reverse())].sort(),[...options].sort());
  assert.deepEqual(projectBrandIdentity(catalog[1]),{primary:'Adidas',collaborations:['Acne Studios']});
  assert.deepEqual(projectBrandIdentity({brand:'A/B + Co.'}),{primary:'A/B + Co.',collaborations:[]});
  assert.deepEqual(projectBrandIdentity({brand:'A ×'}),{primary:'A ×',collaborations:[]});
  assert.equal(JSON.stringify(catalog),before);
});
test('atomic filters, legacy full-combination URLs, intersecting facets and hidden brands remain correct',()=>{
  const slugs=brand=>filterPortfolio(catalog,{...portfolioDefaults,brand}).map(p=>p.slug);
  assert.deepEqual(slugs('ADIDAS'),['solo','acne','burberry']);
  assert.deepEqual(slugs('Acne Studios'),['acne','nike']);
  assert.deepEqual(slugs('adidas × Acne Studios'),['acne']);
  assert.deepEqual(slugs('Nike x Jordan x Dior'),['multi']);
  assert.deepEqual(slugs('Acne'),[]);
  assert(!matchesBrand(catalog[1],'Acne Studios × adidas'));
  assert.equal(readPortfolioState({brand:'Secret'},catalog).brand,'');
  assert.equal(readPortfolioState({brand:'Gone'},catalog).brand,'');
  const legacy=readPortfolioState({brand:'adidas × Acne Studios'},catalog);
  assert(legacy.brand);
  assert(facetedPortfolioOptions(catalog,legacy).brand.includes(legacy.brand));
  const state=readPortfolioState({brand:'ADIDAS'},catalog);
  const facets=facetedPortfolioOptions(catalog,{...state,team:'acne'});
  assert.equal(facets.brand.filter(v=>v.toLowerCase()==='adidas').length,1);
  assert(relatedProjects(catalog[1],catalog).some(p=>p.slug==='solo'));
  assert.equal(archiveCounts(catalog).brand,6);
  const stats=calculateArchiveStatistics({rows:catalog.map(p=>({slug:p.slug,data:JSON.stringify(p),published:+p.published,deleted:+!!p.deleted})),media:[],objects:[],revisions:[],meta:[]});
  assert.equal(stats.archive.brands,7); // admin includes drafts, not trash
});
test('brand editor validation and recovery preserve unsaved structure without silently dropping values',()=>{
  assert.equal(brandIdentityError({primary:'',collaborations:['Acne Studios']}),'Enter a primary brand first.');
  assert.equal(brandIdentityError({primary:'adidas',collaborations:[' ADIDAS ']}),'Each brand must be unique.');
  assert.equal(brandIdentityError({primary:'adidas x Acne',collaborations:[]}),'Enter each brand separately.');
  assert(brandIdentityError({primary:'a'.repeat(149),collaborations:['b']}));
  assert.deepEqual(normalizeBrandIdentity({primary:'  Nike  ',collaborations:[' Jordan ','']}),{primary:'Nike',collaborations:['Jordan']});
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const identity={primary:'Nike ',collaborations:[' Jordan','']};
  const store=recoveryStore(storage,'qa');store.write('x',{slug:'x',brand:'Nike × Jordan',brandIdentity:identity,revision:3});
  assert.deepEqual(store.read('x').project.brandIdentity,identity);
  assert.deepEqual(restoreRecovery({slug:'x',brand:'adidas',brandIdentity:{primary:'adidas',collaborations:[]}},{project:{brand:'Nike'},revision:1}),{slug:'x',brand:'Nike',revision:1});
});
for(const mode of ['local','libsql-memory'])test(mode+': brand metadata persists atomically through POST/PATCH, legacy writes, duplication, history and export',async t=>{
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
  const legacy=(await call('projects')).find(p=>p.slug==='sweden-acne');
  let saved=await call('projects','POST',{...legacy,description:'Unrelated edit'});
  assert.equal(saved.brand,legacy.brand);assert.equal(saved.brandIdentity,undefined);
  const path='projects/'+saved.slug,rev=saved.revision;
  const identity={primary:'adidas',collaborations:['Acne Studios','Burberry']};
  await call(path,'PATCH',{revision:rev,brandIdentity:identity},401,false);
  for(const bad of [{primary:'',collaborations:['Acne']},{primary:'Nike',collaborations:['nike']},{primary:'Nike',collaborations:['a','b','c','d','e','f']},{primary:'a'.repeat(149),collaborations:['b']},{primary:'Nike x Jordan',collaborations:[]},{primary:'Nike',collaborations:['']}])await call(path,'PATCH',{revision:rev,brandIdentity:bad},400);
  saved=await call(path,'PATCH',{revision:rev,brandIdentity:identity});
  assert.deepEqual(saved.brandIdentity,identity);assert.equal(saved.brand,'adidas × Acne Studios × Burberry');
  assert.equal(saved.slug,legacy.slug);assert.equal(saved.title,legacy.title);assert.deepEqual(saved.images,legacy.images);assert.equal(saved.order,legacy.order);
  await call(path,'PATCH',{revision:rev,brandIdentity:null},409);
  const {brandIdentity:ignored,...oldClient}=saved;
  saved=await call('projects','POST',{...oldClient,description:'Legacy client edit'});
  assert.deepEqual(saved.brandIdentity,identity);
  saved=await call(path,'PATCH',{revision:saved.revision,title:saved.title});
  assert.deepEqual(saved.brandIdentity,identity);
  const copy=await call('projects/duplicate','POST',{slug:saved.slug,revision:saved.revision});
  assert.deepEqual(copy.brandIdentity,identity);assert.equal(copy.published,false);
  const exported=await call('admin/archive/export');
  assert.deepEqual(exported.projects.find(p=>p.slug===saved.slug).brandIdentity,identity);
  assert.deepEqual((await call('catalog')).find(p=>p.slug===saved.slug).brandIdentity,identity);
  assert(!(await call('catalog')).some(p=>p.slug===copy.slug));
  const oldRevision=await db.prepare('SELECT data FROM revisions WHERE slug=? ORDER BY id').all(saved.slug);
  assert(oldRevision.some(r=>JSON.parse(r.data).brand===legacy.brand&&!JSON.parse(r.data).brandIdentity));
  assert(oldRevision.some(r=>JSON.parse(r.data).brandIdentity?.primary==='adidas'));
  saved=await call(path,'PATCH',{revision:saved.revision,brand:'Nike x Jordan'});
  assert.equal(saved.brandIdentity,undefined);assert.equal(saved.brand,'Nike x Jordan');
  saved=await call('projects','POST',{...saved,brandIdentity:{primary:'Nike',collaborations:['Jordan']}});
  assert.equal(saved.brand,'Nike × Jordan');
  saved=await call(path,'PATCH',{revision:saved.revision,brandIdentity:null});
  assert.equal(saved.brandIdentity,undefined);assert.equal(saved.brand,'Nike × Jordan');
});
