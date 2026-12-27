import test from 'node:test';
import assert from 'node:assert/strict';
import {quote,money,cents,clients,events,replyText,changedFields,commissionDraft,monthDays,todayInTurkey,totals,unreadCount,toEditor} from '../../frontend/lib/business-studio.js';

const sample={name:'Member',email:'test@example.org',notes:'internal',message:'Private brief',workTitle:'Sweden - Blomsterkrans',team:'Sweden',folder:'inbox',read:false,
  currency:'EUR',quantity:2,unit:12345,extras:50,discount:10,paid:1000,status:'new',due:'2027-01-02',reminder:'2026-12-31'};
test('quote calculator handles decimal commas, cent rounding, partial payment and limits',()=>{
  const form=toEditor(sample);
  assert.deepEqual(quote(form),{total:24730,received:1000,balance:23730,deposit:12365});
  assert.equal(quote({...form,unit:'50,01',quantity:1}).deposit,2521);
  for(const bad of ['1e3','1,000.00','-20','1.333','100000000'])assert.ok(Number.isNaN(cents(bad)));
  for(const bad of [{discount:'300'},{paid:'250'},{quantity:'2.5'},{quantity:0}])assert.equal(quote({...form,...bad}),null);
  assert.deepEqual(changedFields(sample,form),{});
  assert.deepEqual(changedFields(sample,{...form,unit:'12,21'}),{unit:1221});
  assert.match(money(100,'EUR','en'),/1\.00/);
});
test('client groups do not mix currencies, declined quotes or trash',()=>{
  const rows=[sample,{...sample,email:sample.email.toUpperCase(),folder:'archive',currency:'USD'},
    {...sample,folder:'trash'},{...sample,status:'declined',email:'other@example.org'}];
  assert.deepEqual(clients(rows).map(g=>g.length),[2,1]);
  assert.deepEqual(totals(rows).map(([k,s])=>[k,s.quoted]),[['EUR',24730],['USD',24730]]);
  assert.equal(unreadCount(rows),2);
});
test('agenda includes only active inbox jobs on civil dates in Istanbul',()=>{
  assert.equal(todayInTurkey(new Date('2026-12-31T21:00:00Z')),'2027-01-01');
  assert.deepEqual(events([sample,{...sample,status:'completed'},{...sample,folder:'archive'}]).map(e=>e.date),[sample.reminder,sample.due]);
  assert.equal(monthDays('2028-02').at(-1),'2028-02-29');
  assert.equal(monthDays('2027-01').indexOf('2027-01-01'),4);
});
test('only project metadata enters draft, and reply templates keep notes private',()=>{
  const draft=commissionDraft(sample,'2027');
  assert.equal(draft.published,false);
  assert.equal(draft.status,'Commissioned');
  assert.equal(draft.slug,'sweden-blomsterkrans');
  assert.doesNotMatch(JSON.stringify(draft),/Member|internal|example|Private|EUR/);
  assert.match(replyText(toEditor(sample),'offer','tr'),/247,30/);
  assert.match(replyText(toEditor(sample),'offer','en'),/247\.30/);
  assert.equal(replyText({...toEditor(sample),unit:'bad'},'offer','en'),'');
  for(const lang of ['en','tr'])for(const kind of ['offer','brief','follow','decline'])
    assert.doesNotMatch(replyText(toEditor(sample),kind,lang),/internal|Private brief/);
});
