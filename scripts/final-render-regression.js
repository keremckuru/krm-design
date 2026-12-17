import assert from 'node:assert/strict';
import sharp from 'sharp';
export async function runFinalRenderRegression({session,origin,paletteFixture}){
 let checks=0;
 const fixtures=await Promise.all(['#263D63','#E8D6A2'].map(background=>sharp({create:{width:320,height:400,channels:4,background}}).webp().toBuffer()));
 for(const [width,locale,theme] of [[320,'en','light'],[390,'tr','dark'],[768,'ar','light'],[1440,'en','light'],[1920,'ru','dark']]){
  const ctx=await session(locale,width,900);
  await ctx.addCookies([{name:'krm-theme',value:theme,url:origin}]);
  try{
   const page=await ctx.newPage();
   // The static seed artwork is intentionally absent from the repository. Supply only
   // the two explicit render fixture URLs, without modifying production or the media API.
   const requests=[];let failBack=false;
   await page.route(url=>url.origin===new URL(origin).origin&&url.pathname==='/_next/image'&&url.searchParams.get('w')==='1200'&&['/images/fener-campaign-1600.webp','/images/fener-kit-1600.webp'].includes(url.searchParams.get('url')),async route=>{
     const back=new URL(route.request().url()).searchParams.get('url')==='/images/fener-kit-1600.webp';requests.push(back?'back':'front');
     if(back&&failBack){await route.fulfill({status:503,body:'Synthetic render failure'});return;}
     await route.fulfill({status:200,contentType:'image/webp',body:fixtures[back?1:0]});
   });
   await page.goto(origin+'/projects/'+paletteFixture);
   const viewer=page.locator('.project-viewer'),modes=viewer.locator('.project-viewer-modes');
   const single=modes.locator('[data-gallery-mode=gallery]'),spatial=modes.locator('[data-gallery-mode=spatial]'),render=modes.locator('[data-gallery-mode=render]');
   const defaultMode=width<768?'spatial':'gallery';
   const waitMode=mode=>page.waitForFunction(m=>{const el=document.querySelector('.project-viewer');return el?.dataset.viewReady==='true'&&el.dataset.viewMode===m;},mode);
   await waitMode(defaultMode);
   for(const control of [single,spatial,render]){assert.ok(await control.isVisible());assert.ok(await control.getAttribute('aria-label'));const box=await control.boundingBox();assert.ok(box.width>=44&&box.height>=44);}
   await render.click();await waitMode('render');assert.equal(await spatial.getAttribute('aria-pressed'),'false');assert.equal(await render.getAttribute('aria-pressed'),'true');
   const rv=page.locator('.render-object');await rv.waitFor();
   const stage=rv.locator('.render-view-stage');await page.waitForFunction(()=>document.querySelector('.render-view-stage')?.dataset.shownSide==='front');
   assert.equal(await rv.locator('.render-object-swatches button').count(),5);
   const front=await rv.locator('.render-view-image img').getAttribute('src');
   const captionGeometry=await stage.evaluate(el=>{const frame=el.querySelector('.render-object-frame').getBoundingClientRect(),caption=el.querySelector('.render-object-caption').getBoundingClientRect();return {inside:caption.bottom<frame.bottom-4&&caption.left>frame.left};});
   assert.ok(captionGeometry.inside,'Caption must sit inside the frame, clear of its rule');
   if(await page.evaluate(()=>matchMedia('(hover:hover) and (pointer:fine)').matches)){
     const toggle=rv.locator('.render-magnify-toggle');await toggle.click();
     const box=await rv.locator('.render-view-image').boundingBox();
     await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
     await rv.locator('.render-view-lens').waitFor({state:'visible'});
     assert.equal(await toggle.getAttribute('aria-pressed'),'true');
     await toggle.click();await rv.locator('.render-view-lens').waitFor({state:'hidden'});
   }
   assert.ok(!requests.includes('back'),'Back render must not load before selection');
   if(width===320){
     await rv.locator('.render-view-image').evaluate(el=>{window.__renderRemounts=0;new MutationObserver(rows=>{window.__renderRemounts+=rows.reduce((n,r)=>n+r.addedNodes.length+r.removedNodes.length,0);}).observe(el,{childList:true});});
     failBack=true;await rv.locator('[data-render-side=back]').click();
     await rv.locator('.render-view-feedback button').waitFor();
     assert.equal(await stage.getAttribute('data-shown-side'),'front');assert.equal(await rv.locator('.render-view-image img').getAttribute('src'),front);
     assert.equal(await page.evaluate(()=>window.__renderRemounts),0,'Pending/error state must not detach and replay the visible render');
     failBack=false;await rv.locator('.render-view-feedback button').click();
   }else await rv.locator('[data-render-side=back]').click();
   await page.waitForFunction(()=>document.querySelector('.render-view-stage')?.dataset.shownSide==='back');
   assert.equal(await rv.locator('[data-render-side=back]').getAttribute('aria-pressed'),'true');
   assert.notEqual(await rv.locator('.render-view-image img').getAttribute('src'),front);
   await rv.locator('[data-render-side=front]').click();
   await page.waitForFunction(()=>document.querySelector('.render-view-stage')?.dataset.shownSide==='front');
   assert.equal(await rv.locator('.render-view-image img').getAttribute('src'),front);
   const geometry=await rv.evaluate(el=>{const img=el.querySelector('.render-view-image img'),r=img.getBoundingClientRect(),s=el.querySelector('.render-view-stage').getBoundingClientRect();return {fit:getComputedStyle(img).objectFit,filter:getComputedStyle(img).filter,overflow:el.scrollWidth-el.clientWidth,contained:r.left>=s.left-1&&r.right<=s.right+1&&r.top>=s.top-1&&r.bottom<=s.bottom+1};});
   assert.equal(geometry.fit,'contain');assert.equal(geometry.filter,'none');assert.ok(geometry.contained&&geometry.overflow<=2,JSON.stringify({width,locale,geometry}));
   await render.click();await waitMode(defaultMode);
   await single.click();await waitMode('gallery');assert.equal(await single.getAttribute('aria-pressed'),'true');assert.equal(await viewer.locator('.mobile-spatial-preview').count(),0);
   await spatial.click();await waitMode('spatial');assert.equal(await spatial.getAttribute('aria-pressed'),'true');
   await render.click();await waitMode('render');assert.equal(await spatial.getAttribute('aria-pressed'),'false');
   await render.click();await waitMode('spatial');assert.equal(await spatial.getAttribute('aria-pressed'),'true');
   await single.click();await waitMode('gallery');checks++;
  }finally{await ctx.close();}
 }
 console.log('PASS '+checks+' final Render View responsive checks.');
}
