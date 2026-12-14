import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase} from '../src/database.js';
import {createApp} from '../src/app.js';
import {validDesignDate,formatDesignDate} from '../../frontend/lib/design-date.js';
import {filterPortfolio,readPortfolioState,portfolioDefaults} from '../../frontend/lib/portfolio-discovery.js';
import {chronologyCopy} from '../../frontend/lib/chronology-copy.js';

test('calendar validation and public formatting never invent displayed precision',()=>{
  for(const value of ['2025','2025-06','2024-02-29'])assert(validDesignDate(value));
  for(const value of ['0000','2025-13','2025-02-29','2025-04-31','2025-6'])assert(!validDesignDate(value));
  assert.deepEqual(['2025','2025-06','2025-06-15'].map(value=>formatDesignDate(value,'en-GB')),['2025','June 2025','15 June 2025']);
  for(const translations of Object.values(chronologyCopy))assert.equal(translations.split('|').length,14);
});

test('design sorting respects precision, stable fallbacks and the original upload-date URL',()=>{
  const rows=[{slug:'unknown'},{slug:'year',designDate:'2025'},{slug:'b',designDate:'2025-06-15'},
    {slug:'a',designDate:'2025-06-15'},{slug:'late',designDate:'2026',createdAt:'2024-01-01'},
    {slug:'early',designDate:'2024-12',createdAt:'2026-01-01'}].map(row=>({...row,published:true}));
  const sort=key=>filterPortfolio(rows,{...portfolioDefaults,sort:key}).map(p=>p.slug);
  assert.deepEqual(sort('design-newest'),['late','b','a','year','early','unknown']);
  assert.deepEqual(sort('design-oldest'),['early','b','a','year','late','unknown']);
  assert.deepEqual(sort('newest').slice(0,2),['early','late']);
  assert.equal(readPortfolioState({sort:'oldest'},rows).sort,'oldest');
  assert.deepEqual(sort('default'),rows.map(p=>p.slug));
});

test('bulk assignment is atomic and revision guarded; save, duplication and export preserve intended metadata',async t=>{
  const db=openDatabase(':memory:');t.after(()=>db.close());
  const origin='http://localhost:3100',token='b'.repeat(64);
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'qa@example.invalid',Date.now()+60000);
  const app=createApp({db,origin,mediaDir:process.cwd()});
  const call=(path,body,authorized=true)=>app(new Request(origin+'/api/'+path,{method:body?'POST':'GET',
    headers:{origin,'content-type':'application/json',...(authorized?{cookie:'krm-session='+token}:{})},...(body?{body:JSON.stringify(body)}:{})}));
  const initial=await (await call('projects')).json();
  const [a,b]=initial;
  const saved=await (await call('projects',{...a,designDate:'2025-06-15',descriptionEmphasis:{lead:true,closing:true}})).json();
  assert.equal(saved.designDate,'2025-06-15');
  const input={year:'2024',overwritePrecise:false,projects:[b,saved].map(({slug,revision})=>({slug,revision}))};
  assert.equal((await call('projects/design-year',input,false)).status,401);
  assert.equal((await call('projects/design-year',input)).status,409);
  assert.equal((await call('projects/design-year',{...input,overwritePrecise:true,projects:[input.projects[0],{...input.projects[1],revision:a.revision}]})).status,409);
  assert.equal((await (await call('projects')).json())[1].designDate,undefined);
  assert.equal((await call('projects/design-year',{...input,overwritePrecise:true})).status,200);
  const projects=await (await call('projects')).json();
  assert.deepEqual(projects.map(p=>p.slug),initial.map(p=>p.slug));
  assert.equal(projects[0].archiveId,a.archiveId);assert.equal(projects[0].createdAt,a.createdAt);
  const duplicate=await (await call('projects/duplicate',{slug:a.slug,revision:projects[0].revision})).json();
  assert.equal(duplicate.designDate,null);assert.deepEqual(duplicate.descriptionEmphasis,saved.descriptionEmphasis);
  const archive=await (await call('admin/archive/export')).json();
  assert.equal(archive.projects[0].designDate,'2024');
  assert.deepEqual(archive.projects[0].descriptionEmphasis,saved.descriptionEmphasis);
});
