import { test } from 'node:test';
import assert from 'node:assert/strict';
import { optimizedDimensions, optimizeArtwork } from '../../frontend/lib/optimize-artwork.js';
import { mediaImageUrl, mediaThumbnailUrl } from '../../frontend/lib/media.js';
import { uploadArtwork } from '../../frontend/lib/transfers.js';
import { openDatabase } from '../src/database.js';
import { createApp } from '../src/app.js';

for (const [w, h, expected] of [[4800,3200,[2400,1600]],[1600,4800,[800,2400]],[100,50,[100,50]],[2400,2400,[2400,2400]],[1,3000,[1,2400]]]) {
  test(`conversion dimensions ${w}x${h}: bounded, proportional, no enlargement`, () => {
    const dimensions = optimizedDimensions(w,h);
    assert.deepEqual([dimensions.width,dimensions.height],expected);
  });
}
test('conversion rejects excessive pixels and invalid dimensions', () => {
  for (const pair of [[10000,10000],[0,100],[NaN,1]]) assert.throws(() => optimizedDimensions(...pair));
});
function browserDouble(blob = new Blob(['optimized WebP bytes'], { type: 'image/webp' })) {
  const calls = [], canvas = { width: 0, height: 0,
    getContext(type, options) { calls.push({ type, options }); return { drawImage(...args) { calls.push({ draw: args.slice(1) }); } }; },
    toBlob(callback, type, quality) { calls.push({ type, quality, width: this.width, height: this.height }); callback(blob); },
  };
  let closed = false;
  return { calls, canvas, get closed() { return closed; },
    createImageBitmap: async () => ({ width: 4800, height: 3200, close() { closed = true; } }),
    document: { createElement: type => { assert.equal(type,'canvas'); return canvas; } },
  };
}
test('WebP conversion requests quality .90 and an alpha canvas, preserves encoded bytes, frees resources', async () => {
  const browser = browserDouble(), file = new File(['source'], 'jersey.png', { type: 'image/png' });
  const result = await optimizeArtwork(file,browser);
  assert.equal(result.type,'image/webp'); assert.equal(result.name,'jersey.webp');
  assert.equal(await result.text(),'optimized WebP bytes');
  assert.deepEqual(browser.calls[0],{type:'2d',options:{alpha:true}});
  assert.deepEqual(browser.calls[1].draw,[0,0,2400,1600]);
  assert.deepEqual(browser.calls[2],{type:'image/webp',quality:.90,width:2400,height:1600});
  assert.equal(browser.closed,true); assert.equal(browser.canvas.width,0);
});
test('unsupported WebP encoder fails explicitly and frees bitmap/canvas', async () => {
  for (const blob of [null,new Blob(['fallback'],{type:'image/png'})]) {
    const browser=browserDouble(blob);
    await assert.rejects(optimizeArtwork(new File(['x'],'x.png',{type:'image/png'}),browser),/WebP conversion/);
    assert.equal(browser.closed,true); assert.equal(browser.canvas.height,0);
  }
});
test('normal mobile/desktop/thumbnail URLs select only persisted variants, never query encoders', () => {
  const src='/api/media/abcdef.webp';
  for(const width of [16,384,600,640,750,828]) assert.equal(mediaImageUrl(src,width),'/api/media/abcdef-600.webp');
  for(const width of [1080,1200,1800,3840]) assert.equal(mediaImageUrl(src,width),src);
  assert.equal(mediaThumbnailUrl(src),'/api/media/abcdef-600.webp');
  assert.match(mediaImageUrl('/images/static.webp'),/^\/_next\/image\?/);
});
test('upload progress uses scoped ticket and sends the optimized file unchanged without credentials', async t => {
  const previousFetch=globalThis.fetch, previousXHR=globalThis.XMLHttpRequest;
  t.after(()=>{globalThis.fetch=previousFetch;globalThis.XMLHttpRequest=previousXHR;});
  const file=new File(['optimized bytes'],'jersey.webp',{type:'image/webp'}), progress=[];
  globalThis.fetch=async (url, options)=>{
    assert.equal(url,'/api/transfers'); assert.deepEqual(JSON.parse(options.body),{purpose:'upload',size:file.size});
    return Response.json({url:'https://backend.invalid/api/transfers/upload',token:'one-use-fixture'});
  };
  globalThis.XMLHttpRequest=class {
    upload={}; status=200; responseText='{"url":"/api/media/abcd.webp"}';
    open(method,url){assert.equal(method,'POST');assert.equal(url,'https://backend.invalid/api/transfers/upload');}
    setRequestHeader(name,value){assert.equal(name,'Authorization');assert.equal(value,'Bearer one-use-fixture');}
    send(form){assert.equal(this.withCredentials,false);assert.equal(this.timeout,90000);assert.equal(form.get('file'),file);
      this.upload.onprogress({lengthComputable:true,loaded:5,total:10});this.upload.onload();this.onload();}
  };
  assert.deepEqual(await uploadArtwork(file,p=>progress.push(p)),{url:'/api/media/abcd.webp'});
  assert.deepEqual(progress,[0,50,100]);
});
test('direct persisted media bypasses decoding/AVIF and keeps current-publication authorization', async () => {
  const db=openDatabase(':memory:'); let reads=0;
  const bytes=Buffer.from('persisted bytes must not be decoded or recompressed');
  const app=createApp({db,origin:'http://localhost:3000',storage:{read:async()=>{reads++;return {bytes};}}});
  try {
    db.prepare("INSERT INTO media VALUES('abcdef.webp','synthetic')").run();
    const project=db.prepare('SELECT slug FROM projects LIMIT 1').get();
    db.prepare('UPDATE projects SET published=1,deleted=0 WHERE slug=?').run(project.slug);
    db.prepare('INSERT INTO project_media VALUES(?,?)').run(project.slug,'abcdef.webp');
    for(const name of ['abcdef.webp','abcdef-600.webp']) {
      const response=await app(new Request('http://localhost:3000/api/media/'+name,{headers:{accept:'image/avif,image/webp'}}));
      assert.equal(response.status,200); assert.equal(response.headers.get('content-type'),'image/webp');
      assert.match(response.headers.get('cache-control'),/no-store/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
    }
    db.prepare('UPDATE projects SET published=0 WHERE slug=?').run(project.slug);
    const before=reads;
    assert.equal((await app(new Request('http://localhost:3000/api/media/abcdef-600.webp'))).status,404);
    assert.equal(reads,before);
  } finally { db.close(); }
});
