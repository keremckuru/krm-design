// Synthetic loopback-only comparison. Injected delays are explicit, not measured
// provider latency. No environment file, real artwork or cloud client is loaded.
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { randomBytes,createHash } from 'node:crypto';
import { writeFile,mkdir } from 'node:fs/promises';
import { openDatabase } from '../backend/src/database.js';
import { localDatabase } from '../backend/src/database-adapter.js';
import { createApp } from '../backend/src/app.js';
import { primaryAuthorizer } from '../workers/media/authorization.js';
import { createMediaWorker } from '../workers/media/worker.js';
import { benchmarkMedia } from './benchmark-media.js';

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const hash=b=>createHash('sha256').update(b).digest('hex');
const bodies=new Map([['abcdef.webp',randomBytes(512*1024)],['abcdef-600.webp',randomBytes(1638)]]);
const raw=openDatabase(':memory:'),base=localDatabase(raw);
raw.prepare("INSERT INTO meta VALUES('mediaEnvironment','local-benchmark')").run();
raw.prepare("INSERT INTO media VALUES('abcdef.webp','synthetic')").run();
raw.prepare("INSERT INTO project_media VALUES('fenerbahce-adidas','abcdef.webp')").run();
for(const [key,body] of bodies)raw.prepare('INSERT INTO storage_objects VALUES(?,?,?,?)').run(key,body.length,hash(body),key.endsWith('-600.webp')?'thumbnail':'full');
const db={...base,prepare(sql){const statement=base.prepare(sql);return Object.fromEntries(['get','all','run'].map(method=>[method,async(...args)=>{await delay(15);return statement[method](...args);} ]));},transaction:fn=>base.transaction(async()=>{await delay(15);const result=await fn();await delay(15);return result;})};
const storage={async read(key){await delay(20);const bytes=bodies.get(key);if(!bytes)throw Object.assign(Error(),{code:'ENOENT'});hash(bytes);return {bytes,size:bytes.length};}};
const app=createApp({db,storage,config:{mediaTiming:true}});
const cached=new Map(),cache={async match(req){return cached.get(req.url)?.clone();},async put(req,response){cached.set(req.url,new Response(await response.arrayBuffer(),response));}};
const worker=createMediaWorker({authorizerFactory:env=>primaryAuthorizer(env,()=>({batch:async(statements,mode)=>{
  if(mode!=='write')throw Error('Wrong mode');await delay(15);return base.transaction(()=>base.batch(statements));
}})),cacheProvider:()=>cache});
const env={ENVIRONMENT_ID:'local-benchmark',CACHE_NAMESPACE:'synthetic-v1',INTERNAL_BYTE_CACHE:'0',MEDIA_TIMING:'1',
  TURSO_DATABASE_URL:'https://synthetic.turso.io',TURSO_AUTH_TOKEN:'synthetic-offline',MEDIA_BUCKET:{async get(key){await delay(20);const body=bodies.get(key);return body?{size:body.length,httpMetadata:{contentType:'image/webp'},customMetadata:{sha256:hash(body)},body:new Response(body).body}:null;}}};
const servers=[];
async function listen(handle) {
  const server=createServer(async(req,res)=>{
    const controller=new AbortController();res.on('close',()=>{if(!res.writableEnded)controller.abort();});
    try{const response=await handle(new Request('http://fixture'+req.url,{signal:controller.signal}));res.writeHead(response.status,Object.fromEntries(response.headers));if(response.body)await pipeline(Readable.fromWeb(response.body),res);else res.end();}
    catch{res.destroy();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));servers.push(server);return `http://127.0.0.1:${server.address().port}`;
}
try {
  const backend=await listen(app);
  const proxy=await listen(request=>fetch(backend+new URL(request.url).pathname,{signal:request.signal}));
  const direct=await listen(request=>worker.fetch(request,env,{waitUntil:p=>p.catch(()=>{})}));
  const cachedEnv={...env,INTERNAL_BYTE_CACHE:'1'};
  const edgeCache=await listen(request=>worker.fetch(request,cachedEnv,{waitUntil:p=>p.catch(()=>{})}));
  const targets=[];
  for(const [label,url]of [['proxy',proxy],['backend',backend],['worker',direct],['worker-cache',edgeCache]])for(const [size,key]of [['large','abcdef.webp'],['small','abcdef-600.webp']])targets.push({label:label+'-'+size,url:url+'/api/media/'+key});
  const output={scope:'Synthetic Node loopback; injected SQL roundtrip 15ms, object read 20ms; not live Cloudflare/Render/Turso',sequential:await benchmarkMedia(targets,{samples:12,concurrency:1}),concurrent:await benchmarkMedia(targets,{samples:12,concurrency:6})};
  await mkdir('verification/task007',{recursive:true});await writeFile('verification/task007/benchmark-results.json',JSON.stringify(output,null,2));
  for(const group of ['sequential','concurrent'])console.log(JSON.stringify({mode:group,results:output[group].map(r=>({label:r.label,success:r.success,medianMs:Math.round(r.totalMs?.median),p95Ms:Math.round(r.totalMs?.p95)}))}));
}finally{await Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve))));base.close();}
