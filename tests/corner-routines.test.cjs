"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const [home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const find=(f,id)=>f.players.find(p=>p.id===id);
const distance=(a,b)=>Math.hypot((a.x-b.x)*105,(a.y-b.y)*68);
// Let a defender's last touch roll over the goal line. The engine must
// award the corner, set both teams and take the kick itself.
function cornerScene(home,away,side="home",high=false,seed="corner19-0",captureFrames=true){
 const opts={endMinute:0,seed,homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced"};
 const w=FIFOSSpatial.run(home,away,opts).world;
 w.restart=null;
 const d=side==="home"?1:-1;
 Object.assign(w.ball,{x:d>0?104.8:.2,y:high?53:15,z:0,vx:5*d,vy:0,vz:0,side:d===1?"away":"home",owner:null,flight:null});
 return FIFOSSpatial.run(home,away,{...opts,previous:w,endMinute:1,captureFrames});
}
for(const side of ["home","away"])test(side+" corner: legal position, outside run-up and goal-side tracking at both flags",()=>{
 for(const high of [false,true]){
  const r=cornerScene(home,away,side,high),frames=r.frames[0];
  const call=r.decisions.find(e=>e.type==="corner"),start=frames.find(f=>f.restart?.kind==="corner");
  const kick=frames.find(f=>f.release?.restart==="corner"&&f.release.kind==="pass");
  assert.ok(call&&start&&kick&&kick.trail.cross);
  const d=side==="home"?1:-1,taker=call.playerId,spot=start.ball;
  assert.equal(call.side,side);
  assert.ok(distance(spot,{x:d===1?1:0,y:high?1:0})<1);
  assert.equal(start.restart.takerId,taker);
  assert.ok(distance(spot,start.restart.approach)>2.8);
  const pairs=start.restart.pairs;
  assert.equal(pairs.length,5);
  assert.equal(new Set(pairs.map(p=>p.markerId)).size,5);
  assert.equal(new Set(pairs.map(p=>p.runnerId)).size,5);
  assert.equal(kick.release.playerId,taker);
  assert.deepEqual(kick.trail.pairs,pairs);
  const midway=frames.find(f=>f.step===kick.step+8);
  for(const {runnerId,markerId} of pairs){
   for(const f of [start,kick,midway]){
    const runner=find(f,runnerId),marker=find(f,markerId);
    assert.ok((marker.x-runner.x)*105*d>.05);
    assert.ok(distance(marker,runner)<2.3&&distance(marker,runner)>.85);
   }
  }
  const moved=pairs.map(({runnerId})=>distance(find(start,runnerId),find(midway,runnerId)));
  assert.ok(moved.slice(0,3).every(v=>v>2));
  assert.ok(moved[3]<moved[0]&&moved[4]<moved[1]);
  const session={frames:r.frames,fixture:{report:r},ownHome:true,team:home,opponent:away};
  const time=(kick.step-kick.release.age*10)/FIFOSSpatial.STEPS;
  const view=dt=>FIFOSPitch.spatialFrame(session,1,time+dt/5,{});
  const before=view(-.1),kicker=find(before,taker),angle=kick.release.yaw;
  assert.ok(before.restart.run);
  // On the assistant's own flag, preserve space all the way from the
  // advertising barrier to the ball. The live offside line remains separate.
  const setup=view(-1.5),stand=find(setup,taker);
  assert.ok(distance(stand,spot)>2.8);
  if((high?1:-1)===d){
   for(const dt of [-1.5,-.9,-.45,-.1]){
    const frame=view(dt),official=frame.assistants.find(a=>a.dir===d);
    const feet={x:official.trackX,y:official.y};
    assert.ok(distance(feet,find(frame,taker))>1.35);
    assert.ok(Math.abs(official.x-spot.x)<1e-6);
   }
  }
  assert.ok(kicker.vx*105*Math.sin(angle)+kicker.vy*68*Math.cos(angle)>2);
  assert.ok(distance(kicker,spot)<1.2);
  for(const dt of [-.2,-.07,0])assert.ok(distance(view(dt).ball,spot)<.001);
  assert.ok(distance(view(.1).ball,spot)>1);
  assert.deepEqual(r.timeline,cornerScene(home,away,side,high,"corner19-0",false).timeline);
 }
});
test("short options stay on the turf, contested headers can finish or clear at the actual drop",()=>{
 const seen=new Set();
 for(let i=0;i<32;i++){
  const r=cornerScene(home,away,"home",false,"corner19-"+i),frames=r.frames[0];
  const call=r.decisions[0],delivery=frames.find(f=>f.trail?.restart==="corner");
  if(!delivery.trail.cross){
   seen.add("short");
   assert.ok(frames.filter(f=>f.trail?.restart==="corner").every(f=>f.ball.height<.001));
   assert.ok(frames.some(f=>f.ball.carrierId===delivery.trail.receiver));
   continue;
  }
  const contact=frames.find(f=>f.release?.aerial?.rivalId);
  if(!contact)continue;
  const hit=contact.release;
  assert.ok(hit.height>=1.42&&hit.height<=2.51);
  assert.notEqual(find(contact,hit.playerId).side,find(contact,hit.aerial.rivalId).side);
  if(hit.kind==="shot"){
   seen.add("header");
   assert.ok(hit.header);
   for(const e of r.timeline.filter(e=>e.header))assert.equal(e.decisionId,call.decisionId);
  }else if(hit.kind==="clearance"){
   seen.add("clearance");
   assert.ok(Math.sin(hit.yaw)<0);
  }
 }
 assert.deepEqual(seen,new Set(["header","clearance","short"]));
});
test("a corner meeting the head early between samples does not stop or get played from the feet",()=>{
 const kinds=new Set();
 for(let i=0;i<32;i++){
  const r=cornerScene(home,away,"home",false,"corner19-"+i);
  const packet=r.frames[0].find(f=>f.release?.early>.02&&f.release.age>.09&&f.release.age<.11);
  if(!packet)continue;
  const hit=packet.release;
  const session={frames:r.frames,fixture:{report:r},ownHome:true,team:home,opponent:away};
  const view=dt=>FIFOSPitch.spatialFrame(session,1,(hit.time-hit.early+dt)/5,{});
  const before=view(-.04),at=view(0),after=view(.04);
  assert.ok(Math.abs(at.release.age)<1e-6);
  assert.ok(distance(at.ball,hit)<.001&&Math.abs(at.ball.height/4-hit.height)<.001);
  assert.ok(distance(before.ball,at.ball)>.4&&distance(at.ball,after.ball)>.25);
  assert.ok((before.ball.x-hit.x)*105*Math.sin(hit.incomingYaw)+(before.ball.y-hit.y)*68*Math.cos(hit.incomingYaw)>.35);
  assert.equal(at.ball.carrierId,null);
  assert.ok(hit.height>1.6&&hit.height<=2.5);
  kinds.add(hit.kind);
  if(kinds.has("shot")&&kinds.has("clearance"))break;
 }
 assert.ok(kinds.has("shot")&&kinds.has("clearance"));
});
