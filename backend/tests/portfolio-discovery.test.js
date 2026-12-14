import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sortLabels,portfolioDefaults,portfolioOptions,readPortfolioState,portfolioQuery,filterPortfolio,relatedProjects,recentSlugs,chooseRandomProject,discoveryMetadata} from '../../frontend/lib/portfolio-discovery.js';
import {safeRead,safeWrite,validArchiveReturn} from '../../frontend/lib/portfolio-session.js';
import {randomProjectLabel} from '../../frontend/lib/discovery-copy.js';
const projects=[
 {slug:'z',title:'Zulu',team:'One',country:'Türkiye',brand:'Nike',kind:'Club',year:'2099',updated:'2099-01-01',createdAt:'2026-01-01',published:true,contentBlocks:[{category:'Inspiration',heading:'Heritage motif',images:[]}]},
 {slug:'a',title:'Alpha',team:'Two',country:'France',brand:'adidas',kind:'National',createdAt:'2026-02-01',published:true},
 {slug:'legacy-z',title:'Legacy Z',team:'One',country:'Türkiye',brand:'Puma',kind:'Club',year:'9999',updated:'2099-12-31',published:true},
 {slug:'legacy-a',title:'Legacy A',kind:'Custom',published:true},
 {slug:'draft',title:'Draft',team:'One',published:false},{slug:'trash',title:'Trashed',team:'One',published:true,deleted:true},
];
test('translated display-label collation follows active locale without mutating values or order',()=>{
 const values=['z','a','b'],label={z:'Österreich',a:'Åland',b:'Zürich'};
 const swedish=sortLabels(values,'sv',s=>label[s]);assert.deepEqual(swedish,['b','a','z']);
 assert.notDeepEqual(sortLabels(values,'de',s=>label[s]),swedish);assert.deepEqual(values,['z','a','b']);
 assert.deepEqual(sortLabels(['Team 10','Team 2'],'en'),['Team 2','Team 10']);
});
test('title/team/country/brand/category and inspiration metadata are searchable with intersecting filters',()=>{
 for(const q of ['zulu','One','Türkiye','Nike','Club','Inspiration','Heritage'])assert(filterPortfolio(projects,{...portfolioDefaults,q}).some(p=>p.slug==='z'));
 assert.equal(filterPortfolio(projects,{...portfolioDefaults,q:'Draft'}).length,0);
 const filtered=filterPortfolio(projects,{...portfolioDefaults,country:'Türkiye',team:'One',brand:'Nike',category:'Inspiration',kind:'Club'});assert.deepEqual(filtered.map(p=>p.slug),['z']);
 assert.equal(filterPortfolio(projects,{...portfolioDefaults,team:'One',country:'France'}).length,0);
 assert.deepEqual(discoveryMetadata(projects[0]).categories,['Club','Inspiration']);
});
test('all sorts are nonmutating, creation-based with unknown dates last and slug-stable',()=>{
 const before=JSON.stringify(projects),slugs=sort=>filterPortfolio(projects,{...portfolioDefaults,sort}).map(p=>p.slug);
 assert.deepEqual(slugs('default'),['z','a','legacy-z','legacy-a']);
 assert.deepEqual(slugs('newest'),['a','z','legacy-a','legacy-z']);assert.deepEqual(slugs('oldest'),['z','a','legacy-a','legacy-z']);
 assert.deepEqual(slugs('a-z'),['a','legacy-a','legacy-z','z']);assert.deepEqual(slugs('z-a'),['z','legacy-z','legacy-a','a']);assert.equal(JSON.stringify(projects),before);
});
test('URL roundtrips preserve page, view, query and filters; outdated or malformed parameters reset safely',()=>{
 const state={...portfolioDefaults,q:'heritage & craft',page:2,team:'One',country:'Türkiye',kind:'Club',brand:'Nike',category:'Inspiration',sort:'oldest',view:'explore'};
 assert.deepEqual(readPortfolioState(new URLSearchParams(portfolioQuery(state)),projects),state);
 assert.deepEqual(readPortfolioState({page:'-2',team:'deleted-team',sort:'bad',view:'detail',q:['ambiguous']},projects),portfolioDefaults);
 assert.equal(readPortfolioState({page:'99999999999'},projects).page,1);assert.equal(readPortfolioState({q:'x'.repeat(500)},projects).q.length,300);
 assert.equal(portfolioQuery(portfolioDefaults),'');assert(portfolioOptions(projects).category.includes('Inspiration'));
});
test('related projects prioritize team/country/brand/category, exclude unsafe rows and duplicates',()=>{
 const related=relatedProjects(projects[0],[...projects,projects[2]],4);assert.equal(related[0].slug,'legacy-z');assert.equal(new Set(related.map(p=>p.slug)).size,related.length);assert(!related.some(p=>['z','draft','trash'].includes(p.slug)));
 assert.deepEqual(relatedProjects({slug:'unknown',kind:'Other'},projects),[]);
});
test('recent identifiers are bounded, unique, revisits first and invalid stored shapes safe',()=>{
 assert.deepEqual(recentSlugs(['a','b','a','c','d','e','f'],'b'),['b','a','c','d','e','f']);
 assert.deepEqual(recentSlugs({unexpected:true},'a'),['a']);assert.deepEqual(recentSlugs(['../bad',null,'good'],'current'),['current','good']);
 const storage={getItem:()=>{throw Error('Disabled');},setItem:()=>{throw Error('Disabled');}};assert.equal(safeRead(storage,'x'),null);assert.doesNotThrow(()=>safeWrite(storage,'x',{}));
 assert.equal(validArchiveReturn({url:'https://attacker.example',y:5}),null);assert.equal(validArchiveReturn({url:'/projects/x',y:5}),null);assert.deepEqual(validArchiveReturn({url:'/projects?page=2',y:-3}),{url:'/projects?page=2',y:0});
});
test('continuous random discovery excludes current and unsafe projects, prefers fresh eligible projects and handles tiny pools',()=>{
 assert.equal(chooseRandomProject(projects,{current:'z',recent:['a','legacy-z'],random:()=>0}).slug,'legacy-a');
 assert.equal(chooseRandomProject([projects[0]],{current:'z'}),null);assert.equal(chooseRandomProject([]),null);assert.equal(chooseRandomProject([projects[0]]).slug,'z');
 assert.equal(chooseRandomProject([projects[0],projects[1]],{current:'z',recent:['a'],random:()=>.99}).slug,'a');
 for(const locale of ['tr','es','de','fr','nb','it','pt','nl','hr','sv','da','pl','ja','ko'])assert.notEqual(randomProjectLabel(locale),randomProjectLabel('en'));
});
test('project-slider interaction blocks hover/focus/touch races, swipe clicks and resumes after inactivity',async()=>{
 const source=await readFile(new URL('../../frontend/components/use-project-interaction.js',import.meta.url),'utf8');
 const signature='export function useProjectInteraction() {';const fn=new Function('useRef',source.slice(source.indexOf(signature)).replace('export function','function')+';return useProjectInteraction;')((value)=>({current:value}));
 const interaction=fn(),event={pointerType:'mouse',target:{closest:()=>null},clientX:0,clientY:0};
 assert(interaction.canAdvance());interaction.handlers.onPointerEnter(event);assert(!interaction.canAdvance());interaction.handlers.onPointerLeave();assert(!interaction.canAdvance());
 interaction.pauseFor(-1);assert(interaction.canAdvance());interaction.handlers.onFocusCapture();assert(!interaction.canAdvance());interaction.handlers.onBlurCapture({currentTarget:{contains:()=>false},relatedTarget:null});interaction.pauseFor(-1);assert(interaction.canAdvance());
 interaction.handlers.onPointerDownCapture({...event,pointerType:'touch'});assert(!interaction.canAdvance());interaction.handlers.onPointerMoveCapture({...event,clientX:30});interaction.handlers.onPointerUpCapture();let prevented=false;interaction.handlers.onClickCapture({detail:1,preventDefault:()=>prevented=true,stopPropagation(){}});assert(prevented);interaction.pauseFor(-1);assert(interaction.canAdvance());
});
test('sharing uses canonical localized URLs, native share, cancellation and clipboard fallback safely',async()=>{
 const source=await readFile(new URL('../../frontend/components/project-discovery.jsx',import.meta.url),'utf8');
 const signature=' async function share(){',start=source.indexOf(signature)+signature.length,end=source.indexOf(' function random()',start);
 const block=source.slice(start,end);const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const share=new AsyncFunction('navigator','current','locale','setFeedback','t',block.slice(0,block.lastIndexOf('}')));
 let payload,feedback='',copied='';const set=value=>feedback=value,t=value=>value;
 await share({share:async data=>payload=data},{slug:'safe-project',title:'Safe project'},'tr',set,t);assert.equal(payload.url,'https://krmdesign.vercel.app/projects/safe-project?lang=tr');assert.equal(feedback,'Shared');
 await share({share:async()=>{throw Object.assign(Error('Cancelled'),{name:'AbortError'});},clipboard:{writeText:()=>assert.fail('Cancelled share must not copy')}},{slug:'safe-project'},'en',set,t);assert.equal(feedback,'');
 await share({share:async()=>{throw Error('Unsupported');},clipboard:{writeText:async value=>copied=value}},{slug:'safe-project'},'en',set,t);assert.equal(copied,'https://krmdesign.vercel.app/projects/safe-project');assert.equal(feedback,'Link copied.');
 await share({clipboard:{writeText:async()=>{throw Error('Denied');}}},{slug:'safe-project'},'en',set,t);assert.equal(feedback,'Could not copy link.');
});


test('faceted filters only offer compatible published projects',async()=>{
 const {facetedPortfolioOptions}=await import('../../frontend/lib/portfolio-discovery.js');
 const options=facetedPortfolioOptions(projects,{...portfolioDefaults,team:'One'});
 assert.deepEqual(options.country,['Türkiye']);
 assert.deepEqual(options.brand,['Nike','Puma']);
 assert.deepEqual(options.kind,['All','Club']);
 assert(options.team.includes('Two'));
});

test('faceted filters respect brand, search and active selections',async()=>{
 const {facetedPortfolioOptions}=await import('../../frontend/lib/portfolio-discovery.js');
 const options=facetedPortfolioOptions(projects,{...portfolioDefaults,brand:'adidas'});
 assert.deepEqual(options.team,['Two']);
 assert.deepEqual(options.country,['France']);

 const search=facetedPortfolioOptions(projects,{...portfolioDefaults,q:'Alpha'});
 assert.deepEqual(search.brand,['adidas']);

 const conflict=facetedPortfolioOptions(projects,{...portfolioDefaults,team:'One',country:'France'});
 assert(conflict.team.includes('One'));
 assert(conflict.team.includes('Two'));
});
