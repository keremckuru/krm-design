import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
export async function runArchiveStateRegression({origin,cookie,db,fixturePrefix}){
 assert.equal(new URL(origin).hostname,'127.0.0.1');
 const {chromium}=require(require.resolve('playwright',{paths:[process.env.KRM_PLAYWRIGHT_DIR||process.cwd()]}));
 const browser=await chromium.launch({headless:true});
 const seed=JSON.parse(db.prepare('SELECT data FROM projects ORDER BY position LIMIT 1').get().data);
 const slugs=Array.from({length:40},(_,i)=>fixturePrefix+'-pagination-'+String(i).padStart(2,'0'));
 try{
  // Existing smoke runner supplies an isolated disposable database only.
  for(const [i,slug] of slugs.entries())db.prepare('INSERT INTO projects(slug,data,published,deleted,position,updated) VALUES(?,?,?,?,?,?)').run(slug,JSON.stringify({...seed,slug,title:'Archive pagination fixture '+String(39-i).padStart(2,'0'),images:[seed.images[0]],published:true,homepage:false,featured:false,createdAt:undefined,renderViews:undefined,kitCollection:undefined}),1,0,2000+i,new Date().toISOString());
  const ctx=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  try{
   const i=cookie.indexOf('=');await ctx.addCookies([{name:cookie.slice(0,i),value:cookie.slice(i+1),url:origin},{name:'krm-language',value:'en',url:origin}]);
   await ctx.route('**/*',route=>new URL(route.request().url()).origin!==new URL(origin).origin||route.request().resourceType()==='image'||!['GET','HEAD','OPTIONS'].includes(route.request().method())?route.abort():route.continue());
   const page=await ctx.newPage();
   const base=origin+'/projects?q=Archive+pagination+fixture';
   await page.goto(base);await page.locator('.portfolio-card').first().waitFor();
   const counts=await page.locator('.public-archive-stats dd').allTextContents();
   assert.equal(await page.locator('.portfolio-card').count(),36);
   await page.getByRole('button',{name:'Next page',exact:true}).click();await page.waitForURL(u=>u.searchParams.get('page')==='2');
   await page.waitForFunction(()=>document.querySelectorAll('.portfolio-card').length===4);
   const expected=await page.locator('.portfolio-card .card-caption').first().getAttribute('href');
   await page.reload();await page.locator('.portfolio-card').first().waitFor();
   assert.equal(new URL(page.url()).searchParams.get('page'),'2');assert.equal(await page.locator('.portfolio-card').count(),4);assert.equal(await page.locator('.portfolio-card .card-caption').first().getAttribute('href'),expected);
   await page.goto(origin+expected);await page.goto(base+'&page=2');
   assert.deepEqual(await page.locator('.public-archive-stats dd').allTextContents(),counts,'Archive counts must be independent of project navigation');
   await page.goto(base+'&view=explore&page=2');const explore=page.locator('.archive-editorial-explore');await explore.waitFor();
   assert.equal(await explore.locator('.explore-editorial-rows button').count(),20);
   await explore.locator('.explore-editorial-rows button').nth(3).click();
   const chosen=await explore.locator('.explore-editorial-art').getAttribute('href');
   await page.reload();await page.waitForFunction(href=>document.querySelector('.explore-editorial-art')?.getAttribute('href')===href,chosen);
   assert.equal(new URL(page.url()).searchParams.get('page'),'2');
   await page.goto(origin+'/admin');await page.locator('.studio-nav button[aria-label="Projects"]').click();
   const rows=page.locator('#project-sidebar .admin-project-row[data-project]');await rows.first().waitFor();
   const actual=await rows.evaluateAll(els=>els.map(el=>el.dataset.project).filter(s=>s.includes('-pagination-')));
   assert.deepEqual(actual,slugs,'Default admin order must match saved portfolio order, not alphabetic titles');
  }finally{await ctx.close();}
 }finally{await browser.close();for(const slug of slugs)db.prepare('DELETE FROM projects WHERE slug=?').run(slug);}
 console.log('PASS archive state regression: grid page reload, counts, Explore selection restore and admin order.');
}
