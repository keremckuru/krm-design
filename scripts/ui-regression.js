import {archive} from './project-zip-fixture.js';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const localeCodes=['en','tr','es','de','fr','nb','it','pt','nl','hr','sv','da','pl','ja','ko','pt-BR','ar','zh-Hans','id','ru','es-419','el','bg','uk','th'];
const check=(value,message)=>assert.ok(value,message);
export async function runUIRegression({origin,cookie,paletteFixture}){
  const base=new URL(origin);
  assert.equal(base.hostname,'127.0.0.1','Browser regression requires isolated loopback fixtures');
  const {chromium}=require(require.resolve('playwright',{paths:[process.env.KRM_PLAYWRIGHT_DIR||process.cwd()]}));
  const browser=await chromium.launch({headless:true});
  let checks=0;
  async function session(locale,width,height,admin=false,mobile=false){
    const ctx=await browser.newContext({viewport:{width,height},locale,reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,serviceWorkers:'block'});
    const cookies=[{name:'krm-language',value:locale,url:origin},{name:'krm-theme',value:'light',url:origin}];
    if(admin){const i=cookie.indexOf('=');cookies.push({name:cookie.slice(0,i),value:cookie.slice(i+1),url:origin});}
    await ctx.addCookies(cookies);
    await ctx.route('**/*',route=>new URL(route.request().url()).origin!==base.origin||!['GET','HEAD','OPTIONS'].includes(route.request().method())?route.abort():route.continue());
    return ctx;
  }
  try{
    const gallery=await session('en',1440,900,true);
    try{
      const page=await gallery.newPage();
      await page.goto(origin+'/admin');
      await page.locator('.studio-nav button[aria-label="Website Settings"]').click();
      const panel=page.locator('.krm-rotation');
      await panel.locator('summary').click();
      await panel.getByRole('button',{name:'Manual',exact:true}).click();
      await panel.getByRole('button',{name:'Weekly auto'}).click();
      await panel.getByRole('button',{name:/Editor.s pool/}).click();
      await panel.locator('input[type=search]').fill('xyz-nonexistent-gallery-test');
      await panel.getByText('No matching projects').waitFor();
      await panel.getByRole('button',{name:'Done',exact:true}).click();
      console.log('PASS weekly gallery settings and pool search');
    }finally{await gallery.close();}
    const admin=await session('en',1440,900,true);
    try{
      const page=await admin.newPage();
      await page.goto(origin+'/admin');
      const calendar=page.locator('.studio-publication-calendar');await calendar.waitFor();
      const month=await calendar.locator('[aria-live]').textContent();
      await calendar.getByRole('button',{name:'Next month'}).click();
      assert.notEqual(await calendar.locator('[aria-live]').textContent(),month);
      await calendar.getByRole('button',{name:'Previous month'}).click();
      assert.equal(await calendar.locator('[aria-live]').textContent(),month);checks++;
      await page.locator('.studio-nav button[aria-label="Projects"]').click();
      const rows=page.locator('#project-sidebar .admin-project-row .admin-project');
      await rows.nth(2).waitFor();
      for(let i=0;i<30;i++){
        const button=rows.nth(i%3);
        const label=await button.locator('span').first().textContent();
        await button.click();
        await page.waitForFunction(()=>document.querySelectorAll('#project-sidebar .admin-project[aria-current="true"]').length===1);
        await button.getAttribute('aria-current').then(v=>assert.equal(v,'true'));
        assert.equal(await page.locator('.kit-editor').count(),1,'Kit editor must not multiply');
        assert.equal(await page.locator('.render-editor').count(),1,'Render editor must not multiply');
        assert.equal(await page.locator('.editor-action-title strong').textContent(),label,'Selected editor must match project');
        checks++;
      }
      // Exercise the actual editor against this run's loopback fixtures only.
      const tools=page.locator('.krm-tools').first();
      const dialog=page.locator('dialog.krm-dialog[open]');
      const action=(scope,name)=>scope.getByRole('button',{name,exact:true});
      const title=page.locator('.editor-action-title strong');
      const selectedTitle=await title.innerText();
      const selectedSlug=await page.locator('[data-project]:has(.admin-project[aria-current=true])').getAttribute('data-project');
      const search=page.locator('#project-sidebar .admin-search-input');
      await search.fill(selectedTitle.slice(0,3));
      await page.reload();
      await page.locator('[data-project="'+selectedSlug+'"] .admin-project[aria-current=true]').waitFor();
      assert.equal(await search.inputValue(),selectedTitle.slice(0,3));
      await search.fill('');checks++;
      await action(tools,'Import from ChatGPT').click();
      const input=dialog.locator('textarea');
      await input.fill('{"published":true}');
      assert.equal(await action(dialog,'Apply to editor').isDisabled(),true);
      await input.fill('{"title":"Studio test title","brand":"adidas × Studio"}');
      await action(dialog,'Apply to editor').click();
      assert.equal(await title.innerText(),'Studio test title');
      await action(tools,'Undo').click();assert.equal(await title.innerText(),selectedTitle);
      await action(tools,'Redo').click();assert.equal(await title.innerText(),'Studio test title');
      await action(tools,'Undo').click();checks++;
      // The real upload service never receives these requests. Test the editor,
      // WebP conversion and transfer flow on loopback with a synthetic ticket.
      const zipData=archive([
        ['project.json',JSON.stringify({title:'ZIP preview',inspiration:[{heading:'Sky',description:'Blue'}]})],
        ['inspiration-01.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')],
        ['instagram.txt','Private caption']
      ]);
      const zip={name:'project.zip',mimeType:'application/zip',buffer:Buffer.from(await zipData.arrayBuffer())};
      const uploadURL=origin+'/test-studio-zip-transfer';
      let sent=0;
      await page.route(origin+'/api/transfers',route=>route.fulfill({json:{url:uploadURL,token:'fixture'}}),{times:1});
      await page.route(uploadURL,route=>{
        sent++;
        assert.ok(route.request().postDataBuffer().includes('inspiration-01.webp'));
        return route.fulfill({json:{url:'/api/media/abcd.webp',width:1,height:1}});
      },{times:1});
      await action(tools,'Import from ChatGPT').click();
      await dialog.locator('input[type=file]').setInputFiles({...zip,buffer:Buffer.from('invalid')});
      await dialog.getByRole('alert').waitFor();
      assert.equal(await action(dialog,'Apply to editor').isDisabled(),true);
      await dialog.locator('input[type=file]').setInputFiles(zip);
      await dialog.locator('.krm-package-image img').waitFor();
      assert.equal(await dialog.locator('figcaption strong').innerText(),'Sky');
      for(const width of [390,1440]){
        await page.setViewportSize({width,height:850});
        assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      }
      assert.equal(sent,0);
      const before=await page.locator('.content-block-editor').count();
      await action(dialog,'Apply to editor').click();
      await dialog.waitFor({state:'hidden',timeout:10000});
      assert.equal(sent,1);
      assert.equal(await title.innerText(),'ZIP preview');
      assert.equal(await page.locator('.content-block-editor').count(),before+1);
      assert.equal(await page.locator('.content-block-editor').last().locator('.block-image-description input').first().inputValue(),'Sky');
      await action(tools,'Undo').click();
      assert.equal(await page.locator('.content-block-editor').count(),before);
      assert.equal(await title.innerText(),selectedTitle);
      await page.setViewportSize({width:1440,height:900});checks++;
      await action(tools,'Templates').click();
      await action(dialog,'Jordan').click();
      assert.equal(await page.locator('.brand-editor input').first().inputValue(),'Jordan');
      await action(tools,'Undo').click();checks++;
      const quick=page.locator('[data-project="'+selectedSlug+'"] .krm-quick');
      await quick.click();
      await dialog.locator('input').first().fill('Studio quick test');
      // Keep the read-only rule for every other request. Only two revision-checked
      // title changes to the selected loopback fixture can reach the real API.
      const fixtureURL=origin+'/api/projects/'+selectedSlug;
      const allowedTitles=['Studio quick test',selectedTitle];
      await page.route(fixtureURL,route=>{
        const req=route.request();
        if(req.method()!=='PATCH'||req.url()!==fixtureURL)return route.fallback();
        const data=req.postDataJSON();
        if(!allowedTitles.length||data.title!==allowedTitles[0]||!Number.isInteger(data.revision)
          ||Object.keys(data).sort().join(',')!=='revision,title')return route.abort();
        allowedTitles.shift();
        return route.continue();
      },{times:2});
      const update=page.waitForResponse(response=>response.request().method()==='PATCH'&&response.url()===fixtureURL,{timeout:10000});
      await action(dialog,'Save changes').click();
      const response=await update;
      if(!response.ok())throw Error('Quick edit returned '+response.status()+' '+(await response.text()).slice(0,250));
      await dialog.waitFor({state:'hidden',timeout:5000});
      assert.equal(await title.innerText(),'Studio quick test');
      await action(page,'Undo quick edit').click();
      await page.waitForFunction(expected=>document.querySelector('.editor-action-title strong')?.innerText===expected,selectedTitle);
      assert.equal(allowedTitles.length,0);checks++;
      await action(tools,'Version history').click();
      await dialog.locator('.ci-version summary').first().click({timeout:8000});
      await action(dialog,'Apply version to editor').first().click();
      assert.equal(await title.innerText(),'Studio quick test');
      await action(tools,'Undo').click();
      assert.equal(await title.innerText(),selectedTitle);checks++;
      await action(tools,'Smart collections').click();
      await dialog.locator('.ci-version summary').first().click({timeout:8000});
      assert.ok(await dialog.locator('.ci-members').first().isVisible());
      await action(dialog,'Close').click();checks++;
      await page.locator('.studio-nav button[aria-label="Content health"]').click();
      const center=page.locator('.ci-center');
      await center.locator('.ci-tiles button').filter({hasText:'Missing Instagram link'}).click();
      await center.locator('.ci-row').first().click({timeout:8000});
      await page.locator('.ci-queue').waitFor();
      await page.locator('.ci-queue button').first().click();
      await center.waitFor();
      await page.locator('.studio-nav button[aria-label="Projects"]').click();
      await page.locator('[data-project="'+selectedSlug+'"] .admin-project').first().click();checks++;
      await page.setViewportSize({width:390,height:844});
      await action(tools,'Bulk upload').click();
      const image=await page.screenshot({type:'png'});
      await dialog.locator('input[type=file]:not([webkitdirectory])').setInputFiles(
        ['10.png','2.png'].map(name=>({name,mimeType:'image/png',buffer:image})));
      await dialog.locator('.krm-folder').waitFor();
      assert.match(await dialog.locator('.krm-folder small').innerText(),/2\.png/);
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Mobile bulk upload must fit the viewport');
      await action(dialog,'Close').click();
      await page.setViewportSize({width:1440,height:900});checks++;
      const language=page.locator('.studio-language-controls select');
      assert.equal(await language.evaluate(el=>getComputedStyle(el).borderRadius),'9px');
      await language.focus();
      await language.press('Alt+ArrowDown');
      await language.press('Escape');
      assert.equal(await language.inputValue(),'en');
      await language.selectOption('tr');
      await page.waitForFunction(()=>document.querySelector('.visibility-card h3')?.textContent==='Yayınlama');
      const publish=page.locator('.visibility-card .visibility-group input').first();
      if(await publish.isChecked())await publish.uncheck();
      const schedule=page.locator('.studio-schedule-field input');await schedule.waitFor();
      const future=new Date(Date.now()+86400000+10800000).toISOString().slice(0,16);
      await schedule.fill(future);assert.equal(await schedule.inputValue(),future);
      await page.getByRole('button',{name:'Planı iptal et'}).click();assert.equal(await schedule.inputValue(),'');checks++;
      const editor=page.locator('.project-palette-editor');await editor.locator('xpath=..').evaluate(el=>{el.open=true;});await editor.waitFor();
      const extras=editor.locator('.palette-extra-row');const initial=await extras.count();
      await editor.getByRole('button',{name:'Renk ekle +',exact:true}).click();assert.equal(await extras.count(),initial+1);
      await extras.last().locator('input[type=text]').fill('#123456');
      await editor.getByRole('button',{name:'Renk ekle +',exact:true}).click();await extras.last().locator('input[type=text]').fill('#ABCDEF');
      await extras.last().getByRole('button',{name:'Rengi öne taşı'}).click();assert.equal(await extras.nth(initial).locator('input[type=text]').inputValue(),'#ABCDEF');
      await extras.nth(initial).getByRole('button',{name:'Rengi kaldır'}).click();await extras.nth(initial).getByRole('button',{name:'Rengi kaldır'}).click();assert.equal(await extras.count(),initial);checks++;
      const heights=await page.locator('.studio-header-actions select,.studio-header-actions button').evaluateAll(els=>els.map(el=>Math.round(el.getBoundingClientRect().height)));
      assert.equal(new Set(heights).size,1,'Studio header controls should have matching heights'); checks++;
    }finally{await admin.close();}
    const annual=await session('en',390,844,true,true);
    try{
      const a=await annual.newPage();
      await a.goto(origin+'/admin');
      await a.locator('.studio-publication-calendar').waitFor();
      await a.locator('.studio-nav button[aria-label="Collections"]').click({timeout:6000});
      await a.locator('.annual-editor summary').click();
      await a.getByLabel('Annual year').fill('1998');
      const pick=a.getByLabel('Add an editor’s pick');
      await pick.selectOption(paletteFixture,{timeout:8000});
      const fixture=await a.screenshot({clip:{x:0,y:0,width:140,height:200}});
      await a.route('**/api/media/**',route=>route.fulfill({body:fixture,contentType:'image/png'}));
      await a.getByRole('button',{name:'Preview annual'}).click();
      const reader=a.locator('.annual-reader');
      const printed=reader.locator('canvas[data-ready=true]');
      await printed.waitFor({timeout:10000});
      assert.ok(await reader.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      const download=a.waitForEvent('download',{timeout:7000});
      await reader.getByRole('button',{name:'Download Story'}).click({timeout:6000});
      assert.match((await download).suggestedFilename(),/1998-01-cover.png/);
      for(let i=0;i<12;i++){
        const next=reader.getByRole('button',{name:'Next page'});
        if(!await next.count())break;
        await next.click();await printed.waitFor({timeout:7000});
        assert.deepEqual(await printed.evaluate(c=>[c.width,c.height]),[1080,1920]);
      }
      await reader.getByRole('button',{name:'Replay'}).click({timeout:5000});
      await reader.getByRole('button',{name:'Close preview'}).click();
      checks++;console.log('PASS annual private mobile preview, 1080x1920 artwork, PNG and replay');
    }finally{await annual.close();}
    const jobs=await session('en',1440,900,true);
    try{
      const page=await jobs.newPage();
      const endpoint=origin+'/api/admin/business';
      const headers={cookie,origin,'content-type':'application/json'};
      assert.equal((await fetch(endpoint)).status,401);
      const added=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({
        name:'Studio Fixture',email:'business@example.org',company:'Local',message:'Keep private',service:'Kit design'
      })});
      assert.equal(added.status,201);
      const job=await added.json(),url=endpoint+'/'+job.id;
      // One local test job only. No external links, mail clients or project writes.
      await page.route(url,route=>{
        const r=route.request();
        if(r.method()!=='PATCH'||r.url()!==url)return route.fallback();
        return route.continue();
      });
      await page.goto(origin+'/admin');
      await page.locator('.studio-nav button[aria-label="Inbox"]').click();
      const biz=page.locator('.business'),dialog=biz.locator('dialog[open]');
      const click=(scope,name)=>scope.getByRole('button',{name,exact:true}).click({timeout:8000});
      await click(biz,'Prospects');
      await page.setViewportSize({width:390,height:844});
      await click(biz,'+ Add prospect');
      await dialog.getByLabel('Contact or team').fill('Prospect Fixture');
      await dialog.getByLabel('Handle or profile').fill('@sample');
      await dialog.getByLabel('Stage').selectOption('sent');
      await dialog.getByLabel('Follow-up date').fill('2027-12-01');
      await dialog.getByText('Outreach Studio',{exact:true}).click();
      await dialog.getByLabel('Personal opening line').fill('Your crest caught my eye.');
      const draftText=dialog.getByLabel('Message draft',{exact:true});
      assert.match(await draftText.inputValue(),/Your crest caught my eye/);
      await draftText.fill('A custom introduction');
      await dialog.getByLabel('Follow up in').selectOption('7');
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await page.route(endpoint,route=>route.request().method()==='POST'?route.continue():route.fallback());
      const created=page.waitForResponse(r=>r.url()===endpoint&&r.request().method()==='POST');
      await click(dialog,'Save prospect');
      const prospect=await (await created).json();
      await page.route(endpoint+'/'+prospect.id,route=>route.request().method()==='PATCH'?route.continue():route.fallback());
      await biz.locator('.biz-row').filter({hasText:'Prospect Fixture'}).click({timeout:8000});
      assert.equal(await dialog.getByLabel('Handle or profile').inputValue(),'@sample');
      await dialog.getByText('Outreach Studio',{exact:true}).click();
      assert.equal(await draftText.inputValue(),'A custom introduction');
      page.once('dialog',d=>d.accept());
      await click(dialog,'Mark as sent today');
      assert.ok(await dialog.getByLabel('Last contact').inputValue());
      assert.equal(await dialog.getByRole('button',{name:'Copy message'}).count(),1);
      await dialog.getByLabel('Email',{exact:true}).fill('lead@example.org');
      page.once('dialog',d=>d.accept());
      await click(dialog,'Convert to job');
      await dialog.getByLabel('Project title').waitFor({timeout:8000});
      assert.match(await dialog.innerText(),/@sample/);
      await dialog.locator('.contact-log summary').click({timeout:7000});
      assert.match(await dialog.innerText(),/A custom introduction/);checks++;
      console.log('PASS Outreach Studio mobile editing, persistence, follow-up and private conversion');
      await click(dialog,'Close');
      await dialog.waitFor({state:'hidden'});checks++;
      await page.setViewportSize({width:1440,height:900});
      await click(biz,'Inbox');
      const row=biz.locator('.biz-row').filter({hasText:'Studio Fixture'});
      await row.click({timeout:8000});
      await dialog.getByLabel('Project title').fill('Nordic brief');
      await dialog.getByLabel('Private notes').fill('Owner eyes only');
      await dialog.getByLabel('Unit price').fill('125,50');
      await dialog.getByLabel('Designs',{exact:true}).fill('2');
      await dialog.getByLabel('Status',{exact:true}).selectOption('in_progress');
      await dialog.getByLabel('Source',{exact:true}).selectOption('referral');
      await dialog.getByLabel('Received to date').fill('51');
      await dialog.locator('input[type=date]').last().waitFor();
      await dialog.getByLabel('Delivery date').fill('2027-03-04');
      await click(dialog,'Save job');
      await dialog.getByText('Job saved.',{exact:true}).waitFor({timeout:8000});
      assert.match(await dialog.locator('.biz-ledger').innerText(),/251\.00/);
      await dialog.locator('.biz-reply summary').click();
      await dialog.getByLabel('Template',{exact:true}).selectOption('offer');
      const body=await dialog.getByLabel('Reply preview').inputValue();
      assert.match(body,/251\.00/);assert.doesNotMatch(body,/Owner eyes only|Keep private/);checks++;
      await dialog.locator('.review-editor summary').click();
      const proofImage=await page.screenshot({type:'png',clip:{x:0,y:0,width:100,height:100}});
      await dialog.locator('.review-editor input[type=file]').setInputFiles({name:'proof.png',mimeType:'image/png',buffer:proofImage});
      await dialog.getByRole('button',{name:/Create private link/}).click({timeout:8000});
      const link=await dialog.getByLabel('Private link').inputValue({timeout:8000});
      const guest=await session('en',390,844,false,true);
      try{
        const review=await guest.newPage();
        await review.route(origin+'/api/review',r=>r.continue());
        await review.goto(link);
        await review.locator('.proof-frame img').waitFor({timeout:10000});
        assert.ok(await review.locator('.proof-frame img').evaluate(el=>el.decode().then(()=>el.naturalWidth>0)));
        assert.doesNotMatch(await review.locator('main').innerText(),/Owner eyes only|Keep private|business@example/);
        assert.ok(await review.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await click(review,'Request changes');
        await review.locator('textarea').fill('Please revise the collar');
        await click(review,'Send feedback');
        await review.getByText('Changes requested',{exact:true}).waitFor({timeout:8000});
      }finally{await guest.close();}
      await click(dialog,'Close');
      await page.reload();
      await row.click({timeout:8000});
      await dialog.getByText('Please revise the collar',{exact:true}).waitFor({timeout:8000});
      await dialog.getByRole('button',{name:'Archive',exact:true}).click({timeout:8000});checks++;
      console.log('PASS private design review, mobile feedback and unread inbox');
      await dialog.waitFor({state:'hidden',timeout:8000});
      await click(biz,'Archive');
      await row.click();
      await click(dialog,'Move to trash');
      await dialog.waitFor({state:'hidden',timeout:8000});
      await click(biz,'Trash');
      await row.click();
      await click(dialog,'Restore to inbox');
      await dialog.waitFor({state:'hidden',timeout:8000});checks++;
      await page.reload();
      await row.waitFor({timeout:8000});
      await page.setViewportSize({width:390,height:844});
      await click(biz,'Sales');
      const report=biz.locator('.sales');
      await report.getByLabel('Sales source').selectOption('referral');
      await report.getByLabel('Reporting currency').selectOption('EUR');
      assert.match(await report.locator('.sales-stats').innerText(),/200\.00/);
      await report.locator('.sales-month').filter({hasText:'51.00'}).click({timeout:6000});
      await report.locator('[aria-live] button').filter({hasText:'Studio Fixture'}).waitFor({timeout:6000});
      assert.ok(await report.evaluate(el=>el.scrollWidth<=el.clientWidth+1));checks++;
      await click(biz,'Delivery calendar');
      assert.ok(await biz.locator('.biz-grid').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await click(biz,'Clients');
      await biz.locator('.biz-client summary').filter({hasText:'business@example.org'}).click();
      await row.click();
      assert.equal(await dialog.getByLabel('Private notes').inputValue(),'Owner eyes only');
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await click(dialog,'Start project draft');
      await page.locator('.editor-action-title strong').filter({hasText:'Nordic brief'}).waitFor({timeout:8000});
      assert.doesNotMatch(await page.locator('.admin-layout > section').innerText(),/business@example.org|Owner eyes only|Keep private/);
      checks++;
    }finally{await jobs.close();}
    const growthTimeout=setTimeout(()=>{
      console.error('Growth browser checks exceeded 90 seconds');
      process.exit(1);
    },90000);
    growthTimeout.unref();
    const social=await session('en',390,844,true);
    try{
      const page=await social.newPage();
      page.setDefaultTimeout(12000);
      const api=origin+'/api/admin/social';
      assert.equal((await fetch(api)).status,401);
      await page.route(api,route=>{
        const req=route.request();
        if(req.method()!=='POST')return route.fallback();
        return req.url()===api&&req.postDataJSON().caption==='local test caption'?route.continue():route.abort();
      });
      await page.goto(origin+'/admin');
      const diagnostics=[];
      page.on('pageerror',err=>diagnostics.push(err.message));
      page.on('response',r=>{if(r.url()===api)diagnostics.push('Social API '+r.status());});
      await page.waitForFunction(()=>!document.querySelector('.studio-nav button[aria-label="Instagram Studio"]').disabled&&document.querySelector('.studio-metrics strong')?.textContent!=='0');
      await page.locator('.studio-nav button[aria-label="Instagram Studio"]').click();
      const editor=page.locator('section.growth.social');
      await editor.waitFor({timeout:8000}).catch(async err=>{throw Error(err.message+' '+diagnostics.join(' ')+' '+(await page.locator('body').innerText()).slice(0,500));});
      const selection=editor.locator('select').first();
      await selection.selectOption({index:1});
      const plannedSlug=await selection.inputValue();
      await editor.getByLabel('Story',{exact:true}).fill('local test caption');
      await editor.getByLabel('Post status').selectOption('planned');
      await editor.getByLabel('Post date').fill('2027-01-03');
      await editor.getByLabel('Destination').selectOption('contact');
      await editor.getByRole('button',{name:'Save plan'}).click();
      await editor.getByText('Plan saved.',{exact:true}).waitFor({timeout:8000});
      assert.ok(await editor.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'Mobile plan should fit');
      await page.reload();
      await editor.locator('.social-preview').waitFor();
      assert.equal(await selection.inputValue(),plannedSlug);
      assert.equal(await editor.getByLabel('Story',{exact:true}).inputValue(),'local test caption');
      assert.ok((await editor.innerText()).includes('/contact?utm_source=instagram'));checks++;
      console.log('PASS saved Instagram plan and reloaded selection');
      await page.route(url=>url.origin===origin&&url.pathname==='/api/admin/analytics',route=>route.fulfill({json:{
        enabled:true,views:5,projectViews:2,updated:'2026-12-26T12:00:00Z',sources:{instagram:3},
        countries:{configured:true,known:5,unknown:0,values:{TR:4,SE:1}},
        growth:{start:'2026-12-20',days:5,priorDays:2,pages:{home:1,portfolio:0,info:0,contact:2},
          social:{instagram:1,linkedin:0},brands:[],teams:[],trending:[]}
      }}));
      await page.locator('.studio-nav button[aria-label="Analytics"]').click();
      const report=page.locator('.insights');
      await report.locator('.ins-stats').waitFor();
      for(const width of [390,1440]){
        await page.setViewportSize({width,height:844});
        assert.ok(await report.evaluate(el=>{
          const blocks=['.ins-head','.ins-tabs','.ins-stats','.ins-pair'].map(sel=>el.querySelector(sel).getBoundingClientRect());
          return el.scrollWidth<=el.clientWidth+1&&blocks.every(r=>Math.abs(r.left-blocks[0].left)<2&&Math.abs(r.right-blocks[0].right)<2);
        }),'Analytics sections must share both edges');
      }
      await report.getByRole('button',{name:'Countries',exact:true}).click();
      const map=page.locator('.growth-map');
      await map.locator('path').first().waitFor({state:'attached',timeout:10000});
      await map.getByRole('combobox').selectOption('SE');
      assert.match(await map.locator('strong').innerText(),/Sweden.*20%/);checks++;
      await map.locator('.ins-list button').first().click();
      assert.equal(await map.getByRole('combobox').inputValue(),'TR');
      await page.setViewportSize({width:390,height:844});
      assert.ok(await map.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await report.getByRole('button',{name:'Designs',exact:true}).click();
      await report.getByText('Trending projects',{exact:true}).waitFor();
      console.log('PASS responsive analytics layout, navigation and country report');
    }finally{await social.close();}
    const world=await session('en',390,844,false,true);
    try{
      const page=await world.newPage();
      await page.goto(origin+'/world');
      const countries=page.locator('#world-country-list button');
      await countries.first().waitFor();
      const selection=page.locator('#world-country-list [aria-pressed="true"], .country-summary, .team-preview');
      assert.equal(await selection.count(),0);
      await page.locator('.reset-globe').click();
      assert.equal(await selection.count(),0);
      await countries.first().click();
      await page.locator('.country-summary').waitFor();
      assert.equal(await countries.first().getAttribute('aria-pressed'),'true');
      console.log('PASS world map starts unselected and shows details on selection');
    }finally{await world.close();}
    // End-to-end inquiry on an isolated mobile browser. No external submissions.
    console.log('Checking mobile contact form');
    const lead=await session('en',390,844,false,true);
    try{
      const page=await lead.newPage(),url=origin+'/api/inquiries';
      page.setDefaultTimeout(10000);
      await page.route(url,route=>{
        const req=route.request();
        if(req.method()!=='POST'||req.url()!==url||req.postDataJSON().email!=='growth-smoke@example.org')return route.abort();
        return route.continue();
      });
      await page.goto(origin+'/contact');
      await page.locator('.qb:not([inert]) .qb-top .qb-link').click();
      const form=page.locator('form.inquiry-form');
      assert.equal(await form.locator('.inquiry-reference').count(),0);
      const slug='fenerbahce-adidas',contact='/contact?project='+slug;
      await page.goto(origin+'/projects/'+slug);
      const title=await page.locator('h1.project-title').textContent();
      for(const link of ['.site-header .header-cta','.project-contact-compact','.mobile-drawer-cta','.project-inquiry-cta a','.site-footer a[href^="/contact"]'])
        assert.equal(await page.locator(link).getAttribute('href'),contact,link);
      const compact=page.locator('.project-contact-compact');
      await compact.waitFor();
      assert.ok(await page.locator('.site-header').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      for(const width of [320,360,393,430,768,390]){
        await page.setViewportSize({width,height:844});
        const controls=await page.locator('.site-header').evaluate(el=>
          ['.wordmark','.project-contact-compact','.language-select-trigger','.theme-toggle','.hamburger-btn']
            .map(selector=>{const {left,right,width}=el.querySelector(selector).getBoundingClientRect();return {left,right,width};}));
        assert.ok(controls.every((b,i)=>b.width>=44&&b.left>=0&&b.right<=width&&(!i||b.left-controls[i-1].right>=4)),
          'Mobile header spacing '+width+' '+JSON.stringify(controls));
      }
      console.log('PASS mobile header contact, language, theme and menu spacing');
      await compact.click();
      await page.locator('.qb-caption a').waitFor();
      assert.match(await page.locator('.qb-caption a').innerText(),/↗/);
      await page.locator('.qb:not([inert]) .qb-top .qb-link').click();
      await form.locator('.inquiry-reference').waitFor();
      assert.equal(await form.locator('.inquiry-reference bdi').textContent(),title);
      await form.locator('input[name=name]').fill('Keep this name');
      await form.locator('select[name=service] option').last().waitFor({state:'attached'});
      await form.getByRole('button',{name:'Remove reference'}).click();
      await form.locator('.inquiry-reference').waitFor({state:'detached'});
      assert.equal(await form.locator('input[name=name]').inputValue(),'Keep this name');
      assert.equal(new URL(page.url()).searchParams.has('project'),false);
      await page.goto(origin+contact);
      await page.locator('.qb:not([inert]) .qb-top .qb-link').click();
      assert.equal(await form.locator('input[name=referenceSlug]').inputValue(),slug);
      checks++;
      await form.locator('input[name=name]').fill('Local Growth');
      await form.locator('input[name=email]').fill('growth-smoke@example.org');
      // Radix menus are portalled. Wait for hydration, then target the visible listbox.
      await form.locator('select[name=service] option').last().waitFor({state:'attached'});
      for(const i of [0,1]){
        const trigger=form.getByRole('combobox').nth(i);
        await trigger.press('Enter');
        const menu=page.getByRole('listbox');
        await menu.waitFor();
        const choice=i===0?menu.getByRole('option').first():menu.getByRole('option').last();
        await choice.focus();
        await choice.press('Enter');
        await menu.waitFor({state:'hidden'});
        console.log('Selected '+(i===0?'service':'quote request'));
      }
      await form.locator('textarea').fill('A test kit for a fictional football club.');
      assert.ok(await form.evaluate(el=>el.checkValidity()),'Contact fields are valid');
      console.log('Submitting valid mobile form');
      const [result]=await Promise.all([
        page.waitForResponse(r=>r.url()===url&&r.request().method()==='POST',{timeout:10000}),
        form.locator('button.solid-button').click()
      ]);
      assert.equal(result.status(),200);
      console.log('Received HTTP 200 for mobile form');
      const inbox=await fetch(origin+'/api/admin/business',{headers:{cookie},signal:AbortSignal.timeout(8000)});
      assert.equal(inbox.status,200);
      const jobs=await inbox.json();
      assert.ok(jobs.items.some(r=>r.id&&!r.manual&&!r.read&&r.email==='growth-smoke@example.org'&&r.budget==='I would like a quote'));checks++;
      const received=jobs.items.find(r=>r.email==='growth-smoke@example.org');
      assert.equal(received.referenceSlug,slug);
      assert.equal(received.referenceTitle,title);
      assert.equal(received.message,'A test kit for a fictional football club.');
      // Full interactive flow. Reuse the loopback-only address allowlist.
      await page.goto(origin+'/contact');
      const builder=page.locator('.qb:not([inert])');
      const next=()=>builder.locator('.qb-nav .qb-primary').click();
      await builder.locator('.qb-choice').nth(1).click();
      await next();
      await builder.getByRole('button',{name:'5',exact:true}).click();
      assert.equal(await builder.locator('.qb-package strong').innerText(),'Images · 5');
      assert.equal(await builder.locator('#qb-quantity').count(),0);
      await builder.getByRole('button',{name:'Back',exact:true}).click();
      await builder.locator('.qb-choice').first().click();
      await builder.getByRole('button',{name:'Brand',exact:true}).click();
      await next();
      await builder.locator('#qb-quantity').fill('2');
      await builder.locator('.qb-choice').nth(0).click();
      await builder.locator('.qb-choice').nth(1).click();
      assert.match(await builder.locator('.qb-package').innerText(),/Full Creative Package/);
      await next();
      await builder.getByRole('button',{name:'Priority',exact:true}).click();
      const deadline=builder.locator('input[type=date]');
      await deadline.fill('2000-01-01');
      await next();
      assert.ok(await deadline.evaluate(el=>el.validity.rangeUnderflow));
      await deadline.fill('');
      await builder.locator('input[type=search]').fill(title);
      await builder.locator('.qb-thumbs button').first().click();
      assert.equal(new URL(page.url()).searchParams.get('project'),slug);
      await next();
      const guided=builder.locator('form.qb-submit');
      await guided.locator('input[name=name]').fill('Guided Fixture');
      await guided.locator('input[name=email]').fill('growth-smoke@example.org');
      await guided.locator('textarea').fill('For the new season, a custom shirt with a jacquard pattern.');
      await builder.locator('.qb-summary button').nth(1).click();
      assert.equal(await builder.locator('#qb-quantity').inputValue(),'2');
      await next();await next();
      assert.equal(await guided.locator('input[name=name]').inputValue(),'Guided Fixture');
      assert.ok(await builder.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'Builder should fit mobile screens');
      const [sent]=await Promise.all([page.waitForResponse(r=>r.url()===url&&r.request().method()==='POST'),
        guided.locator('button[type=submit]').click()]);
      assert.equal(sent.status(),200);
      assert.deepEqual(Object.keys(await sent.json()).sort(),['id','ok']);
      await builder.locator('.qb-success').waitFor();
      const fresh=await (await fetch(origin+'/api/admin/business',{headers:{cookie}})).json();
      const brief=fresh.items.find(r=>r.name==='Guided Fixture');
      assert.equal(brief.referenceSlug,slug);
      assert.equal(brief.brief.client,'brand');
      assert.equal(brief.suggestion.total,974);
      assert.equal(brief.unit,0);
      checks++;
      console.log('PASS guided brief, private suggestion, mobile review and submission');
      const review=await session('en',1440,900,true);
      try{
        const owner=await review.newPage();
        await owner.goto(origin+'/admin');
        await owner.locator('.studio-nav button[aria-label="Inbox"]').click();
        await owner.locator('.business .biz-row').filter({hasText:'Local Growth'}).click();
        const ref=owner.locator('.biz-brief .biz-reference a');
        await ref.waitFor({timeout:8000});
        assert.equal(await ref.getAttribute('href'),'/projects/'+slug);
        assert.equal(await ref.locator('bdi').textContent(),title);
        await owner.locator('dialog[open] button[aria-label=Close]').click();
        await owner.locator('.business .biz-row').filter({hasText:'Guided Fixture'}).click();
        await owner.getByRole('button',{name:'Use suggestion'}).click();
        assert.match(await owner.locator('.biz-ledger').innerText(),/9[.,]74/);
        await owner.locator('dialog[open]').getByRole('button',{name:'Commission Simulator'}).click();
        const sim=owner.locator('.business .cs');
        const total=sim.locator('.cs-receipt strong');
        await total.waitFor({timeout:8000});
        assert.match(await total.innerText(),/9[.,]74/);
        await sim.getByLabel('Discount',{exact:true}).fill('10');
        assert.match(await total.innerText(),/8[.,]77/);
        await owner.setViewportSize({width:390,height:844});
        assert.ok(await sim.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
        await sim.getByRole('button',{name:'Edit rates'}).click();
        assert.equal(await sim.locator('.cs-rates input').count(),10);
        await sim.getByRole('button',{name:'Calculate'}).click();
        await sim.getByRole('button',{name:'Apply to draft'}).click();
        await sim.getByRole('button',{name:'Replace amounts'}).click();
        assert.match(await owner.locator('.biz-ledger').innerText(),/8[.,]77/);
        await owner.getByRole('button',{name:'PDF proposal'}).click();
        const offer=owner.locator('.offer-sheet');
        await offer.getByRole('button',{name:'Türkçe'}).click();
        assert.match(await offer.locator('textarea').inputValue(),/Öncelikli/);
        const pdfButton=offer.getByRole('button',{name:'Download PDF'});
        await offer.locator('canvas').waitFor({timeout:8000});
        assert.ok(await offer.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
        // The offer always uses the standard paper and standalone black mark.
        const brand=await offer.locator('canvas').evaluate(canvas=>{
          const ctx=canvas.getContext('2d');
          const mark=ctx.getImageData(78,58,122,122).data;
          return {paper:[...ctx.getImageData(4,4,1,1).data],black:mark.some((v,i)=>i%4===0&&v===16&&mark[i+1]===16&&mark[i+2]===16)};
        });
        assert.deepEqual(brand,{paper:[242,240,234,255],black:true});
        const [download]=await Promise.all([owner.waitForEvent('download',{timeout:12000}),pdfButton.click()]);
        assert.match(download.suggestedFilename(),/^KRM-.*-TR\.pdf$/);
        const pdf=await (await import('node:fs/promises')).readFile(await download.path());
        assert.ok(pdf.toString('ascii',0,8)==='%PDF-1.7'&&pdf.length>10000);
        assert.ok(pdf.includes(Buffer.from('Öncelikli','utf16le').swap16().toString('hex')));
        assert.ok(!pdf.includes(Buffer.from('KRM DESIGN','utf16le').swap16().toString('hex')));
        await offer.locator('textarea').fill('line\n'.repeat(9));
        await offer.getByRole('alert').waitFor({timeout:3000});
        assert.ok(await pdfButton.isDisabled());
        console.log('PASS bilingual mobile proposal, PDF download, text layer and overflow guard');
        console.log('PASS commission simulator: rates, discount, mobile, overwrite guard and ledger');
        checks++;
      }finally{await review.close();}
      // The runner checks the loopback origin above. Temporarily mark only a seed fixture.
      const seed='sweden-acne';
      const changeRights=async acquisition=>{
        const list=await (await fetch(origin+'/api/projects',{headers:{cookie}})).json();
        const row=list.find(r=>r.slug===seed);
        const result=await fetch(origin+'/api/projects/'+seed,{method:'PATCH',headers:{origin,cookie,'content-type':'application/json'},
          body:JSON.stringify({revision:row.revision,acquisition})});
        assert.equal(result.status,200);
      };
      await changeRights({state:'available',original:true});
      try{
        await page.goto(origin+'/projects?availability=available');
        const card=page.locator('.portfolio-card .rights-caption');
        await card.waitFor();
        assert.equal(await card.innerText().then(v=>v.toLowerCase()),'available for acquisition');
        await card.click();
        const link=page.locator('.rights-strip a');
        await link.waitFor();
        assert.equal(await link.getAttribute('href'),'/contact?mode=acquire&project='+seed);
        await link.click();
        const inquiry=page.locator('.rights-form:not([inert])');
        await inquiry.locator('select[name=rights]').selectOption('exclusive');
        await inquiry.locator('input[name=name]').fill('Rights Fixture');
        await inquiry.locator('input[name=email]').fill('growth-smoke@example.org');
        await inquiry.locator('textarea').fill('For a single season and a local league.');
        assert.ok(await inquiry.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
        const [receipt]=await Promise.all([page.waitForResponse(r=>r.url()===url&&r.request().method()==='POST'),inquiry.locator('button[type=submit]').click()]);
        assert.equal(receipt.status(),200);
        await inquiry.locator('.qb-success').waitFor();
        const inbox=await (await fetch(origin+'/api/admin/business',{headers:{cookie}})).json();
        const request=inbox.items.find(r=>r.name==='Rights Fixture');
        assert.equal(request.referenceSlug,seed);
        assert.equal(request.rights,'exclusive');
        assert.equal(request.suggestion,undefined);
        await changeRights({state:'reserved',original:false});
        await page.reload();
        await page.locator('.rights-closed').waitFor();
        assert.equal(await page.locator('.rights-form').count(),0);
        checks++;
        console.log('PASS acquisition filter, mobile rights request, private inbox and closed reservation');
      }finally{await changeRights(null);}
      console.log('PASS mobile contact form submission through to unread admin inquiry with design reference');
    }catch(err){console.error('Contact test failed',err);throw err;}
    finally{await lead.close();clearTimeout(growthTimeout);}
    const tr=await session('tr',390,844);
    try{
      const p=await tr.newPage(); await p.goto(origin+'/projects/fenerbahce-adidas');
      const brands=p.locator('.project-meta-brands');await brands.waitFor();
      const info=await brands.evaluate(el=>({text:el.textContent,transform:getComputedStyle(el).textTransform}));
      check(info.text.includes('ADIDAS')&&!info.text.includes('ADİDAS'),'Turkish interface must preserve ADIDAS brand casing');
      assert.equal(info.transform,'none');checks++;
    }finally{await tr.close();}
    for(const width of [320,390,1440]){
      const ctx=await session('tr',width,900);try{const page=await ctx.newPage();await page.goto(origin+'/projects/'+paletteFixture);const palette=page.locator('.project-color-list[data-extended=true]');await palette.waitFor();assert.deepEqual(await palette.locator('code').allTextContents(),['#263D63','#E8D6A2','#A34343','#F4F0E6','#59766C']);assert.equal(await palette.locator('[data-extra=true]').count(),3);assert.ok((await palette.evaluate(el=>el.scrollWidth-el.clientWidth))<=2);checks++;}finally{await ctx.close();}
    }
    const exploreCtx=await session('en',1440,900);try{const p=await exploreCtx.newPage();await p.goto(origin+'/projects?view=explore');const explore=p.locator('.archive-editorial-explore');await explore.waitFor();const rows=explore.locator('.explore-editorial-rows button');await rows.nth(1).click();assert.equal(await rows.nth(1).getAttribute('aria-pressed'),'true');const href=await explore.locator('.explore-editorial-art').getAttribute('href');assert.equal(new URL(href,origin).pathname.startsWith('/projects/'),true);assert.equal(href.split('/').filter(Boolean).length,2);await rows.nth(1).press('ArrowDown');assert.equal(await rows.nth(2).getAttribute('aria-pressed'),'true');assert.equal(await explore.locator('.explore-editorial-art').count(),1);checks++;}finally{await exploreCtx.close();}
    const {runFinalRenderRegression}=await import('./final-render-regression.js');await runFinalRenderRegression({browser,session,origin,paletteFixture});
    for(const [width,height,codes] of [[1440,900,localeCodes],[768,900,['ru','tr','de','ar','th']],[390,844,['ru','tr','de','ar','th','en']]]){
      for(const locale of codes){
        const ctx=await session(locale,width,height);
        try{
          const p=await ctx.newPage();await p.goto(origin+'/');
          if(locale==='de'){
            const italic=p.locator('.hero-heading h1 em');
            await italic.waitFor();
            assert.ok(await italic.evaluate(el=>{
              const style=getComputedStyle(el);
              return style.overflow==='visible' && parseFloat(style.paddingBottom)>=parseFloat(style.fontSize)*.15;
            }),'German headline needs descender space at '+width);
            checks++;
          }
          await p.locator('.creative-home-gallery').scrollIntoViewIfNeeded();
          const comp=p.locator('.creative-editorial-composition');await comp.waitFor();
          await p.evaluate(()=>document.fonts.ready);
          for(let i=0;i<3;i++){
            await p.waitForFunction(layout=>document.querySelector('.creative-editorial-composition')?.dataset.layout===String(layout),i);
            const geometry=await comp.evaluate(el=>{
              const h=el.querySelector('h2'),main=el.querySelector('.creative-editorial-main'),range=document.createRange();range.selectNodeContents(h);
              const hb=h.getBoundingClientRect(),mb=main.getBoundingClientRect(),rects=[...range.getClientRects()].filter(r=>r.width>1&&r.height>1);
              return {overflow:h.scrollWidth-h.clientWidth, outside:rects.some(r=>r.left<hb.left-3||r.right>hb.right+3),overlap:rects.some(r=>Math.min(r.right,mb.right)-Math.max(r.left,mb.left)>3&&Math.min(r.bottom,mb.bottom)-Math.max(r.top,mb.top)>3)};
            });
            check(geometry.overflow<=3&&!geometry.outside&&!geometry.overlap,'Editorial text collision '+locale+' '+width+' layout '+i+' '+JSON.stringify(geometry));checks++;
            if(i<2)await p.locator('.creative-editorial .creative-controls button').last().click();
          }
        }finally{await ctx.close();}
      }
    }
    const mobile=await session('en',390,844,false,true);
    try{
      const p=await mobile.newPage();await p.goto(origin+'/');
      await p.locator('.creative-home-gallery .creative-mode-bar button').last().click();
      const stage=p.locator('.mobile-only-gallery .krm-spatial-stage');
      await stage.scrollIntoViewIfNeeded();
      const current=stage.locator('.krm-spatial-card[data-current="true"] .krm-spatial-action');await current.waitFor();
      const toolbar=p.locator('.mobile-only-gallery .krm-spatial-toolbar span');
      const before=await toolbar.textContent();
      const cdp=await mobile.newCDPSession(p);
      async function swipe(dx,dy){
        await stage.scrollIntoViewIfNeeded();const b=await stage.boundingBox();check(b,'Visible touch stage');
        const x=b.x+b.width*.5,y=Math.min(760,Math.max(100,b.y+b.height*.5));
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/8,y:y+dy*i/8,id:1}]});await p.waitForTimeout(20);}
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      await swipe(-120,0);
      await p.waitForFunction(v=>document.querySelector('.mobile-only-gallery .krm-spatial-toolbar span')?.textContent!==v,before);
      const moved=await toolbar.textContent();check(moved!==before,'Horizontal swipe must advance');checks++;
      await p.waitForTimeout(600);
      await swipe(120,0);
      await p.waitForFunction(v=>document.querySelector('.mobile-only-gallery .krm-spatial-toolbar span')?.textContent===v,before);checks++;
      await p.waitForTimeout(600);await swipe(0,-100);await p.waitForTimeout(400);
      assert.equal(await toolbar.textContent(),before,'Vertical scrolling must not advance');checks++;
    }finally{await mobile.close();}
  }finally{await browser.close();}
  console.log('PASS '+checks+' isolated browser UI integrity checks (admin switching, brand casing, editorial locales, real touch events).');
  const {runRenderLabRegression}=await import('./render-lab-regression.js');await runRenderLabRegression();
}
