import test from 'node:test';
import assert from 'node:assert/strict';
import {growthReport} from '../src/growth-report.js';
import {mapFeature,leadStats,socialDefaults,formattedPost,shareLink,reorder} from '../../frontend/lib/growth.js';
const project={slug:'swe',team:'Sweden',title:'Sweden - Blomsterkrans',brand:'Nike × Studio',images:['/images/a.webp','/images/b.webp']};
test('growth excludes geography duplicates, old contacts and unpublished projects',()=>{
  const visible=new Map([[project.slug,project]]);
  const rows=[{day:'2026-12-01',data:JSON.stringify({'/projects/swe|mobile|direct':3,'/contact|mobile|direct':23})},
    {day:'2026-12-08',data:JSON.stringify({'/projects/swe|mobile|instagram':7,'@geo|/projects/swe|mobile|instagram|SE':7,
      '/projects/hidden|mobile|instagram':9,'/contact|mobile|instagram':3,'/info|mobile|internal':1})}];
  const g=growthReport(rows,visible,'2026-12-08','7');
  assert.deepEqual(g.brands,[{name:'Nike',views:7}]);
  assert.deepEqual(g.teams,[{name:'Sweden',views:7}]);
  assert.equal(g.trending[0].before,3);
  assert.deepEqual(g.social,{instagram:3,linkedin:0});
  assert.deepEqual(g.pages,{home:0,portfolio:0,contact:3,info:1});
  assert.deepEqual(growthReport(rows.slice(1),visible,'2026-12-08','7').trending,[]);
});
test('lead counts reflect actual web submissions, excluding trash and manual clients',()=>{
  const job={status:'completed',created:'2026-12-15T16:00:00Z'};
  assert.deepEqual(leadStats([job,{...job,manual:true},{...job,folder:'trash'},{...job,status:'new'},
    {...job,created:'2026-12-08T12:00:00Z'}],'2026-12-09','2026-12-15'),{inquiries:2,won:1});
});
test('Instagram copy keeps two-line heading, private order and first-party destinations',()=>{
  const plan={...socialDefaults(project),emoji:'🌼',caption:'meadow',destination:'contact'};
  assert.ok(formattedPost(project,plan).startsWith('sweden x nike x studio\nproject: blomsterkrans 🌼\n\nmeadow'));
  assert.equal(shareLink(plan,'https://example.org'),'https://example.org/contact?utm_source=instagram&utm_medium=story&utm_campaign=swe');
  assert.deepEqual(reorder(plan.order,0,1),[project.images[1],project.images[0]]);
  assert.deepEqual(plan.order,project.images);
});
test('map reconciles archive names and visitor country codes',()=>{
  const feature=name=>mapFeature({properties:{name},geometry:{type:'Polygon',coordinates:[[[10,20],[20,30],[10,20]]]}});
  assert.equal(feature('Turkey').code,'TR');
  assert.equal(feature('United States of America').code,'US');
  assert.equal(feature('Republic of Serbia').code,'RS');
  assert.ok(!feature('Sweden').path.includes('NaN'));
});
