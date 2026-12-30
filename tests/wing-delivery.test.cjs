"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize();
function delivery(side,foot,wing,seed,beat=false,arriving=true){
 const opts={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed};
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 const team=w.players.filter(p=>p.side===side),opp=w.players.filter(p=>p.side!==side);
 const wide=team.find(p=>p.position==="RW"),nine=team.find(p=>p.position==="ST");
 const d=wide.dir,x=v=>d>0?v:S.W-v;
 const profile=t=>({...t,players:t.players.map(p=>p.id===wide.id?{...p,preferredFoot:foot}:p)});
 w.restart=null;
 Object.assign(wide,{x:x(94),y:34+wing*19,hold:beat?2.4:.38,vx:d*3,vy:-wing});
 Object.assign(nine,{x:x(arriving?90:63),y:34+wing*2,vx:d*4,vy:0});
 Object.assign(opp[0],{x:x(103),y:34-wing});
 if(beat){
  Object.assign(opp[1],{x:x(90),y:wide.y});
  Object.assign(wide,{duelCount:1,duelTrail:{marker:opp[1].id,depth:88,hold:1.3},duelRead:opp[1].id,burstUntil:2.36});
 }
 Object.assign(w.ball,{x:wide.x,y:wide.y,side,owner:wide.id});
 const run=captureFrames=>S.run(profile(home),profile(away),{...opts,previous:w,endMinute:1,captureFrames});
 const result=run(true),frames=result.frames[0];
 const cross=frames.find(f=>f.release?.kind==="pass"&&f.release.cross&&!f.release.restart);
 const hit=frames.find(f=>f.release?.fromCross)?.release;
 return {frames,cross,hit,result,run,wide,nine};
}
for(const side of ["home","away"]){
 test(side+" wing delivery bends back to the runner at head or volley height",()=>{
  for(const wing of [-1,1])for(const foot of ["R","L"]){
   const driven=delivery(side,foot,wing,"delivery-0");
   const lofted=delivery(side,foot,wing,"delivery-1");
   for(const {frames,cross,hit,result,wide,nine} of [driven,lofted]){
    assert.equal(cross?.release.playerId,wide.id);
    assert.equal(cross.trail.receiver,nine.id);
    assert.equal(hit?.playerId,nine.id);
    const {x,y,yaw,curl}=cross.release;
    assert.equal(Math.sign(curl),foot==="R"?wing:-wing);
    // Measure deviation from the straight line to the intended landing
    // spot. A label on a straight pass must not count as a bent cross.
    const offset=p=>((p.x-x)*S.W-Math.tan(yaw)*(p.y-y)*S.H)/curl;
    const arc=frames.filter(f=>f.trail?.cross&&f.trail.receiver===nine.id).map(f=>offset(f.ball));
    assert.ok(Math.max(...arc)>.85&&Math.max(...arc)<=1.001);
    if(hit.header){
     const top=arc.indexOf(Math.max(...arc));
     assert.ok((top+1)/arc.length>.50,"lofted bend peaks in the second half of flight");
     assert.ok(hit.pace>=14&&hit.pace<=24);
    }
    assert.ok(Math.abs(offset(hit))<.40,"delivery returns toward its target");
    // A swept contact between samples occurs before the end of that tick.
    const early=Math.round(hit.age/S.DT)%S.STRIDE?hit.early:0;
    const session={frames:result.frames,team:home,opponent:away,ownHome:true,fixture:{report:{timeline:result.timeline}}};
    const model=FIFOSPitch.spatialFrame(session,1,(hit.time-early)/(S.STEPS*S.DT),{});
    assert.ok(Math.hypot(model.ball.x-hit.x,model.ball.y-hit.y,model.ball.height/4-hit.height)<1e-5);
   }
   assert.ok(driven.hit.volley&&driven.hit.height<1.16);
   assert.ok(lofted.hit.header&&lofted.hit.height>=1.32);
   assert.ok(Math.abs(lofted.cross.release.curl)>Math.abs(driven.cross.release.curl));
  }
 });
 test(side+" beating the marker opens a fresh cross even after a long carry",()=>{
  const late=delivery(side,"R",-1,"delivery-0",true);
  assert.ok(late.wide.hold>2.1);
  assert.equal(late.frames[1].release?.cross,true);
  assert.equal(late.cross.trail.receiver,late.nine.id);
  assert.deepEqual(late.run(false).timeline,late.result.timeline);
  assert.deepEqual(late.run(true).frames,late.result.frames);
  const empty=delivery(side,"R",-1,"delivery-0",true,false);
  assert.ok(!empty.frames[1].release?.cross,"no early cross into an empty box");
 });
}
