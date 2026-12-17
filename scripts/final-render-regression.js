import assert from 'node:assert/strict';
export async function runFinalRenderRegression({session,origin,paletteFixture}){
 let checks=0;
 for(const [width,locale,theme] of [[320,'en','light'],[390,'tr','dark'],[768,'ar','light'],[1440,'en','light'],[1920,'ru','dark']]){
  const ctx=await session(locale,width,900);
  await ctx.addCookies([{name:'krm-theme',value:theme,url:origin}]);
  try{
   const page=await ctx.newPage();await page.goto(origin+'/projects/'+paletteFixture);
   await page.locator('.project-viewer-modes button').last().click();
   const rv=page.locator('.render-object');await rv.waitFor();
   const stage=rv.locator('.render-view-stage');await page.waitForFunction(()=>document.querySelector('.render-view-stage')?.dataset.shownSide==='front');
   assert.equal(await rv.locator('.render-object-swatches button').count(),5);
   const front=await rv.locator('.render-view-image img').getAttribute('src');
   await rv.locator('[data-render-side=back]').click();
   await page.waitForFunction(()=>document.querySelector('.render-view-stage')?.dataset.shownSide==='back');
   assert.equal(await rv.locator('[data-render-side=back]').getAttribute('aria-pressed'),'true');
   await rv.locator('[data-render-side=front]').click();
   await page.waitForFunction(()=>document.querySelector('.render-view-stage')?.dataset.shownSide==='front');
   assert.equal(await rv.locator('.render-view-image img').getAttribute('src'),front);
   const geometry=await rv.evaluate(el=>{const img=el.querySelector('.render-view-image img'),r=img.getBoundingClientRect(),s=el.querySelector('.render-view-stage').getBoundingClientRect();return {fit:getComputedStyle(img).objectFit,filter:getComputedStyle(img).filter,overflow:el.scrollWidth-el.clientWidth,contained:r.left>=s.left-1&&r.right<=s.right+1&&r.top>=s.top-1&&r.bottom<=s.bottom+1};});
   assert.equal(geometry.fit,'contain');assert.equal(geometry.filter,'none');assert.ok(geometry.contained&&geometry.overflow<=2,JSON.stringify({width,locale,geometry}));checks++;
  }finally{await ctx.close();}
 }
 console.log('PASS '+checks+' final Render View responsive checks.');
}
