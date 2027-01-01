"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),test=require("node:test");
const read=file=>fs.readFileSync(require.resolve("../game/"+file),"utf8");
test("successful full time drops cached replays without reusing IDs or retiring a warm worker",()=>{
 const self={},messages=[];
 const ctx=vm.createContext({self,Worker:class {
  postMessage(msg){if(!msg.versions){messages.push(msg);self.onmessage({data:msg});}}
  terminate(){assert.fail("unexpected retirement");}
 },document:{currentScript:{src:"https://example.test/ai.js"},scripts:[]},URL,structuredClone,setTimeout(){},clearTimeout(){}});
 vm.runInContext(read("order-worker.js"),ctx);
 vm.runInContext(read("ai.js"),ctx);
 vm.runInContext("nextKey=9;replays.set(8,{});replays.set(9,{});FIFOSAI.warmOrders();",ctx);
 const game=read("game.js");
 Object.assign(ctx,{window:ctx,liveSession:{quick:false,fulltimeShown:true,frames:[1],trace:[2]},state:{},pendingReplacements:new WeakMap(),
  firstMatchGuideActive:()=>false,readSaves(){},render(){}});
 const session=ctx.liveSession;
 ctx.pendingReplacements.set(session,{id:"preview"});
 vm.runInContext(game.slice(game.indexOf("function showPostmatch("),game.indexOf("function renderPostmatch(")),ctx);
 ctx.showPostmatch({},{});assert.equal(ctx.liveSession,null);
 assert.equal(session.frames.length+session.trace.length,0);
 assert.equal(ctx.pendingReplacements.has(session),false);
 assert.equal(messages.length,1);assert.equal(messages[0].releaseReplays,true);
 assert.equal(vm.runInContext("replays.size",ctx),0);
 assert.equal(vm.runInContext("nextKey",ctx),9);
});

test("fulltime during an outstanding forecast drains checkpoints on reply or cancellation",async()=>{
 let worker;
 const messages=[];
 const ctx=vm.createContext({Worker:class {
  constructor(){worker=this;}
  postMessage(msg){if(!msg.versions)messages.push(msg);}
  terminate(){assert.fail("must keep the compiled worker");}
 },document:{currentScript:{src:"https://example.test/ai.js"},scripts:[]},URL,structuredClone,performance,setTimeout(){},clearTimeout(){}});
 vm.runInContext(read("ai.js"),ctx);
 const ai=ctx.FIFOSAI;
 const start=preview=>ai.runAsync({},{},{},{},{},"balanced",{},[{minute:0}],true,[],undefined,preview);
 const preview={},pending=start(preview),owner=worker;
 ai.releaseOrderCache();
 ai.releaseOrderCache();
 assert.equal(messages.length,1);
 await worker.onmessage({data:{run:{frames:[],result:{}},cacheKey:1,streamed:true}});
 assert.ok((await pending).result);
 assert.equal(messages.length,2);
 assert.equal(messages[1].releaseReplays,true);
 const cancelled={},job=start(cancelled);
 ai.releaseOrderCache();
 cancelled.cancelled=true;
 const rejected=assert.rejects(job,/Superseded forecast/);
 await worker.onmessage({data:{aborted:cancelled.id}});
 await rejected;
 assert.equal(messages.length,4);
 assert.equal(messages[3].releaseReplays,true);
 const next=start({});
 await worker.onmessage({data:{run:{frames:[],result:{}},cacheKey:2,streamed:true}});
 await next;
 assert.equal(worker,owner);
 assert.equal(messages.length,5,"no stale release during the next fixture");
});

test("the 3D full-time path releases the simulation isolate before saving and warms a new worker next match",async()=>{
 const pool=[],track=[];
 const ctx=vm.createContext({Worker:class {
  constructor(){pool.push(this);}
  postMessage(data){if(data.releaseReplays)assert.fail("an entire retired worker needs no cache message");}
  terminate(){track.push("terminate");}
 },document:{currentScript:{src:"https://example.test/ai.js"},scripts:[]},URL,structuredClone,performance,setTimeout(){},clearTimeout(){}});
 vm.runInContext(read("ai.js"),ctx);
 const ai=ctx.FIFOSAI;
 ctx.window=ctx;
 Object.assign(ctx,{stopLivePitch(){track.push("dispose");},stopLiveTimer(){},closeFulltime(){},
  liveSession:{finished:true,matchView:"3d",frames:[1],cupBase:true,initialPlan:{ids:[]}},cupCommit(){track.push("save");}});
 const source=read("game.js");
 vm.runInContext(source.slice(source.indexOf("function commitLive("),source.indexOf("function patchSubPanel(")),ctx);
 ai.warmOrders();ctx.commitLive();
 assert.deepEqual(track,["terminate","dispose","save"]);
 assert.equal(ctx.liveSession.frames.length,0);
 ai.warmOrders();assert.equal(pool.length,2);
 const pending=ai.runAsync({},{},{},{},{},"balanced",{},[{minute:0}],true,[]);
 ai.releaseOrderCache(true);ai.releaseOrderCache();
 assert.equal(track.length,3);
 await pool[1].onmessage({data:{run:{frames:[],result:{}},cacheKey:42,streamed:true}});
 assert.ok((await pending).result);
 assert.equal(pool[1].onmessage,null);
 assert.deepEqual(track,["terminate","dispose","save","terminate"]);
 ai.warmOrders();assert.equal(pool.length,3);
});
