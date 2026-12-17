import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import sharp from 'sharp';
import {locales} from '../frontend/lib/locale-registry.js';
import {exhibitionCopy} from '../frontend/lib/exhibition-copy.js';
const require=createRequire(import.meta.url);
export async function runEditorialLocalesRegression({origin,cookie}){
 assert.equal(new URL(origin).hostname,'127.0.0.1');
 const {chromium}=require(require.resolve('playwright',{paths:[process.env.KRM_PLAYWRIGHT_DIR||process.cwd()]}));
 const browser=await chromium.launch({headless:true});
 const headers={cookie,origin,'content-type':'application/json'};
 const settings=async()=>{const r=await fetch(origin+'/api/settings',{headers});assert.equal(r.status,200);return r.json();};
 const original=await settings();
 const save=async exhibition=>{const r=await fetch(origin+'/api/settings',{method:'POST',headers,body:JSON.stringify({...await settings(),exhibition})});assert.equal(r.status,200,await r.clone().text());};
 const projects=await(await fetch(origin+'/api/catalog')).json();
 const slugs=projects.filter(p=>p.images?.[0]).slice(0,4).map(p=>p.slug);assert.equal(slugs.length,4);
 const img=await sharp({create:{width:320,height:400,channels:4,background:'#263D63'}}).webp().toBuffer();
 let checks=0;
 try{
  await save({enabled:true,title:'Editorial collection / 2026',description:'Four selected projects.',slugs});
  for(const [locale] of locales){
   const ctx=await browser.newContext({viewport:{width:390,height:844},locale,reducedMotion:'reduce',isMobile:true,hasTouch:true,serviceWorkers:'block'});
   try{
    await ctx.addCookies([{name:'krm-language',value:locale,url:origin},{name:'krm-theme',value:locale==='ar'||locale==='ru'?'dark':'light',url:origin}]);
    await ctx.route('**/*',route=>{const r=route.request();if(new URL(r.url()).origin!==new URL(origin).origin||!['GET','HEAD','OPTIONS'].includes(r.method()))return route.abort();return r.resourceType()==='image'?route.fulfill({status:200,contentType:'image/webp',body:img}):route.continue();});
    const page=await ctx.newPage();await page.goto(origin);
    assert.equal(await page.locator('.home-exhibition').count(),0);
    assert.equal(await page.locator('.home-hero').count(),1);
    await page.goto(origin+'/projects/collections');
    const ex=page.locator('.portfolio-collections-grid');await ex.waitFor();
    assert.equal(await page.locator('.portfolio-collection-nav a[aria-current="page"]').textContent().then(s=>s.trim()),exhibitionCopy('Collections',locale)||'Collections',locale);
    assert.ok(await ex.evaluate(el=>el.scrollWidth-el.clientWidth<=2),locale+' collection overflow');
    await page.goto(origin+'/projects?view=explore');
    const explore=page.locator('.archive-editorial-explore');await explore.waitFor();
    const rows=explore.locator('.explore-editorial-rows button');await rows.nth(1).waitFor();
    const nav=explore.locator('.explore-preview-mobile-nav');await nav.waitFor();
    const before=await explore.locator('.explore-editorial-art').getAttribute('href');
    await nav.locator('button').last().click();
    assert.notEqual(await explore.locator('.explore-editorial-art').getAttribute('href'),before,locale+' mobile navigation');
    assert.equal(await rows.nth(1).getAttribute('aria-pressed'),'true');
    assert.ok(await explore.evaluate(el=>el.scrollWidth-el.clientWidth<=2),locale+' Explore overflow');
    checks++;
   }finally{await ctx.close();}
  }
 }finally{await save(original.exhibition??null);await browser.close();}
 console.log('PASS '+checks+' editorial locale/mobile checks (Exhibition and Explore).');
}
