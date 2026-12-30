"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","match-view"])require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"track",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1,captureFrames:true};
function scene(speed,run,press=false,seed="track"){
 const w=S.run(home,away,{...options,seed,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const receiver=w.players[6],marker=w.players[17];
 Object.assign(receiver,{x:44,y:34,vx:run,vy:0,tx:46,ty:34,think:.45});
 if(press)Object.assign(marker,{x:46.1,y:34.2,vx:0,vy:0});
 const origin={x:23,y:34},point={x:44,y:34};
 Object.assign(w.ball,{x:41,y:34,z:0,vx:speed,vy:0,vz:0,owner:null,side:"home",flight:{kind:"pass",rolling:true,side:"home",playerId:w.players[4].id,receiver:receiver.id,point,origin,age:1,travelTime:1.3}});
 const r=S.run(home,away,{...options,previous:w});
 const s={frames:r.frames,fixture:{report:r},ownHome:true};
 const f=r.frames[0].find(f=>f.groundTouch),hit=f?.groundTouch,step=f?.step-Math.round(hit?.age*10);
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
 assert.ok(hit.spill&&step%2===1);
 for(const dt of [-.05,0,.05]){
  const frame=at(dt);
  assert.equal(frame.ball.carrierId,null);
  assert.equal(frame.passTouch,undefined);
  assert.equal(frame.groundTouch.spill,true);
 }
 assert.equal(at(0).ball.x,hit.x);
 assert.ok(at(.05).ball.x>hit.x&&at(-.05).ball.x<hit.x);
});
