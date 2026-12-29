import test from 'node:test';
import assert from 'node:assert/strict';
import {proposalData,proposalDraft} from '../../frontend/lib/proposal.js';
import {changedFields,toEditor,money} from '../../frontend/lib/business-studio.js';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {createBusinessModule} from '../src/routes/business.js';

const scope={service:'Full Creative Package',images:5,priority:true};
const form={id:'ab12cd34-test',name:'İpek',company:'Demo',email:'private@example.org',message:'private',
  notes:'private',budget:'private',suggestion:{unit:999},service:'Kit design',quoteScope:scope,
  unit:'5.55',extras:'1.01',quantity:2,discount:'1',paid:'1.11',currency:'EUR'};
test('proposal: bilingual scope, Istanbul date, private field exclusion and odd-cent payments',()=>{
  for(const lang of ['tr','en']){
    const draft=proposalDraft(form,lang);
    const result=proposalData(form,draft,lang,new Date('2026-12-28T22:05:00Z'));
    assert.equal(result.code,'KRM-20261229-AB12CD34');
    assert.match(result.details,/CLO 3D/);
    assert.match(result.details,/5 /);
    assert.match(result.details,lang==='tr'?/Öncelikli/:/Priority/);
    assert.doesNotMatch(JSON.stringify(result),/private|999|suggestion|unit|notes|message|discount|budget/);
    for(const [key,cents] of Object.entries({total:1111,deposit:556,paid:111,balance:1000,dueNow:445,final:555}))
      assert.equal(result[key],money(cents,'EUR',lang));
    assert.equal(proposalData({...form,paid:'12'},draft,lang),null);
    assert.equal(proposalData(form,{...draft,details:' '},lang),null);
  }
});
test('proposal: applied scope survives saving without altering requested package',async t=>{
  const db=localDatabase(openDatabase(':memory:'));
  t.after(()=>db.close());
  const biz=createBusinessModule({db,auth:{requireAdmin(){}},parseBody:r=>r.body,json:x=>x,fail:n=>{throw Error(String(n));}});
  const call=(method,body,id)=>biz({method,body},new URL('http://localhost/'),id);
  const row=await call('POST',{name:form.name,email:form.email,company:'',service:'Kit design',message:''});
  const changes=changedFields(row,{...toEditor(row),quoteScope:scope,unit:'5.55'});
  await call('PATCH',{revision:0,changes},row.id);
  const saved=(await call('GET')).items[0];
  assert.equal(saved.service,'Kit design');
  assert.deepEqual(saved.quoteScope,scope);
  assert.deepEqual(changedFields(saved,toEditor(saved)),{});
  await assert.rejects(call('PATCH',{revision:1,changes:{quoteScope:{...scope,images:77}}},row.id));
});
