import test from 'node:test';
import assert from 'node:assert/strict';
import {archive} from '../../scripts/project-zip-fixture.js';
import {readProjectPackage, matchInspiration, attachInspiration} from '../../frontend/lib/project-package.js';
import {parseStudioJSON, mergeImport} from '../../frontend/lib/studio-tools.js';

const block=heading=>({heading,description:'Oslofjord'});
const json=['project.json',JSON.stringify({title:'Norway - Perleskimmer',slug:'norway-perleskimmer',
  inspiration:[block('Perlemorskyer'),block('Lys')]})];
const first=['inspiration-01.png','one',0], second=['inspiration-02.JPEG','two'];
const project={slug:'existing',images:['/images/cover.jpg'],contentBlocks:[{...block('Earlier'),images:[]}],
  published:false,revision:5,imageDimensions:{old:{width:5,height:4}}};

test('nested studio ZIP matches by number, keeps private text separate, supports stored and compressed entries',async()=>{
  const rows=[second,json,['instagram.txt','ÆØÅ'],first,['inspiration-01-prompt.txt','private']];
  const pack=await readProjectPackage(archive(rows.map(([name,...rest])=>['Norway/'+name,...rest])));
  const patch=parseStudioJSON(pack.raw);
  const files=matchInspiration(patch,pack.images);
  assert.equal(pack.instagram,'ÆØÅ');
  assert.deepEqual(files.map(f=>f.type),['image/png','image/jpeg']);
  assert.deepEqual(await Promise.all(files.map(f=>f.text())),['one','two']);
  const next=mergeImport(project,patch,project.slug);
  const sent=[],cache=new Map();
  const run=()=>attachInspiration(next,files,cache,async file=>{
    sent.push(file.name);
    if(sent.length===2)throw Error('interrupted');
    return {url:'/images/'+file.name,width:11,height:21};
  },()=>{});
  await assert.rejects(run,/interrupted/);
  assert.deepEqual(next.contentBlocks[1].images,[]);
  const result=await run();
  assert.equal(sent.length,3);
  assert.equal(result.slug,project.slug);
  assert.deepEqual(result.images,project.images);
  assert.equal(result.revision,5);
  assert.equal(result.published,false);
  assert.deepEqual(result.contentBlocks[0],project.contentBlocks[0]);
  assert.equal(result.contentBlocks.length,3);
  assert.deepEqual(result.contentBlocks[1].images,[{src:'/images/inspiration-01.png',alt:'Perlemorskyer'}]);
  assert.equal(result.contentBlocks[2].images[0].src,'/images/inspiration-02.jpeg');
  assert.deepEqual(result.imageDimensions.old,project.imageDimensions.old);
  assert.equal(result.imageDimensions['/images/inspiration-01.png'].height,21);
  assert.ok(!JSON.stringify(result).includes('ÆØÅ'));
});

test('invalid indices, duplicates, paths, missing manifest, unsupported files and methods fail closed',async()=>{
  for(const rows of [[first],[json,json],[json,first,['inspiration-01.jpg','duplicate']],
    [json,['../instagram.txt','text']],[json,['a/instagram.txt','text']],[json,['run.js','test']],
    [json,['inspiration-00.png','bad']],[json,['instagram.txt','text',99]]]){
    await assert.rejects(readProjectPackage(archive(rows)));
  }
  for(const rows of [[json,first],[json,first,second,['inspiration-03.png','extra']]]){
    const pack=await readProjectPackage(archive(rows));
    assert.throws(()=>matchInspiration(parseStudioJSON(pack.raw),pack.images),/inspiration/);
  }
});

test('rejects bad CRC, oversized, truncated and falsely declared archives',async()=>{
  const bytes=Buffer.from(await archive([json]).arrayBuffer());
  const index=bytes.indexOf(Buffer.from('504b0102','hex'));
  bytes[index+16]^=1;
  await assert.rejects(readProjectPackage(new Blob([bytes])),/CRC/);
  await assert.rejects(readProjectPackage(new Blob([bytes.subarray(0,-2)])));
  await assert.rejects(readProjectPackage({size:49*1024*1024}),/48 MB/);
  await assert.rejects(readProjectPackage(archive([json,['inspiration-01.png','x',8,13*1024*1024]])));
  await assert.rejects(readProjectPackage(archive([['project.json','x'.repeat(64000),8,2]])));
});

test('ZIP follows the same JSON whitelist and supports metadata-only updates',async()=>{
  const unsafe=await readProjectPackage(archive([['project.json','{"published":true}']]));
  assert.throws(()=>parseStudioJSON(unsafe.raw),/published/);
  const pack=await readProjectPackage(archive([['project.json','{"title":"New title"}',0]]));
  const patch=parseStudioJSON(pack.raw);
  assert.deepEqual(matchInspiration(patch,pack.images),[]);
  const next=mergeImport(project,patch,project.slug);
  assert.equal(await attachInspiration(next,[],new Map(),assert.fail,assert.fail),next);
});
