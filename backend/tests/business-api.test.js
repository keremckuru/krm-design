import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {createBusinessModule} from '../src/routes/business.js';
import {createInquiriesModule} from '../src/routes/inquiries.js';

const contact={name:'Only Test',email:'fixture@example.org',company:'Example',service:'Kit design',message:'Private message for testing only'};
const setup=t=>{
  const db=localDatabase(openDatabase(':memory:'));
  t.after(()=>db.close());
  const deps={db,auth:{requireAdmin(req){if(!req.admin)throw Error('unauthorized');},rateLimit(){}},
    json:(data,status=200)=>({data,status}),fail:code=>{throw Error(String(code));},parseBody:req=>req.body};
  const handle=createBusinessModule(deps);
  const call=(method,body,id,query='',admin=true)=>handle({method,body,admin},new URL('http://localhost/api/admin/business'+query),id);
  return {db,call,legacy:createInquiriesModule(deps)};
};

test('admin checks precede all business reads, writes and input parsing',async t=>{
  const {call}=setup(t);
  for(const method of ['GET','PATCH','DELETE','POST'])await assert.rejects(call(method,null,'bad','',false),/unauthorized/);
});
test('existing inquiries retain the original brief and fingerprint, and never expose notes on submission',async t=>{
  const {legacy,call}=setup(t);
  const body={...contact,budget:'I would like a quote',deadline:'next month',website:'',studio:{notes:'injected',read:true},status:'completed'};
  const receipt=await legacy.submit({body});
  const {id}=receipt.data;
  const [old]=(await call('GET')).data.items;
  assert.equal(old.status,'new');assert.equal(old.notes,'');assert.equal(old.read,false);
  const saved=await call('PATCH',{revision:0,changes:{notes:'Confidential',read:true,status:'contacted'}},id);
  assert.equal(saved.data.revision,1);
  assert.equal((await call('GET')).data.items[0].notes,'Confidential');
  assert.deepEqual(await legacy.submit({body}),receipt);
  assert.deepEqual(Object.keys(receipt.data).sort(),['id','ok']);
  const original=JSON.parse((await legacy.list({admin:true})).data[0].data);
  assert.equal(original.studio,undefined);assert.equal(original.message,body.message);
  assert.equal((await legacy.remove({admin:true},id)).status,409);
});
test('revision checks, quote validation, trash and restore protect records',async t=>{
  const {call}=setup(t);
  const {id}= (await call('POST',contact)).data;
  const edit=(revision,changes)=>call('PATCH',{revision,changes},id);
  for(const changes of [{discount:100},{unit:-1},{unit:1.1},{status:'invalid'},{notes:'x'.repeat(5001)},
    {email:'bad'},{due:'2027-02-29'},{reminder:'2027-01-02',due:'2027-01-01'},{currency:'XXX'},{unit:10,paid:11}]){
    await assert.rejects(edit(0,changes));
  }
  await edit(0,{folder:'archive',unit:20000,paid:10000});
  await assert.rejects(edit(0,{notes:'stale'}),/409/);
  await assert.rejects(edit(1,{currency:'TRY'}),/400/);
  await assert.rejects(call('DELETE',null,id,'?revision=1'),/409/);
  await edit(1,{folder:'trash'});
  assert.equal((await edit(2,{folder:'inbox'})).data.paid,10000);
  await edit(3,{folder:'trash'});
  await assert.rejects(call('DELETE',null,id,'?revision=2'),/409/);
  await call('DELETE',null,id,'?revision=4');
  assert.equal((await call('GET')).data.items.length,0);
});
test('cursor covers ties and more than the old 200 item limit',async t=>{
  const {db,call}=setup(t);
  for(let i=0;i<201;i++)await call('POST',contact);
  await db.prepare('UPDATE inquiries SET created=?').run('2026-01-01');
  let cursor='',ids=[];
  do{
    const {items,next}=(await call('GET',null,null,cursor?'?before='+cursor:'')).data;
    ids.push(...items.map(item=>item.id));cursor=next;
  }while(cursor);
  assert.equal(ids.length,201);assert.equal(new Set(ids).size,201);
});

test('a reference is a public title snapshot, separate from the brief and campaign',async t=>{
  const {legacy,call,db}=setup(t);
  const slug='sample-design';
  await db.prepare('INSERT INTO projects(slug,data,published,position,updated) VALUES(?,?,1,1,?)')
    .run(slug,JSON.stringify({title:'Ocean kit'}),'2026-12-01');
  const body={...contact,budget:'I would like a quote',deadline:'',website:'',
    referenceSlug:slug,referenceTitle:'Untrusted',campaign:'not-confirmed'};
  const receipt=await legacy.submit({body});
  const [job]=(await call('GET')).data.items;
  assert.equal(job.referenceSlug,slug);
  assert.equal(job.referenceTitle,'Ocean kit');
  assert.equal(job.message,contact.message);
  assert.equal(job.campaign,'');
  assert.deepEqual(Object.keys(receipt.data).sort(),['id','ok']);
  await db.prepare('UPDATE projects SET published=0 WHERE slug=?').run(slug);
  assert.deepEqual(await legacy.submit({body}),receipt);
  const saved=await call('PATCH',{revision:0,changes:{read:true}},job.id);
  assert.equal(saved.data.referenceTitle,'Ocean kit');
  for (const [published,deleted] of [[0,0],[1,1]]) {
    await db.prepare('UPDATE projects SET published=?, deleted=? WHERE slug=?').run(published,deleted,slug);
    const other=await legacy.submit({body:{...body,name:'Another '+published}});
    const record=(await call('GET')).data.items.find(r=>r.id===other.data.id);
    assert.equal(record.referenceTitle,undefined);
    assert.equal(record.referenceSlug,undefined);
  }
  await assert.rejects(legacy.submit({body:{...body,referenceSlug:'../admin'}}));
});

test('social-only prospects stay private, follow up and convert once on the same record',async t=>{
  const {call,legacy}=setup(t);
  const {events,clients}=await import('../../frontend/lib/business-studio.js');
  const lead={...contact,email:'',country:'Norway',handle:'@sample',channel:'instagram',stage:'sent',
    last:'2026-12-20',next:'Check brief',reminder:'2026-12-29',notes:'Private'};
  await assert.rejects(call('POST',{lead:{...lead,handle:''}}));
  const {data:r}=await call('POST',{lead});
  assert.equal(clients([r]).length,0);
  assert.equal(events([r])[0].date,lead.reminder);
  assert.equal((await legacy.list({admin:true})).data.length,0);
  const edit=(revision,changes)=>call('PATCH',{revision,changes},r.id);
  await assert.rejects(edit(0,{unit:1200}));
  await assert.rejects(edit(0,{lead,convert:true}));
  const closed=await edit(0,{lead:{...lead,stage:'closed'},convert:false});
  assert.equal(events([closed.data]).length,0);
  await edit(1,{folder:'trash'});
  await assert.rejects(edit(2,{lead,convert:false}));
  await edit(2,{folder:'inbox'});
  const changes={lead:{...lead,email:contact.email,stage:'offer'},convert:true};
  const {data:job}=await edit(3,changes);
  assert.equal(job.id,r.id);
  assert.equal(job.status,'in_progress');
  assert.equal(job.notes,lead.notes);
  assert.equal(job.originLead.handle,lead.handle);
  assert.equal(clients([job]).length,1);
  await assert.rejects(edit(3,changes));
  await assert.rejects(edit(4,changes));
  assert.equal((await call('GET')).data.items.length,1);
});

test('receipts capture only differences, with server validation and stable currency history',async t=>{
  const {call}=setup(t);
  const {data:{id}}=await call('POST',contact);
  const edit=(revision,changes)=>call('PATCH',{revision,changes},id);
  await assert.rejects(edit(0,{receipts:[]}));
  await assert.rejects(edit(0,{unit:300,paid:100,paymentDate:'9999-01-01'}));
  await edit(0,{unit:300,paid:100,paymentDate:'2024-01-30',salesSource:'referral'});
  await edit(1,{paid:250,paymentDate:'2024-02-02'});
  await edit(2,{notes:'unchanged payment'});
  await edit(3,{paid:0,paymentDate:'2024-03-03'});
  const {data:r}=await edit(4,{currency:'USD',paid:70,status:'declined',lossReason:'timing'});
  assert.equal(r.salesSource,'referral');
  assert.deepEqual(r.receipts.map(p=>[p.amount,p.currency]),[[100,'EUR'],[150,'EUR'],[-250,'EUR'],[70,'USD']]);
  assert.equal(r.receipts[1].date,'2024-02-02');
  assert.equal(r.lossReason,'timing');
  assert.equal((await edit(5,{status:'completed'})).data.lossReason,'');
});

test('private review: limited response, versioned access, single decision, revocation and archive',async t=>{
  const {call,db}=setup(t);
  const {clientReview}=await import('../src/routes/review.js');
  const {data:{id}}=await call('POST',contact);
  const patch=(revision,changes)=>call('PATCH',{revision,changes},id);
  const publish={action:'publish',title:'Design V',note:'Review',images:['data:image/jpeg;base64,/9j/AA==']};
  const view=(key,action='view',note='')=>clientReview({id,key,action,note},{
    db,parseBody:x=>x,json:x=>x,fail:code=>{throw Error(String(code));}});
  const {data:a}=await patch(0,{review:publish});
  assert.deepEqual(Object.keys(await view(a.reviewKey)).sort(),['expires','images','note','response','title','version']);
  assert.ok(!JSON.stringify((await call('GET')).data).includes(a.reviewKey));
  await assert.rejects(view('0'.repeat(64)),/404/);
  await assert.rejects(view(a.reviewKey,'revise',' '),/400/);
  await view(a.reviewKey,'revise','Adjust the collar');
  await assert.rejects(view(a.reviewKey,'approve'),/409/);
  await assert.rejects(patch(1,{review:publish}),/409/);
  const {data:b}=await patch(2,{review:publish});
  assert.equal(b.review.history[0].note,'Adjust the collar');
  await assert.rejects(view(a.reviewKey),/404/);
  assert.equal((await view(b.reviewKey)).version,2);
  const {data:c}=await patch(3,{review:{action:'rotate'}});
  await assert.rejects(view(b.reviewKey),/404/);
  await view(c.reviewKey,'approve');
  assert.equal((await call('GET')).data.items[0].read,false);
  await patch(5,{review:{action:'revoke'}});
  await assert.rejects(view(c.reviewKey),/404/);
  const {data:d}=await patch(6,{review:publish});
  await patch(7,{folder:'archive'});
  await patch(8,{folder:'inbox'});
  await assert.rejects(view(d.reviewKey),/404/);
  assert.ok(!await db.prepare('SELECT value FROM meta WHERE key=?').get('review:'+id));
});
