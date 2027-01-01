"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize();

// A centre-back stretches to cut out a fast through pass. The runner
// was level when the pass left the midfielder's foot.
function throughBall(side,{pressure=true,offside=false,recent=false,clean=false,gap=1.1}={}){
 // Same run with a clean touch or a miskick. All later decisions
 // (including the switch in possession and shot) use normal match RNG.
 const seed="press-"+(side==="home"?(clean?13:50):(clean?10:28));
 const options={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed};
 const w=S.run(home,away,{...options,endMinute:0}).world;
 const own=w.players.filter(p=>p.side===side),opp=w.players.filter(p=>p.side!==side);
 const runner=own[9],marker=opp[2],passer=own[6],d=runner.dir;
 const x=a=>d===1?a:105-a;
 function put(p,depth,y,pace=0){
  Object.assign(p,{x:x(depth),tx:x(depth),y,ty:y,vx:pace*d,vy:0,think:1});
 }
 for(const p of own)put(p,25+p.index*2,6+p.index*4);
 for(const p of opp)put(p,32+p.index*2,8+p.index*4);
 put(own[0],3,34);put(opp[0],102,34);put(passer,63,34);
 // A stationary defender can stretch to 1.16 m. Put him within the
 // stretched contact window and check the old 1.25 m miss separately.
 put(marker,85,34+gap,-.6);put(runner,offside?87.5:84.8,34,4.5);
 const origin={x:x(64),y:34};
 const passLine=S.passLine(w.players,passer,origin);
 put(runner,87.35,pressure?34:50,4.5);
 w.restart=null;w.time=10;
 if(recent)marker.errorAt=9;
 Object.assign(w.ball,{x:x(84.2),y:34,z:0,vx:19.5*d,vy:0,vz:0,owner:null,side,
  flight:{kind:"pass",rolling:true,age:1,origin,point:{x:x(89),y:34},side,dir:d,
   playerId:passer.id,receiver:runner.id,travelTime:1.35,passLine}});
 const play=(captureFrames=true)=>S.run(home,away,{...options,previous:w,endMinute:1,captureFrames});
 return {runner,marker,play};
}
for(const side of ["home","away"]){
 test(side+" a flat-footed defender cannot control a pass beyond his reach",()=>{
  const {marker,play}=throughBall(side,{gap:1.25});
  const first=play().frames[0][1];
  assert.notEqual(first.ball.carrierId,marker.id);
  assert.equal(first.lapse,undefined);
 });
 test(side+" pressure creates a live ball, then a real one-on-one with the keeper",()=>{
  const {runner,marker,play}=throughBall(side);
  const run=play(),frames=run.frames[0],first=frames[1];
  assert.equal(first.lapse?.id,marker.id);
  assert.equal(first.lapse?.kind,"touch");
  assert.equal(first.ball.carrierId,null);
  assert.ok((first.ball.x-frames[0].ball.x)*runner.dir>0);
  assert.ok(frames.some(f=>f.ball.carrierId===runner.id));
  const shot=run.timeline[0];
  assert.equal(shot?.chance,"one-on-one");
  assert.equal(shot.turnover.id,marker.id);
  assert.equal(shot.playerId,runner.id);
  assert.ok(shot.keeperId);
  assert.deepEqual(play(false).timeline,run.timeline);
  assert.deepEqual(play().frames,run.frames);
 });
 test(side+" clean, unpressured and recovering defenders can control the same ball",()=>{
  for(const condition of [{pressure:false},{recent:true},{clean:true}]){
   const {marker,play}=throughBall(side,condition);
   const sample=play().frames[0][1];
   assert.equal(sample.lapse,undefined);
   assert.equal(sample.ball.carrierId,marker.id);
  }
 });
 test(side+" a deflection retains the offside line from release",()=>{
  const {runner,play}=throughBall(side,{offside:true}),r=play();
  assert.ok(r.frames[0][1].lapse);
  assert.ok(r.decisions.some(e=>e.type==="offside"&&e.playerId===runner.id));
  assert.ok(!r.timeline.some(e=>e.turnover));
 });
}
