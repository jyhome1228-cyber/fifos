"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
require("../game/spatial-engine.js");
require("../game/match-view.js");

const shape=["r","w","m","c","b","k"].map((id,i)=>({
 id,side:i<2?"home":"away",row:i===5?0:1,position:i===5?"GK":"CB",x:.6+.02*i,y:.3+i*.01
}));
const delay={runner:"r",id:"m",otherId:"c",beatenId:"b",mode:"contain",weight:.8};
function replay(left=delay,right=delay,minute=1){
 const frames=[],s={frames,ownHome:true,fixture:{report:{timeline:[]}}};
 const pair=frames[minute-1]=[left,right].map((defense,index)=>({
  step:index*2,defense,players:shape,phase:"드리블",ball:{carrierId:"r",x:.605,y:.3,height:0}
 }));
 const at=t=>FIFOSPitch.spatialFrame(s,minute,t,{}).defense;
 return {s,pair,at};
}
test("a defender holds a runner through a cover change, with deterministic reverse playback",()=>{
 const cue={...delay,otherId:"b",beatenId:"c",weight:.4};
 const {at,pair}=replay(delay,cue);
 const early=at(.25),late=at(.75),handoff=at(.5);
 assert.equal(early.otherId,"c");assert.equal(late.otherId,"b");
 assert.equal(early.beatenId,"b");assert.equal(late.beatenId,"c");
 assert.ok(Math.abs(early.weight-.7)<1e-7&&Math.abs(late.weight-.5)<1e-7);
 assert.equal(early.coverWeight,early.weight*.5);
 assert.equal(late.chaseWeight,late.weight*.5);
 assert.equal(handoff.coverWeight,0);assert.equal(handoff.chaseWeight,0);
 assert.ok(handoff.weight>.59);
 assert.deepEqual(at(.75),late);assert.deepEqual(at(.25),early);
 assert.equal(pair[0].defense.coverWeight,undefined);
});
test("a new presser or a change of owner unloads the old stance before committing",()=>{
 const {at,pair}=replay(delay,{...delay,id:"c",otherId:"m"});
 assert.equal(at(.25).id,"m");assert.equal(at(.25).weight,.4);
 assert.equal(at(.5),undefined);assert.equal(at(.75).id,"c");assert.equal(at(.75).weight,.4);
 pair[1].ball.carrierId="w";
 assert.equal(at(.75),undefined);
 pair[1].defense={...delay,runner:"w"};
 assert.equal(at(.75).runner,"w");assert.equal(at(.25).runner,"r");
 assert.equal(replay(delay,null).at(.5).weight,.4);
 assert.equal(replay(null,delay).at(.5).weight,.4);
 assert.equal(replay(null,null).at(.5),undefined);
});
test("a missing cover can drop out, a missing or ineligible marker cannot pass its role to another player",()=>{
 const {at,pair}=replay();
 pair[1].players=shape.filter(p=>p.id!=="c");
 assert.equal(at(.3).otherId,null);assert.equal(at(.3).coverWeight,0);
 pair[1].players=shape.filter(p=>p.id!=="m");
 assert.equal(at(.3),undefined);
 for(const id of ["w","k","absent"]){
  const bad={...delay,id};
  assert.equal(replay(bad,bad).at(.7),undefined);
  const stale={...delay,otherId:id,beatenId:id};
  const cue=replay(stale,stale).at(.3);
  assert.equal(cue.otherId,null);assert.equal(cue.beatenId,null);
 }
});
test("no jockey cue survives a break in play, loose ball, goal or halftime",()=>{
 for(const flag of ["goalScene","medicalScene","halftimeBreak","ruling","firstKickoffDeadline","secondKickoffDeadline","fulltimePending"]){
  const {s,at}=replay();
  s[flag]=true;
  assert.equal(at(.25),undefined,flag);
 }
 const {at,pair}=replay();
 pair[1].restart={kind:"corner"};
 assert.equal(at(.3),undefined);
 pair[1].restart=null;pair[1].ball.carrierId=null;
 assert.equal(at(.75),undefined);
 const goal=replay();
 goal.s.fixture.report.timeline.push({minute:1,type:"goal",at:.5,side:"home",end:{x:1,y:.5}});
 assert.equal(goal.at(.5),undefined);
 const foul=replay();
 foul.pair[0].challenge={id:"m",victim:"r",foul:true,age:0};
 assert.equal(foul.at(.2),undefined);
 for(const minute of [45,90]){
  const half=replay(delay,delay,minute);
  assert.ok(half.at(.8));assert.equal(half.at(1),undefined);
 }
});
