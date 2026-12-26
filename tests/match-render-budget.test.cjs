"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");

test("automatic 3D kickoff budget protects small screens and respects explicit quality",async()=>{
 const {kickoffQuality}=await import("../game/match-3d.mjs");
 const regular={antialias:true,pixelRatio:1.25};
 for(const device of [undefined,{}, {deviceMemory:0}, {hardwareConcurrency:4,deviceMemory:4}]){
  assert.deepEqual(kickoffQuality(1440,device),regular);
 }
 for(const device of [{hardwareConcurrency:2,deviceMemory:8},{hardwareConcurrency:8,deviceMemory:2}]){
  assert.deepEqual(kickoffQuality(1440,device),{antialias:false,pixelRatio:.63});
  assert.deepEqual(kickoffQuality(920,device),{antialias:false,pixelRatio:.75});
  assert.deepEqual(kickoffQuality(390,device),{antialias:false,pixelRatio:1.25});
  assert.deepEqual(kickoffQuality(1440,device,"high"),regular);
 }
});

test("shadows update the entire visible rig before a manual-matrix scene is rendered",async()=>{
 const {THREE:T}=await import("../game/3d-test/vendor/three-runtime.mjs");
 const {buildShadows}=await import("../game/pitch-details.mjs");
 const scene=new T.Scene(),shadows=buildShadows(scene);
 scene.updateMatrixWorld(true);
 scene.matrixWorldAutoUpdate=false;
 const root=new T.Group(),bones=Array.from({length:17},()=>new T.Bone());
 root.add(bones[0]);
 bones[0].add(...bones.slice(1));
 scene.add(root);
 const hand=new T.Group();
 bones[10].add(hand);
 const slot={root,skin:{skeleton:{bones}}};
 for(const sign of [1,-1]){
  root.position.set(5*sign,1,3);
  bones[10].position.set(0,sign,.75);
  hand.position.set(.5,0,0);
  shadows.add(slot,1);
  shadows.finish();
  // Avoid getWorldPosition(), which updates the matrix as a side effect.
  assert.deepEqual(new T.Vector3().setFromMatrixPosition(hand.matrixWorld).toArray(),[5*sign+.5,1+sign,3.75]);
 }
});

test("automatic buffer limits apply before allocation and after a discarded tab",async()=>{
 const {constrainedStart,renderBudget}=await import("../game/match-3d.mjs");
 assert.equal(constrainedStart({deviceMemory:8,hardwareConcurrency:8}),false);
 assert.equal(constrainedStart({deviceMemory:8,hardwareConcurrency:8},true),true);
 assert.equal(constrainedStart({deviceMemory:4,hardwareConcurrency:8}),true);
 for(const width of [360,920,1440,2560]){
  assert.ok(width*renderBudget(width,true)<=548.001);
  assert.ok(width*renderBudget(width,false)<=1152.001);
 }
});

test("low-end prewarm and kickoff share one sliced atlas without leaving key-colour seams",async()=>{
 const source=require("node:fs").readFileSync(require.resolve("../game/match-3d.mjs"),"utf8");
 const code=source.slice(source.indexOf("function loadingFrame("),source.indexOf("let assetsPromise="));
 // The key region crosses a scheduling boundary. The closest opaque pixel
 // must win, regardless of the number of yields while extending the edge.
 const width=512,height=256,data=new Uint8ClampedArray(width*height*4);
 const blue=[10,40,200,255],red=[180,30,10,255];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)data.set(y<126?blue:y>129?red:[255,0,255,255],4*(y*width+x));
 let reads=0,writes=0,closed=0,yields=0,clock=0;
 const ctx={drawImage(){},getImageData(){reads++;return {data};},putImageData(){writes++;}};
 const api={window:{navigator:{}},constrainedStart:()=>true,performance:{now:()=>clock+=16},
  setTimeout(fn){yields++;queueMicrotask(fn);},document:{hidden:true,createElement:()=>({getContext:()=>ctx})}};
 require("node:vm").runInNewContext(code,api);
 const texture={image:{width,height,close(){closed++;}}};
 const first=api.cleanAtlas(texture);
 assert.equal(first,api.cleanAtlas(texture));
 assert.equal(closed,0);
 const atlas=await first;
 assert.equal(texture.image,atlas);
 assert.equal(await api.cleanAtlas(texture),atlas);
 assert.deepEqual([reads,writes,closed],[1,1,1]);
 assert.ok(yields>=3);
 for(const y of [126,127,128,129])assert.deepEqual([...data.slice(4*y*width,4*y*width+4)],y<128?blue:red);
});
