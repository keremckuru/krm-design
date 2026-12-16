import test from 'node:test';
import assert from 'node:assert/strict';
import {createThemeController,themeKeys} from '../../frontend/lib/theme-controller.js';
function fixture(initialTheme='light',saved='dark'){
 const values=new Map(),memory=new Map([['krm-color-return-theme',saved]]),published=[],cookies=[];
 const root={dataset:{theme:initialTheme},style:{setProperty:(k,v)=>values.set(k,v),removeProperty:k=>values.delete(k)}};
 const controller=createThemeController({initialTheme,root,storage:()=>({getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}),writeCookie:v=>cookies.push(v),publish:v=>published.push(v),colorStyles:()=>Object.fromEntries(themeKeys.map(k=>[k,'#abc123']))});
 return {controller,values,memory,published,cookies,root};
}
test('one Pantone click synchronously aligns app state, root, inline variables and cookie',()=>{
 const f=fixture('dark');
 assert.equal(f.controller.toggleColor(),'pantone');assert.equal(f.root.dataset.theme,'pantone');assert.equal(f.published.at(-1),'pantone');assert.equal(f.cookies.at(-1),'pantone');assert.equal(f.values.size,themeKeys.length);
});
test('rapid toggles restore correct base theme instead of leaving stale async work',()=>{
 const f=fixture('dark');
 assert.equal(f.controller.toggleColor(),'pantone');assert.equal(f.controller.toggleColor(),'dark');assert.equal(f.controller.toggleColor(),'pantone');assert.equal(f.controller.toggleColor(),'dark');assert.equal(f.values.size,0);assert.equal(f.root.dataset.theme,'dark');
});
test('reload in Pantone restores validated remembered theme when closed',()=>{
 const f=fixture('pantone','dark');assert.equal(f.controller.setColor(false),'dark');assert.equal(fixture('pantone','garbage').controller.setColor(false),'light');
});
test('header light/dark action leaves Pantone and clears all inline variables',()=>{
 const f=fixture('dark');f.controller.setColor(true);assert.equal(f.controller.toggleStandard(),'light');assert.equal(f.values.size,0);assert.equal(f.controller.toggleStandard(),'dark');
});
test('repeated activation is idempotent and unsupported values never mutate',()=>{
 const f=fixture();f.controller.setColor(true);f.controller.setColor(true);assert.equal(f.published.length,1);f.controller.apply('invalid');assert.equal(f.published.length,1);
});
test('storage denial never blocks a user theme change',()=>{
 const root={dataset:{},style:{setProperty(){},removeProperty(){}}};
 const c=createThemeController({initialTheme:'dark',root,storage:()=>{throw Error('blocked');},publish(){},writeCookie(){throw Error('blocked');},colorStyles:()=>({})});
 assert.equal(c.toggleColor(),'pantone');assert.equal(c.toggleColor(),'dark');
});
