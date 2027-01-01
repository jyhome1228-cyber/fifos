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
 ai.releaseOrders();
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
