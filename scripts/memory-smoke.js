// Standalone isolated HTTP load check, intended for a 512 MiB Linux container.
// No production credentials, database, storage or network access are used.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { openDatabase } from '../backend/src/database.js';

const dir = await mkdtemp(join(tmpdir(), 'krm-memory-smoke-'));
const origin = 'http://127.0.0.1:4047';
const key = randomUUID() + '.webp';
const slug = 'memory-smoke-' + randomUUID();
let backend;
const logs = [];
const delay = ms => new Promise(r => setTimeout(r, ms));
try {
  // Generate a textured transparent image in a short-lived process, so the
  // generator's native allocations cannot affect the server's measured peak.
  await mkdir(join(dir, 'media'), {recursive:true});
  const generator = spawn(process.execPath, ['--input-type=module', '-e',
    `import sharp from 'sharp'; import {writeFile} from 'node:fs/promises'; import {join} from 'node:path';
    const [dir,key]=process.argv.slice(1); const n=1800; const pixels=Buffer.alloc(n*n*4);
    let seed=123456; for(let i=0;i<pixels.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0; pixels[i]=seed>>>24; pixels[i+1]=(seed>>>16)&255; pixels[i+2]=(seed>>>8)&255; pixels[i+3]=i%28?255:0;}
    await sharp(pixels,{raw:{width:n,height:n,channels:4}}).webp({quality:88}).toFile(join(dir,key));
    await sharp(join(dir,key)).resize(600).webp({quality:88}).toFile(join(dir,key.replace('.webp','-600.webp')));`,
    join(dir,'media'),key], {stdio:'inherit'});
  await new Promise((ok, bad)=>{generator.once('error',bad);generator.once('exit',code=>code===0?ok():bad(new Error('Fixture generation failed: '+code)));});
  const db = openDatabase(join(dir, 'portfolio.sqlite'));
  try {
    const seed = JSON.parse(db.prepare('SELECT data FROM projects ORDER BY position LIMIT 1').get().data);
    const p = {...seed, slug, images:['/api/media/'+key],published:true,homepage:false,featured:false};
    db.prepare('INSERT INTO media VALUES(?,?)').run(key,new Date().toISOString());
    db.prepare('INSERT INTO projects(slug,data,published,deleted,position,updated) VALUES(?,?,?,?,?,?)').run(slug,JSON.stringify(p),1,0,1000,new Date().toISOString());
    db.prepare('INSERT INTO project_media VALUES(?,?)').run(slug,key);
  } finally { db.close(); }
  backend = spawn(process.execPath,['src/server.js'],{cwd:resolve('backend'),env:{PATH:process.env.PATH,HOME:process.env.HOME,APP_ENV:'test',DATABASE_MODE:'local',STORAGE_MODE:'local',DATA_DIR:dir,PORT:'4047',BACKEND_HOST:'127.0.0.1',PUBLIC_ORIGIN:origin},stdio:['ignore','pipe','pipe']});
  for(const stream of [backend.stdout,backend.stderr])stream.on('data',b=>{if(logs.length<100)logs.push(b.toString());});
  let ready=false;
  for(let i=0;i<100;i++){try{if((await fetch(origin+'/api/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await delay(100);}
  assert.ok(ready,'Isolated backend must start');
  const catalog=await (await fetch(origin+'/api/catalog')).json();
  assert.ok(catalog.some(p=>p.slug===slug),'Must use isolated fixture database');
  const base=origin+'/api/media/'+key;
  let success=0, busy=0;
  for(let wave=0;wave<4;wave++){
    const outcomes=await Promise.all(Array.from({length:8},async(_,i)=>{
      const optimized=i%2===0;
      const res=await fetch(optimized?base+'?w=640&q=75':base,{headers:{accept:i%4===0?'image/avif':'image/webp'},signal:AbortSignal.timeout(30000)});
      const bytes=await res.arrayBuffer();
      if(res.status===503){assert.ok(bytes.byteLength>0);return 503;}
      assert.equal(res.status,200);
      assert.match(res.headers.get('content-type'),/^image\/(webp|avif)$/);
      assert.ok(bytes.byteLength>0);return 200;
    }));
    success+=outcomes.filter(x=>x===200).length;busy+=outcomes.filter(x=>x===503).length;
    assert.equal((await fetch(origin+'/api/health')).status,200);
  }
  assert.ok(success>=24,'At least 75% of requests must complete under bounded concurrency');
  assert.equal((await fetch(base)).status,200,'Media recovers after load');
  assert.equal(backend.exitCode,null,'Backend must not restart or exit');
  const peak=Number(await readFile('/sys/fs/cgroup/memory.peak','utf8').catch(()=> '0'));
  console.log(JSON.stringify({test:'isolated 512 MiB media load',success,busy,cgroupPeakMiB:peak?Math.round(peak/1048576):null}));
} catch(error) { console.error(logs.join(''));throw error; }
finally {
  if(backend&&backend.exitCode===null){const exited=new Promise(r=>backend.once('exit',r));backend.kill('SIGTERM');await Promise.race([exited,delay(3000)]);if(backend.exitCode===null)backend.kill('SIGKILL');}
  await rm(dir,{recursive:true,force:true});
}
