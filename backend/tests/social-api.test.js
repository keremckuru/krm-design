import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {createSocialModule} from '../src/routes/social.js';
import {socialDefaults} from '../../frontend/lib/growth.js';
test('social plans are admin-only, isolated from portfolio data and protected against stale saves',async t=>{
  const db=localDatabase(openDatabase(':memory:'));
  t.after(()=>db.close());
  const social=createSocialModule({db,auth:{requireAdmin(req){if(!req.admin)throw Error('unauthorized');}},
    json:value=>value,parseBody:req=>req.body,fail:status=>{throw Error(String(status));}});
  const project=await db.prepare('SELECT data FROM projects WHERE deleted=0 LIMIT 1').get();
  const plan={...socialDefaults(JSON.parse(project.data)),state:'planned',date:'2027-01-01',caption:'private'};
  const save=body=>social({admin:true,method:'POST',body});
  for(const method of ['GET','POST'])await assert.rejects(social({method}),/unauthorized/);
  for(const invalid of [{post:'https://example.org'},{date:''},{taps:-5},{order:['/images/foreign.webp']},{published:true}]){
    await assert.rejects(save({...plan,...invalid}));
  }
  const saved=await save(plan);
  assert.equal(saved.revision,1);
  await assert.rejects(save(plan),/409/);
  assert.deepEqual(await social({admin:true,method:'GET'}),[saved]);
  assert.equal((await db.prepare('SELECT data FROM projects WHERE slug=?').get(plan.slug)).data,project.data);
  await db.prepare('UPDATE projects SET deleted=1 WHERE slug=?').run(plan.slug);
  assert.deepEqual(await social({admin:true,method:'GET'}),[]);
});
