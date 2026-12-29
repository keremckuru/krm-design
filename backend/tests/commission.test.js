import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {createBusinessModule} from '../src/routes/business.js';
import {createInquiriesModule} from '../src/routes/inquiries.js';
import {kitServices,visualService} from '../../frontend/lib/quote-brief.js';
import {simulate,initialSimulation} from '../../frontend/lib/commission.js';
import {quote} from '../../frontend/lib/business-studio.js';

const rates={kits:Object.fromEntries(kitServices.map(k=>[k,431])),images:{1:17,3:44,5:77,10:101,20:181},priorityPercent:13};
test('commission: apply price fields, preserve payment, reconcile to the cent',()=>{
  const s={...initialSimulation({brief:{timing:'priority',count:2},paid:'2.00'}),extraImages:'5',extra:'0,61',discount:'10'};
  const result=simulate(rates,s);
  assert.equal(result.total,1017);
  assert.equal(result.deposit,509);
  assert.equal(result.depositDue,309);
  assert.equal(result.afterDeposit,508);
  assert.equal(result.balance,817);
  assert.equal(quote({...result.fields,paid:'2.00'}).total,result.total);
  assert.equal(simulate(rates,{...s,discount:'1.12',percent:false}).total,1018);
  for(const invalid of [{quantity:0},{quantity:101},{quantity:2.1},{extra:'-1'},{paid:100},{discount:101},{discount:'100'}])
    assert.equal(simulate(rates,{...s,...invalid}),null);
});
test('commission: standalone images are one bundle, without leftover design extras',()=>{
  const s=initialSimulation({service:visualService,brief:{count:5}});
  assert.equal(simulate(rates,{...s,extraImages:'10',quantity:55}).total,77);
});
test('commission: only admin can change rates, stale writes fail, private snapshots are stable',async t=>{
  const db=localDatabase(openDatabase(':memory:'));
  t.after(()=>db.close());
  const deps={db,auth:{requireAdmin(req){if(!req.admin)throw Error('unauthorized');},rateLimit(){}},
    json:data=>data,fail:code=>{throw Error(String(code));},parseBody:req=>req.body};
  const business=createBusinessModule(deps);
  const call=(method,body,admin=true,id='rates')=>business({method,body,admin},new URL('http://localhost/'),id);
  for(const method of ['GET','PATCH'])await assert.rejects(call(method,null,false),/unauthorized/);
  await assert.rejects(call('PATCH',{rates:{...rates,priorityPercent:101},revision:0}));
  await assert.rejects(call('PATCH',{rates:{...rates,images:{}},revision:0}));
  await call('PATCH',{rates,revision:0});
  assert.deepEqual(await call('GET'),{rates,revision:1});
  await assert.rejects(call('PATCH',{rates,revision:0}),/409/);
  const inquiries=createInquiriesModule(deps);
  const submit=name=>inquiries.submit({body:{name,email:'test@example.org',company:'',service:kitServices[0],
    message:'A sample project for local testing.',budget:'I would like a quote',deadline:'',website:'',
    brief:{client:'club',timing:'priority',count:2}}});
  const old=await submit('Old');
  assert.deepEqual(Object.keys(old).sort(),['id','ok']);
  await call('PATCH',{rates:{...rates,priorityPercent:0},revision:1});
  assert.deepEqual(await submit('Old'),old);
  const fresh=await submit('New');
  const {items}=await call('GET',null,true,null);
  assert.equal(items.find(r=>r.id===old.id).suggestion.total,974);
  assert.equal(items.find(r=>r.id===fresh.id).suggestion.total,862);
});
