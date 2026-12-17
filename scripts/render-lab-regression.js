import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import sharp from 'sharp';
const require=createRequire(import.meta.url);
export async function runRenderLabRegression(){
 const {chromium}=require(require.resolve('playwright',{paths:[process.env.KRM_PLAYWRIGHT_DIR||process.cwd()]}));
 const browser=await chromium.launch({headless:true});
 const source=pathToFileURL(resolve('labs/render-view/index.html')).href;
 const [front,back]=await Promise.all(['#263d63','#e8d6a2'].map(background=>sharp({create:{width:320,height:400,channels:4,background}}).png().toBuffer()));
 let checks=0;
 try{
  for(const width of [320,390,768,1440]){
   const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
   let external=0;
   await context.route(/^https?:/,route=>{external++;return route.abort();});
   try{
    const page=await context.newPage();await page.goto(source);
    await page.locator('#front-file').setInputFiles({name:'front.png',mimeType:'image/png',buffer:front});
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('front loaded'));
    await page.locator('#back-file').setInputFiles({name:'back.png',mimeType:'image/png',buffer:back});
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('back loaded'));
    for(const concept of ['exhibition','atelier','object']){
     await page.locator('[data-concept='+concept+']').click();
     for(const side of ['front','back']){
      await page.locator('[data-side='+side+']').click();
      await page.waitForFunction(side=>{const img=document.querySelector('#artwork');return img.complete&&img.naturalWidth===320&&img.alt.endsWith(side+' view')},side);
      const geometry=await page.evaluate(()=>{const i=document.querySelector('#artwork'),r=i.getBoundingClientRect(),a=i.closest('.art').getBoundingClientRect();return {fit:getComputedStyle(i).objectFit,width:r.width,height:r.height,inside:r.left>=a.left-1&&r.right<=a.right+1&&r.top>=a.top-1&&r.bottom<=a.bottom+1,overflow:document.documentElement.scrollWidth-innerWidth};});
      assert.equal(geometry.fit,'contain');assert.ok(geometry.width>0&&geometry.height>0&&geometry.inside&&geometry.overflow<=2,JSON.stringify({width,concept,geometry}));checks++;
     }
     await page.locator('#primary').fill('#ffffff');
     await page.locator('#secondary').fill('#000000');
     const colours=await page.locator('.swatch').evaluateAll(els=>els.map(el=>({text:el.querySelector('code').textContent,fg:getComputedStyle(el).color,bg:getComputedStyle(el).backgroundColor})));
     assert.deepEqual(colours,[{text:'#FFFFFF',fg:'rgb(0, 0, 0)',bg:'rgb(255, 255, 255)'},{text:'#000000',fg:'rgb(255, 255, 255)',bg:'rgb(0, 0, 0)'}]);checks++;
    }
    assert.equal(external,0);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
 console.log('PASS '+checks+' local Render View lab checks (all concepts, sizes, artwork and palette).');
}
