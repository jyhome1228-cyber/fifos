"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,V=FIFOSLive,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
let low=0,high=0,contested=0,maxWait=0;
for(let i=0;i<20;i++){
 const career=C.createCareer("엔진 QA",league,home.id,"spatial"+i);
 const {frames}=A.run(home,away,career,fixture,plan,"balanced",{},[],true);
 let wait=0,flight,lastTime;
 for(const packet of frames)for(const s of packet){
  if(!s.step)continue;
  wait=s.restart?.kind==="goalkick"?wait+1:0;
  maxWait=Math.max(maxWait,wait);
  assert.ok(wait<60,"goal kick must resume within 12 simulation seconds");
  if(s.release?.restart==="goalkick"&&s.release.time!==lastTime){
   lastTime=s.release.time;
   flight={...s.release,side:s.ball.side,peak:0,steps:0};
  }
  if(!flight)continue;
  flight.peak=Math.max(flight.peak,s.ball.height/4);
  assert.ok(++flight.steps<35,"restart must return to live possession or leave play");
  if(s.ball.carrierId||s.restart){
   assert.notEqual(s.ball.carrierId,flight.playerId,"keeper reclaimed own kick");
   if(flight.peak>3){
    high++;
    if(s.ball.side!==flight.side)contested++;
   }else low++;
   flight=null;
  }
 }
}
assert.ok(low>20&&high>20&&contested>0&&contested<high);
console.log({low,high,contested,maxWaitSeconds:maxWait*FIFOSSpatial.DT*FIFOSSpatial.STRIDE});
