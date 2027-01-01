"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),opts={seed:"flight",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};

// Leave the lane clear to measure the full swept flight up to the line.
// The selected goal width lies inside the post by just five centimetres.
function play(dir,knuckle=false,wide=false){
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.restart=null;
 const striker=w.players.find(p=>p.dir===dir&&p.row===3),side=striker.side;
 for(const p of w.players)Object.assign(p,{x:25+p.index*3,y:p.side===side?5:63,vx:0,vy:0,think:0});
 const origin={x:dir>0?82.1:22.9,y:34+dir*(knuckle?0:7.5)};
 const point={x:dir>0?S.W:0,y:34-dir*(wide?3.71:3.61)};
 const dx=point.x-origin.x,dy=point.y-origin.y,pace=knuckle?31:25,v=pace/Math.hypot(dx,dy);
 const shape=knuckle?{flutter:.36*dir,wake:1.68,dip:.32}:{curl:3.7*dir,dip:.15};
 w.ball={...origin,z:.12,vx:v*dx,vy:v*dy,vz:5.6,side,owner:null,
  flight:{origin,point,dir,side,kind:"shot",playerId:striker.id,playerName:striker.name,age:0,xg:.12,...shape}};
 const copy=structuredClone(w.ball);
 assert.equal(S.onFrame(w.ball),!wide);
 assert.deepEqual(w.ball,copy);
 const report=S.run(home,away,{...opts,previous:w,endMinute:1,captureFrames:true});
 const event=report.timeline[0],session={fixture:{report},frames:report.frames,ownHome:true};
 assert.equal(event.type,wide?"miss":"goal");
 assert.ok(Math.abs(event.end.y*S.H-point.y)<1e-6,"last partial tick reaches the aim");
 const read=u=>FIFOSPitch.spatialFrame(session,1,event.at*u,{});
 const offset=b=>b.y*S.H-origin.y-dy*(b.x*S.W-origin.x)/dx;
 return {event,read,offset,pace};
}
for(const dir of [1,-1]){
 test("finesse keeps its pace along the curve and its aim at the post, dir "+dir,()=>{
  const {event,read,offset,pace}=play(dir);
  const arc=Array.from({length:61},(_,i)=>read(i/60));
  assert.ok(arc[6].ball.y*dir>arc[0].ball.y*dir,"outward departure");
  assert.ok(dir*offset(arc[30].ball)>3.5);
  for(let i=1;i<arc.length;i++){
   const a=arc[i-1].ball,b=arc[i].ball;
   const speed=Math.hypot((b.x-a.x)*S.W,(b.y-a.y)*S.H)*60/(event.at*5);
   assert.ok(speed>pace*.89&&speed<pace*1.08,"no last-metre surge: "+speed);
   assert.ok(arc[i].trail?.bend*dir>0);
  }
  assert.ok(Math.abs(offset(arc.at(-1).ball))<1e-6);
  assert.ok(!read(1.01).trail?.bend);
  play(dir,false,true);
 });
 test("knuckle drift, late dip and spin survive seeking until contact, dir "+dir,()=>{
  const {read,event,offset}=play(dir,true);
  const first=read(.23),last=read(.69),near=read(.97);
  assert.ok(dir*offset(first.ball)>.12&&dir*offset(last.ball)<-.13);
  for(const model of [first,last,near]){
   assert.ok(model.trail?.knuckle&&!model.trail.bend);
   const k=(model.ball.x-model.trail.x)/(model.trail.goalX-model.trail.x);
   assert.ok(Math.abs(offset(model.ball)-S.shotBend(model.trail,k))<1e-5);
  }
  const t=event.at*5*.69;
  assert.ok(last.ball.height/4-(.12+5.6*t-4.9*t*t)>.24,"flight hangs before dropping");
  assert.ok(near.ball.height<last.ball.height);
  assert.deepEqual(last.ball,read(.69).ball);
  assert.ok(!read(1.01).trail?.knuckle);
 });
}
