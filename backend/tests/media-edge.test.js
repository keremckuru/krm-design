import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createClient } from '@libsql/client';
import { createMediaWorker } from '../../workers/media/worker.js';
import { primaryAuthorizer } from '../../workers/media/authorization.js';
import { openDatabase } from '../src/database.js';
import { publicMediaOrigin,mediaImageUrl,publicMediaThumbnailUrl,mediaThumbnailUrl } from '../../frontend/lib/media.js';
import { benchmarkMedia } from '../../scripts/benchmark-media.js';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

test('pinned Worker config explicitly enables fail-closed redirect support',async()=>{
  const text=await readFile(new URL('../../workers/media/wrangler.example.jsonc',import.meta.url),'utf8');
  const config=JSON.parse(text.replace(/^\s*\/\/.*$/gm,''));
  if(config.compatibility_date<'2026-12-22')assert.ok(config.compatibility_flags?.includes('fetch_redirect_error'));
});

test('authorization fetch preserves SDK POST and rejects redirects without forwarding credentials',async()=>{
  let forwarded=0,posted=false,config;
  const server=createServer(async(req,res)=>{
    if(req.url==='/redirect-target'){forwarded++;res.end('unexpected');return;}
    let body='';for await(const chunk of req)body+=chunk;
    posted=req.method==='POST'&&body==='synthetic-batch'&&req.headers.authorization==='Bearer synthetic';
    res.writeHead(302,{Location:'/redirect-target'});res.end();
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    primaryAuthorizer({TURSO_DATABASE_URL:'https://fixture.turso.io',TURSO_AUTH_TOKEN:'synthetic'},c=>{config=c;return {};});
    await assert.rejects(config.fetch(new Request('http://127.0.0.1:'+server.address().port,{method:'POST',body:'synthetic-batch',headers:{Authorization:'Bearer synthetic'}})));
    assert.equal(posted,true);assert.equal(forwarded,0);
  }finally{await new Promise(resolve=>server.close(resolve));}
});

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bytes = Buffer.from('synthetic immutable WebP payload');
const name = 'abcdef.webp';

test('isolated real-WebP mixed 36-card and 12-item bursts reproduce bounded admission, not a production diagnosis',async()=>{
 const objects=new Map();
 for(const [key,width] of [[name,1800],['abcdef-600.webp',600]])objects.set(key,await sharp({create:{width,height:width,channels:3,background:'#24647a'}}).webp().toBuffer());
 let active=0,peak=0,authorized=0;
 const worker=createMediaWorker({authorizerFactory:()=>async key=>{
  authorized++;peak=Math.max(peak,++active);await new Promise(resolve=>setTimeout(resolve,20));active--;
  const bytes=objects.get(key);return {key,size:bytes.length,sha256:hash(bytes)};
 }});
 const env={ENVIRONMENT_ID:'fixture',CACHE_NAMESPACE:'mixed',MEDIA_BUCKET:{get:async key=>{const bytes=objects.get(key);return {size:bytes.length,httpMetadata:{contentType:'image/webp'},body:new Response(bytes).body};}}};
 for(const count of [36,12]){
  const before=authorized;
  const results=await Promise.all(Array.from({length:count},async(_,i)=>{
   const key=i%3? 'abcdef-600.webp':name;
   const response=await worker.fetch(new Request('https://fixture.invalid/api/media/'+key),env);
   if(response.status===200)assert.deepEqual(Buffer.from(await response.arrayBuffer()),objects.get(key));
   else {assert.equal(response.status,503);assert.equal(response.headers.get('x-media-failure'),'queue_full');}
   return response.status;
  }));
  assert.equal(results.filter(s=>s===200).length,10);assert.equal(authorized-before,10);
 }
 assert.equal(peak,2);
});

test('queue deadline releases waiter without authorizing it',async()=>{
 const f=fixture(),a=await f.call(),b=await f.call();
 const response=await f.call();assert.equal(response.status,503);assert.equal(response.headers.get('x-media-failure'),'queue_timeout');
 assert.equal(f.authorizations,2);await a.body.cancel();await b.body.cancel();
 assert.equal((await f.call(undefined,{method:'HEAD'})).status,200);
});

test('mixed archive/Explore burst is bounded, reports overflow and drains after cancellation',async()=>{
  const f=fixture();
  const first=await f.call(),second=await f.call('/api/media/abcdef-600.webp');
  const queued=Array.from({length:8},(_,i)=>f.call(i%2?'/api/media/abcdef-600.webp':undefined));
  const overflow=await f.call();
  assert.equal(overflow.status,503);assert.equal(overflow.headers.get('x-media-failure'),'queue_full');
  assert.equal(overflow.headers.get('retry-after'),'1');assert.match(overflow.headers.get('cache-control'),/no-store/);
  assert.equal(f.authorizations,2);
  await first.body.cancel();await second.body.cancel();
  for(const pending of queued){const response=await pending;assert.equal(response.status,200);await response.arrayBuffer();}
  assert.equal(f.authorizations,10);
  assert.equal((await f.call(undefined,{method:'HEAD'})).status,200);
});

test('queued abort is removed and authorization errors release their slots',async()=>{
  const f=fixture(),a=await f.call(),b=await f.call();
  const controller=new AbortController(),pending=f.call(undefined,{signal:controller.signal});controller.abort();
  const denied=await pending;assert.equal(denied.headers.get('x-media-failure'),'request_aborted');
  await a.body.cancel();await b.body.cancel();f.failAuth();
  for(let i=0;i<12;i++)assert.equal((await f.call()).headers.get('x-media-failure'),'authorization');
});
function fixture(options={}) {
  const objects=new Map([[name,bytes],['abcdef-600.webp',bytes]]), cached=new Map();
  let published=true, authFailure=false, reads=0, authorizations=0,cacheReads=0;
  const cache={async match(request){cacheReads++;return cached.get(request.url)?.clone();},async put(request,response){cached.set(request.url,new Response(await response.arrayBuffer(),response));}};
  const env={ENVIRONMENT_ID:'staging',CACHE_NAMESPACE:'staging-bucket-v1',INTERNAL_BYTE_CACHE:'1',MEDIA_TIMING:'1',
    MEDIA_BUCKET:{async get(key){reads++;const data=objects.get(key);return data?{size:data.length,httpMetadata:{contentType:'image/webp'},customMetadata:{sha256:hash(data)},body:new Response(data).body}:null;}}};
  const authorizerFactory=()=>async key=>{authorizations++;if(authFailure)throw Error('secret must not be echoed');return published && objects.has(key)?{key,size:bytes.length,sha256:hash(bytes)}:null;};
  const worker=createMediaWorker({authorizerFactory,cacheProvider:()=>cache,...options});
  const request=(path='/api/media/'+name,init={})=>new Request('https://media.staging.invalid'+path,init);
  const call=(path,init,scope=env)=>worker.fetch(request(path,init),scope,{waitUntil:p=>p.catch(()=>{})});
  return {worker,env,call,cache,cached,objects,get reads(){return reads;},get authorizations(){return authorizations;},get cacheReads(){return cacheReads;},unpublish(){published=false;},failAuth(){authFailure=true;}};
}
test('published bytes are authenticated, verified and no-store on miss AND hit',async()=>{
  const f=fixture();for(let i=0;i<2;i++){const response=await f.call();assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(response.headers.get('content-type'),'image/webp');}
  assert.equal(f.authorizations,2);assert.equal(f.reads,1);assert.equal(f.cacheReads,2);
});
test('immediate unpublish denies a previously populated byte cache before any cache lookup',async()=>{
  const f=fixture();await(await f.call()).arrayBuffer();const reads=f.cacheReads;f.unpublish();assert.equal((await f.call()).status,404);assert.equal(f.cacheReads,reads);
});
test('authorization outage never returns cached bytes or secret error details',async()=>{
  const f=fixture();await(await f.call()).arrayBuffer();f.failAuth();const response=await f.call();assert.equal(response.status,503);assert.ok(!(await response.text()).includes('secret'));assert.equal(f.cacheReads,1);
});
for(const path of ['/api/media/abcdef.original','/api/media/abcdef.webp?w=600','/api/media/%2e%2e%2fsecret.webp','/api/media/abcdef.webp/extra','/_private-byte-cache/staging/key','/api/transfers/download','/api/media/x.webp','/api/media/abcdef.webp?'])test('unsupported/private path fails closed: '+path,async()=>{
  const f=fixture();const r=await f.call(path);if(path.endsWith('?')){assert.equal(r.status,200);await r.arrayBuffer();}else {assert.equal(r.status,404);assert.equal(f.reads,0);}
});
test('cache keys isolate environment, namespace, host and immutable checksum',async()=>{
  let current=bytes;
  const f=fixture({authorizerFactory:()=>async key=>({key,size:current.length,sha256:hash(current)})});
  await(await f.call()).arrayBuffer();const other={...f.env,ENVIRONMENT_ID:'production',CACHE_NAMESPACE:'production-bucket-v1'};
  await(await f.call(undefined,undefined,other)).arrayBuffer();assert.equal(f.reads,2);assert.equal(f.cached.size,2);
  const response=await f.worker.fetch(new Request('https://other.staging.invalid/api/media/'+name),f.env,{waitUntil:p=>p.catch(()=>{})});
  await response.arrayBuffer();assert.equal(f.reads,3);
  current=Buffer.alloc(bytes.length,1);f.objects.set(name,current);
  assert.deepEqual(Buffer.from(await(await f.call()).arrayBuffer()),current);
  assert.equal(f.reads,4);assert.equal(f.cached.size,4);
});
test('poisoned internal bytes never reach the response',async()=>{
  const f=fixture();await(await f.call()).arrayBuffer();const key=[...f.cached.keys()][0];
  f.cached.set(key,new Response(Buffer.alloc(bytes.length,0),{headers:{'Content-Length':String(bytes.length)}}));
  const r=await f.call();assert.equal(r.status,503);assert.match(await r.text(),/temporarily unavailable/);
});

test('slow or failed optional cache writes cannot accumulate buffers or bypass authorization',async()=>{
  let writes=0,finish;
  const cache={match:async()=>undefined,put:()=>{writes++;return new Promise((resolve,reject)=>{finish=()=>reject(Error('Unavailable cache'));});}};
  const f=fixture({cacheProvider:()=>cache});
  for(let i=0;i<4;i++)assert.deepEqual(Buffer.from(await(await f.call()).arrayBuffer()),bytes);
  assert.equal(writes,1);assert.equal(f.authorizations,4);assert.equal(f.reads,4);
  finish();await new Promise(resolve=>setTimeout(resolve,0));
  await(await f.call()).arrayBuffer();assert.equal(writes,2);
  f.unpublish();assert.equal((await f.call()).status,404);assert.equal(f.reads,5);
  finish();await new Promise(resolve=>setTimeout(resolve,0));
});
test('missing object and wrong R2 metadata fail closed',async()=>{
  const f=fixture({authorizerFactory:()=>async key=>({key,size:bytes.length,sha256:hash(bytes)})});f.objects.clear();assert.equal((await f.call()).status,404);
  f.env.MEDIA_BUCKET.get=async()=>({size:bytes.length,httpMetadata:{contentType:'image/png'},body:new Response(bytes).body});assert.equal((await f.call()).status,503);
});
test('interrupted R2 read does not emit partial/unverified image bytes',async()=>{
  const f=fixture();f.env.MEDIA_BUCKET.get=async()=>({size:bytes.length,httpMetadata:{contentType:'image/webp'},body:new ReadableStream({start(controller){controller.enqueue(bytes.subarray(0,3));controller.error(Error('interrupted'));}})});
  const r=await f.call();assert.equal(r.status,503);assert.ok(!(await r.text()).includes('synthetic immutable'));
});
test('client cancellation releases the bounded response slot',async()=>{
  const f=fixture();const first=await f.call(),second=await f.call();
  const queued=f.call();await first.body.cancel();const recovered=await queued;
  assert.equal(recovered.status,200);await second.body.cancel();await recovered.body.cancel();
  const controller=new AbortController();controller.abort();assert.equal((await f.call(undefined,{signal:controller.signal})).status,503);
  // Consume/cancel all responses so a test cannot hide isolate buffer retention.
});
test('conditional and range headers cannot bypass authorization or poison cache keys',async()=>{
  const f=fixture();const r=await f.call(undefined,{headers:{range:'bytes=0-1','if-none-match':'anything'}});assert.equal(r.status,200);assert.equal((await r.arrayBuffer()).byteLength,bytes.length);f.unpublish();assert.equal((await f.call(undefined,{headers:{'if-none-match':'anything'}})).status,404);
});
test('real libSQL driver: primary write batches deny draft/delete and enforce environment marker',async()=>{
  const raw=openDatabase(':memory:'),client=createClient({url:':memory:'});
  try {
    const schema=raw.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC").all();await client.batch(schema.map(row=>({sql:row.sql})),'write');
    await client.batch([
      {sql:"INSERT INTO meta VALUES('mediaEnvironment','staging')"},
      {sql:'INSERT INTO projects(slug,data,published,position,updated) VALUES(?,?,?,?,?)',args:['synthetic','{}',0,0,'fixture']},
      {sql:'INSERT INTO media VALUES(?,?)',args:[name,'fixture']},
      {sql:'INSERT INTO project_media VALUES(?,?)',args:['synthetic',name]},
      {sql:'INSERT INTO storage_objects VALUES(?,?,?,?)',args:[name,bytes.length,hash(bytes),'full']},
    ],'write');
    let mode;
    const env={TURSO_DATABASE_URL:'https://fixture.turso.io',TURSO_AUTH_TOKEN:'synthetic',ENVIRONMENT_ID:'staging'};
    const authorize=primaryAuthorizer(env,()=>({batch:(statements,m)=>{mode=m;return client.batch(statements,m);}}));
    assert.equal(await authorize(name),null);await client.execute('UPDATE projects SET published=1');assert.equal((await authorize(name)).sha256,hash(bytes));assert.equal(mode,'write');
    assert.equal(await authorize('abcdef-600.webp'),null); // No thumbnail ledger row: never guess a variant.
    const edge=fixture({authorizerFactory:()=>authorize});await(await edge.call()).arrayBuffer();
    assert.equal(edge.cached.size,1);
    await client.execute('UPDATE projects SET deleted=1');assert.equal(await authorize(name),null);
    assert.equal((await edge.call()).status,404);assert.equal(edge.cacheReads,1); // Cached bytes do not survive deletion authorization.
    await client.execute("UPDATE meta SET value='production'");await assert.rejects(authorize(name),/environment/);
  }finally{raw.close();client.close();}
});
test('frontend feature rollback, responsive variants and private admin preview stay separate',()=>{
  const previous={flag:process.env.NEXT_PUBLIC_MEDIA_DELIVERY,origin:process.env.NEXT_PUBLIC_MEDIA_WORKER_ORIGIN};
  try {
    process.env.NEXT_PUBLIC_MEDIA_DELIVERY='worker';process.env.NEXT_PUBLIC_MEDIA_WORKER_ORIGIN='https://edge.staging.invalid';
    assert.equal(mediaImageUrl('/api/media/'+name,1800),'https://edge.staging.invalid/api/media/'+name);
    assert.equal(publicMediaThumbnailUrl('/api/media/'+name),'https://edge.staging.invalid/api/media/abcdef-600.webp');
    assert.equal(mediaThumbnailUrl('/api/media/'+name),'/api/media/abcdef-600.webp');
    process.env.NEXT_PUBLIC_MEDIA_DELIVERY='proxy';assert.equal(mediaImageUrl('/api/media/'+name,600),'/api/media/abcdef-600.webp');
    process.env.NEXT_PUBLIC_MEDIA_DELIVERY='worker';process.env.NEXT_PUBLIC_MEDIA_WORKER_ORIGIN='https://user:secret@example.invalid';assert.equal(publicMediaOrigin(),'');
  }finally {for(const [key,value]of [['NEXT_PUBLIC_MEDIA_DELIVERY',previous.flag],['NEXT_PUBLIC_MEDIA_WORKER_ORIGIN',previous.origin]]){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});
test('benchmark rejects accidental remote access and unsafe labels before any requests',async()=>{
  await assert.rejects(benchmarkMedia([{label:'remote',url:'https://example.invalid/image'}]),/authorization/);
  await assert.rejects(benchmarkMedia([{label:'secret/path',url:'http://127.0.0.1/'}]));
});
test('cancel during pending R2 acquisition fails closed and cancels a late body',async()=>{
  const f=fixture();let finish,cancelled=false;
  f.env.MEDIA_BUCKET.get=()=>new Promise(resolve=>finish=resolve);
  const controller=new AbortController(),pending=f.call(undefined,{signal:controller.signal});
  await new Promise(resolve=>setTimeout(resolve,5));controller.abort();assert.equal((await pending).status,503);
  finish({body:new ReadableStream({cancel(){cancelled=true;}})});await new Promise(resolve=>setTimeout(resolve,0));assert.equal(cancelled,true);
});
test('ledger absence/oversize and wrong immutable identity are denied before storage',async()=>{
  for(const descriptor of [{key:name,size:7*1024*1024,sha256:hash(bytes)},{key:'bad.webp',size:bytes.length,sha256:hash(bytes)},{key:name,size:bytes.length,sha256:'missing'}]) {
    const f=fixture({authorizerFactory:()=>async()=>descriptor});assert.equal((await f.call()).status,503);assert.equal(f.reads,0);
  }
});
test('HEAD reauthorizes and returns no body; POST/private names never touch authorization',async()=>{
  const f=fixture();const head=await f.call(undefined,{method:'HEAD'});assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
  const n=f.authorizations;assert.equal((await f.call(undefined,{method:'POST'})).status,404);assert.equal(f.authorizations,n);
});
test('benchmark records safe stage timings and rejects fast non-image responses',async()=>{
  const server=createServer((req,res)=>{res.writeHead(200,{'Content-Type':req.url==='/bad'?'text/html':'image/webp','Server-Timing':'auth;dur=1.25, privateid;desc="secret"'});res.end('fixture');});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const base='http://127.0.0.1:'+server.address().port;
    const [good,bad]=await benchmarkMedia([{label:'synthetic',url:base,expectedBytes:7},{label:'wrong-content',url:base+'/bad'}],{samples:3,concurrency:2,warmup:0});
    assert.equal(good.success,3);assert.equal(bad.success,0);assert.equal(good.serverTimingMs.auth.median,1.25);assert.ok(good.totalMs.p95>=good.totalMs.median);assert.ok(!JSON.stringify(good).includes('secret'));
  }finally{await new Promise(resolve=>server.close(resolve));}
});
test('backend timing exposes only fixed numeric stage names after authorization',async()=>{
  const raw=openDatabase(':memory:');
  try {
    raw.prepare("INSERT INTO media VALUES('abcdef.webp','fixture')").run();
    raw.prepare("INSERT INTO project_media VALUES('fenerbahce-adidas','abcdef.webp')").run();
    const app=createApp({db:raw,config:{mediaTiming:true},storage:{read:async()=>({bytes,timings:{receive:2.4,integrity:1.2}})}});
    const response=await app(new Request('http://localhost:3000/api/media/abcdef.webp'));
    assert.equal(response.status,200);const header=response.headers.get('server-timing');
    assert.match(header,/auth;dur=[0-9.]+/);assert.match(header,/r2integrity;dur=1.20/);assert.ok(!header.includes('abcdef'));
    await response.arrayBuffer();
  }finally{raw.close();}
});
