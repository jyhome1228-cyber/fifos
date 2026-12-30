"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","match-view"])require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"track",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1,captureFrames:true};
function receive(side,{cover=false,wall=false,approach=true,y=34}={}){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const runner=w.players[6],defender=w.players[17];
 Object.assign(runner,{x:49,y,vx:2.8,vy:0,tx:53,ty:y,think:.6,dribble:88});
 Object.assign(defender,{x:52.3,y:y+side*2.5,vx:approach?-3.2:1.2,vy:0,tx:49,ty:y,think:.6});
 if(cover)Object.assign(w.players[18],{x:51.8,y:y-side*2.6,vx:0,vy:0,tx:51,ty:y-side*2,think:.6});
 Object.assign(w.ball,{x:47.5,y,z:0,vx:14,vy:0,vz:0,owner:null,side:"home",flight:{
  kind:"pass",rolling:true,wall,side:"home",playerId:w.players[4].id,receiver:runner.id,
  origin:{x:31,y},point:{x:49,y},age:1,travelTime:1.2
 }});
 const report=S.run(home,away,{...options,previous:w});
 const seq=report.frames[0],hit=seq.find(f=>f.groundTouch)?.groundTouch;
 const sample=dt=>FIFOSPitch.spatialFrame({frames:report.frames,fixture:{report},ownHome:true},1,(hit.time+dt)/(S.DT*S.STEPS),{});
 return {hit,runner,defender,sample};
}
for(const side of [-1,1])test('a moving receiver opens away from the press on side '+side,()=>{
 const {hit,runner,defender,sample}=receive(side);
 assert.equal(hit.exit.marker,defender.id);
 assert.equal(hit.exit.side,-side);
 assert.ok(hit.exit.dy*side<0&&hit.exit.dx>0);
 const at=sample(0),step=sample(.4);
 assert.equal(at.ball.x,hit.x);
 assert.equal(at.ball.y,hit.y);
 assert.equal(step.ball.carrierId,runner.id);
 const player=f=>f.players.find(p=>p.id===runner.id);
 assert.ok((player(step).y-player(at).y)*side<0);
 assert.ok((step.ball.y-player(step).y)*side<0);
 assert.ok(Math.hypot((step.ball.x-player(step).x)*105,(step.ball.y-player(step).y)*68)<=1.051);
 assert.equal(sample(.7).groundTouch,undefined);
});
test('a covered exit, a wall pass, the touchline and a retreating defender keep the ordinary cushion',()=>{
 for(const opt of [{cover:true},{wall:true},{y:1.8},{approach:false}]){
  const {hit}=receive(1,opt);
  assert.ok(hit&&!hit.spill);
  assert.equal(hit.exit,undefined,JSON.stringify(opt));
 }
});
