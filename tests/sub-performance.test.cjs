"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
function setup(){
 const session={minute:30,spatialProgress:.5,paused:true,fixture:{},windows:[],frames:[[]],subCount:0};
 const calls=[];
 const live={async substitute(s,index,id){
  calls.push(id);
  assert.equal(s.paused,true);
  if(id==="retry"&&calls.length===1)throw Error("worker retired");
  s.windows.push(s.minute);s.subCount++;s.fixture={id};s.frames=[[id]];return s;
 }};
 const ctx={live,window:{Worker:true,FIFOSAI:{canPreviewOrder:()=>true}}};
 vm.runInNewContext(source.slice(source.indexOf("const pendingReplacements="),source.indexOf("// Hold the committed boundary")),ctx);
 return {session,calls,...ctx};
}
test("substitute preview cannot spend a window before confirmation",async()=>{
 const {prepareReplacement,applyReplacement,session:s,calls}=setup();
 prepareReplacement(s,2,"fresh",30);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(s.subCount,0);assert.deepEqual(s.windows,[]);assert.deepEqual(s.frames,[[]]);
 await applyReplacement(s,2,"fresh");
 assert.deepEqual(calls,["fresh"]);assert.deepEqual(s.windows,[30]);assert.equal(s.subCount,1);
});
test("different selection discards the speculative result",async()=>{
 const {prepareReplacement,applyReplacement,session:s}=setup();
 prepareReplacement(s,2,"old",30);
 await applyReplacement(s,3,"new");
 assert.equal(s.fixture.id,"new");assert.deepEqual(s.windows,[30]);
});
test("automatic preview applies only at the matching minute boundary",async()=>{
 const {prepareReplacement,applyReplacement,session:s,calls}=setup();
 prepareReplacement(s,3,"fresh",32,true);
 s.minute=32;s.spatialProgress=1;
 await applyReplacement(s,3,"fresh",true);
 assert.deepEqual(calls,["fresh"]);assert.deepEqual(s.windows,[32]);
});
test("reject an in-flight result when the fixture changed",async()=>{
 const {prepareReplacement,applyReplacement,session:s}=setup();
 prepareReplacement(s,2,"fresh",30);
 const pending=applyReplacement(s,2,"fresh");s.fixture={id:"changed"};
 await assert.rejects(pending,/경기 상태/);
 assert.equal(s.fixture.id,"changed");assert.deepEqual(s.windows,[]);
});
test("worker failure during resume retries on a paused copy exactly once",async()=>{
 const {prepareReplacement,applyReplacement,session:s,calls}=setup();
 prepareReplacement(s,2,"retry",30);
 const pending=applyReplacement(s,2,"retry");s.paused=false;
 await pending;assert.equal(s.paused,false);
 assert.deepEqual(calls,["retry","retry"]);assert.deepEqual(s.windows,[30]);
});
test("worker streams consecutive batches and transfers motion once",()=>{
 const packets=[];
 const frames=Array.from({length:12},()=>[{players:{motion:new Float32Array(2)}}]);
 const ctx={self:{postMessage(data,transfer){packets.push(structuredClone(data,{transfer}));}},
  FIFOSAI:{simulateOrder:()=>({run:{frames}})}};
 vm.runInNewContext(fs.readFileSync(require.resolve("../game/order-worker.js"),"utf8"),ctx);
 const args=[];args[7]=[{minute:5,step:1}];
 ctx.self.onmessage({data:{args}});
 assert.deepEqual(packets.slice(0,-1).map(p=>[p.start,p.batch.length]),[[4,3],[7,3],[10,2]]);
 assert.equal(packets.at(-1).streamed,true);assert.equal(packets.at(-1).run.frames,null);
 assert.equal(packets[0].batch[0][0].players.motion.length,2);
 assert.equal(frames[3][0].players.motion.length,2);
});
