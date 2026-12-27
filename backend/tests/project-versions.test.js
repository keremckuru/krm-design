import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../src/database.js';
import {localDatabase} from '../src/database-adapter.js';
import {createProjectsModule} from '../src/routes/projects.js';
import {restoreVersion} from '../../frontend/lib/content-intelligence.js';

test('private history pages stay scoped, restore through save, reject stale saves and exclude trash',async t=>{
  const raw=openDatabase(':memory:');
  t.after(()=>raw.close());
  const db=localDatabase(raw);
  const api=createProjectsModule({db,json:data=>data,parseBody:async body=>body,fail:(status,message)=>{throw Error(status+' '+message);}});
  const base={slug:'history-test',title:'Start',year:'2026',country:'Sweden',team:'Sweden',kind:'National',brand:'Nike',description:'Meadow',
    status:'Concept',images:['/images/kit.webp'],published:false,featured:false};
  let current=await api.save(base);
  for(let i=1;i<=6;i++)current=await api.save({...current,title:'Edit '+i});
  await api.save({...await api.save({...base,slug:'other-test'}),title:'Other'});
  const page=await api.versions(base.slug,null);
  assert.equal(page.revision,7);
  assert.deepEqual(page.items.map(x=>x.project.revision),[6,5,4,3]);
  const older=await api.versions(base.slug,String(page.next));
  assert.deepEqual(older.items.map(x=>x.project.revision),[2,1]);
  assert.equal(older.next,null);
  await assert.rejects(api.versions(base.slug,'1.2'),/400/);
  await assert.rejects(api.versions('nonexistent',null),/404/);
  const restore=restoreVersion(current,older.items[1].project);
  const saved=await api.save(restore);
  assert.equal(saved.title,base.title);
  assert.equal(saved.revision,8);
  await assert.rejects(api.save(restore),/409/);
  assert.equal((await api.versions(base.slug,null)).items[0].project.title,'Edit 6');
  await api.remove({slug:base.slug,revision:saved.revision});
  await assert.rejects(api.versions(base.slug,null),/404/);
});
