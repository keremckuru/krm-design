'use strict';
// Local-only browser review. No admin credentials, no project submissions, no deploy.
const fs=require('node:fs'),path=require('node:path');
const root=process.cwd();
const localeCodes=['en','tr','es','de','fr','nb','it','pt','nl','hr','sv','da','pl','ja','ko','pt-BR','ar','zh-Hans','id','ru','es-419','el','bg','uk','th'];
const views={desktop:{viewport:{width:1440,height:900}},mobile:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}};
const selected=['en','tr','ar','zh-Hans','th'];
const quick=process.argv.includes('--quick');
const raw=process.env.KRM_QA_URL||'http://127.0.0.1:3000';
const base=new URL(raw);
if(base.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(base.hostname)||base.pathname!=='/'||base.username||base.password||base.search||base.hash)throw Error('QA accepts only a local HTTP application origin.');
if(!fs.existsSync(path.join(root,'frontend','lib','expanded-locales.js')))throw Error('Run from the KRM Design repository after Task 13/14.');
const candidates=[process.env.KRM_PLAYWRIGHT_DIR,root,path.dirname(__filename),process.env.TEMP&&path.join(process.env.TEMP,'krm-qa')].filter(Boolean);
let playwright; for(const dir of candidates){try{playwright=require(require.resolve('playwright',{paths:[dir]}));break;}catch{}}
if(!playwright)throw Error('Playwright not found. Install in a temporary directory, not the repository; set KRM_PLAYWRIGHT_DIR.');
const out=path.join(root,'.private','qa-v1.1',new Date().toISOString().replace(/[:.]/g,'-'));
fs.mkdirSync(out,{recursive:true});
const records=[], pending=[];
function add(result){records.push(result);console.log(result.status.padEnd(4),result.name,result.notes.length?'— '+result.notes.join('; '):'');fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({origin:base.origin,quick,checks:records},null,2));}
function result(name,notes,warnings=[]){add({name,status:notes.length?'FAIL':warnings.length?'WARN':'PASS',notes,warnings});if(warnings.length)console.log('     '+warnings.join('; '));}
async function settle(page){
 await page.locator('body').waitFor({state:'visible',timeout:10000});
 await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1200))]));
 await page.waitForTimeout(300);
}
async function contextFor(browser,locale,view){
 const c=await browser.newContext({...views[view],locale, colorScheme:'light',reducedMotion:'reduce',serviceWorkers:'block'});
 await c.addCookies([{name:'krm-language',value:locale,url:base.origin},{name:'krm-theme',value:'light',url:base.origin}]);
 await c.route('**/*',route=>/^(GET|HEAD|OPTIONS)$/.test(route.request().method())?route.continue():route.fulfill({status:204}));
 return c;
}
async function visit(page,route,locale,name,shot=false){
 const notes=[],warnings=[],errors=[];
 const listener=()=>errors.push('Uncaught page error');
 page.on('pageerror',listener);
 try{
  const response=await page.goto(new URL(route,base).href,{waitUntil:'domcontentloaded',timeout:25000});
  if(!response||response.status()>=400)notes.push('HTTP '+(response?.status()||'no response'));
  if(new URL(page.url()).origin!==base.origin||new URL(page.url()).pathname!==new URL(route,base).pathname)notes.push('Unexpected redirect');
  await settle(page);
  const info=await page.evaluate(()=>{
   const doc=document.documentElement;const width=doc.clientWidth;
   const rendered=[...document.images].filter(img=>{const r=img.getBoundingClientRect(); return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(img).visibility!=='hidden'});
   return {lang:doc.lang,dir:doc.dir,overflow:Math.max(doc.scrollWidth,document.body.scrollWidth)-width,bodyLength:document.body.innerText.trim().length,broken:rendered.filter(i=>i.complete&&i.naturalWidth===0).length,loading:rendered.filter(i=>!i.complete).length};
  });
  if(info.lang!==locale)notes.push('Expected lang '+locale+', got '+info.lang);
  if(info.dir!==(locale==='ar'?'rtl':'ltr'))notes.push('Incorrect direction '+info.dir);
  if(info.overflow>4)notes.push('Horizontal document overflow: '+info.overflow+'px');
  if(info.bodyLength<25)notes.push('Unexpectedly empty page');
  if(info.broken)warnings.push(info.broken+' visible image(s) failed');
  if(info.loading)warnings.push(info.loading+' visible image(s) still loading');
  if(shot||notes.length||warnings.length)await page.screenshot({path:path.join(out,name+'.png'),timeout:8000,animations:'disabled'}).catch(()=>warnings.push('Screenshot not available'));
 }catch(e){notes.push(e.name==='TimeoutError'?'Page timed out':'Page check could not complete');}
 finally{page.off('pageerror',listener);}
 if(errors.length)notes.push(errors.length+' uncaught page error(s)');
 result(name,notes,warnings);
}
async function themeCheck(browser){
 const c=await contextFor(browser,'en','desktop');const p=await c.newPage();const notes=[],warn=[];
 try{
  await p.goto(base.href,{waitUntil:'domcontentloaded',timeout:25000});await settle(p);
  const color=p.locator('button.footer-action').filter({has:p.locator('.day-color-chip')}).first();
  if(!await color.count())notes.push('Color-of-the-day control missing');
  else {
   for(const theme of ['pantone','light','pantone','light']){
    await color.click({timeout:5000});
    try{await p.waitForFunction(v=>document.documentElement.dataset.theme===v,theme,{timeout:1800});}catch{notes.push('Single click did not apply '+theme);break;}
   }
  }
  const toggle=p.locator('header .theme-toggle').first();
  if(await toggle.count()){await toggle.click({timeout:5000});await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark',null,{timeout:2500}); await p.reload({waitUntil:'domcontentloaded'});if(await p.locator('html').getAttribute('data-theme')!=='dark')notes.push('Dark theme not persisted');}
  else warn.push('Desktop theme control not found');
 }catch(e){notes.push('Theme interaction timed out or failed');}
 await c.close();result('theme-pantone-and-persistence',notes,warn);
}
async function languageMenu(browser){
 const c=await contextFor(browser,'en','mobile');const p=await c.newPage();const notes=[],warn=[];
 try{
  await p.goto(base.href,{waitUntil:'domcontentloaded',timeout:25000});await settle(p);
  await p.locator('.hamburger-btn').click({timeout:5000});
  const trigger=p.locator('#mobile-menu .language-select-trigger');
  await trigger.click({timeout:5000});
  // Verify all native names can be reached, not merely cookie-selected.
  const count=await p.getByRole('option').count(); if(count!==25)notes.push('Expected 25 language options, got '+count);
  await p.getByRole('option',{name:'العربية',exact:true}).click({timeout:5000});
  await p.waitForFunction(()=>document.documentElement.lang==='ar'&&document.documentElement.dir==='rtl',null,{timeout:5000});
  await p.keyboard.press('Escape');await p.reload({waitUntil:'domcontentloaded'});if(await p.locator('html').getAttribute('dir')!=='rtl')notes.push('Arabic locale not persisted');
 }catch{notes.push('Mobile menu or language change could not complete');}
 await c.close();result('mobile-language-switch',notes,warn);
}
async function projectCheck(browser){
 const c=await contextFor(browser,'en','desktop');const p=await c.newPage();let detail;
 try{await p.goto(new URL('/projects',base).href,{waitUntil:'domcontentloaded',timeout:25000});await settle(p);
 detail=await p.locator('a[href^="/projects/"]').evaluateAll(links=>links.map(a=>new URL(a.href)).filter(u=>/^\/projects\/[^/]+$/.test(u.pathname)&&u.origin===location.origin).map(u=>u.pathname)[0]||null);
 }catch{}finally{await c.close();}
 if(!detail){result('published-project-discovery',[],['No visible project link; detail review skipped. Verify local catalog.']);return;}
 for(const v of ['desktop','mobile'])for(const locale of ['en','ar']){
   const c=await contextFor(browser,locale,v); const p=await c.newPage(); await visit(p,detail,locale,'detail-'+locale+'-'+v,true);
   if(locale==='en'){
    const notes=[],warn=[];let step='navigation';try{
     const viewer=p.locator('.project-viewer[data-image-index]').first();
     const next=p.getByRole('button',{name:'Next image',exact:true}).filter({visible:true}).first();
     const prev=p.getByRole('button',{name:'Previous image',exact:true}).filter({visible:true}).first();
     if(await viewer.count()&&await next.count()&&await next.isEnabled()){
      const initial=await viewer.getAttribute('data-image-index');
      await next.click({timeout:5000});
      await p.waitForFunction(i=>document.querySelector('.project-viewer[data-image-index]')?.getAttribute('data-image-index')!==i,initial,{timeout:10000});
      await prev.click({timeout:5000});
      await p.waitForFunction(i=>document.querySelector('.project-viewer[data-image-index]')?.getAttribute('data-image-index')===i,initial,{timeout:10000});
     }else warn.push('Multi-image navigation unavailable on representative project');
     step='view modes';
     for(const mode of (v==='desktop'?['Spatial','Image gallery','Render view']:[])){
      const control=p.getByRole('button',{name:mode,exact:true}).filter({visible:true}).first();
      if(await control.count()){
       await control.click({timeout:4000});await p.waitForTimeout(400);
       if(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)>4)notes.push(mode+' mode overflows');
      }else if(mode==='Render view')warn.push('Optional render view absent; verify separately on a project with front/back renders');
     }
     step='return to image gallery';
     if(v==='desktop'){const gallery=viewer.getByRole('button',{name:'Image gallery',exact:true});if(await gallery.count())await gallery.click({timeout:5000});}
     step='open Darkroom';
     const inspect=p.locator('.project-image-inspect').filter({visible:true}).first();
     if(await inspect.count()){
      await inspect.click({timeout:5000});await p.locator('dialog.creative-darkroom-dialog[open]').waitFor({timeout:10000});
      await p.screenshot({path:path.join(out,'darkroom-'+v+'.png'),timeout:8000,animations:'disabled'});
      step='close Darkroom';
      await p.keyboard.press('Escape');
      await p.locator('dialog.creative-darkroom-dialog[open]').waitFor({state:'hidden',timeout:5000});
     }else notes.push('Darkroom control absent on representative project');
    }catch(e){notes.push('Gallery interaction failed at '+step+': '+e.name);}
    result('gallery-controls-'+v,notes,warn);
   }
   await c.close();
 }
}
(async()=>{
 let browser;
 try{
  const r=await fetch(base.href,{redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(r.status>=400||r.status>=300&&r.status<400)throw Error('Local frontend did not return a usable page: '+r.status);
  browser=await playwright.chromium.launch({headless:true});
  for(const locale of (quick?selected:localeCodes))for(const view of Object.keys(views))pending.push({locale,view,routes:['/','/projects']});
  for(const locale of ['en','tr','ar'])for(const view of Object.keys(views))pending.push({locale,view,routes:['/world','/about','/info','/contact']});
  let cursor=0;
  async function worker(){while(cursor<pending.length){const cell=pending[cursor++];const c=await contextFor(browser,cell.locale,cell.view);try{const p=await c.newPage();for(const route of cell.routes){const tag=route==='/'?'home':route.slice(1);await visit(p,route,cell.locale,tag+'-'+cell.locale+'-'+cell.view,selected.includes(cell.locale)&&['/','/projects','/world'].includes(route));}}finally{await c.close();}}}
  await Promise.all([worker(),worker()]);
  await themeCheck(browser);await languageMenu(browser);await projectCheck(browser);
 }catch(e){result('runner', ['Runner or local server unavailable: '+e.name]);console.error('Check that local servers and Chromium are running/installed.');}
 finally{await browser?.close();}
 const failed=records.filter(r=>r.status==='FAIL').length,warn=records.filter(r=>r.status==='WARN').length;
 console.log('RESULT',records.length-failed-warn,'PASS;',warn,'WARN;',failed,'FAIL');
 console.log('OUTPUT',out);
 console.log('Review screenshots and warnings; admin workflows and actual visual composition still require owner checks.');
 if(failed)process.exitCode=1;
})();
