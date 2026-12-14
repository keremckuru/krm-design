import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase} from '../src/database.js';
import {createApp} from '../src/app.js';
import {inspectMedia, summarizeDesignCounts} from '../src/admin-archive-tools.js';
import {createProviderUsage, providerConfiguration} from '../src/provider-usage.js';
import {recoveryStore, restoreRecovery} from '../../frontend/lib/draft-recovery.js';
import {projectCoverage} from '../../frontend/lib/translation-coverage.js';
import {createClient} from '@libsql/client';
import {remoteDatabase} from '../src/database-adapter.js';

test('draft recovery isolates accounts and project keys, preserves text and revision, and excludes credentials', () => {
  const entries = new Map();
  const storage = {get length(){return entries.size;}, key:i=>[...entries.keys()][i],
    getItem:k=>entries.get(k), setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
  const one = recoveryStore(storage, 'admin-one'), two = recoveryStore(storage, 'admin-two');
  const description = '  lowercase.\n\n  exact text ';
  one.write('old', {slug:'old',description,images:['b','a'],revision:1,published:true,token:'secret'});
  two.write('', {slug:'new', description:'new project'});
  assert.equal(two.read('old'), null);
  assert.equal(one.read('missing'), null);
  assert.equal(one.read('old').project.token, undefined);
  assert.deepEqual(restoreRecovery({slug:'old',revision:9},one.read('old')),
    {slug:'old',revision:1,description,images:['b','a'],published:true});
  one.discard('old');
  assert.equal(one.read('old'), null);
  one.clear();
  assert.equal(two.read('').project.slug, 'new');
});

test('coverage distinguishes explicit dictionary text, source-only authored fields and archived translations', () => {
  const project = {title:'Project', description:'About', team:'Do not count', brand:'Do not count',
    translations:{tr:{title:'Project'}}, contentBlocks:[{heading:'About', description:'  '}]};
  assert.deepEqual(projectCoverage(project,'en'), {total:3,missing:[],archived:0});
  assert.deepEqual(projectCoverage(project,'tr'), {total:3,missing:['Title','Content 1 heading'],archived:1});
  assert.deepEqual(summarizeDesignCounts([{designCount:0},{designCount:null},{designCount:3},{}]),{confirmed:3,recorded:2,unknown:2});
});

test('media inspection protects historical/shared references and preserves uncertainty', () => {
  const row = (slug,key,options) => ({slug,data:JSON.stringify({images:['/api/media/'+key]}),...options});
  const report = inspectMedia({
    projects:[row('public','aaaa.webp',{published:1}),row('draft','aaaa.webp',{}),row('trash','bbbb.webp',{deleted:1})],
    revisions:[row('old','cccc.webp',{})],
    associations:[{slug:'missing',key:'ffff.webp'}],
    registered:['aaaa.webp','bbbb.webp','cccc.webp','dddd.webp'].map(key=>({key})),
    objects:[{key:'aaaa.webp',size:10},{key:'dddd.webp',size:50},{key:'eeee.webp',size:72}],
    mappings:[],reservations:[{id:'pending',size:17}],
  });
  const flags = key=>report.rows.find(row=>row.key===key).flags;
  assert(flags('aaaa.webp').includes('Shared references'));
  assert(flags('bbbb.webp').includes('Trashed project'));
  assert(flags('cccc.webp').includes('Revision retained'));
  assert(!flags('cccc.webp').includes('Registered, no known reference'));
  assert(flags('dddd.webp').includes('Registered, no known reference'));
  assert(flags('eeee.webp').includes('Ledger only, uncertain'));
  assert(flags('ffff.webp').includes('Uncertain association'));
  assert.equal(report.totals['Shared references'].bytes,10);
});

for (const mode of ['SQLite','libSQL']) test(mode+' metadata export and design count stay authenticated and durable', async t => {
  const raw = openDatabase(':memory:');
  let db=raw;
  if(mode==='libSQL'){
    const client=createClient({url:':memory:'});
    const ddl=raw.prepare('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC').all().map(({sql})=>({sql}));
    for(const table of ['projects','settings','meta','project_identifiers']) for(const row of raw.prepare('SELECT * FROM '+table).all()) {
      const args=Object.values(row);ddl.push({sql:'INSERT INTO '+table+' VALUES('+args.map(()=>'?').join(',')+')',args});
    }
    await client.batch(ddl,'write');raw.close();db=remoteDatabase(client);
  }
  t.after(()=>db.close());
  const secret='q'.repeat(64), session='a'.repeat(64), origin='http://localhost:3100';
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(session).digest('hex'),'qa@example.invalid',Date.now()+60000);
  await db.prepare('INSERT INTO users VALUES(?,?)').run('qa@example.invalid',secret);
  const app=createApp({db,origin,mediaDir:process.cwd()});
  const call=(path,method='GET',body,auth=true)=>app(new Request(origin+'/api/'+path,{method,headers:{origin,'content-type':'application/json',...(auth?{cookie:'krm-session='+session}:{})},...(body?{body:JSON.stringify(body)}:{})}));
  for(const path of ['admin/archive/export','admin/archive/media','admin/provider-usage']) {
    assert.equal((await call(path,'GET',null,false)).status,401);
    assert.equal((await call(path,'POST',{},true)).status,405);
  }
  const projects=await (await call('projects')).json();
  const project=projects[0], description='  lowercase\n\n paragraph ';
  const response=await call('projects','POST',{...project,description,designCount:0});
  assert.equal(response.status,200);
  const saved=await response.json();assert.equal(saved.designCount,0);
  const copy=await (await call('projects/duplicate','POST',{slug:saved.slug,revision:saved.revision})).json();
  assert.equal(copy.designCount,null);assert.equal(copy.published,false);
  assert.equal((await call('projects','POST',{...saved,designCount:-1})).status,400);
  const exportResponse=await call('admin/archive/export');
  assert.equal(exportResponse.status,200);
  assert.match(exportResponse.headers.get('cache-control'),/no-store/);
  assert.match(exportResponse.headers.get('content-disposition'),/^attachment/);
  const body=await exportResponse.text();assert(!body.includes(secret));assert(!body.includes(session));
  const archive=JSON.parse(body);assert.equal(archive.version,1);
  assert.equal(archive.projects.find(row=>row.slug===saved.slug).description,description);
  assert.equal(archive.projects.find(row=>row.slug===copy.slug).archiveId,copy.archiveId);
  assert.equal((await call('admin/archive/media')).status,200);
});

test('provider reports are manually refreshed, redact raw responses, and preserve stale data after rate limits', async () => {
  let now=Date.UTC(2026,11,14), attempts=0, fail=false;
  const api = createProviderUsage({clock:()=>now,config:providerConfiguration({
    TURSO_USAGE_ENABLED:'true', TURSO_USAGE_TOKEN:'synthetic-token-only', TURSO_USAGE_ORGANIZATION:'owner',
    R2_USAGE_ENABLED:'true',
  }),fetcher:async url=>{
    attempts++; assert.match(url,/^https:\/\/api\.turso\.tech\//);
    return fail ? new Response(null,{status:429,headers:{'Retry-After':'180'}}) : Response.json({organization:{
      usage:{rows_read:10},databases:[{total:{rows_read:9,rows_written:3,storage_bytes:4096}}],
      credentials:'must not appear',
    }});
  }});
  assert.equal((await api(false)).turso.status,'unavailable');
  assert.equal(attempts,0);
  const result=await api(true);
  assert.equal(result.r2.status,'unconfigured');
  assert.equal(result.turso.metrics[0].warning.level,'high');
  assert.equal(result.turso.metrics[0].value,9);
  assert(!JSON.stringify(result).includes('must not appear'));
  await api(true);assert.equal(attempts,1);
  now+=300001;fail=true;
  const stale=await api(true);assert.equal(stale.turso.status,'stale');
  assert.equal(stale.turso.metrics[0].value,9);
  now+=120000;await api(true);assert.equal(attempts,2);
});

test('R2 distinguishes sampled storage and operation units, timeout and bounded retry', async () => {
  let attempts=0;
  const config=providerConfiguration({R2_USAGE_ENABLED:'true',R2_USAGE_TOKEN:'synthetic-token-only',
    R2_USAGE_ACCOUNT_ID:'a'.repeat(32),R2_USAGE_BUCKET:'review-bucket',R2_USAGE_STORAGE_TARGET_BYTES:'100'});
  const api=createProviderUsage({config,clock:()=>Date.UTC(2026,11,14),fetcher:async (url,options)=>{
    assert.equal(url,'https://api.cloudflare.com/client/v4/graphql');
    assert.equal(options.redirect,'error');assert(options.signal instanceof AbortSignal);
    if(++attempts===1)return new Response(null,{status:503});
    return Response.json({data:{viewer:{accounts:[{
      storage:[{max:{payloadSize:99,metadataSize:5,objectCount:2},dimensions:{datetime:'2026-12-13T23:00:00Z'}}],
      operations:[{sum:{requests:7}},{sum:{requests:3}}],
    }]}}});
  }});
  const reports=await api(true);
  assert.equal(attempts,2);assert.equal(reports.turso.status,'disabled');
  assert.equal(reports.r2.metrics[0].warning.percent,99);
  assert.equal(reports.r2.metrics[3].value,10);
  assert.equal(reports.r2.metrics[3].warning,undefined);
  const timeout=createProviderUsage({config,fetcher:async()=>{throw new DOMException('private information','TimeoutError');}});
  assert.deepEqual((await timeout(true)).r2,{status:'error',reason:'timed out'});
});
