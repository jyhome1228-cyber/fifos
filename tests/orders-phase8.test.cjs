"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const read=name=>fs.readFileSync(require.resolve("../game/"+name+".js"),"utf8");
const source=read("ai");

test("disposing a match releases the worker once without stranding an in-flight instruction",async t=>{
 const workers=[];
 class Worker{
  constructor(){workers.push(this);this.closed=0;}
  postMessage(){}
  terminate(){this.closed++;}
 }
 const env={Worker,URL,document:{currentScript:{src:"https://example.org/game/ai.js"},scripts:[]},
  performance,structuredClone,setTimeout,clearTimeout,FIFOSSpatial:{restoreSample(){}}};
 vm.runInNewContext(source,env);
 const ai=env.FIFOSAI,frames=[[]];
 t.after(()=>ai.releaseOrders(frames));
 ai.warmOrders();
 // A stale fixture can lose its frames before a new worker is warmed.
 // This differs from a deliberate, zero-argument shutdown on exit.
 ai.releaseOrders(undefined);
 assert.equal(workers[0].closed,0);
 const result=ai.runAsync({},{},{},{},{},"balanced",{},[{minute:0}],true,frames);
 ai.releaseOrders(frames);
 assert.equal(workers[0].closed,0);
 await workers[0].onmessage({data:{start:0,batch:[[{players:{motion:new Float64Array([1])}}]]}});
 await workers[0].onmessage({data:{streamed:true,run:{result:{},trace:[]}}});
 assert.equal((await result).frames.length,1);
 assert.equal(workers[0].closed,1);
 assert.equal(workers[0].onmessage,null);
 ai.warmOrders();
 assert.equal(workers.length,2);
 ai.releaseOrders(frames);
 ai.releaseOrders(frames);
 assert.equal(workers[1].closed,1);
});

test("a new fixture evicts both old branches before doing work, including a reused club",()=>{
 const self={postMessage(){}},ctx=vm.createContext({self});
 const counts=[];
 ctx.FIFOSAI={simulateOrder({seed}){
  counts.push(vm.runInContext("replays.size",ctx));
  return {run:{frames:[]},seed,segments:new Map()};
 }};
 vm.runInContext(read("order-worker"),ctx);
 for(const seed of ["A|1","A|1","A|2"])self.onmessage({data:{seed,args:[,,,,,,,[{minute:0}]]}});
 assert.deepEqual(counts,[0,1,0]);
});

test("private motion columns preserve all channels and isolate optional contact data",()=>{
 const start=source.indexOf("function orderCheckpoint"),end=source.indexOf("function segmentThrough");
 const {pack,resume}=vm.runInNewContext(source.slice(start,end)+"\n({pack:orderCheckpoint,resume:resumeOrderWorld})",{structuredClone});
 const channels="x y vx vy tx ty errorAt think drive hold burstUntil burstSide burstStart cutOffset evade duelCount runIn shotCount lastShot".split(" ");
 const players=Array.from({length:22},(_,i)=>({id:"P"+i,index:i%11,side:i<11?"home":"away",
  ...Object.fromEntries(channels.map((key,j)=>[key,(i*19+j-.01)/7])),
  roll:i===2?{age:.02}:null,subAt:i?undefined:0,styleReads:{left:true}}));
 const saved=pack({players},true);
 players[2].roll.age=9;
 const restored=resume(structuredClone(saved));
 assert.equal(restored.players[2].roll.age,.02);
 for(let i=0;i<22;i++)for(const key of channels)assert.equal(restored.players[i][key],players[i][key]);
 restored.players[2].roll.age=42;
 assert.equal(resume(structuredClone(saved)).players[2].roll.age,.02);
});

test("a completed fixture clears both preview branches even before the same fixture is replayed",()=>{
 const ctx=vm.createContext({self:{postMessage(){}}}),calls=[];
 ctx.FIFOSAI={simulateOrder({seed,segments}){
  calls.push(segments);
  return {run:{frames:[]},seed,segments:new Map()};
 }};
 vm.runInContext(read("order-worker"),ctx);
 const send=message=>ctx.self.onmessage({data:message});
 const order={seed:"A|1",args:[,,,,,,,[{minute:0}]]};
 send(order);send(order);
 assert.equal(vm.runInContext("replays.size",ctx),2);
 send({clearReplays:true});
 assert.equal(vm.runInContext("replays.size",ctx),0);
 send({...order,cacheKey:2});
 assert.deepEqual(calls,[undefined,undefined,undefined]);
});

function finishedWorker(){
 const workers=[],timers=new Set(),listeners=new Map();
 class Worker{
  constructor(){this.messages=[];this.closed=0;workers.push(this);}
  postMessage(d){this.messages.push(d);}
  terminate(){this.closed++;}
 }
 const listen={
  addEventListener(type,fn){assert.equal(listeners.has(type),false);listeners.set(type,fn);},
  removeEventListener(type,fn){assert.equal(listeners.get(type),fn);listeners.delete(type);}
 };
 const document={currentScript:{src:"https://example.org/game/ai.js"},scripts:[],hidden:false,...listen};
 const env={...listen,document,Worker,URL,performance,structuredClone,
  setTimeout(fn,ms){const job={fn,ms};timers.add(job);return job;},
  clearTimeout(job){timers.delete(job);}
 };
 vm.runInNewContext(source,env);
 env.FIFOSAI.warmOrders();
 return {ai:env.FIFOSAI,workers,timers,listeners,document};
}

test("prompt rematch keeps one interpreter, removes the old timer and expires after full time",()=>{
 const {ai,workers,timers,listeners}=finishedWorker(),frames=[[]];
 ai.releaseOrders(frames,true);
 assert.equal(workers[0].messages.at(-1).clearReplays,true);
 assert.equal(listeners.size,2);
 assert.deepEqual([...timers].map(x=>x.ms),[15000]);
 ai.warmOrders();
 assert.equal(workers.length,1);
 assert.equal(workers[0].closed,0);
 assert.equal(listeners.size,0);
 assert.deepEqual([...timers].map(x=>x.ms),[60000]);
 ai.releaseOrders([[]],true);
 [...timers][0].fn();
 assert.equal(workers[0].closed,1);
 assert.equal(listeners.size+timers.size,0);
});

test("leaving or hiding the page immediately disposes a parked worker; a failed reset closes it too",()=>{
 for(const action of ["hidden","visibilitychange","pagehide","failed"]){
  const {ai,workers,timers,listeners,document}=finishedWorker();
  document.hidden=action==="hidden";
  if(action==="failed")workers[0].postMessage=()=>{throw Error("detached");};
  ai.releaseOrders([[]],true);
  if(action==="visibilitychange"){
   listeners.get(action)();
   assert.equal(workers[0].closed,0);
   document.hidden=true;
   listeners.get(action)();
  }else if(action==="pagehide")listeners.get(action)();
  assert.equal(workers[0].closed,1);
  assert.equal(listeners.size+timers.size,0);
 }
});

test("committed orders evict the unused archive before simulation but cancellable previews retain both",()=>{
 const ctx=vm.createContext({self:{postMessage(){}},performance,setTimeout,clearTimeout});
 vm.runInContext(read("order-worker"),ctx);
 const states=[];
 function simulate({seed,segments}){
  states.push([Array.from(vm.runInContext("replays.keys()",ctx)),segments?.id]);
  return {run:{frames:[]},seed,segments:{id:states.length}};
 }
 ctx.FIFOSAI={simulateOrder:simulate,*orderSteps(data){return simulate(data);}};
 const send=(cacheKey,previewId)=>ctx.self.onmessage({data:{cacheKey,previewId,seed:"fixture",args:[,,,,,,,[{minute:0}]]}});
 send();
 send(1);
 send(1,37);
 send(1);
 assert.deepEqual(states,[[[],undefined],[[1],1],[[2,1],1],[[1],1]]);
 assert.deepEqual(Array.from(vm.runInContext("replays.keys()",ctx)),[1,4]);
});
