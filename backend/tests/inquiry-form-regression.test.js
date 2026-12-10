import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Execute the actual JSX submit handler, as the admin regression tests do.
const source=await readFile(new URL('../../frontend/components/inquiry-form.jsx',import.meta.url),'utf8');
const marker='onSubmit={async (e) => {';
const body=source.slice(source.indexOf(marker)+marker.length,source.indexOf('\n    }}><label>'));
const submit=new (Object.getPrototypeOf(async()=>{}).constructor)('e','pending','setBusy','setStatus','FormData','fetch','setDate',body);
function fixture(fetch){
  const pending={current:false},busy=[],statuses=[];let resets=0,date='2026-12-20';
  const form={reset(){resets++;}},event={preventDefault(){},currentTarget:form};
  const FormData=class {constructor(value){assert.equal(value,form);return [['name','Synthetic visitor'],['message','A valid synthetic inquiry message.']];}};
  return {pending,busy,statuses,run:()=>submit(event,pending,v=>busy.push(v),v=>statuses.push(v),FormData,fetch,v=>date=v),get resets(){return resets;},get date(){return date;}};
}

test('contact blocks same-tick repeated submissions while pending, then permits the next inquiry',async()=>{
  let finish,calls=0;
  const f=fixture(async(_url,options)=>{calls++;assert.equal(JSON.parse(options.body).name,'Synthetic visitor');return new Promise(resolve=>finish=resolve);});
  const first=f.run();await f.run();await f.run();
  assert.equal(calls,1);assert.equal(f.pending.current,true);assert.deepEqual(f.busy,[true]);
  finish({ok:true});await first;
  assert.deepEqual(f.busy,[true,false]);assert.equal(f.pending.current,false);assert.equal(f.resets,1);assert.equal(f.date,undefined);assert.match(f.statuses.at(-1),/received/);
  const next=f.run();assert.equal(calls,2);finish({ok:true});await next;
});

for(const failure of ['validation','rate-limit','network'])test('contact '+failure+' releases pending state, retains fields and permits retry',async()=>{
  let failed=true,calls=0;
  const f=fixture(async()=>{calls++;if(!failed)return {ok:true};if(failure==='network')throw Error('Synthetic network failure');return {ok:false,status:failure==='validation'?400:429};});
  await f.run();assert.equal(f.pending.current,false);assert.deepEqual(f.busy,[true,false]);assert.equal(f.resets,0);assert.equal(f.date,'2026-12-20');assert.match(f.statuses.at(-1),/Unable to send/);
  failed=false;await f.run();assert.equal(calls,2);assert.equal(f.resets,1);assert.match(f.statuses.at(-1),/received/);
});
