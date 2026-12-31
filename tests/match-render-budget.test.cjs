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

test("a distant celebration teammate only upgrades at a readable size on a constrained display",async()=>{
 const {closeMate}=await import("../game/match-3d.mjs");
 assert.equal(closeMate(31,true,true,false),false);
 assert.equal(closeMate(58,true,true,false),true);
 assert.equal(closeMate(50,true,true,true),true);
 assert.equal(closeMate(47,true,true,true),false);
 assert.equal(closeMate(80,false,true,false),false);
 assert.equal(closeMate(84,false,true,false),true);
 assert.equal(closeMate(71,false,true,true),true);
 assert.equal(closeMate(48,false,false,false),true);
});

test("after a slow frame background players alternate, with a hard deadline on either side",async()=>{
 const {recoveryGaitDue}=await import("../game/match-3d.mjs");
 for(let i=0;i<22;i++){
  assert.ok(recoveryGaitDue(1,undefined,1,i));
  assert.notEqual(recoveryGaitDue(20,0,1,i),recoveryGaitDue(40,0,2,i));
  assert.ok(recoveryGaitDue(96,0,1,i)&&recoveryGaitDue(96,0,2,i));
 }
});

test("broadcast return reads layout after paint and never steals focus on reopening management",()=>{
 const source=require("node:fs").readFileSync(require.resolve("../game/game.js"),"utf8");
 const session={},ops=[],queue=[];
 const el={querySelector:id=>({
  getBoundingClientRect(){ops.push('read');return {top:116,bottom:690};},
  querySelector:()=>({focus(){ops.push('focus');}})
 })};
 const window={innerHeight:410,scrollY:10,requestAnimationFrame:f=>queue.push(f),setTimeout:f=>queue.push(f),scrollTo:({top})=>ops.push(top)};
 const context={el,window,liveSession:session,state:{page:'live'}};
 require("node:vm").runInNewContext(source.slice(source.indexOf('function returnToBroadcast('),source.indexOf('function beginSecondKickoff(')),context);
 context.returnToBroadcast(session);
 assert.deepEqual(ops,[]);queue.shift()();assert.deepEqual(ops,[]);
 queue.shift()();assert.deepEqual(ops,['read','read','focus',70]);
 ops.length=0;context.returnToBroadcast(session);queue.shift()();session.uiManagerOpen=true;queue.shift()();
 assert.deepEqual(ops,[]);
});

test("short and long knock-ons both release the weight before the next instep contact",async()=>{
 const {carryPlant}=await import("../game/match-3d.mjs");
 for(const knockDuration of [.32,.5,.78,1.1]){
  const pose=knockAge=>carryPlant({kind:'burst',knockDuration,knockAge});
  assert.equal(pose(0),null);
  assert.equal(pose(.45*knockDuration).chase,1);
  assert.ok(pose(.90*knockDuration).chase<.4);
  assert.equal(pose(knockDuration),null);
 }
});

function decisions(){
 const source=require('node:fs').readFileSync(require.resolve('../game/match-view.js'),'utf8');
 const scope={smooth:t=>t*t*(3-2*t)};
 require('node:vm').runInNewContext(source.slice(source.indexOf(' const requests=new WeakMap();'),source.indexOf(' function spatialFrame(')),scope);
 return scope;
}
test('an explicit slide flag and fast attacker cannot slide a stationary defender',()=>{
 const {contactTravel}=decisions();
 const hit={id:'D',slide:true,closing:8,stride:5,reach:1.4};
 const path=xs=>xs.map(x=>({players:[{id:'D',x:x/105,y:.46}]}));
 assert.equal(contactTravel(hit,path([0,0,0,0]),1),false);
 assert.equal(contactTravel(hit,path([0,1,1,1.1]),1),false);
 assert.equal(contactTravel(hit,path([0,1,.5,0]),1),false);
 assert.equal(contactTravel(hit,path([0,1,1.6,2.2]),1),true);
});
test('one runner signals during possession and lowers the hand at release',()=>{
 const {passingCalls,callAt}=decisions();
 const players=['wing','runner','marked','defender'].map((id,i)=>({id,row:2,side:i===3?1:0,x:[.64,.77,.78,.78][i],y:.5,vx:.05,dir:1}));
 for(const kind of ['carry','cross','corner','freekick']){
  const restart=['corner','freekick'].includes(kind)?{kind,takerId:'wing'}:null;
  const frames=[0,2,4,6,8,10,12].map(step=>({players,step,restart,ball:{carrierId:'wing'}}));
  if(kind==='cross')frames.at(-1).release={playerId:'wing',cross:true};
  assert.equal(passingCalls(frames).length,1);
  const call=callAt(frames,7,frames[3]);
  assert.equal(call.kind,kind);assert.equal(call.id,'runner');
  assert.equal(callAt(frames,7,{ball:{carrierId:'runner'}}),undefined);
  assert.equal(callAt(frames,12,frames[6]),undefined);
 }
});

test("a last stride and immediate halt never becomes a slide, even with a foul flag",()=>{
 const {contactTravel}=decisions();
 const path=xs=>xs.map(x=>({players:[{id:"D",x:x/105,y:.45}]}));
 const hit={id:"D",stride:5,closing:4,foul:true,slide:true};
 for(const sign of [-1,1]){
  const ok=xs=>contactTravel(hit,path(xs.map(x=>x*sign)),1);
  assert.equal(ok([0,1,2,2.05]),false);
  assert.equal(ok([0,1,2.2,2]),false);
  assert.equal(ok([0,1,1.78,2.08]),true);
 }
});
test("only the recorded outfield blocker reacts, using pre-deflection shot velocity",()=>{
 const {shotBlock}=decisions();
 const blockMotion={at:.62,speed:27.5,yaw:1.8,height:1.13,left:true,reach:.6};
 const event={minute:28,at:.66,side:'away',type:'miss',origin:{x:.65,y:.4},end:{x:.75,y:.5},blockerId:'D',blockMotion};
 const defender={id:'D',row:1,side:'home',dir:1};
 const check=(changes={},p=defender,q=.62)=>shotBlock([{...event,...changes}],28,q,50,[p]);
 const frames=Array.from({length:26},()=>({ball:{carrierId:null}}));
 frames[16].ball.carrierId='D';
 for(const q of [.60,.64,.76])assert.equal(shotBlock([event],28,q,50,[defender],frames,2),undefined);
 frames[16].ball.carrierId='other';
 assert.ok(shotBlock([event],28,.76,50,[defender],frames,2)?.bodyBlock);
 const hit=check();
 assert.equal(hit.closing,27.5);assert.equal(hit.age,0);assert.equal(hit.yaw,1.8);
 assert.equal(hit.height,1.13);assert.equal(hit.leadLeft,true);
 assert.equal(check({type:'goal'}),undefined);
 assert.equal(check({bootBlock:{}}),undefined);
 assert.equal(check({},{...defender,row:0}),undefined);
 assert.equal(check({},{...defender,side:'away'}),undefined);
 assert.equal(check({},defender,.91),undefined);
});
test("distant poses are never reused during a call for the ball, physical contact or a long frame",async()=>{
 const {holdBackgroundPose}=await import('../game/match-3d.mjs');
 const slot={id:'A',x:4,z:2,root:{visible:true},canHold:true,posedAt:1};
 const p={id:'A',worldX:4.25,worldZ:2,row:3};
 const ok=(fields={},time=22)=>holdBackgroundPose(slot,p,{ball:{},...fields},time,2,1);
 assert.equal(ok(),true);
 for(const key of ['passCall','challenge','recovery'])assert.equal(ok({[key]:{id:'A'}}),false);
 assert.equal(ok({challenge:{victim:'A'}}),false);
 assert.equal(ok({trail:{receiver:'A'}}),false);
 assert.equal(ok({ball:{carrierId:'A'}}),false);
 assert.equal(ok({},66),false);
 slot.root.visible=false;
 assert.equal(ok(),false);
});
