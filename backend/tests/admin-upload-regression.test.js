import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { translate } from '../../frontend/lib/translations.js';
const t = source => translate(source,'en');

const source = await readFile(new URL('../../frontend/components/admin-panel.jsx', import.meta.url), 'utf8');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
// Execute the actual component handler: a helper-only test missed its free-variable
// regression. No JSX transpiler or duplicate implementation is needed here.
const signature='    async function upload(files, blockIndex=null) {';
assert(source.includes(signature),'Upload handler signature must be found before executing its actual body');
const uploadBody = source.slice(source.indexOf(signature) + signature.length, source.indexOf('    return <main'));
const upload = new AsyncFunction('files','p','setBusy','setMsg','optimizeArtwork','artworkSize','uploadArtwork','setP','t','blockIndex=null',uploadBody.slice(0, uploadBody.lastIndexOf('}')));
test('admin upload initializes totals per batch and reaches preview after optimization/progress', async () => {
  let project={images:[]}, status='', uploads=0; const busy=[];
  const files=[{name:'a.png',type:'image/png',size:100},{name:'b.png',type:'image/png',size:200}];
  const run=files=>upload(files,project,x=>busy.push(x),x=>status=x,
    async file=>({...file,size:file.size/2,type:'image/webp'}), bytes=>String(bytes),
    async (file,progress)=>{assert.equal(file.type,'image/webp');progress(50);progress(100);return {url:'/api/media/'+(++uploads)+'.webp'};}, update=>project=update(project),t);
  await run(files);
  assert.equal(project.images.length,2); assert.match(status,/300.*150.*Images ready/);
  await run([files[0]]);
  assert.equal(project.images.length,3); assert.match(status,/100.*50.*Images ready/);
  assert.deepEqual(busy,[true,false,true,false]);
});
test('failed upload retains prior previews, reports failure and releases busy state', async () => {
  let project={images:['/api/media/old.webp']}, status='', busy;
  await upload([{name:'a.png',type:'image/png',size:100}],project,x=>busy=x,x=>status=x,
    async file=>file,String,async()=>{throw Error('Synthetic upload failure');},update=>project=update(project),t);
  assert.deepEqual(project.images,['/api/media/old.webp']); assert.match(status,/Synthetic upload failure/);assert.equal(busy,false);
});
test('independent block upload retains successes on failure without entering gallery or hero',async()=>{
 let project={title:'Fixture',images:['/images/cover.webp'],featured:true,contentBlocks:[{images:[]}]},status='',count=0;
 await upload([{name:'a.png',type:'image/png',size:100},{name:'b.png',type:'image/png',size:100}],project,()=>{},value=>status=value,async file=>file,String,async()=>{if(++count===2)throw Error('Interrupted');return {url:'/api/media/block.webp',width:600,height:900};},fn=>project=fn(project),t,0);
 assert.deepEqual(project.images,['/images/cover.webp']);assert.equal(project.featured,true);assert.equal(project.contentBlocks[0].images.length,1);assert.deepEqual(project.imageDimensions['/api/media/block.webp'],{width:600,height:900});assert.match(status,/Interrupted/);
});
test('failed save cannot mark the form saved or announce publication', async () => {
  const start=source.indexOf('    async function save() {')+'    async function save() {'.length;
  const end=source.indexOf('\n    }',start);
  const save=new AsyncFunction('p','original','fetch','readResponse','setBusy','setP','setSaved','fingerprint','setOriginal','setMsg','load','t',source.slice(start,end));
  const messages=[], busy=[];
  const forbidden=()=>assert.fail('Rejected save must not mutate confirmed state');
  await save({slug:'new',published:true},'',async()=>({ok:false}),async()=>{throw Error('Check required fields.');},x=>busy.push(x),forbidden,forbidden,forbidden,forbidden,x=>messages.push(x),forbidden,t);
  assert.match(messages[0],/Save failed or unconfirmed/);assert.match(messages[0],/Check required fields/);assert.deepEqual(busy,[true,false]);
});
test('public preview link depends on confirmed published state, never the unsaved checkbox', () => {
  const expression=source.match(/const publishedProject = (.+);/)[1];
  const select=new Function('list','original','return '+expression);
  assert.equal(select([],''),undefined);
  assert.equal(select([{slug:'draft',published:false}],'draft'),undefined);
  assert.equal(select([{slug:'live',published:true}],'live').slug,'live');
  assert.match(source,/\{publishedProject && <a className="preview-link"/);
});
test('local transfer proxy forwards one-use authorization only on exact transfer endpoints', async () => {
  const route=await readFile(new URL('../../frontend/app/api/[...path]/route.js',import.meta.url),'utf8');
  const definition=route.slice(route.indexOf('async function proxy('),route.lastIndexOf('export {'));
  let forwarded;
  const proxy=new Function('backendBase','fetch','revalidatePath',definition+'; return proxy;')(
    ()=> 'http://127.0.0.1:4056',async (_url,options)=>{forwarded=options.headers;return Response.json({ok:true});},()=>{});
  for(const path of [['transfers','upload'],['transfers','download'],['projects'],['transfers','upload','other']]) {
    const request=new Request('http://localhost/api/'+path.join('/'),{headers:{authorization:'Bearer synthetic-one-use'}});
    assert.equal((await proxy(request,{params:Promise.resolve({path})})).status,200);
    assert.equal(forwarded.get('authorization'),path.length===2?'Bearer synthetic-one-use':null);
  }
});
