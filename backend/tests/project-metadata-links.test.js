import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectMetadataLinks} from '../../frontend/lib/project-metadata-links.js';
import {readPortfolioState,filterPortfolio} from '../../frontend/lib/portfolio-discovery.js';

const row=(slug,team,country,brand,extra={})=>({slug,team,country,brand,title:slug,kind:'Club',published:true,...extra});
const query=href=>new URL(href,'https://example.invalid').searchParams;
const matches=(href,projects)=>filterPortfolio(projects,readPortfolioState(query(href),projects.filter(p=>p.published&&!p.deleted))).map(p=>p.slug);

test('project metadata links use encoded archived values with independently clickable brands',()=>{
 const p=row('one','Fenerbahçe & Co.','Türkiye','adidas x Acne Studios');
 const all=[p,row('two','Fenerbahçe & Co.','Türkiye','adidas'),row('three','Other','Türkiye','Acne Studios'),row('four','Other','France','adidas'),row('draft','Fenerbahçe & Co.','Türkiye','adidas',{published:false}),row('trash','Fenerbahçe & Co.','Türkiye','adidas',{deleted:true})];
 const links=projectMetadataLinks(p,all);
 assert.equal(links.team.label,p.team);assert.equal(query(links.team.href).get('team'),p.team);
 assert.equal(query(links.country.href).get('country'),p.country);assert.equal(links.country.translate,true);
 assert.deepEqual(links.brands.map(b=>b.label),['adidas','Acne Studios']);
 assert.deepEqual(matches(links.team.href,all),['one','two']);
 assert.deepEqual(matches(links.country.href,all),['one','two','three']);
 assert.deepEqual(matches(links.brands[0].href,all),['one','two','four']);
 assert.deepEqual(matches(links.brands[1].href,all),['one','three']);
 assert(!links.team.href.includes('& Co.'));
});
test('same named teams are disambiguated by saved country and national label avoids repetitive geography',()=>{
 const a=row('a','Rangers','Scotland','Nike'),b=row('b','Rangers','England','Nike'),c=row('c','Rangers','Scotland','adidas',{published:false});
 const national=row('national','Norway','Norway','Nike',{kind:'National'}),club=row('club','Norway','Norway','Nike');
 const all=[a,b,c,national,club];
 const team=projectMetadataLinks(a,all).team;
 assert.equal(query(team.href).get('country'),'Scotland');assert.deepEqual(matches(team.href,all),['a']);
 const n=projectMetadataLinks(national,all);
 assert.equal(n.team.label,'National team');assert.equal(n.team.translate,true);
 assert.equal(query(n.team.href).get('kind'),'National');assert.deepEqual(matches(n.team.href,all),['national']);
 assert.deepEqual(matches(n.country.href,all),['national','club']);
});
test('brand canonical spelling matches the actual archive options, including structured and legacy identities',()=>{
 const p=row('a','Ajax','Netherlands','ADIDAS × Acne Studios',{brandIdentity:{primary:'ADIDAS',collaborations:['Acne Studios']}});
 const all=[p,row('b','Other','France','adidas'),row('c','Other','France','adidas × ACNE STUDIOS')];
 const links=projectMetadataLinks(p,all);
 assert.equal(links.brands[0].label,'ADIDAS');
 assert.deepEqual(matches(links.brands[0].href,all),['a','b','c']);
 assert.deepEqual(matches(links.brands[1].href,all),['a','c']);
 const reversed=projectMetadataLinks(p,[...all].reverse());
 assert.deepEqual(reversed,links);
});
test('private, missing, empty and sentinel metadata cannot create broad or misleading archive links',()=>{
 const draft=row('draft','Hidden','France','Nike',{published:false}),deleted=row('trash','Hidden','France','Nike',{deleted:true});
 const blank=row('blank','','',''),reserved=row('reserved','__all','All countries','__all');
 const all=[draft,deleted,blank,reserved];
 for(const p of [draft,deleted,row('missing','Missing','France','Nike'),blank])assert.deepEqual(projectMetadataLinks(p,all),{team:null,country:null,brands:[]});
 const links=projectMetadataLinks(reserved,all);assert.equal(links.team.href,null);assert.equal(links.country.href,null);assert.equal(links.brands[0].href,null);
});
