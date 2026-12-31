"use strict";
const {test}=require("node:test");
const assert=require('node:assert/strict');
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require('../game/'+m+'.js');
const league=FIFOSCore.world([require('../data/england-division-1.json')])[0],home=league.teams[0],away=league.teams[1],S=FIFOSSpatial;
function foulScene({keeper=false,fast=false,red=false,x=97}={}){
 const opts={endMinute:0,seed:"foul-test",homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced"};
 const w=S.run(home,away,opts).world;
 const victim=w.players.find(p=>p.row===1&&p.side==="home"),offender=w.players.find(p=>p.row===(keeper?0:1)&&p.side==="away");
 Object.assign(victim,{x,y:28,vx:keeper?2:3.4,vy:0,hold:.22,...(!keeper?{tx:x+5,ty:28,think:1}:{})});
 if(keeper)Object.assign(offender,{x:x+1.25,y:28,vx:-.25,vy:0});
 else {
  // A moving leg hitting from the side or a late trailing grab. The
  // original no-motion fixture should no longer earn a penalty.
  const [dx,dy,vx,vy]=red?[-1.2,.8,5,-1]:fast?[.8,.50,-4,-3]:[.8,1.1,-2,-2];
  Object.assign(offender,{x:x+dx,y:28+dy,vx,vy,tx:x+dx+vx,ty:28+dy+vy,think:1});
 }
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

require('../game/penalty-sequence.js');
test('the taker collects, places and backs away before the signal and the recorded kick',()=>{
 const {r}=foulScene({fast:true}),event=r.decisions.find(e=>e.type==='penalty');
 const s={frames:r.frames,team:home,opponent:away,ownHome:true,fixture:{report:r}};
 const P=FIFOSPenalty,pending=P.locate(s,event),scene=P.create(s,pending);
 const raw=JSON.stringify(r.frames),phases=new Set(),model=()=>FIFOSPitch.spatialFrame(s,1,pending.progress,{});
 const distance=(a,b)=>Math.hypot(105*(a.x-b.x),68*(a.y-b.y));
 assert.equal(P.locate(s,{...event,type:"var",result:"overturned"}),null);
 assert.equal(P.locate(s,{...event,playerId:"other"}),null);
 s.penaltyScene=scene;
 let prev=null,raised=false;
 do{
  const m=model(),p=m.players.find(q=>q.id===event.playerId),cue=m.penalty;
  phases.add(cue.phase);
  assert.equal(m.release,null);assert.equal(m.ball.visibility,1);
  assert.equal(m.ball.carrierId,null);
  if(prev){
   assert.ok(distance(prev.ball,m.ball)<.28,cue.phase);
   assert.ok(distance(prev.penalty,cue)<.28,cue.phase);
  }
  if(cue.phase==="carry"){
   assert.ok(m.ball.height>3.8&&m.ball.height<4.4);
   assert.ok(Math.abs(distance(m.ball,p)-.42)<.01);
   assert.equal(cue.grip,1);
  }
  if(["retreat","wait","signal"].includes(cue.phase)){
   assert.equal(m.ball.height,0);
   assert.ok(distance(m.ball,{x:94/105,y:.5})<1e-7);
  }
  if(cue.phase==="signal"){
   raised||=m.official.point>.95&&m.official.whistle>.95;
   assert.ok(distance(p,m.ball)>3.5);
  }else assert.equal(m.official.point,0);
  assert.deepEqual(model().ball,m.ball); // A paused/rotated redraw cannot advance the ball.
  prev=m;
 }while(!P.advance(scene,25));
 assert.deepEqual([...phases],["approach","pickup","carry","place","retreat","wait","signal"]);
 assert.ok(raised);
 s.penaltyScene=null;s.penaltyRun=scene;
 const kick=model();
 assert.equal(kick.penalty.phase,"run");
 assert.ok(distance(kick.penalty,prev.penalty)<1e-5);
 assert.ok(distance(kick.ball,prev.ball)<1e-6);
 const shot=r.timeline.find(e=>e.decisionId===event.decisionId&&e.restart==="penalty");
 const atLine=FIFOSPitch.spatialFrame(s,1,shot.at-.0001,{});
 assert.equal(atLine.penalty.phase,"shot");
 assert.ok(distance(atLine.ball,shot.end)<.03);
 assert.equal(JSON.stringify(r.frames),raw);
});
test('penalty lookup follows a whistle into the next packet including added time',()=>{
 const event={minute:44,at:.98,type:"penalty",playerId:"t"};
 const frames=[];
 frames[43]=[{step:0},{step:50}];
 frames[44]=[{step:0},{step:4,restart:{kind:"penalty",takerId:"t"}},{step:150}];
 assert.equal(FIFOSPenalty.locate({frames},event).progress,4/150);
 assert.equal(FIFOSPenalty.locate({frames},{...event,minute:45,at:.99}),null);
});
