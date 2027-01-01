"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","match-view"])require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"track",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1,captureFrames:true};
function redirect(kind,side='home',range=4.3,covered=false){
 const w=S.run(home,away,{...options,endMinute:0}).world;w.restart=null;
 const own=w.players.filter(p=>p.side===side),def=w.players.filter(p=>p.side!==side),dir=own[0].dir,X=x=>dir>0?x:105-x,wall=kind==='wall',x=kind==='shot'?94:53,y=34;
 for(const p of w.players)Object.assign(p,{x:X((p.side===side?25:68)+p.index*2),y:p.side===side?8:61,vx:0,vy:0,think:1});
 const taker=own[kind==="shot"?9:6],sender=own[7];
 Object.assign(def[0],{x:X(103.5),y:34,tx:X(103.5),ty:34});
 if(covered)Object.assign(def[1],{x:X(x+1.65),y:34,tx:X(x+1.65),ty:34});
 Object.assign(taker,{x:X(x),y,tx:X(x+2),ty:y,vx:2*dir,vy:0,think:.45,runIn:4});
 if(kind==="third")Object.assign(own[8],{x:X(61),y:30,tx:X(64),ty:30,vx:2*dir,vy:0,think:1});
 Object.assign(sender,{x:X(x+3),y:27,tx:X(x+9),ty:28,vx:4*dir,vy:0,think:.7});
 Object.assign(w.ball,{x:X(x+.55),y:y-range,z:0,vx:0,vy:14,vz:0,owner:null,side,flight:{
  kind:"pass",rolling:true,wall,side,dir,playerId:sender.id,receiver:taker.id,
  origin:{x:X(x+.55),y:20},point:{x:X(x),y},age:.7,travelTime:1
 }});
 const report=S.run(home,away,{...options,previous:w});
 return {report,taker,sender,runner:own[8]};
}
for(const side of ['home','away'])for(const kind of ['wall','shot'])for(const range of [3,4.3]){
 test('swept ground '+kind+' takes one impulse on the near boot, '+side+' '+range,()=>{
  const {report,taker,sender}=redirect(kind,side,range);
  const frames=report.frames[0],out=frames.find(f=>f.release?.direct);
  const hit=out.release,contact=hit.time-hit.early;
  assert.equal(hit.playerId,taker.id);
  assert.equal(hit.kind,kind==='wall'?'pass':'shot');
  assert.equal(hit.foot,side==='home'?'L':'R');
  assert.ok(hit.quick&&hit.early>0&&hit.early<S.DT);
  assert.ok(range===3?contact>.1&&contact<.2:contact>.2&&contact<.3);
  assert.equal(hit.height,0);
  assert.ok(frames.filter(f=>f.step<=out.step).every(f=>!f.ball.carrierId&&!f.groundTouch&&!f.midReceipt));
  const from=frames.find(f=>f.step===out.step-2);
  const elapsed=contact-from.step*S.DT;
  assert.ok(Math.abs(hit.x-from.ball.x)*S.W<.001);
  const travel=range===3?1.4+(elapsed-.1)*14*Math.exp(-.205*.1):14*Math.exp(-.205*.2)*elapsed;
  assert.ok(Math.abs((hit.y-from.ball.y)*S.H-travel)<.01);
  const dx=(out.ball.x-hit.x)*S.W,dy=(out.ball.y-hit.y)*S.H;
  assert.ok(Math.abs(Math.atan2(dx,dy)-hit.yaw)<.001);
  const pace=Math.hypot(dx,dy)/(out.step*S.DT-contact);
  const s={frames:report.frames,fixture:{report},ownHome:true};
  const sample=dt=>FIFOSPitch.spatialFrame(s,1,(contact+dt)/5,{});
  for(const dt of [-.001,0,.001]){
   const m=sample(dt);
   assert.equal(m.ball.carrierId,null);
   assert.ok(Math.abs(m.release.age-dt)<1e-6);
   assert.ok(Math.hypot((m.ball.x-hit.x)*S.W,(m.ball.y-hit.y)*S.H)<(dt?.035:.001));
  }
  if(kind==='wall'){
   assert.equal(out.trail.receiver,sender.id);
   assert.ok(pace>10&&pace<17);
   assert.equal(out.ball.height,0);
  }else{
   assert.ok(pace>18&&pace<30);
   assert.ok(out.trail.shot&&out.ball.height>0);
   assert.equal(report.timeline[0].assistId,sender.id);
  }
 });
}
test("a nearby marker prevents an automatic redirect across the defender",()=>{
 for(const kind of ['wall','shot']){
  const {report}=redirect(kind,'home',4.3,true);
  assert.ok(!report.frames[0].slice(0,4).some(f=>f.release?.direct));
 }
});

for(const side of ['home','away']){
 test('an open square feed can go straight to a third runner on '+side,()=>{
  const {report,taker,sender,runner}=redirect('third',side);
  const out=report.frames[0].find(f=>f.release?.direct);
  assert.ok(out);
  assert.equal(out.release.playerId,taker.id);
  assert.equal(out.release.kind,'pass');
  assert.equal(out.trail.receiver,runner.id);
  assert.notEqual(out.trail.receiver,sender.id);
  assert.ok(report.frames[0].filter(f=>f.step<=out.step).every(f=>!f.ball.carrierId&&!f.groundTouch&&!f.midReceipt));
  const covered=redirect('third',side,4.3,true);
  assert.ok(!covered.report.frames[0].slice(0,4).some(f=>f.release?.direct));
 });
}
