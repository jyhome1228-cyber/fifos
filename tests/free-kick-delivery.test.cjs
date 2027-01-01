"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const options={homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced"};
const player=(f,id)=>f.players.find(p=>p.id===id);
const distance=(a,b)=>Math.hypot(105*(a.x-b.x),68*(a.y-b.y));
// Create real moving side contact. Pin only the foul/discipline rolls;
// the engine chooses the restart, runner, arc, contest and outcome.
function foul(x,y,side="home",captureFrames=true){
 const opts={...options,seed:"delivery-5-0"},w=S.run(home,away,{...opts,endMinute:0}).world;
 const d=side==="home"?1:-1,victim=w.players.find(p=>p.row===1&&p.side===side),offender=w.players.find(p=>p.row===1&&p.side!==side);
 if(d<0)x=105-x;
 Object.assign(victim,{x,y,vx:3.4*d,vy:0,hold:.22,tx:x+5*d,ty:y,think:1});
 Object.assign(offender,{x:x+.8*d,y:y+1.1,vx:-2*d,vy:-2,tx:x-1.2*d,ty:y-.9,think:1});
 Object.assign(w.ball,{x:x+.75*d,y,owner:victim.id,side});w.restart=null;
 const rng=FIFOSMatch.rng;
 try{
  FIFOSMatch.rng=seed=>{const seq=seed.endsWith("|spatial|1")?[0,.85,0]:[],original=rng(seed);return ()=>seq.length?seq.shift():original()};
  return S.run(home,away,{...opts,captureFrames,previous:w,endMinute:2});
 }finally{FIFOSMatch.rng=rng;}
}
for(const side of ["home","away"])test(side+" wide and deep free kicks: paired runs, legal distance and a live delivery from the foul spot",()=>{
 for(const [x,y] of [[82,8],[82,53],[85,16],[74,34],[63,35]]){
  const report=foul(x,y,side),call=report.decisions.find(e=>e.type==="freekick"),frames=report.frames.flat();
  assert.ok(call?.delivery&&!call.direct);
  assert.equal(report.decisions.some(e=>e.type==="corner"&&e.decisionId===call.decisionId),false);
  const first=frames.find(f=>f.restart?.delivery),kick=frames.find(f=>f.release?.restart==="freekick");
  assert.ok(first&&first.step>call.at*S.STEPS);
  const {takerId,pairs,receiver,approach}=first.restart;
  assert.equal(first.restart.kind,"freekick");
  assert.equal(takerId,call.playerId);
  assert.ok(distance(approach,call.location)>2.8);
  assert.equal(new Set(pairs.map(p=>p.runnerId)).size,5);
  assert.equal(new Set(pairs.map(p=>p.markerId)).size,5);
  assert.ok(pairs.slice(0,3).some(p=>p.runnerId===receiver));
  for(const f of frames.filter(f=>f.restart?.delivery)){
   assert.ok(distance(f.ball,call.location)<1e-6);
   assert.ok(!f.challenge&&!f.protest&&!f.restart.wall);
   assert.ok(f.players.filter(p=>p.side!==side).every(p=>distance(p,f.ball)>=9.15));
  }
  assert.ok(frames.some(f=>f.restart?.run&&distance(f.ball,player(f,takerId))<1.6));
  assert.equal(kick.release.playerId,takerId);
  assert.equal(kick.release.kind,"pass");
  assert.ok(kick.release.cross&&kick.trail.cross&&kick.trail.restart==="freekick");
  assert.ok(distance(kick.release,call.location)<1e-6);
  assert.deepEqual(kick.trail.pairs,pairs);
  const depth=p=>side==="home"?p.x:1-p.x;
  const second=kick.players.filter(p=>p.side!==side).map(depth).sort((a,b)=>b-a)[1];
  const flight=frames.filter(f=>f.trail?.restart==="freekick"&&f.trail.cross);
  assert.ok(Math.max(...flight.map(f=>f.ball.height/4))>2.5);
  const moved=pairs.map(({runnerId})=>{
   assert.ok(depth(player(kick,runnerId))<=Math.max(second,depth(kick.ball)));
   return distance(player(first,runnerId),player(flight[4],runnerId));
  });
  assert.ok(moved.slice(0,3).every(v=>v>2.3));
  assert.ok(moved.slice(3).every(v=>v<2));
 }
});
test("a header from a free kick belongs to the runner, with the taker credited for delivery across the minute boundary",()=>{
 const video=foul(74,34),plain=foul(74,34,"home",false),call=video.decisions[0];
 assert.deepEqual(video.timeline,plain.timeline);
 const header=video.timeline.find(e=>e.fromFreeKick);
 assert.ok(header.header&&header.cross&&header.minute>call.minute);
 assert.equal(header.chance,"header");
 assert.equal(header.setPieceId,call.decisionId);
 assert.equal(header.crosserId,call.playerId);
 assert.notEqual(header.playerId,call.playerId);
 assert.notEqual(header.restart,"freekick");
 if(header.type==="goal")assert.equal(header.assistId,call.playerId);
});
test("a near central free kick still takes a shot and own-half or offside restarts stay short",()=>{
 const near=foul(83,31),short=foul(43,34);
 assert.ok(near.decisions[0].direct&&!near.decisions[0].delivery);
 assert.ok(near.frames.flat().some(f=>f.release?.wall&&f.release.kind==="shot"));
 assert.ok(!short.decisions[0].delivery&&!short.decisions[0].direct);
 assert.ok(short.frames.flat().some(f=>f.release?.restart==="freekick"&&!f.release.cross&&f.release.kind==="pass"));
 const opts={...options,seed:"indirect"},w=S.run(home,away,{...opts,endMinute:0}).world,point={x:63,y:34};
 w.restart={kind:"freekick",side:"home",point,left:.5,direct:false,indirect:true,takerId:w.players[1].id};
 Object.assign(w.players[1],point);
 Object.assign(w.ball,point,{z:0,side:"home",owner:null,flight:null,vx:0,vy:0,vz:0});
 const report=S.run(home,away,{...opts,previous:w,endMinute:1,captureFrames:true});
 assert.ok(report.frames[0].every(f=>!f.restart?.delivery));
 assert.ok(report.frames[0].some(f=>f.release?.restart==="freekick"&&!f.release.cross));
});
