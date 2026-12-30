"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])
 require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;

// Keep the shape identical when the attack runs towards the other goal.
// Exercise the real first decision, including offside, timing and release.
function play(dir,{blocked=false,pressed=false,short=false,possession=false,returnPass=false,shallow=false}={}){
 const detail=FIFOSTactics.normalize({passing:short?"short":"mixed",approach:possession?"possession":"mixed"});
 const opts={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:"outlet"};
 const h=structuredClone(home),a=structuredClone(away);
 const w=S.run(h,a,{...opts,endMinute:0}).world;
 const own=w.players.filter(p=>p.dir===dir),opp=w.players.filter(p=>p.dir!==dir);
 const carrier=own[returnPass?5:2],back=own[1],mid=own[6];
 function place(p,x,y){
  const px=dir>0?x:S.W-x;
  Object.assign(p,{x:px,tx:px,y,ty:y,vx:0,vy:0,think:1.6});
 }
 for(const p of own)place(p,3,3+p.index*3);
 for(const p of opp)place(p,98,6+p.index*5);
 w.restart=null;w.time=16;
 place(carrier,46,34);
 if(returnPass){
  // The fullback is still available. A marker covers the passing lane
  // to midfield while a second opponent closes in from the side.
  Object.assign(carrier,{hold:1.21,vx:dir*3,tx:carrier.x+dir*6});
  place(back,43.5,23);place(mid,61,34);
  place(opp[1],56,34);place(opp[3],46,34+(pressed?3:3.85));
  w.lastPass={from:back.id,to:carrier.id,time:w.time-.6,side:carrier.side};
 }else if(shallow){
  // The diagonal gains only four metres for twelve metres across the pitch.
  carrier.hold=1.65;
  place(back,41,15);place(mid,50,46);
  place(opp[1],blocked?52:53,40);place(opp[2],50,51);
 }else{
  // The fullback is completely free, but loses five metres. The
  // midfielder can receive between the lines if the lane is clear.
  carrier.hold=1.65;
  place(back,41,15);place(mid,73,38);
  place(opp[1],59.5,blocked?36:41);place(opp[2],80,38);
  place(opp[3],46,pressed?36:41);
 }
 Object.assign(w.ball,{owner:carrier.id,x:carrier.x+dir*.65,y:carrier.y,side:carrier.side});
 const frames=S.run(h,a,{...opts,endMinute:1,captureFrames:true,previous:w}).frames[0];
 return {carrier,back,mid,frame:frames[1]};
}

test("an open forward lane breaks a close tie without overriding pressure, cover or passing instructions",()=>{
 for(const dir of [1,-1]){
  const open=play(dir);
  assert.equal(open.frame.release?.kind,"pass");
  assert.equal(open.frame.trail?.receiver,open.mid.id);
  for(const option of ["blocked","pressed","short","possession"]){
   const safe=play(dir,{[option]:true});
   assert.equal(safe.frame.trail?.receiver,safe.back.id,option+" dir="+dir);
  }
 }
});

test("a shallow diagonal needs more clearance than a pass that breaks the line",()=>{
 for(const dir of [1,-1]){
  const narrow=play(dir,{shallow:true,blocked:true});
  const open=play(dir,{shallow:true});
  assert.equal(narrow.frame.trail?.receiver,narrow.back.id);
  assert.equal(open.frame.trail?.receiver,open.mid.id);
 }
});

test("a covered forward lane leaves the immediate return available against a closing press",()=>{
 for(const dir of [1,-1])for(const pressed of [false,true]){
  const {carrier,back,frame}=play(dir,{returnPass:true,pressed});
  assert.equal(frame.release?.playerId,carrier.id);
  assert.equal(frame.release.kind,"pass");
  assert.equal(frame.trail?.receiver,back.id);
  assert.ok(Math.sin(frame.release.yaw)*dir<0);
 }
});
