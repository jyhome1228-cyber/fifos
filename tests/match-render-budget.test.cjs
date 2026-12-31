"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");

test("distant gait updates spread across frames without missing a pose deadline",async()=>{
 const {backgroundGaitDue}=await import("../game/match-3d.mjs");
 for(const wide of [false,true]){
  const interval=wide?42:25,deadlines=Array(22).fill(interval);
  for(let frame=1;frame<=60;frame++){
   const now=frame*1000/60;
   let due=0;
   for(let i=0;i<deadlines.length;i++){
    const sample=backgroundGaitDue(now,deadlines[i],frame,i,wide);
    if(deadlines[i]<=now)assert.ok(sample);
    if(sample){deadlines[i]=now+interval;due++;}
   }
   assert.ok(due>0&&due<=(wide?8:11));
  }
  assert.ok(deadlines.every((t,i)=>backgroundGaitDue(1150,t,61,i,wide)));
 }
});

test("a goal holds the same engine sample while the celebration advances, preserving VAR stage changes",async()=>{
 let samples=0,blocked=false;
 const elapsed=[],scope={FIFOSSpatial:{STEPS:50},FIFOSPitch:{spatialFrame:(_s,minute)=>({minute,id:++samples})}};
 const source=require("node:fs").readFileSync(require.resolve("../game/match-display.js"),"utf8");
 require("node:vm").runInNewContext(source,scope);
 const view={setCamera(){},destroy(){},busy:()=>blocked,
  draw(m,o){elapsed.push([m.id,o.celebration?.elapsedMs]);}};
 const controller=scope.FIFOSMatchDisplay.mount({style:{},hidden:true},{dataset:{}},null,null,async()=>({mount:()=>view}));
 const session={frames:[],fixture:{report:{timeline:[]}},goalScene:{elapsedMs:0}};
 const paint=(force=false)=>controller.spatial(session,7,.23,force);
 paint();controller.setMode("3d");
 await new Promise(resolve=>setImmediate(resolve));
 session.goalScene.elapsedMs=50;paint();
 blocked=true;session.goalScene.elapsedMs=70;paint();
 blocked=false;session.goalScene.elapsedMs=120;paint();
 assert.deepEqual(elapsed,[[1,0],[1,50],[1,120]]);
 session.goalScene=null;session.ruling={stage:"checking"};paint();paint();
 assert.equal(samples,2);
 session.ruling.stage="result";paint();assert.equal(samples,3);
 session.fixture.report={timeline:[]};paint();assert.equal(samples,4);
 session.frames=[];paint();assert.equal(samples,5);
 paint(true);assert.equal(samples,6);
 controller.destroy();
});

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
 let reads=0,faceReads=0,writes=0,closed=0,yields=0,clock=0;
 const ctx={drawImage(){},getImageData(x,y,w,h){
  if(w===88&&h===156){
   assert.equal(closed,0,'capture the face before releasing the original bitmap');
   faceReads++;return {data:new Uint8ClampedArray(w*h*4)};
  }
  assert.deepEqual([w,h],[width,height]);reads++;return {data};
 },putImageData(){writes++;}};
 const api={...await import("../game/kit-atlas.mjs"),window:{navigator:{}},constrainedStart:()=>true,performance:{now:()=>clock+=16},
  setTimeout(fn){yields++;queueMicrotask(fn);},document:{hidden:true,createElement:()=>({getContext:()=>ctx})}};
 const {faceSource}=await import("../game/player-look.mjs");
 require("node:vm").runInNewContext(faceSource.toString()+"\n"+code,api);
 const texture={image:{width,height,close(){closed++;}}};
 const first=api.cleanAtlas(texture);
 assert.equal(first,api.cleanAtlas(texture));
 assert.equal(closed,0);
 const atlas=await first;
 assert.equal(texture.image,atlas);
 assert.equal(await api.cleanAtlas(texture),atlas);
 assert.deepEqual([faceReads,reads,writes,closed],[1,1,1,1]);
 assert.ok(yields>=3);
 for(const y of [126,127,128,129])assert.deepEqual([...data.slice(4*y*width,4*y*width+4)],y<128?blue:red);
});

test("jersey warmup transfers only a copy, closes late bitmaps and falls back when blocked",async()=>{
 const source=require("node:fs").readFileSync(require.resolve("../game/kit-atlas.mjs"),"utf8");
 const workers=[],transfers=[];
 class Worker{
  constructor(){workers.push(this);}
  postMessage(copy,transfer){transfers.push([copy,transfer]);}
  terminate(){this.ended=true;}
 }
 let deadline;
 const original={width:1312,height:1199};
 const api={Worker,OffscreenCanvas:class{transferToImageBitmap(){}},
  createImageBitmap:async image=>({source:image,close(){this.closed=true;}}),
  setTimeout(fn){deadline=fn;},clearTimeout(){}};
 require("node:vm").runInNewContext(source.replaceAll("export ","").replaceAll("import.meta.url",'"https://example.test/game/kit-atlas.mjs"'),api);
 const job=api.workerAtlas(original);
 await new Promise(resolve=>setImmediate(resolve));
 const [copy,transfer]=transfers[0];
 assert.equal(copy.source,original);
 assert.equal(transfer[0],copy);
 assert.notEqual(copy,original);
 const map={width:512,height:468};
 workers[0].onmessage({data:map});
 assert.equal(await job,map);
 assert.equal(workers[0].ended,true);
 const timeout=api.workerAtlas(original);
 deadline();
 assert.equal(await timeout,undefined);
 const late={...map,close(){this.closed=true;}};
 workers[1].onmessage({data:late});
 assert.equal(late.closed,true);
 assert.equal(workers[1].ended,true);
 const blocked=api.workerAtlas(original);
 workers[2].onerror({preventDefault(){}});
 assert.equal(await blocked,undefined);
 assert.equal(workers[2].ended,true);
});

test("an out-of-frame rig sleeps, then refreshes its entire pose before re-entry",async()=>{
 const {PitchRig}=await import("../game/match-3d.mjs");
 const {THREE:T}=await import("../game/3d-test/vendor/three-runtime.mjs");
 const scene=new T.Scene(),root=new PitchRig(),hand=new T.Bone();
 scene.add(root);root.add(hand);
 hand.position.set(1,2,3);scene.updateMatrixWorld(true);
 assert.equal(hand.matrixWorld.elements[12],1);
 root.visible=false;
 root.position.x=8;hand.position.x=-2;
 for(let i=0;i<4;i++)scene.updateMatrixWorld(true);
 assert.equal(hand.matrixWorld.elements[12],1);
 root.visible=true;scene.updateMatrixWorld();
 assert.equal(hand.matrixWorld.elements[12],6);
});
