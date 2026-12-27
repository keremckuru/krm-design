import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewArchive,nextIssue,suggestions,similarProjects,restoreVersion} from '../../frontend/lib/content-intelligence.js';

const project={slug:'sweden',title:'Sweden - Blomsterkrans',team:'Sweden',country:'Sweden',kind:'National',
  status:'Concept',year:'2026',brand:'Nike',images:['/images/one.webp'],published:true,revision:7,
  description:'Midsummer',designDate:'2026-12',palette:{primary:'#fffafa',secondary:'#454545'},
  instagramUrl:'https://www.instagram.com/p/example/',contentBlocks:[{category:'Inspiration',heading:'Summer',images:[{src:'/images/two.webp'}]}]};
const norway={...project,slug:'norway',title:'Norway',country:'Norway',team:'Norway',brand:'Nike × Studio',description:' ',published:false};
test('checks saved projects and matches shared sources across galleries and stories',()=>{
  assert.deepEqual(reviewArchive([project,{...norway,deleted:true}])[0].missing,[]);
  const rows=reviewArchive([project,norway],new Set(['/images/two.webp']));
  assert.deepEqual(rows[0].missing,['duplicate','broken']);
  assert.deepEqual(rows[1].broken,['/images/two.webp']);
  assert.equal(nextIssue(rows,'sweden','description'),norway);
  assert.equal(nextIssue(rows,'norway','description'),undefined);
  assert.equal(nextIssue(rows,'norway','all'),project);
  const partial=reviewArchive([{...project,designDate:'2026-13',palette:{primary:'#FFFFFF'},instagramUrl:'bad',contentBlocks:[]}]);
  assert.deepEqual(partial[0].missing,['colors','inspiration','date','instagram']);
});
test('recommendations follow country, national team, brand and design year without hidden members',()=>{
  const list=[project,norway,{...norway,slug:'old',deleted:true}];
  const groups=suggestions(norway,list);
  assert.deepEqual(groups.map(g=>g.title),['Nordic Collection','Scandinavian Heritage','National Teams','Nike Concepts','2026 Designs']);
  assert.ok(groups.every(g=>g.members.length===2));
  assert.deepEqual(similarProjects(norway,list),[project]);
  assert.equal(suggestions(norway,[norway]).length,0);
});
test('restore replaces authored fields without taking stale publication or identity metadata',()=>{
  const previous={...norway,slug:project.slug,revision:1,palette:{primary:'#666666'},deleted:true,scheduledAt:'future',order:19,kitCollection:{id:'old'}};
  const restored=restoreVersion(project,previous);
  assert.equal(restored.revision,7);
  assert.equal(restored.published,true);
  assert.equal(restored.order,undefined);
  assert.equal(restored.kitCollection,undefined);
  assert.equal(restored.deleted,undefined);
  assert.equal(restored.scheduledAt,undefined);
  assert.equal(restored.palette.secondary,null);
  assert.deepEqual(restored.palette.additional,[]);
  assert.equal(restored.title,'Norway');
  assert.throws(()=>restoreVersion(project,norway));
});
