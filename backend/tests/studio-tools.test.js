import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStudioJSON,mergeImport,projectTemplate,nextDraft,readWorkspace,metadata,slugify,
  editorChange,freshHistory,groupFiles,batchMetadata,createFolderDraft,droppedFiles} from '../../frontend/lib/studio-tools.js';
const parse = obj=>parseStudioJSON(JSON.stringify(obj));
const project={title:'Nar',slug:'nar',team:'Türkiye',kind:'National',country:'Türkiye',status:'Concept',
  year:'2026',brand:'adidas',published:true,revision:4,images:['/images/nar.webp'],palette:{primary:'#181818'}};

test('import supports fenced JSON, collaborations, additional colours and linked content',()=>{
  const input={title:'Güllaç',year:2026,brand:'Nike x Acne Studios',palette:{additional:['#AABBC1']},designDate:'2024-02-29',
    instagramUrl:'https://www.instagram.com/p/ABC/?a=b',inspiration:[{heading:'Layers',description:'Details'}]};
  const patch=parseStudioJSON('```json\n'+JSON.stringify(input)+'\n```');
  const edited=mergeImport(project,{...patch,slug:'changed'},project.slug);
  assert.equal(edited.year,'2026');assert.equal(edited.brand,'Nike × Acne Studios');
  assert.deepEqual(edited.brandIdentity.collaborations,['Acne Studios']);
  assert.equal(edited.instagramUrl,'https://www.instagram.com/p/ABC/');
  assert.equal(edited.palette.primary,'#181818');assert.equal(edited.contentBlocks[0].category,'Inspiration');
  assert.deepEqual(edited.contentBlocks[0].images,[]);
  for(const key of ['slug','published','revision','images'])assert.deepEqual(edited[key],project[key]);
  assert.equal(mergeImport({slug:''},patch,'').slug,'gullac');
  assert.equal(slugify('İzmir — Høstlyng'), 'izmir-hostlyng');
});
test('invalid or unsafe fields rejected, no partial import',()=>{
  for(const value of [{revision:4},{published:true},{images:[]},{scheduledAt:'2027'},{slug:'../a'},{year:'a'},
    {kind:'national'},{title:' '},{designDate:'2025-02-29'},{instagramUrl:'https://example.org/p/x'},
    {brand:'adidas × adidas'},{palette:{additional:['#AAA']}},{palette:{secondary:false}},
    {inspiration:[{heading:'A',images:[]}]},{kitCollection:{title:'Unknown'}},{designCount:-1},[],null])assert.throws(()=>parse(value));
  assert.throws(()=>parseStudioJSON('{"__proto__": {"published":true}}'));
  assert.throws(()=>mergeImport({contentBlocks:Array(20).fill({})},parse({inspiration:[{heading:'a',description:'b'}]}),''));
});
test('quick edits and presets never copy URLs, media, publication status or revision',()=>{
  assert.deepEqual(metadata({title:'Nar',published:true,slug:'nar'}),{title:'Nar'});
  assert.deepEqual(Object.keys(projectTemplate(project)).sort(),['brand','brandIdentity','country','kind','status','team','year']);
  assert.throws(()=>metadata({team:''}));
});
test('restore only supported filters and offsets, skip published and scheduled drafts',()=>{
  assert.equal(readWorkspace('invalid'),null);
  const view=readWorkspace(JSON.stringify({status:'Draft',category:'unknown',sort:'Newest',sidebar:-1,search:'nar',scroll:310,slug:'nar'}));
  assert.deepEqual([view.slug,view.status,view.category,view.sort,view.sidebar,view.search,view.scroll],['nar','Draft','All','Newest',0,'nar',310]);
  const items=[{slug:'one'},{slug:'two',published:true},{slug:'three',scheduledAt:'2027'},{slug:'four'}];
  assert.equal(nextDraft(items,'one').slug,'four');assert.equal(nextDraft(items,'four').slug,'one');
  assert.equal(nextDraft(items.slice(0,3),'one'),undefined);
});
test('history coalesces text, undo/redo stays within one editor session',()=>{
  const change=(h,title,time)=>editorChange(h,{type:'edit',input:'label',value:{title},time});
  let h=change(change(freshHistory(project),'N',100),'Ne',200);
  assert.equal(h.past.length,1);h=editorChange(h,{type:'undo'});assert.equal(h.value,project);
  assert.equal(editorChange(h,{type:'redo'}).value.title,'Ne');
  h=change(h,'New',400);assert.equal(h.future.length,0);
  for(let i=0;i<50;i++)h=change(h,'T'+i,1000*i);
  assert.equal(h.past.length,40);assert.deepEqual(editorChange(h,{type:'reset',value:project}),freshHistory(project));
});
const file=name=>({name,type:'image/webp',size:100});
test('folders preserve numeric cover order, stop on invalid input and reuse confirmed uploads',async()=>{
  const entries=['Away/10.webp','Home/3.webp','Away/2.webp','Away/1.webp'].map(path=>({path,file:file(path.split('/').pop())}));
  const rows=groupFiles(entries);assert.equal(rows.length,2);assert.deepEqual(rows[0].files.map(f=>f.name),['1.webp','2.webp','10.webp']);
  assert.throws(()=>batchMetadata({...rows[0],files:Array(31).fill(file('x'))},project));
  const data=batchMetadata(rows[0],project);assert.equal(data.published,false);assert.equal(data.revision,undefined);
  const cache=new Map(),sent=[];let attempts=0;
  const run=()=>createFolderDraft(data,rows[0].files,cache,async f=>{
    if(++attempts===2)throw new Error('interrupted');
    return {url:'/images/'+f.name,width:100,height:200};
  },row=>sent.push(row),()=>{});
  await assert.rejects(run,/interrupted/);assert.equal(sent.length,0);await run();
  assert.equal(attempts,4);assert.equal(sent[0].images[0],'/images/1.webp');assert.equal(sent[0].scheduledAt,null);
  assert.deepEqual(sent[0].imageDimensions['/images/1.webp'],{width:100,height:200});
});
test('drop traverses every directory reader page',async()=>{
  const batches=['a','b'].map(name=>[{isFile:true,file:cb=>cb(file(name))}]);
  const entry={isDirectory:true,name:'Home',createReader:()=>({readEntries:cb=>cb(batches.shift()||[])})};
  const entries=await droppedFiles({items:[{webkitGetAsEntry:()=>entry}]});
  assert.deepEqual(entries.map(r=>r.path),['Home/a','Home/b']);
});
