import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE as T } from '../game/3d-test/vendor/three-runtime.mjs';
import { loadFace } from '../game/face-library.mjs';
import { releaseStaticSource } from '../game/match-3d.mjs';

const file=readFileSync(new URL('../public/assets/faces50/B01.bin',import.meta.url));

function setup(t,decode) {
 const overrides={
  fetch:async()=>new Response(file),
  createImageBitmap:decode,
  Image:class {
   async decode(){ assert.ok(this.src.startsWith('blob:')); }
  }
 };
 for(const [name,value] of Object.entries(overrides)){
  const prev=Object.getOwnPropertyDescriptor(globalThis,name);
  t.after(()=>{if(prev)Object.defineProperty(globalThis,name,prev);else delete globalThis[name];});
  globalThis[name]=value;
 }
}

test('two pitches can own the same face without retaining each other’s bitmap',async t=>{
 const closed=[];
 setup(t,async (blob,options)=>{
  assert.equal(blob.type,'image/webp');
  assert.equal(options.premultiplyAlpha,'none');
  assert.equal(options.imageOrientation,'from-image');
  assert.equal(options.colorSpaceConversion,'none');
  return {width:512,height:512,close(){closed.push(this);this.width=0;}};
 });
 const [{image:a},{image:b}]=await Promise.all([loadFace('B01'),loadFace('B01')]);
 assert.notEqual(a,b);
 const metrics={releasedSourcePixels:0};
 const visible=new T.Texture(a),queued=new T.Texture(b);
 for(const map of [visible,queued])releaseStaticSource(map,metrics);
 visible.onUpdate();
 visible.dispose();
 assert.deepEqual(closed,[a]);
 assert.equal(b.width,512);
 queued.dispose();
 queued.dispose();
 assert.deepEqual(closed,[a,b]);
 assert.equal(metrics.releasedSourcePixels,2*512*512);
});

test('a face finishing after cancellation is closed before it reaches the pitch',async t=>{
 const abort=new AbortController();
 let count=0;
 setup(t,async()=>{
  abort.abort();
  return {width:512,height:512,close(){count++;}};
 });
 await assert.rejects(loadFace('B01',abort.signal),{name:'AbortError'});
 assert.equal(count,1);
});

test('WebP still loads through Image.decode on browsers without bitmap support',async t=>{
 const revoked=[];
 const revoke=URL.revokeObjectURL;
 t.mock.method(URL,'revokeObjectURL',url=>{revoked.push(url);revoke(url);});
 setup(t,undefined);
 for(const decode of [undefined,async()=>{throw Error('unsupported format');}]){
  globalThis.createImageBitmap=decode;
  const {image}=await loadFace('B01');
  assert.ok(image instanceof Image);
  assert.equal(revoked.at(-1),image.src);
 }
 assert.equal(revoked.length,2);
});
