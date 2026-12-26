"use strict";
const {test}=require("node:test");
const assert=require('node:assert/strict');
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require('../game/'+m+'.js');
const league=FIFOSCore.world([require('../data/england-division-1.json')])[0],home=league.teams[0],away=league.teams[1],S=FIFOSSpatial;
function foulScene({keeper=false,fast=false,red=false,x=97}={}){
 const opts={endMinute:0,seed:"foul-test",homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced"};
 const w=S.run(home,away,opts).world;
 const victim=w.players.find(p=>p.row===1&&p.side==="home"),offender=w.players.find(p=>p.row===(keeper?0:1)&&p.side==="away");
 Object.assign(victim,{x,y:28,vx:2,vy:0,hold:.19});
 Object.assign(offender,{x:x+1.25,y:28,vx:-.25,vy:fast?-5:0});
 Object.assign(w.ball,{x:x+.75,y:28,owner:victim.id,side:"home"});w.restart=null;
 const rng=FIFOSMatch.rng;
 try{
  FIFOSMatch.rng=seed=>{const seq=[0,red?0:.85,0],original=rng(seed);return ()=>seq.length?seq.shift():original()};
  const r=S.run(home,away,{...opts,captureFrames:true,previous:w,endMinute:1});
  return {r,offender,victim};
 }finally{FIFOSMatch.rng=rng}
}
for(const [kind,options] of [["trip",{}],["slide",{fast:true}],["keeper",{keeper:true}],["dismissal",{red:true}],["freekick",{x:85}]]){
 test("contact before decision and restart: "+kind,()=>{
  const {r,offender,victim}=foulScene(options);
  const pk=kind!=="freekick",d=r.decisions.find(e=>e.type===(pk?"penalty":"freekick"));
  assert.ok(d);
  const event=r.incidents.find(e=>e.decisionId===d.decisionId);
  assert.equal(event.type,options.red?"red":"foul");
  for(const e of [event,...r.decisions.filter(e=>e.decisionId===d.decisionId)]){
   assert.equal(e.offenderId,offender.id);assert.equal(e.offenderName,offender.name);
   assert.equal(e.victimId,victim.id);assert.equal(e.victimName,victim.name);
   assert.equal(e.againstId,victim.id);assert.equal(e.at,d.at);
   assert.ok(Math.abs((e.at-e.contactAt)*S.STEPS*S.DT-.5)<1e-6);
  }
  if(pk)assert.notEqual(d.playerId,d.victimId,"the kicker is not the fouled player in this fixture");
  const frames=r.frames[0],at=frames.find(f=>f.step===Math.round(d.at*S.STEPS));
  assert.equal(at.challenge.kind,options.fast?"slide":options.keeper?"keeper":"trip");
  assert.equal(at.challenge.id,d.offenderId);assert.equal(at.challenge.victim,d.victimId);
  assert.equal(at.challenge.slide,!!options.fast);
  assert.ok(at.challenge.fall&&at.challenge.foul&&Math.abs(at.challenge.age-.5)<1e-6);
  assert.ok(Number.isFinite(at.challenge.yaw)&&Number.isFinite(at.challenge.victimYaw));
  assert.equal(at.challenge.penalty,pk);assert.equal(at.restart,null);
  const find=(frame,id)=>frame.players.find(p=>p.id===id);
  const dist=(a,b)=>Math.hypot((a.x-b.x)*S.W,(a.y-b.y)*S.H);
  assert.ok(dist(find(at,victim.id),find(at,offender.id))<2);
  assert.ok(dist(at.ball,d.location)<1.25);
  const setup=frames.find(f=>f.restart?.kind===d.type);
  assert.ok(setup.step>at.step);
  if(options.red)assert.ok(!find(setup,offender.id));
  if(pk){
   const session={frames:r.frames,team:home,opponent:away,ownHome:true,fixture:{report:r}};
   const before=frames[frames.indexOf(setup)-1];
   const last=FIFOSPitch.spatialFrame(session,1,(setup.step-.01)/S.STEPS,{});
   assert.ok(dist(before.ball,last.ball)<1e-5);
   assert.ok(dist(find(before,d.playerId),find(last,d.playerId))<1e-5);
   assert.equal(last.restart,null);
   const placed=FIFOSPitch.spatialFrame(session,1,setup.step/S.STEPS,{});
   assert.equal(placed.restart.kind,"penalty");
   assert.equal(placed.challenge,null);
   assert.ok(dist(at.ball,setup.ball)>5);
   assert.equal(setup.ball.x,94/S.W);assert.equal(setup.ball.y,.5);
   const runner=find(setup,d.playerId);
   assert.ok(dist(setup.ball,runner)>2.5&&dist(setup.ball,runner)<4);
   assert.ok(frames.some(t=>t.restart?.kind==="penalty"&&dist(t.ball,find(t,d.playerId))<1.45));
   const signal=FIFOSPitch.spatialFrame(session,1,d.at+.08,{});
   assert.ok(signal.official.point>.95);
   assert.equal(signal.official.spotX,94/S.W);
   assert.ok(Math.hypot(signal.official.vx*S.W,signal.official.vy*S.H)>0);
   assert.ok(!FIFOSPitch.spatialFrame(session,1,d.at-.02,{}).official.point);
   assert.ok(r.timeline.some(e=>e.restart==="penalty"&&e.decisionId===d.decisionId&&e.at>setup.step/S.STEPS));
  }
 });
}
