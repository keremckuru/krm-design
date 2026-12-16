import test from 'node:test';
import assert from 'node:assert/strict';
import {projectDeparture,hasPendingEdits,editorSnapshot} from '../../frontend/lib/unsaved-protection.js';
test('clean navigation requires no confirmation or draft write',()=>assert.equal(projectDeparture({dirty:false,pendingUploads:false,confirm:()=>assert.fail(),persist:()=>assert.fail()}),'leave'));
test('cancelled navigation does not overwrite the local draft',()=>assert.equal(projectDeparture({dirty:true,confirm:()=>false,persist:()=>assert.fail()}),'stay'));
test('storage denial blocks switching rather than discarding edits',()=>{for(const result of [false,undefined])assert.equal(projectDeparture({dirty:true,confirm:()=>true,persist:()=>result}),'storage-unavailable');});
test('only successful recovery permits departure; failed uploads are disclosed',()=>{let message;assert.equal(projectDeparture({dirty:true,pendingUploads:true,confirm:m=>(message=m,true),persist:()=>true}),'leave');assert.match(message,/not stored/);assert.equal(projectDeparture({dirty:false,pendingUploads:true,confirm:()=>false,persist:()=>assert.fail()}),'stay');});
test('discard restores confirmed fields and revision, removes new optional fields',()=>assert.deepEqual(editorSnapshot('{"title":"saved","images":[]}',{title:'edited',renderViews:{front:'x'},revision:3,order:8}),{title:'saved',images:[],revision:3,order:8}));
test('settings and pending retries independently activate navigation protection',()=>{assert.equal(hasPendingEdits(false,true,false),true);assert.equal(hasPendingEdits(false,false,true),true);assert.equal(hasPendingEdits(false,false,false),false);});
