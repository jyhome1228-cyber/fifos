"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize();
function play(side,combo,pressing="high",turnover=false){
 const setup={...detail,pressing},opts={homeDetails:setup,awayDetails:setup,homeTactic:"balanced",awayTactic:"balanced",seed:"link10"};
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 const team=w.players.filter(p=>p.side===side),opp=w.players.filter(p=>p.side!==side);
 const runner=team.find(p=>p.position==="ST"),wing=team.find(p=>p.position==="RW");
 const d=wing.dir,x=n=>d>0?n:105-n;
 w.restart=null;
 for(const a of w.players)Object.assign(a,{x:x(28+a.index),y:5,vx:0,vy:0,think:0});
 Object.assign(wing,{x:x(93),y:46});
 Object.assign(runner,{x:x(91),y:35,vx:2*d});
 Object.assign(opp[0],{x:x(103),y:34});
 if(turnover)Object.assign(opp[1],{x:x(91),y:38});
 w.ball={owner:null,side,x:x(91),y:40,z:0,vx:0,vy:-15,vz:0,flight:{
  kind:"pass",side,dir:d,playerId:wing.id,receiver:runner.id,origin:{x:x(93),y:46},
  point:{x:x(91),y:35},age:.4,travelTime:.76,rolling:true,combo}};
 return S.run(home,away,{...opts,previous:w,endMinute:1,captureFrames:true}).frames[0];
}
for(const side of ["home","away"]){
 test(side+" redirects a rolling cutback or return without claiming possession",()=>{
  for(const combo of ["return","cutback","triangle"]){
   const f=play(side,combo);
   const shot=f[2].release;
   assert.equal(shot?.firstTime,combo);
   assert.equal(shot.kind,"shot");
   assert.ok(Number.isFinite(shot.incomingYaw));
   assert.ok(f.slice(0,3).every(a=>!a.ball.carrierId));
  }
 });
 test(side+" counterpress needs a loss, support and a pressing tactic",()=>{
  const high=play(side,"cutback","high",true),low=play(side,"cutback","low",true);
  assert.equal(high[1].counterPress,side);
  assert.ok(!low[1].counterPress);
  assert.ok(!high[1].release?.firstTime&&!high[5].counterPress);
 });
}
