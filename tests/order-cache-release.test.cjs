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
