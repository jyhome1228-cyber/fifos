import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {pitchResolution,resolutionSample,resolutionStep,holdResolution,frameBudget,huddleZoom} from '../game/match-3d.mjs';
import {apronGeometry} from '../game/pitch-details.mjs';

test('only a lens moving into the huddle preloads distant portraits',()=>{
 for(const mode of ['wide','goal','broadcast','follow']){
  assert.equal(huddleZoom(mode,true),false);
  assert.equal(huddleZoom(mode,false),mode==='broadcast'||mode==='follow');
 }
});

test('stadium apron faces upward and leaves the entire grass surface clear',()=>{
 const g=apronGeometry(),p=g.attributes.position;
 let area=0;
 for(let i=0;i<g.index.count;i+=3){
  const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
  const x=[a,b,c].map(k=>p.getX(k)),z=[a,b,c].map(k=>p.getZ(k));
  const twice=(z[1]-z[0])*(x[2]-x[0])-(x[1]-x[0])*(z[2]-z[0]);
  assert.ok(twice>0);
  assert.ok(Math.min(...x)>=57.5||Math.max(...x)<=-57.5||Math.min(...z)>=39||Math.max(...z)<=-39);
  area+=twice/2;
 }
 assert.equal(area,132*96-115*78);
 g.dispose();
});

test('only graphics recovery applies the emergency 460-pixel cap',()=>{
 const recovered=pitchResolution(1440,810,2,{recovery:true});
 assert.equal(recovered.start,460/1440);
 assert.equal(recovered.top,recovered.floor);
 const narrow=pitchResolution(390,244,2,{mobile:true});
 assert.equal(narrow.floor,1.6);
 assert.equal(resolutionStep(narrow.start,-1,narrow),narrow.start);
 assert.equal(pitchResolution(1440,810,1,{full:true}).floor,1);
});
test('a single GPU hitch leaves desktop and phone targets alone',()=>{
 for(const mobile of [false,true]){
  const b=pitchResolution(900,510,2,{full:true,mobile});
  const direction=resolutionSample({stable:0,strained:0},{fps:12,p95:180,frames:8,busy:6});
  assert.equal(direction,0);
  assert.equal(resolutionStep(b.start,direction,b),b.start);
 }
});
test('compact rendering respects the six percent step, floor and four-window recovery',()=>{
 const b=pitchResolution(540,300,3,{mobile:true});
 assert.equal(b.start,1.6);
 assert.equal(b.floor,b.start*.84);
 assert.equal(resolutionStep(b.start,-1,b),b.start*.94);
 assert.equal(resolutionStep(b.floor,-1,b),b.floor);
 const history={stable:0,strained:0},good={fps:30,p95:40,frames:14,busy:0};
 for(let i=0;i<3;i++)assert.equal(resolutionSample(history,good),0);
 assert.equal(resolutionStep(b.floor,resolutionSample(history,good),b),b.floor*1.06);
 assert.equal(resolutionStep(b.top,1,b),b.top);
});
test('stadium worker shares a warmup, replaces stale club colours and falls back on failure',async()=>{
 const calls=[],released=[];
 class FakeWorker{
  postMessage(data){calls.push({worker:this,data});}
  terminate(){this.done=true;}
 }
 const scope={Worker:FakeWorker,OffscreenCanvas:class{transferToImageBitmap(){}},URL,setTimeout,clearTimeout,
  document:{createElement:()=>({getContext:()=>({transferFromImageBitmap(){}})})}};
 const js=readFileSync(new URL('../game/stadium-surfaces.mjs',import.meta.url),'utf8');
 vm.runInNewContext(js.replaceAll('import.meta.url','"https://example.test/game/stadium-surfaces.mjs"').replaceAll('export ',''),scope);
 const colors={home:'#010203',away:'#123456'};
 const one=scope.prepareStadium(colors,true);
 assert.equal(scope.prepareStadium(colors,true),one);
 const two=scope.prepareStadium({...colors,away:'#987654'},true);
 assert.equal(await one,undefined);assert.ok(calls[0].worker.done);
 assert.equal(calls.length,2);assert.equal(calls[1].data.away,'#987654');
 const map=name=>({width:64,height:32,close(){released.push(name)}});
 calls[1].worker.onmessage({data:{grass:map('grass'),lower:map('lower'),visitors:map('away')}});
 assert.equal((await scope.takeStadium(two)).lower.width,64);
 assert.deepEqual(released,['grass','lower','away']);assert.ok(calls[1].worker.done);
 // Re-entering the same stadium must not return the previous mount's canvases.
 const retry=scope.prepareStadium({...colors,away:'#987654'},true);
 assert.notEqual(retry,two);
 calls[2].worker.onerror({preventDefault(){}});
 assert.equal(await retry,undefined);assert.ok(calls[2].worker.done);
});

test('a slow GPU never blocks input, retains one fence and recovers from a stale fence',()=>{
 assert.equal(frameBudget({}),null);
 let id=0,ready=false;
 const released=[],gl={
  SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,
  fenceSync(type,flags){assert.equal(type,1);assert.equal(flags,0);return ++id;},
  clientWaitSync(sync,flags,timeout){
   assert.equal(sync,id);assert.equal(flags,0);assert.equal(timeout,0);
   return ready?3:2;
  },
  deleteSync(sync){released.push(sync);}
 };
 const budget=frameBudget(gl);
 assert.equal(budget.busy(1),false);
 budget.mark(10);
 assert.equal(budget.busy(30),true);
 assert.equal(budget.busy(60),true);
 ready=true;
 assert.equal(budget.busy(80),false);
 budget.mark(80);ready=false;
 budget.mark(90); // explicit redraw while busy
 assert.equal(budget.busy(110),true);
 // A continuously polled fence expires on schedule. A suspended
 // browser is separately covered by the delayed-poll tests below.
 assert.equal(budget.busy(240),true);
 assert.equal(budget.busy(341),false);
 budget.mark(342);budget.release();budget.release();
 assert.deepEqual(released,[1,2,3,4]);
});

test('VAR gaps and CPU delays leave resolution alone while sustained GPU pressure remains measurable',()=>{
 const source=readFileSync(new URL('../game/match-3d.mjs',import.meta.url),'utf8');
 const start=source.indexOf('if(paused||!metricAt||forceFrame'),end=source.indexOf('const renderTime=',start);
 assert.ok(start>0&&end>start);
 const bounds=pitchResolution(1440,810,2,{full:true});
 const ctx={resolutionSample,resolutionStep,bounds,auto:true,host:{dataset:{}},
  paused:false,forceFrame:false,recoveringGPU:false,sameClock:false,severe:false,highQuality:true,lastDraw:0,force:false,frameTimes:[],metricAt:0,
  pixelRatio:bounds.start,pendingRatio:0,software:false,graphicsFault:false,firstPresented:null,
  peakPrep:3,peakSubmit:4,peakFence:.5,peakResize:2,windowGap:8,windowPrep:3,windowSubmit:4,windowFence:.5,
  samples:{stable:0,strained:0},gpuFrames:0,heldWindow:false,after:5,submitStarted:1,
  stableWindows:0,slowWindows:0,metrics:{},now:1};
 const step=(ms,reviewBreak=false,waitedGPU=false,closeView=false)=>{
  ctx.now+=ms;ctx.reviewBreak=reviewBreak;ctx.waitedGPU=waitedGPU;
  ctx.protect=holdResolution({},{ruling:reviewBreak},closeView);
  ctx.stamp=ctx.now;
  vm.runInNewContext(source.slice(start,end),ctx);
 };
 for(let i=0;i<50;i++)step(16);
 assert.equal(ctx.host.dataset.prepMaxMs,'3.0');
 assert.equal(ctx.host.dataset.submitMaxMs,'4.0');
 assert.equal(ctx.host.dataset.fenceMaxMs,'0.5');
 assert.equal(ctx.host.dataset.resizeMaxMs,'2.0');
 assert.equal(ctx.host.dataset.frameCosts,'8,3,4,1');assert.equal(ctx.windowGap,0);
 step(16,true);step(1650,true);step(1850,true);
 for(let i=0;i<30;i++)step(16);
 assert.equal(ctx.samples.strained,0);
 assert.equal(ctx.pendingRatio,0);
 step(16,true);
 for(let i=0;i<15;i++)step(105);
 assert.ok(ctx.metrics.fps<10);
 assert.equal(ctx.pendingRatio,0);
 for(let i=0;i<10;i++)step(105,false,true);
 assert.equal(ctx.samples.strained,2);
 assert.equal(ctx.pendingRatio,0);
 for(let i=0;i<5;i++)step(105,false,true);
 assert.equal(ctx.pendingRatio,ctx.pixelRatio*.94);
 // A close-up still reports the load. No software frame may dip below
 // the initial density, even after the protected camera has ended.
 ctx.bounds=pitchResolution(1193,680,1,{software:true});
 Object.assign(ctx,{software:true,pixelRatio:ctx.bounds.start,pendingRatio:0});
 for(let i=0;i<16;i++)step(225,false,true,true);
 assert.ok(ctx.metrics.fps<5);
 assert.equal(ctx.samples.strained,0);
 assert.equal(ctx.pendingRatio,0);
 for(let i=0;i<16;i++)step(225,false,true);
 assert.equal(ctx.pendingRatio,0);
});

test("slow software renderers do not submit a second frame over a pending fence",()=>{
 const gl={fenceSync:()=>1,clientWaitSync:()=>2,TIMEOUT_EXPIRED:2,deleteSync(){}};
 const budget=frameBudget(gl,1200);
 budget.mark(1);
 assert.equal(budget.busy(400),true);
 assert.equal(budget.busy(1150),true);
 assert.equal(budget.busy(1202),false);
});

test('three consecutive GPU timeouts stop submissions and signal a single fallback',async()=>{
 let count=0,signal=2;
 const gl={fenceSync:()=>1,clientWaitSync:()=>signal,TIMEOUT_EXPIRED:2,WAIT_FAILED:4,deleteSync(){}};
 const budget=frameBudget(gl,250,()=>count++);
 for(const result of [2,2,3,2,2]){
  signal=2;budget.mark(1);assert.equal(budget.busy(130),true);
  signal=result;assert.equal(budget.busy(260),false);
 }
 budget.mark(300);assert.equal(budget.busy(430),true);assert.equal(budget.busy(560),true);
 assert.equal(count,0);
 await Promise.resolve();
 assert.equal(count,1);
 assert.equal(budget.busy(990),true);
 signal=4;
 const next=frameBudget(gl,250,()=>count++);
 next.mark(1);assert.equal(next.busy(10),true);
 await Promise.resolve();
 assert.equal(count,2);
});

test('software holds the same fence through a hitch and releases on completion or timeout',async()=>{
 let complete=false,flushed=0,deleted=0,failed=0;
 const gl={fenceSync:()=>1,clientWaitSync:()=>complete?3:2,TIMEOUT_EXPIRED:2,WAIT_FAILED:4,deleteSync(){deleted++;},flush(){flushed++;}};
 const budget=frameBudget(gl,1200,()=>failed++,false,true);
 budget.mark(0);
 assert.equal(flushed,1);
 for(const at of [20,1350,2600])assert.equal(budget.busy(at),true);
 assert.equal(deleted,0);
 complete=true;
 assert.equal(budget.busy(2700),false);
 assert.equal(deleted,1);
 complete=false;budget.mark(2800);
 assert.equal(budget.busy(6300),true);
 assert.equal(budget.busy(6401),true);
 await Promise.resolve();
 assert.equal(failed,1);
 assert.equal(deleted,2);
});

test('an absent renderer gets one bounded confirmation window, never an indefinite extension',async()=>{
 for(const [serial,timeout,first,expiry] of [[false,250,341,461],[false,1200,1202,1322],[true,1200,6401,6521]]){
  let failed=0,deleted=0;
  const gl={fenceSync:()=>1,clientWaitSync:()=>2,TIMEOUT_EXPIRED:2,WAIT_FAILED:4,deleteSync(){deleted++;}};
  const gate=frameBudget(gl,timeout,()=>failed++,false,serial);
  gate.mark(serial?2800:1);
  assert.equal(gate.busy(first),true);
  assert.equal(gate.busy(first+60),true);
  assert.equal(deleted,0);
  assert.equal(gate.busy(expiry),serial);
  assert.equal(deleted,1);
  await Promise.resolve();
  assert.equal(failed,Number(serial));
 }
});

test('high quality bounds a large drawing buffer and keeps ordinary monitors sharp',async()=>{
 const {manualRatio}=await import('../game/match-3d.mjs');
 assert.equal(manualRatio(1280,720,1),1);
 assert.equal(manualRatio(1280,720,2),1.25);
 for(const [w,h] of [[3840,2160],[5120,1440],[2160,3840]]){
  const r=manualRatio(w,h,2);
  assert.ok(r*w<=1920&&Math.round(w*h*r*r)<=2200000);
 }
});

test('a rejected GPU fence halts submissions and requests exactly one recovery',async()=>{
 for(const pipeline of [false,true]){
  let issued=0,failed=0,released=0;
  const gl={fenceSync(){issued++;return pipeline&&issued===1?{}:null;},
   deleteSync(){released++;},clientWaitSync(){throw Error('invalid fence');}};
  const budget=frameBudget(gl,750,()=>failed++,pipeline);
  budget.mark(0);budget.mark(1);budget.mark(2);
  assert.equal(budget.busy(3),true);
  assert.equal(issued,pipeline?2:1);
  assert.equal(failed,0);
  await Promise.resolve();
  assert.equal(failed,1);
  budget.release();budget.release();
  assert.equal(released,pipeline?1:0);
 }
});

test('a layout change waits for both queued frames without blocking or deleting a live fence',()=>{
 let submitted=0,complete=0;
 const freed=[];
 const gate=frameBudget({
  TIMEOUT_EXPIRED:1,WAIT_FAILED:2,fenceSync:()=>++submitted,
  clientWaitSync:(id,flags,wait)=>{assert.equal(wait,0);return complete>=id?3:1;},
  deleteSync:id=>freed.push(id)
 },750,()=>assert.fail('healthy renderer should stay mounted'),true);
 gate.mark(0);
 assert.equal(gate.busy(10,true),true);
 assert.equal(gate.busy(10),false);
 gate.mark(10);
 complete=1;
 assert.equal(gate.busy(25,true),true);
 assert.deepEqual(freed,[1]);
 assert.equal(gate.busy(770,true),true);
 complete=2;assert.equal(gate.busy(810,true),false);
 gate.release();assert.deepEqual(freed,[1,2]);
});

test('duplicate polls on a stalled serial frame stop at the driver boundary, then resume immediately',()=>{
 let polls=0,ready=false,fences=0;
 const gl={fenceSync:()=>++fences,clientWaitSync:()=>{polls++;return ready?3:2;},
  TIMEOUT_EXPIRED:2,WAIT_FAILED:4,deleteSync(){}};
 const gate=frameBudget(gl,750,()=>assert.fail('transient stall'),false,true);
 gate.mark(1);
 // Debounce duplicate clock/draw/resize calls for the same display
 // tick. A subsequent 120 Hz tick must be allowed to poll again.
 for(const now of [101,102,104,106,108.99])assert.equal(gate.busy(now),true);
 assert.equal(polls,1);
 assert.equal(gate.busy(109.33),true);
 assert.equal(polls,2);
 assert.equal(gate.busy(365),true);
 assert.equal(gate.busy(367),true);
 assert.equal(polls,3);
 assert.equal(gate.busy(382),true);
 assert.equal(polls,4);
 ready=true;
 assert.equal(gate.busy(396),false);
 gate.mark(397);
 assert.equal(gate.busy(398),false);
 assert.equal(polls,6);
});

test('the software field mesh keeps a stable level of detail around a crowded goal',async()=>{
 const {softwareDetail}=await import('../game/match-3d.mjs');
 for(const background of [false,true]){
  const enter=background?56:40,leave=background?48:34;
  assert.equal(softwareDetail(enter,background,false),true);
  assert.equal(softwareDetail(enter-1,background,false),false);
  assert.equal(softwareDetail(leave,background,true),true);
  assert.equal(softwareDetail(leave-1,background,true),false);
 }
});

test('huddle promotion is staggered only while a detailed close-up can safely wait',async()=>{
 const {keepHuddleLOD}=await import('../game/match-3d.mjs');
 assert.equal(keepHuddleLOD(154,false,false),true);
 assert.equal(keepHuddleLOD(155,false,true),false);
 assert.equal(keepHuddleLOD(175,true,false),false);
 assert.equal(keepHuddleLOD(175,true,true),true);
 assert.equal(keepHuddleLOD(204,true,true),true);
 assert.equal(keepHuddleLOD(205,true,true),false);
 assert.equal(keepHuddleLOD(180,false,true),false);
});

test("automatic goal closeups stagger new teammate portraits, not only expressions",()=>{
 const source=readFileSync(new URL('../game/match-3d.mjs',import.meta.url),'utf8');
 assert.match(source,/goalFallbackBudget=1/);
 assert.match(source,/if\(goalFallbackBudget<=0\)\{mate=false;mateDeferred=true;\}/);
 assert.match(source,/mateDeferred\?slot.shapes.medium/);
 assert.match(source,/groupShot&&auto&&\(software\|\|strained\)&&!mainFace\?pixels\*\.82:pixels/);
});

test('a late mobile tick drains two completed fences without losing another frame',()=>{
 for(const [now,drain] of [[79,false],[29,true]]){
  const freed=[],polled=[];
  let n=0;
  const gate=frameBudget({
   TIMEOUT_EXPIRED:1,WAIT_FAILED:2,fenceSync:()=>++n,
   clientWaitSync(id,flags,wait){assert.equal(wait,0);polled.push(id);return 3;},
   deleteSync:id=>freed.push(id)
  },750,()=>assert.fail('healthy renderer should stay mounted'),true);
  gate.mark(0);gate.mark(16);
  assert.equal(gate.busy(now,drain),false);
  assert.deepEqual(polled,[1,2]);
  assert.deepEqual(freed,[1,2]);
  gate.release();assert.deepEqual(freed,[1,2]);
 }
});

test('a queued driver failure is reported once and a recent frame still overlaps',async()=>{
 let n=0,failures=0;
 const polled=[];
 const gate=frameBudget({
  TIMEOUT_EXPIRED:1,WAIT_FAILED:2,fenceSync:()=>++n,deleteSync(){},
  clientWaitSync(id,flags,wait){assert.equal(wait,0);polled.push(id);return id===3?2:3;}
 },750,()=>failures++,true);
 gate.mark(0);gate.mark(16);
 assert.equal(gate.busy(32),false);
 assert.deepEqual(polled,[1]);
 gate.mark(32);
 assert.equal(gate.busy(100),true);
 assert.equal(gate.busy(101),true);
 assert.deepEqual(polled,[1,2,3]);
 await Promise.resolve();
 assert.equal(failures,1);
 gate.release();
});
