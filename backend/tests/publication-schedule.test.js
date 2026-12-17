import test from 'node:test';
import assert from 'node:assert/strict';
import {validPublicationTime,publicationState,isEffectivelyPublished,istanbulPublicationTime,publicationCalendarEntries,publicationMonthGrid} from '../../frontend/lib/publication-schedule.js';
const at='2027-01-01T09:00:00.000Z';
const time=offset=>new Date(Date.parse(at)+offset);
test('future schedule is private until the exact UTC instant',()=>{
 const p={published:false,scheduledAt:at};
 assert.equal(publicationState(p,time(-1)),'scheduled');
 assert.equal(isEffectivelyPublished(p,time(-1)),false);
 assert.equal(publicationState(p,time(0)),'due');
 assert.equal(isEffectivelyPublished(p,time(1)),false);
 assert.equal(isEffectivelyPublished({published:true},time(1)),true);
 assert.equal(publicationState({...p,deleted:true},time(1)),'trashed');
});
test('legacy drafts and manual publication remain unchanged and malformed times fail closed',()=>{
 assert.equal(publicationState({published:true},time(0)),'published');
 assert.equal(publicationState({published:false},time(0)),'draft');
 for(const invalid of [null,'','2027-02-30T09:00:00.000Z','2027-01-01T12:00:00+03:00','2027-01-01','nope']){
  assert.equal(validPublicationTime(invalid),false);
  assert.equal(isEffectivelyPublished({scheduledAt:invalid},time(1)),false);
 }
 assert.equal(validPublicationTime(at),true);
});
test('explicit Istanbul input normalizes to UTC without ambient machine timezone',()=>{
 assert.equal(istanbulPublicationTime('2027-01-01T12:00'),at);
 assert.equal(istanbulPublicationTime('2027-01-01T01:15'),'2026-12-31T22:15:00.000Z');
 for(const bad of ['2027-02-29T12:00','2027-01-01T24:00','2027-01-01','2027-13-01T12:00'])assert.equal(istanbulPublicationTime(bad),null);
});
test('calendar entries are deterministic, exclude trashed/manual projects and do not mutate records',()=>{
 const rows=[{slug:'b',title:'B',scheduledAt:at},{slug:'a',title:'A',scheduledAt:at},{slug:'old',title:'Old',scheduledAt:at,published:true},{slug:'trash',scheduledAt:at,deleted:true},{slug:'draft'}];
 const before=JSON.stringify(rows);
 assert.deepEqual(publicationCalendarEntries(rows).map(x=>x.slug),['a','b']);
 assert.equal(JSON.stringify(rows),before);
});

test('month grid starts Monday and handles leap years, year boundaries and invalid inputs',()=>{
 const jan=publicationMonthGrid('2027-01');assert.equal(jan[0].day,'2026-12-28');assert.equal(jan.filter(c=>c.inMonth).length,31);assert.equal(jan.length%7,0);
 const leap=publicationMonthGrid('2028-02');assert.equal(leap.filter(c=>c.inMonth).length,29);assert(leap.some(c=>c.day==='2028-02-29'&&c.inMonth));
 assert.deepEqual(publicationMonthGrid('2027-13'),[]);
});
