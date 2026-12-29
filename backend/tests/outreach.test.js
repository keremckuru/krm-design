import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDraft,recordContact,writeMessage} from '../../frontend/lib/outreach.js';
const form={name:'Ada',company:'North FC',service:'Kit design',channel:'email',stage:'research',
  notes:'private note',message:'private brief',email:'private@example.org',next:'call coach'};
const config={...initialDraft(form),line:'I liked the crest.',slug:'north'};
test('outreach is channel specific, only links public projects and excludes private fields',()=>{
  const project={slug:'north',title:'Nordic stripes',published:true};
  const result=writeMessage(form,config,[project]);
  assert.match(result.subject,/North FC/);
  assert.match(result.body,/Hi Ada,/);
  assert.match(result.body,/projects\/north/);
  assert.doesNotMatch(result.body,/private|coach/);
  for(const p of [{...project,published:false},{...project,deleted:true}]){
    const dm=writeMessage({...form,channel:'instagram'},config,[p]);
    assert.equal(dm.subject,'');
    assert.doesNotMatch(dm.body,/Nordic|projects\/north|Best,/);
  }
  assert.match(writeMessage({...form,channel:'linkedin'},config,[]).body,/briefs at North FC/);
  assert.match(writeMessage(form,{...config,lang:'tr',step:'proposal'},[]).body,/teklifte/);
});
test('manual contact planning crosses years, respects stage, clears final reminder and retains six records',()=>{
  let r=form;
  const draft={...config,...writeMessage(form,config,[])};
  for(let i=0;i<7;i++)r=recordContact(r,draft,'2026-12-29');
  assert.equal(r.reminder,'2027-01-03');
  assert.equal(r.outreach.log.length,6);
  assert.equal(initialDraft(r).step,'follow');
  assert.equal(r.stage,'sent');
  assert.equal(r.next,form.next);
  assert.equal(form.outreach,undefined);
  assert.equal(recordContact(r,{...draft,step:'last'},'2027-01-05').reminder,'');
});
