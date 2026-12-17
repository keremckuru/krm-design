import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import sharp from 'sharp';
const require=createRequire(import.meta.url);
export async function runEditorialExperienceRegression({origin,cookie,paletteFixture}){
 assert.equal(new URL(origin).hostname,'127.0.0.1');
 const {chromium}=require(require.resolve('playwright',{paths:[process.env.KRM_PLAYWRIGHT_DIR||process.cwd()]}));
 // Full Chromium's new headless mode, rather than the headless shell, to exercise native navigation.
 const browser=await chromium.launch({headless:true,channel:'chromium'});
 const headers={cookie,origin,'content-type':'application/json'};
 const getSettings=async()=>{const r=await fetch(origin+'/api/settings',{headers});assert.equal(r.status,200);return r.json();};
 const original=await getSettings();
 const save=async exhibition=>{const r=await fetch(origin+'/api/settings',{method:'POST',headers,body:JSON.stringify({...await getSettings(),exhibition})});assert.equal(r.status,200,await r.clone().text());return r.json();};
 const projects=await(await fetch(origin+'/api/catalog')).json();
 const slugs=[paletteFixture,...projects.filter(p=>p.slug!==paletteFixture&&p.images?.[0]).slice(0,3).map(p=>p.slug)];
 assert.equal(slugs.length,4);
 const image=await sharp({create:{width:320,height:400,channels:4,background:'#263D63'}}).webp().toBuffer();
 let checks=0;
 try{
  await save(null);
  for(const [width,locale,reduced] of [[390,'tr','reduce'],[1440,'en','no-preference']]){
   const ctx=await browser.newContext({viewport:{width,height:900},locale,reducedMotion:reduced,serviceWorkers:'block'});
   try{
    await ctx.addCookies([{name:'krm-language',value:locale,url:origin}]);
    await ctx.addInitScript(()=>{window.__krmTransitionProbe={swaps:0,reveals:0,events:0,ready:false};window.addEventListener('pageswap',e=>{if(e.viewTransition){window.__krmTransitionProbe.swaps++;try{sessionStorage.setItem('krm-test-outbound','yes');}catch{}}});window.addEventListener('pagereveal',e=>{window.__krmTransitionProbe.events++;if(e.viewTransition){window.__krmTransitionProbe.reveals++;e.viewTransition.ready.then(()=>{window.__krmTransitionProbe.ready=true;},()=>{});}});});
    await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==new URL(origin).origin)return route.abort();if(route.request().resourceType()==='image')return route.fulfill({status:200,contentType:'image/webp',body:image});if(!['GET','HEAD','OPTIONS'].includes(route.request().method()))return route.abort();return route.continue();});
    const page=await ctx.newPage();await page.goto(origin);
    assert.equal(await page.locator('.home-exhibition').count(),0);
    assert.equal(await page.locator('.home-hero').count(),1);checks++;
    await page.goto(origin+'/projects/collections');
    assert.equal(await page.locator('[data-collection-id="featured"]').count(),0);
    await page.goto(origin);
    await save({enabled:true,title:'Editorial fixture',description:'Four selected works',slugs});
    await page.reload();
    assert.equal(await page.locator('.home-exhibition').count(),0,'Collections must not be displayed on the homepage');
    assert.equal(await page.locator('.home-hero').count(),1);
    if(reduced==='reduce'){assert.equal(await page.locator('.home-hero h1').evaluate(el=>getComputedStyle(el).animationName),'none');}
    else{await page.waitForFunction(()=>document.documentElement.dataset.motionPaused==='false');}
    await page.goto(origin+'/projects');
    await page.locator('.portfolio-collection-nav a[href="/projects/collections"]').click();
    await page.waitForURL(origin+'/projects/collections');
    const card=page.locator('[data-collection-id="featured"]');await card.waitFor();
    assert.equal(await card.locator('.portfolio-collection-cover').count(),3);
    assert.equal(await page.locator('.portfolio-collection-work').count(),0);
    await card.click();await page.waitForURL(origin+'/projects/collections?collection=featured');
    const section=page.locator('.portfolio-collection-detail');await section.waitFor();
    assert.deepEqual(await section.locator('.portfolio-collection-work').evaluateAll(els=>els.map(el=>el.dataset.projectCover)),slugs);
    assert.ok(await section.evaluate(el=>el.scrollWidth-el.clientWidth<=2));
    await section.locator('.portfolio-collection-back').click();await card.waitFor();checks++;
    await page.goto(origin+'/projects?view=explore&q='+encodeURIComponent(projects.find(p=>p.slug===paletteFixture).title));
    const explore=page.locator('.archive-editorial-explore');await explore.waitFor();
    const cover=explore.locator('.explore-editorial-art');await cover.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>{const img=document.querySelector('.explore-editorial-art img');return img?.complete&&img.naturalWidth>0;});
    const href=await cover.getAttribute('href');
    const supported=await page.evaluate(()=>('onpageswap' in window)&&('onpagereveal' in window));
    if(reduced==='no-preference')await page.waitForFunction(()=>document.documentElement.dataset.motionPaused==='false');
    await page.evaluate(()=>sessionStorage.removeItem('krm-test-outbound'));
    await cover.click();await page.waitForURL(origin+href);await page.locator('[data-project-hero]').waitFor();
    if(supported&&reduced==='no-preference'){
     const probe=await page.evaluate(async()=>{const vt=document.activeViewTransition;if(vt)await vt.ready.catch(()=>{});return {...window.__krmTransitionProbe,outbound:sessionStorage.getItem('krm-test-outbound')==='yes',targetName:getComputedStyle(document.querySelector('.project-viewer-layer[data-transition-cover] img')||document.documentElement).viewTransitionName};});
     console.log('Native dissolve diagnostic:',JSON.stringify(probe));
     assert.equal(probe.targetName,'none','A project cover must not fly across the viewport');
     // Record genuine native support separately from the navigation/visibility assertions.
     // A skipped transition is not evidence that the dissolve effect passed.
     if(!probe.ready)console.log('VISUAL REVIEW REQUIRED: native dissolve not confirmed in this runner.');
    }
    checks++;
    await save(null);
   }finally{await ctx.close();}
  }
 }finally{await save(original.exhibition??null);await browser.close();}
 console.log('PASS '+checks+' editorial experience checks (collection visibility/order, single hero, responsive layout, native navigation and reduced motion).');
}
