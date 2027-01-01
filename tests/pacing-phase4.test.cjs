"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const hud=source.slice(source.indexOf("function spatialRefresh("),source.indexOf("// The event dock follows"));
test("live event lists give the 3D pitch priority but a missing fence cannot starve the feed",()=>{
 const queue=[],writes=[],panels={"#broadcast-feed":{},"#broadcast-highlights":{}};
 const s={minute:12,matchViewStatus:"3d",fixture:{report:{timeline:[]}},spatialHTML:{}};
 const ctx={el:{querySelector:q=>panels[q]},window:{requestAnimationFrame:f=>queue.push(f)},liveSession:s,state:{page:"live"},
  pitchController:{readyForFrame:()=>false},livePhase:()=>"live",spatialVisible:()=>({events:[],incidents:[],decisions:[]}),
  broadcastTimeline:()=>writes.push("feed"),highlightPanel:()=>writes.push("clips")};
 vm.runInNewContext(hud,ctx);
 ctx.spatialRefresh(s);
 for(const ts of [0,16,32,80,144]){queue.shift()(ts);assert.deepEqual(writes,[]);}
 queue.shift()(160);assert.deepEqual(writes,["feed"]);
 queue.shift()(176);
 ctx.liveSession=null;
 queue.shift()(350);assert.deepEqual(writes,["feed"]);
 assert.equal(queue.length,0);
});
test("retire a late GPU fence at the next refresh without polling twice per tick",async()=>{
 const {frameBudget}=await import("../game/match-3d.mjs");
 let checks=0,retired=0,complete=false;
 const gpu={TIMEOUT_EXPIRED:1,WAIT_FAILED:2,fenceSync(){return {};},deleteSync(){retired++;},clientWaitSync(){
  checks++;return complete?0:1;
 }};
 const gate=frameBudget(gpu,2400,()=>assert.fail("unexpected driver failure"),false,true);
 gate.mark(0);assert.equal(gate.busy(480),true);
 assert.equal(gate.busy(482),true);assert.equal(checks,1);
 complete=true;assert.equal(gate.busy(496),false);
 assert.equal(checks,2);assert.equal(retired,1);
 gate.release();assert.equal(retired,1);
});
test("opening substitutions never starts an inherited smooth scroll through candidate taps",async()=>{
 const queue=[],scrolls=[];
 const ctx=vm.createContext({liveSession:{minute:24,paused:false},state:{page:"live"},
  requestAnimationFrame:f=>queue.push(f),stopLiveTimer(){},openSubPanel(){},
  el:{querySelector:q=>q==="#broadcast-manager-panel"?{scrollIntoView:opts=>scrolls.push(opts.behavior)}:null}});
 vm.runInContext(source.slice(source.indexOf("async function handleLive("),source.indexOf("function showPostmatch(")),ctx);
 await ctx.handleLive({dataset:{action:"live-manage"}});
 assert.equal(ctx.liveSession.paused,true);
 assert.equal(scrolls.length,0);
 queue.shift()();
 assert.deepEqual(scrolls,["instant"]);
 await ctx.handleLive({dataset:{action:"live-manage"}});
 ctx.liveSession.uiManagerOpen=false;
 queue.shift()();
 assert.equal(scrolls.length,1);
});
function pendingScene(){
 let finish,starts=0;
 const s={minute:60,spatialHTML:{},frames:[[]],uiManagerOpen:true,paused:true,goalScene:{},selectedIn:"in",selectedOut:1};
 const ctx=vm.createContext({liveSession:s,state:{page:"live"},window:{},el:{querySelector:()=>null},
   document:{hidden:false},pendingReplacements:new WeakMap(),beginOrderPlayback:()=>({close(){}}),
   applyReplacement:()=>new Promise(resolve=>{finish=resolve}),spatialLoop:()=>{starts++},
   spatialRefresh(){},refreshEventDock(){},returnToBroadcast(){},refreshSubSelection(){},renderLive(){}});
 vm.runInContext(source.slice(source.indexOf("async function handleLive("),source.indexOf("function showPostmatch(")),ctx);
 return {s,click:action=>ctx.handleLive({dataset:{action}}),finish:()=>finish(),starts:()=>starts,ctx};
}
test("a Continue click during a blocked substitution resumes exactly once after commit",async()=>{
 for(const scene of ["goalScene","ruling","medicalScene","penaltyScene"]){
  const h=pendingScene();delete h.s.goalScene;h.s[scene]={};
  const pending=h.click("live-sub");
  await h.click("live-toggle");await h.click("live-toggle");
  assert.equal(h.starts(),0);assert.ok(h.s.paused);
  h.finish();await pending;
  assert.equal(h.starts(),1,scene);assert.ok(!h.s.paused&&!h.s.uiManagerOpen&&!h.s.orderPending);
  assert.ok(h.s[scene],"play the outstanding scene rather than skip it");
 }
});
test("never carry a pending resume into a new match, halftime or an unrequested restart",async()=>{
 for(const mode of ["replace","halftime","stay"]){
  const h=pendingScene();
  const pending=h.click("live-sub");
  if(mode!=="stay")await h.click("live-toggle");
  if(mode==="replace")h.ctx.liveSession={};
  if(mode==="halftime")h.s.halftimeBreak=true;
  h.finish();await pending;
  assert.equal(h.starts(),0);assert.ok(h.s.paused);assert.ok(!h.s.resumeAfterSub);
 }
});
