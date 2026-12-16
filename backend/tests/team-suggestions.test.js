import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildTeamSuggestions,findTeamSuggestions,selectTeamSuggestion} from '../../frontend/lib/team-suggestions.js';
const row=(team,country,extra={})=>({team,country,...extra});
test('team suggestions include saved drafts, exclude trash, deduplicate case and country aliases without inventing spelling',()=>{
  const source=[row('Fenerbahçe','Türkiye'),row('Fenerbahçe','Türkiye',{published:false}),row('FENERBAHÇE','Turkey'),row('Ajax','Netherlands'),row('Ajax','Netherlands',{deleted:true}),row('Old team','Germany',{deleted:true}),row('', 'France'),row(null,null),row('x'.repeat(101),'France')];
  const before=JSON.stringify(source);
  const suggestions=buildTeamSuggestions(source);
  assert.equal(suggestions.length,2);
  const fener=suggestions.find(item=>item.team==='Fenerbahçe');
  assert.equal(fener.country,'Türkiye');assert.equal(fener.count,3);
  assert.deepEqual(buildTeamSuggestions([...source].reverse()).sort((a,b)=>a.key.localeCompare(b.key)),[...suggestions].sort((a,b)=>a.key.localeCompare(b.key)));
  assert.equal(JSON.stringify(source),before);
});
test('same-name teams in different countries remain distinct, including football nations',()=>{
  const suggestions=buildTeamSuggestions([row('Rangers','Scotland'),row('Rangers','England'),row('Rangers','United Kingdom'),row('Rangers','GB-SCT'),row('Rangers','')]);
  assert.equal(suggestions.length,4);
  assert.equal(suggestions.find(item=>item.country==='GB-SCT'||item.country==='Scotland').count,2);
  assert.equal(findTeamSuggestions(suggestions,'Rangers').length,4);
});
test('search supports accents, case and prefix ranking, finds all teams via typing and keeps options bounded',()=>{
  const teams=buildTeamSuggestions([row('Fenerbahçe','Türkiye'),row('İstanbulspor','Türkiye'),row('Manchester City','England'),row('Manchester United','England'),row('City','Australia'),...Array.from({length:24},(_,i)=>row('Club '+i,'France'))]);
  assert.equal(findTeamSuggestions(teams,'fenerbahce','tr')[0].team,'Fenerbahçe');
  assert.equal(findTeamSuggestions(teams,'istanbul','tr')[0].team,'İstanbulspor');
  assert.deepEqual(findTeamSuggestions(teams,'city').map(i=>i.team),['City','Manchester City']);
  assert.equal(findTeamSuggestions(teams,'Club').length,8);
  assert.equal(findTeamSuggestions(teams,'Club 23')[0].team,'Club 23');
  assert.equal(findTeamSuggestions(teams,'unknown').length,0);
});
test('explicit selection fills only a new project with an actual saved country and preserves everything else',()=>{
  const project={slug:'new',team:'',country:'Türkiye',brand:'Nike',description:'untouched',published:false};
  const suggestion={team:'Ajax',country:'Netherlands'};
  const selected=selectTeamSuggestion(project,suggestion,{isNew:true});
  assert.deepEqual(selected,{...project,team:'Ajax',country:'Netherlands'});
  assert.deepEqual(selectTeamSuggestion(project,suggestion,{isNew:false}),{...project,team:'Ajax'});
  assert.deepEqual(selectTeamSuggestion(project,{team:'Unknown',country:''},{isNew:true}),{...project,team:'Unknown'});
  assert.equal(selectTeamSuggestion(project,null,{isNew:true}),project);
  assert.equal(project.country,'Türkiye');
});
