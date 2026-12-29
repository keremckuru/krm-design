import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {createProjectsModule} from '../src/routes/projects.js';
import {createInquiriesModule,inquirySchema} from '../src/routes/inquiries.js';
import {acquisitionService,canAcquire,rightsTypes} from '../../frontend/lib/acquisition.js';
import {rightsCopy} from '../../frontend/lib/acquisition-copy.js';
import {filterPortfolio,readPortfolioState,portfolioQuery} from '../../frontend/lib/portfolio-discovery.js';
import {proposalDraft} from '../../frontend/lib/proposal.js';

const slug='sweden-acne',available={state:'available',original:true};
const body={service:acquisitionService,referenceSlug:slug,rights:'exclusive',budget:'I would like a quote',
  name:'Example',email:'example@example.org',message:'For one season in the local league.',company:'',website:'',deadline:''};
function setup(t){
  const db=localDatabase(openDatabase(':memory:'));
  t.after(()=>db.close());
  const deps={db,json:(data,status=200)=>({data,status}),auth:{rateLimit(){}},parseBody:request=>request.body,
    fail:(status,message)=>{throw Error(status+' '+message);}};
  const projects=createProjectsModule(deps);
  const {submit}=createInquiriesModule(deps);
  const get=async()=> (await projects.catalog()).data.find(p=>p.slug===slug);
  const change=async fields=>(await projects.patch({body:{revision:(await get()).revision,...fields}},slug)).data;
  return {db,projects,submit,get,change};
}
test('available originals only, explicit review, no automatic reservation or fee and stale links rejected',async t=>{
  const {submit,db,change,get}=setup(t);
  assert.equal(canAcquire(await get()),false);
  assert.equal((await submit({body})).status,409);
  await assert.rejects(change({acquisition:{state:'available',original:false}}));
  const project=await change({acquisition:available});
  assert.ok(canAcquire(project));
  const sent=await submit({body:{...body,referenceTitle:'forged',suggestion:{total:1}}});
  assert.deepEqual(Object.keys(sent.data).sort(),['id','ok']);
  assert.ok(canAcquire(await get()));
  const stored=JSON.parse((await db.prepare('SELECT data FROM inquiries WHERE id=?').get(sent.data.id)).data);
  assert.equal(stored.referenceTitle,project.title);
  assert.equal(stored.rights,'exclusive');
  assert.equal(stored.suggestion,undefined);
  assert.equal(proposalDraft(stored,'tr').packageName,'Münhasır lisans');
  for(const state of ['reserved','acquired']){
    await change({acquisition:{state,original:false}});
    assert.equal((await submit({body:{...body,name:'Someone else'}})).status,409);
    assert.deepEqual(await submit({body}),sent);
  }
  assert.equal((await db.prepare('SELECT count(*) AS n FROM inquiries').get()).n,1);
});
test('no leakage to commissions, duplicates or restored drafts',async t=>{
  const {projects,change,submit,get}=setup(t);
  const current=await change({acquisition:available});
  const input={body:{slug,revision:current.revision}};
  const copy=(await projects.duplicate(input)).data;
  assert.equal(copy.acquisition,undefined);
  await projects.remove(input);
  assert.equal((await submit({body})).status,409);
  const restored=(await projects.restore({body:{slug,revision:current.revision+1}})).data;
  assert.equal(restored.acquisition,undefined);
  await projects.save({body:{...restored,status:'Commissioned',published:true,acquisition:available}});
  assert.equal((await get()).acquisition,undefined);
  assert.equal((await submit({body})).status,409);
});
test('rights requests use a fixed project, strict intent and shareable availability filter',()=>{
  for(const extra of [{rights:'fake'},{rights:undefined},{referenceSlug:undefined},{service:'Kit design'},
    {brief:{timing:'priority',client:'club',count:1}}])assert.equal(inquirySchema.safeParse({...body,...extra}).success,false);
  for(const rights of rightsTypes)assert.ok(inquirySchema.safeParse({...body,rights}).success);
  const p={slug,status:'Concept',title:'Original',published:true,acquisition:available};
  const projects=[p,{...p,status:'Produced'},{...p,deleted:true},{...p,published:false},{...p,acquisition:null}];
  const state=readPortfolioState({availability:'available'},projects);
  assert.equal(portfolioQuery(state),'availability=available');
  assert.deepEqual(filterPortfolio(projects,state),[p]);
  for(const lang of 'en tr es de fr nb it pt nl hr sv da pl ja ko pt-BR ar zh-Hans id ru el bg uk th es-419'.split(' ')){
    assert.ok(Object.values(rightsCopy(lang)).every(Boolean));
  }
});
