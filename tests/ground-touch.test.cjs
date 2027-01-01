"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","match-view"])require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"track",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1,captureFrames:true};
test("a pass received at the first instant of a new packet changes owner and taps together",()=>{
 const id="r",players=[{id,side:"home",x:.4,y:.42,vx:0,vy:0}],time=291.6;
 const cue={id,time,age:2.3e-14,x:.4,y:.42,ground:true,spill:false};
 const a={step:0,players,ball:{x:.38,y:.42,height:0,carrierId:null},trail:{receiver:id}};
 const b={step:2,players,ball:{x:.4,y:.42,height:0,carrierId:null},trail:{receiver:id},midReceipt:cue};
 const c={step:4,players,ball:{x:.41,y:.42,height:0,carrierId:id},passTouch:{time,age:.20000000000004547}};
 const state={frames:[[a,b,c]],fixture:{report:{timeline:[]}}};
 const at=step=>FIFOSPitch.spatialFrame(state,1,step/4);
 assert.equal(at(1.9999).passTouch,undefined);
 assert.equal(at(1.9999).ball.carrierId,null);
 const frame=at(c.step-c.passTouch.age*10);
 assert.equal(frame.ball.carrierId,id);
 assert.equal(frame.groundTouch.age,0);
 assert.equal(frame.passTouch,time);
});
function scene(speed,run,press=false,seed="track"){
 const w=S.run(home,away,{...options,seed,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const receiver=w.players[6],marker=w.players[17];
 Object.assign(receiver,{x:44,y:34,vx:run,vy:0,tx:46,ty:34,think:.45});
 if(press)Object.assign(marker,{x:46.1,y:34.2,vx:0,vy:0});
 const origin={x:23,y:34},point={x:44,y:34};
 // Place the driven delivery inside the first swept step under pressure.
 Object.assign(w.ball,{x:press?41.68:41,y:34,z:0,vx:speed,vy:0,vz:0,owner:null,side:"home",flight:{kind:"pass",rolling:true,side:"home",playerId:w.players[4].id,receiver:receiver.id,point,origin,age:1,travelTime:1.3}});
 const r=S.run(home,away,{...options,previous:w});
 const s={frames:r.frames,fixture:{report:r},ownHome:true};
 const f=r.frames[0].find(f=>f.groundTouch),hit=f?.groundTouch,step=f?.step-hit?.age*10;
 return {hit,step,seq:r.frames[0],at:dt=>FIFOSPitch.spatialFrame(s,1,(step+dt/S.DT)/S.STEPS,{})};
}
test("the foot absorbs more pace when checking back than when running with a pass",()=>{
 const against=scene(13,-4),along=scene(13,4);
 assert.ok(against.hit.pace>along.hit.pace+4);
 assert.ok(against.hit.load>along.hit.load);
 assert.ok(scene(20,0).hit.load>scene(9,0).hit.load);
 for(const {hit,step,seq,at} of [against,along]){
  assert.equal(at(-.01).ball.carrierId,null);
  assert.equal(at(-.01).passTouch,undefined);
  const impact=at(0);
  assert.equal(impact.groundTouch.age,0);
  assert.equal(impact.ball.carrierId,hit.id);
  assert.equal(impact.passTouch,hit.time);
  assert.equal(impact.ball.x,hit.x);
  assert.equal(impact.ball.y,hit.y);
  for(const f of seq.filter(f=>f.step>=step&&f.groundTouch?.time===hit.time)){
   const p=f.players.find(p=>p.id===hit.id);
   assert.ok(Math.hypot((p.x-f.ball.x)*105,(p.y-f.ball.y)*68)<1.051);
  }
  assert.deepEqual(at(0).ball,impact.ball);
 }
});
test("a pressured heavy touch stays loose through the contact and cannot play a completed-pass cue",()=>{
 const {step,hit,at}=scene(19,-2,true,"press-39");
 assert.ok(hit.spill&&step>0&&step<1);
 for(const dt of [-.05,0,.05]){
  const frame=at(dt);
  assert.equal(frame.ball.carrierId,null);
  assert.equal(frame.passTouch,undefined);
  assert.equal(frame.groundTouch.spill,true);
 }
 assert.equal(at(0).ball.x,hit.x);
 assert.ok(at(.05).ball.x>hit.x&&at(-.05).ball.x<hit.x);
});

test("a running reception uses the swept impact, then rolls through without following the player's hips",()=>{
 for(const run of [-3,0,3.5]){
  const {hit,step,at}=scene(16,run);
  assert.ok(Math.abs(step-Math.round(step))>1e-4);
  const before=at(-.012),impact=at(0),after=at(.045);
  const receiver=impact.players.find(p=>p.id===hit.id);
  const gap=Math.hypot((receiver.x-hit.x)*S.W,(receiver.y-hit.y)*S.H);
  assert.ok(gap>.33&&gap<.68);
  assert.equal(before.ball.carrierId,null);
  assert.equal(impact.ball.carrierId,hit.id);
  assert.equal(impact.passTouch,hit.time);
  assert.ok((impact.ball.x-before.ball.x)*S.W>.15);
  const delta=(a,b)=>Math.hypot((a.x-b.x)*S.W,(a.y-b.y)*S.H);
  const move=delta(after.ball,impact.ball);
  assert.ok(move>.02&&move<.38,"controlled roll after impact: "+move);
  const a=before.players.find(q=>q.id===hit.id),b=after.players.find(q=>q.id===hit.id);
  assert.ok(delta({x:before.ball.x-a.x,y:before.ball.y-a.y},{x:after.ball.x-b.x,y:after.ball.y-b.y})>.025);
  for(const dt of [-.00001,.00001])assert.ok(delta(at(dt).ball,impact.ball)<.001);
  assert.deepEqual(at(.045).ball,after.ball);
 }
});

test("a hard pass after its final bounce stays on the incoming side of the boot at contact",()=>{
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:5+p.index*3,y:p.row?7:56,vx:0,vy:0,think:1});
 const receiver=w.players[6];
 Object.assign(receiver,{x:36,y:36.43,vx:.15,vy:.1,tx:36,ty:36.43,think:.45});
 Object.assign(w.ball,{x:39.22,y:36.43,z:0,vx:-19.08,vy:.55,vz:0,owner:null,side:"home",flight:{
  kind:"pass",loft:true,side:"home",dir:1,receiver:receiver.id,playerId:w.players[4].id,
  origin:{x:67,y:36.43},point:{x:36,y:36.43},age:1,travelTime:1.3,
  turf:{time:.65,speed:1.12,count:1},turfSettle:{time:.88,speed:0,count:1,settled:true}}});
 const r=S.run(home,away,{...options,previous:w});
 const view=t=>FIFOSPitch.spatialFrame({frames:r.frames,fixture:{report:r},ownHome:true},1,t/5,{});
 const cue=r.frames[0][1].groundTouch;
 assert.ok(cue.ground&&cue.time>.1&&cue.time<.2);
 const hit=view(cue.time);
 assert.equal(view(cue.time-.001).ball.carrierId,null);
 assert.equal(hit.ball.carrierId,receiver.id);
 assert.ok(hit.ball.x*S.W>36.32&&hit.ball.x*S.W<36.65);
 assert.ok(Math.abs(hit.ball.x-view(cue.time+.1).ball.x)*S.W<.45);
 assert.equal(view(.2).ball.height,0);
});

test("a receiver more than one metre off a fast pass cannot draw it sideways into the boot",()=>{
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:5+p.index*3,y:7,vx:0,vy:0,think:1});
 const receiver=w.players[6];
 Object.assign(receiver,{x:44,y:35.24,tx:44,ty:35.24});
 Object.assign(w.ball,{x:41,y:34,z:0,vx:17,vy:0,vz:0,owner:null,side:"home",flight:{
  kind:"pass",rolling:true,side:"home",dir:1,receiver:receiver.id,playerId:w.players[4].id,
  origin:{x:24,y:34},point:{x:44,y:34},age:1,travelTime:1.3}});
 const r=S.run(home,away,{...options,previous:w});
 for(const f of r.frames[0].slice(0,3)){
  assert.equal(f.ball.carrierId,null);
  assert.equal(f.groundTouch,undefined);
  assert.equal(f.ball.y*S.H,34);
 }
});

for(const idx of [6,0])test(idx?"a moving receiver cannot get a second end-of-step boot cue":"a back-pass reaches the keeper's boot between samples",()=>{
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:20+p.index*3,y:p.row?7:57,vx:0,vy:0,think:1});
 const receiver=w.players[idx],x=idx?44:5;
 Object.assign(receiver,{x,y:34,vx:0,vy:idx?3:0,tx:x,ty:idx?40:34,think:.45});
 Object.assign(w.ball,{x:x+(idx?-.26:2.3),y:idx?33.2:34,z:0,vx:idx?13:-13,vy:0,vz:0,owner:null,side:"home",flight:{
  kind:"pass",rolling:true,side:"home",dir:1,receiver:receiver.id,playerId:w.players[4].id,
  origin:{x:idx?25:28,y:34},point:{x,y:34},age:1,travelTime:1.3}});
 const r=S.run(home,away,{...options,previous:w});
 const view=t=>FIFOSPitch.spatialFrame({frames:r.frames,fixture:{report:r},ownHome:true},1,t/5,{});
 const f=r.frames[0].find(q=>q.groundTouch),cue=f?.groundTouch;
 assert.ok(cue?.ground&&cue.id===receiver.id);
 assert.equal(f.bootTouch,undefined);
 assert.ok(cue.time>0&&cue.time<(idx?.1:.2));
 const hit=view(cue.time),p=hit.players.find(q=>q.id===receiver.id);
 assert.equal(view(cue.time-.001).ball.carrierId,null);
 assert.equal(hit.ball.carrierId,receiver.id);
 assert.equal(hit.ball.x,cue.x);
 assert.equal(hit.ball.y,cue.y);
 assert.ok(Math.hypot((hit.ball.x-p.x)*S.W,(hit.ball.y-p.y)*S.H)<1);
});
test("the first dribble targets the recorded tap while the pass and the free roll keep their own positions",()=>{
 const report=S.run(home,away,options),s={frames:report.frames,fixture:{report},ownHome:true};
 const at=step=>FIFOSPitch.spatialFrame(s,1,step/S.STEPS,{});
 const gap=(a,b)=>Math.hypot((a.x-b.x)*S.W,(a.y-b.y)*S.H);
 // Opposite boot on a captured frame, then same boot between frames.
 for(const [step,foot] of [[46,-1],[21,1]]){
  const f=s.frames[0].find(sample=>sample.step===step-step%2);
  const target=step%2?f.mid:f.ball,hit=f.groundTouch;
  assert.equal(hit.foot,"R");
  assert.equal(step%2?f.mid.tap:f.tap,foot);
  const start=f.step-hit.age/S.DT;
  assert.ok(start<step&&(step-start)*S.DT<hit.duration);
  assert.equal(at(start-.05).ball.carrierId,null);
  const received=at(start);
  assert.equal(received.passTouch,hit.time);
  assert.ok(gap(received.ball,hit)<1e-7);
  assert.equal(received.carryTap,undefined);
  for(const offset of [-.5,0,.5]){
   const {ball,carryTap}=at(step+offset);
   assert.equal(ball.carrierId,hit.id);
   assert.equal(carryTap.foot,foot);
   assert.equal(carryTap.receipt,hit.time);
   assert.ok(Math.abs(carryTap.age-offset*S.DT)<1e-7);
   assert.equal(carryTap.x,target.x);
   assert.equal(carryTap.y,target.y);
   assert.ok(offset?gap(ball,target)>.01:gap(ball,target)<1e-7);
  }
 }
});

test("back-to-back pushes share a short transition only after a controlled ground receipt",()=>{
 const report=S.run(home,away,options),s={frames:report.frames,fixture:{report},ownHome:true};
 const frame=s.frames[0].find(f=>f.step===46);
 frame.mid={...frame.mid,tap:1};
 const tap=step=>FIFOSPitch.spatialFrame(s,1,step/S.STEPS,{}).carryTap;
 assert.equal(tap(46.4).shortExit,true);
 assert.equal(tap(46.6).shortEntry,true);
 assert.equal(tap(47).shortEntry,undefined);
 frame.groundTouch={...frame.groundTouch,spill:true};
 assert.equal(tap(46.4).receipt,undefined);
 assert.equal(tap(46.6).shortEntry,undefined);
});
