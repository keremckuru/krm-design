import { spawn } from 'node:child_process';
import { mkdtemp,rm,readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join,resolve,dirname,basename } from 'node:path';
import { createHash,randomBytes,randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { openDatabase,passwordHash,projectFromRow } from '../backend/src/database.js';
import sharp from 'sharp';
import { validationSmoke } from './validation-smoke.js';
import { mediaPrivacySmoke } from './media-privacy-smoke.js';
const dir=await mkdtemp(join(tmpdir(),'krm-smoke-'));
const db=openDatabase(join(dir,'portfolio.sqlite'));db.prepare('INSERT INTO users VALUES(?,?)').run('smoke@example.com',passwordHash('only-for-automated-tests'));
const fixturePrefix='smoke-authz-'+randomUUID();
const mediaKey=randomUUID()+'.webp';
db.prepare('INSERT INTO media VALUES(?,?)').run(mediaKey,new Date().toISOString());
for(const [index,state] of ['published','draft','trashed'].entries()) {
 const seed=JSON.parse(db.prepare('SELECT data FROM projects ORDER BY position LIMIT 1').get().data);
 const p={...seed,slug:fixturePrefix+'-'+state,images:['/api/media/'+mediaKey],published:state==='published',homepage:false,featured:false,...(state==='published'?{designDate:'1998-05',palette:{primary:'#263D63',secondary:'#E8D6A2',additional:['#A34343','#F4F0E6','#59766C']},renderViews:{front:seed.images[0],back:seed.images.find(src=>src!==seed.images[0])||seed.images[0]}}:{})};
 db.prepare('INSERT INTO projects(slug,data,published,deleted,position,updated) VALUES(?,?,?,?,?,?)').run(p.slug,JSON.stringify(p),+p.published,+(state==='trashed'),100+index,new Date().toISOString());
 db.prepare('INSERT INTO project_media VALUES(?,?)').run(p.slug,mediaKey);
}
const backendPort=4035,frontendPort=3035,origin=`http://127.0.0.1:${frontendPort}`;
const logs=[];const processes=[];let checks=0;
function launch(args,cwd,env){const child=spawn(process.execPath,args,{cwd,env:{...process.env,APP_ENV:'test',DATABASE_MODE:'local',STORAGE_MODE:'local',...env},stdio:['ignore','pipe','pipe']});for(const stream of [child.stdout,child.stderr])stream.on('data',data=>logs.push(data.toString()));processes.push(child);return child;}
async function ready(url){for(let i=0;i<100;i++){try{const response=await fetch(url);if(response.ok)return;}catch{}await new Promise(r=>setTimeout(r,150));}throw new Error('Service did not become ready: '+url);}

function snapshot() {
 return Object.fromEntries([
  ['projects','slug'],['meta','key'],['revisions','id'],['media','key'],['project_media','slug,key'],
  ['settings','id'],['users','email'],['sessions','token'],['inquiries','id'],['rate_limits','key'],
 ].map(([table,order])=>[table,db.prepare(`SELECT * FROM ${table} ORDER BY ${order}`).all()]));
}

async function projectAuthorizationSmoke(revokedCookie) {
 const record=state=>projectFromRow(db.prepare('SELECT * FROM projects WHERE slug=?').get(fixturePrefix+'-'+state));
 const published=record('published'),draft=record('draft'),trashed=record('trashed');
 const expiredToken=randomBytes(32).toString('hex');
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(expiredToken).digest('hex'),'smoke@example.com',Date.now()-60000);
 const deniedCookies=[
  undefined,'krm-session=too-short','krm-session='+'z'.repeat(64),
  'krm-session='+randomBytes(32).toString('hex'),'krm-session='+expiredToken,revokedCookie,
 ];
 const mutations=[
  ['create','/api/projects','POST',{...draft,slug:fixturePrefix+'-new',revision:undefined,published:true}],
  ['update','/api/projects','POST',{...published,title:'Unauthorized smoke update',images:['/images/unauthorized.webp']}],
  ['publish','/api/projects','POST',{...draft,published:true}],
  ['unpublish','/api/projects','POST',{...published,published:false}],
  ['reorder','/api/projects','PATCH',{slugs:db.prepare('SELECT slug FROM projects WHERE deleted=0 ORDER BY position').all().map(p=>p.slug).reverse(),orderRevision:Number(db.prepare("SELECT value FROM meta WHERE key='orderRevision'").get().value)}],
  ['soft-delete','/api/projects','DELETE',{slug:published.slug,revision:published.revision}],
  ['restore','/api/projects/restore','POST',{slug:trashed.slug,revision:trashed.revision}],
 ];
 for(const [name,path,method,body] of mutations) {
  for(const cookie of deniedCookies) for(const requestOrigin of [undefined,origin]) {
   const headers={'content-type':'application/json'};
   if(cookie!==undefined)headers.cookie=cookie;
   if(requestOrigin!==undefined)headers.origin=requestOrigin;
   const before=snapshot();
   const response=await fetch(origin+path,{method,headers,body:JSON.stringify(body)});
   assert.equal(response.status,401,'Proxy must reject unauthorized '+name);
   assert.deepEqual(await response.json(),{error:'Please sign in again.'});
   assert.equal(response.headers.get('cache-control'),'no-store');
   assert.deepEqual(snapshot(),before,'Proxy denial must not change fixture state');
   checks++;
  }
 }
 for(const [path,method] of [['/api/projects','POST'],['/api/projects','PATCH'],['/api/projects','DELETE'],['/api/projects/restore','POST']]) {
  const before=snapshot();
  const response=await fetch(origin+path,{method,headers:{'content-type':'application/json'},body:'{invalid-json'});
  assert.equal(response.status,401);
  assert.deepEqual(await response.json(),{error:'Please sign in again.'});
  assert.deepEqual(snapshot(),before);
  checks++;
 }
 console.log('PASS 88 proxy authorization/state-preservation checks');

 const login=await fetch(origin+'/api/auth/login',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email:'smoke@example.com',password:'only-for-automated-tests'})});
 assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];checks++;
 const send=async(path,method,body)=>{
  const response=await fetch(origin+path,{method,headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal(response.status,200,'Authenticated proxy '+method+' '+path);checks++;return response.json();
 };
 const created=await send('/api/projects','POST',{...draft,slug:fixturePrefix+'-positive',revision:undefined});
 assert.equal(created.published,false);
 const listResponse=await fetch(origin+'/api/projects',{headers:{cookie}});
 assert.equal(listResponse.status,200);
 const slugs=(await listResponse.json()).map(p=>p.slug).reverse();
 await send('/api/projects','PATCH',{slugs,orderRevision:Number(listResponse.headers.get('x-order-revision'))});
 assert.deepEqual(db.prepare('SELECT slug FROM projects WHERE deleted=0 ORDER BY position,slug').all().map(p=>p.slug),slugs);
 await send('/api/projects','DELETE',{slug:created.slug,revision:created.revision});
 const deleted=projectFromRow(db.prepare('SELECT * FROM projects WHERE slug=?').get(created.slug));
 assert.equal(deleted.deleted,true);
 const restored=await send('/api/projects/restore','POST',{slug:deleted.slug,revision:deleted.revision});
 assert.equal(restored.deleted,false);assert.equal(restored.published,false);
 assert.deepEqual(db.prepare('SELECT key FROM project_media WHERE slug=?').all(created.slug).map(row=>row.key),[mediaKey]);
 await send('/api/auth/logout','POST');
 console.log('PASS authenticated proxy create/reorder/delete/restore and media associations');
}

async function imageCompatibilitySmoke() {
 const start=checks;
 const login=await fetch(origin+'/api/auth/login',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email:'smoke@example.com',password:'only-for-automated-tests'})});
 assert.equal(login.status,200);
 const setCookie=login.headers.get('set-cookie');
 for(const flag of ['HttpOnly','SameSite=Strict','Path=/','Max-Age=28800'])assert.ok(setCookie.includes(flag));
 const cookie=setCookie.split(';')[0];checks++;
 const ownerHeaders={cookie,origin};
 assert.equal((await fetch(origin+'/api/auth/me',{headers:{cookie}})).status,200);checks++;

 const original=await sharp({create:{width:2400,height:1600,channels:3,background:'#315b70'}}).withMetadata({orientation:6}).jpeg().toBuffer();
 const form=buffer=>{const data=new FormData();data.set('file',new Blob([buffer],{type:'image/jpeg'}),'synthetic.jpg');return data;};
 assert.equal((await fetch(origin+'/api/upload',{method:'POST',headers:{origin},body:form(original)})).status,401);checks++;
 assert.equal((await fetch(origin+'/api/upload',{method:'POST',headers:ownerHeaders,body:form(Buffer.from('not an image'))})).status,400);checks++;
 const upload=await fetch(origin+'/api/upload',{method:'POST',headers:ownerHeaders,body:form(original)});
 assert.equal(upload.status,200);const image=await upload.json();checks++;
 const key=image.url.split('/').pop();
 assert.deepEqual(await readFile(join(dir,'media',key.replace('.webp','.original'))),original);
 assert.equal((await fetch(origin+image.url)).status,404);checks++;
 for(const [url,dimensions]of [[image.url,[1200,1800]],[image.thumbnail,[400,600]]]) {
  const response=await fetch(origin+url,{headers:{cookie}});assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/webp');
  const metadata=await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.deepEqual([metadata.width,metadata.height],dimensions);checks++;
 }
 const seed=JSON.parse(db.prepare('SELECT data FROM projects ORDER BY position LIMIT 1').get().data);
 const project={...seed,slug:fixturePrefix+'-image-pipeline',images:[image.url],published:true,homepage:false,featured:false};
 const saved=await fetch(origin+'/api/projects',{method:'POST',headers:{...ownerHeaders,'content-type':'application/json'},body:JSON.stringify(project)});
 assert.equal(saved.status,200);const published=await saved.json();checks++;
 assert.equal((await fetch(origin+image.url)).status,200);checks++;
 const optimized=origin+'/_next/image?url='+encodeURIComponent(image.url)+'&w=640&q=75';
 for(const format of ['webp','avif']) {
  const response=await fetch(optimized,{headers:{accept:'image/'+format}});assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/'+format);
  const metadata=await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.deepEqual([metadata.width,metadata.height],[640,960]);checks++;
 }
 assert.equal((await fetch(origin+'/_next/image?url='+encodeURIComponent(image.url)+'&w=13&q=75')).status,400);checks++;
 const before=snapshot();
 const stale=await fetch(origin+'/api/projects',{method:'POST',headers:{...ownerHeaders,'content-type':'application/json'},body:JSON.stringify({...published,revision:0})});
 // Schema and revision errors must keep their distinct status through the proxy.
 assert.equal(stale.status,400);assert.deepEqual(snapshot(),before);
 const conflict=await fetch(origin+'/api/projects',{method:'POST',headers:{...ownerHeaders,'content-type':'application/json'},body:JSON.stringify({...published,revision:published.revision+1})});
 assert.equal(conflict.status,409);assert.deepEqual(snapshot(),before);checks++;
 const draft=await fetch(origin+'/api/projects',{method:'POST',headers:{...ownerHeaders,'content-type':'application/json'},body:JSON.stringify({...published,published:false})});
 assert.equal(draft.status,200);checks++;
 assert.equal((await fetch(origin+image.url)).status,404);checks++;
 const cached=await fetch(optimized,{headers:{accept:'image/webp'}});
 assert.equal(cached.status,404,'Warmed optimizer URL must revoke access after draft');
 assert.match(cached.headers.get('cache-control'),/no-store/);
 console.log('H-01 OBSERVATION',JSON.stringify({directAfterDraft:404,optimizedAfterDraft:cached.status,cache:cached.headers.get('x-nextjs-cache'),cacheControl:cached.headers.get('cache-control')}));
 const logout=await fetch(origin+'/api/auth/logout',{method:'POST',headers:ownerHeaders});
 assert.equal(logout.status,200);assert.ok(logout.headers.get('set-cookie').includes('Max-Age=0'));checks++;
 assert.equal((await fetch(origin+'/api/auth/me',{headers:{cookie}})).status,401);checks++;
 console.log(`PASS ${checks-start} image/proxy compatibility checks (Sharp variants, original, WebP/AVIF optimizer, cookies, errors).`);
}

try{
 const backendEnv={KRM_QUOTE_RATES:JSON.stringify({kits:{'Kit design':211,'Production Edition':291,'Campaign Edition':331,'Full Creative Package':431},images:{1:17,3:44,5:77,10:101,20:181},priorityPercent:13}),DATA_DIR:dir,BACKEND_PORT:String(backendPort),PORT:String(backendPort),BACKEND_HOST:'127.0.0.1',PUBLIC_ORIGIN:origin};
 let backend=launch(['src/server.js'],resolve('backend'),backendEnv);
 const restartBackend=async(whileStopped)=>{
  await new Promise(done=>{backend.once('exit',done);backend.kill('SIGTERM');});
  if(whileStopped)await whileStopped();
  backend=launch(['src/server.js'],resolve('backend'),backendEnv);
  await ready(`http://127.0.0.1:${backendPort}/api/health`);
  const catalog=await(await fetch(origin+'/api/catalog')).json();
  assert.ok(catalog.some(p=>p.slug===fixturePrefix+'-published'),'Restart must retain this run\'s persistent fixture');
 };
 launch([resolve('node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(frontendPort)],resolve('frontend'),{BACKEND_URL:`http://127.0.0.1:${backendPort}`});
 await ready(`http://127.0.0.1:${backendPort}/api/health`);await ready(origin+'/api/health');
 // Refuse to send credentials or writes if an unrelated service occupies these ports.
 for(const base of [`http://127.0.0.1:${backendPort}`,origin]) {
  const catalog=await (await fetch(base+'/api/catalog')).json();
  assert.ok(catalog.some(p=>p.slug===fixturePrefix+'-published'),'Server must use this run\'s isolated database');
 }
 for(const path of ['/','/projects','/projects/fenerbahce-adidas','/world','/about','/contact','/info','/admin/login']){const response=await fetch(origin+path);assert.equal(response.status,200,path);const html=await response.text();assert.ok(!html.includes('Application error'),path);assert.ok(html.includes('<html'),path);checks++;console.log('PASS',path);}
 const admin=await fetch(origin+'/admin',{redirect:'manual'});assert.equal(admin.status,307);assert.equal(admin.headers.get('location'),'/admin/login');checks++;
 const privateApi=await fetch(origin+'/api/projects');assert.equal(privateApi.status,401);checks++;
 const missing=await fetch(origin+'/projects/does-not-exist');assert.equal(missing.status,404);checks++;
 const login=await fetch(origin+'/api/auth/login',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email:'smoke@example.com',password:'only-for-automated-tests'})});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];checks++;
 const authorized=await fetch(origin+'/admin',{headers:{cookie}});assert.equal(authorized.status,200);assert.match(await authorized.text(), /<main\b[^>]*class="[^"]*\badmin studio-shell\b[^"]*"/, 'Authenticated admin workspace shell must render');checks++;
 const projects=await fetch(origin+'/api/projects',{headers:{cookie}});assert.equal(projects.status,200);assert.ok(projects.headers.get('x-order-revision'));const list=await projects.json();checks++;
 if(process.env.KRM_UI_REGRESSION==='1'){const {runUIRegression}=await import('./ui-regression.js');await runUIRegression({origin,cookie,paletteFixture:fixturePrefix+'-published'});const {runArchiveStateRegression}=await import('./archive-state-regression.js');await runArchiveStateRegression({origin,cookie,db,fixturePrefix});const {runEditorialExperienceRegression}=await import('./editorial-experience-regression.js');await runEditorialExperienceRegression({origin,cookie,paletteFixture:fixturePrefix+'-published'});const {runEditorialLocalesRegression}=await import('./editorial-locales-regression.js');await runEditorialLocalesRegression({origin,cookie});}
 const save=await fetch(origin+'/api/projects',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify({...list[0],title:'Smoke test update',originalSlug:list[0].slug})});assert.equal(save.status,200);checks++;
 const detail=await fetch(origin+'/projects/'+list[0].slug);assert.match(await detail.text(),/<title>Smoke test update — KRM Design<\/title>/);checks++;
 const logout=await fetch(origin+'/api/auth/logout',{method:'POST',headers:{cookie,origin}});assert.equal(logout.status,200);assert.equal((await fetch(origin+'/api/projects',{headers:{cookie}})).status,401);checks++;
 await projectAuthorizationSmoke(cookie);
 await imageCompatibilitySmoke();
 checks += await validationSmoke({origin,db,snapshot});
 checks += await mediaPrivacySmoke({origin,db,snapshot,restartBackend});
 console.log(`PASS ${checks} production HTTP checks (real Next server + backend + proxy + session).`);
}catch(error){console.error(logs.join('\n'));throw error;}finally{
 await Promise.all(processes.map(child=>new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)return resolve();child.once('exit',resolve);child.kill('SIGTERM');})));
 db.close();
 assert.equal(dirname(resolve(dir)),resolve(tmpdir()));assert.ok(basename(dir).startsWith('krm-smoke-'));
 await rm(dir,{recursive:true,force:true});
}
