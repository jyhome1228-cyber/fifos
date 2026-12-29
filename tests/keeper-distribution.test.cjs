"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,V=FIFOSLive,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
// A return to the keeper should invite a change of flank, not a compulsory
// punt. Block those lanes and the same keeper must still beat the press.
const S=FIFOSSpatial,detail=FIFOSTactics.normalize({passing:"short"});
const options={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:"keeper-short"};
for(const side of ["home","away"])for(const mode of ["return","press","launch","clip"]){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 const mates=w.players.filter(p=>p.side===side),opps=w.players.filter(p=>p.side!==side);
 const [keeper,back,wide]=mates,runner=mates.at(-1),x=d=>side==="home"?d:S.W-d;
 for(const p of w.players)Object.assign(p,{x:x(p.side===side?4:80),y:5+p.index*5.8,vx:0,vy:0,think:0});
 Object.assign(keeper,{x:x(7),y:34,hold:2.2});
 Object.assign(back,{x:x(21),y:29});
 Object.assign(wide,{x:x(8),y:55});
 Object.assign(runner,{x:x(51),y:18});
 Object.assign(w.ball,{x:keeper.x,y:34,owner:keeper.id,side});
 w.restart=null;
 if(mode==="return")w.distribution={[side]:{time:w.time-5,receiver:back.id,deep:false}};
 if(mode==="launch")w.counter={side,source:"corner",until:w.time+2};
 if(mode==="press"||mode==="clip"){
  Object.assign(opps[1],{x:x(15),y:31});
  Object.assign(opps[2],{x:x(8),y:42});
  if(mode==="clip")Object.assign(runner,{x:x(31),y:24});
 }
 const f=S.run(home,away,{...options,endMinute:1,previous:w,captureFrames:true}).frames[0].find(s=>s.release?.playerId===keeper.id);
 assert.equal(f.trail?.receiver,mode==="return"?wide.id:runner.id,side+" "+mode+" receiver");
 assert.equal(f.ball.height>0,mode!=="return",side+" "+mode+" trajectory");
 assert.equal(f.release.breakFrom,mode==="launch"?"corner":undefined);
}
let rebounds=0,recovered=0,contacts=0,receiving=0;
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
  if(s.trail?.receiver&&s.players.some(p=>p.id===s.trail.receiver))receiving++;
  if(s.phase==="경합 · 세컨드볼"&&!flight.rebound){
   assert.equal(s.ball.carrierId,null);
   flight.rebound=true;rebounds++;
  }
  const near=s.players.filter(p=>p.row&&Math.hypot((p.x-s.ball.x)*105,(p.y-s.ball.y)*68)<3);
  if(near.some(p=>near.some(q=>q.side!==p.side&&Math.hypot((p.x-q.x)*105,(p.y-q.y)*68)<1.85)))contacts++;
  flight.peak=Math.max(flight.peak,s.ball.height/4);
  assert.ok(++flight.steps<35,"restart must return to live possession or leave play");
  if(s.ball.carrierId||s.restart){
   assert.notEqual(s.ball.carrierId,flight.playerId,"keeper reclaimed own kick");
   if(flight.peak>3){
    high++;
    if(s.ball.side!==flight.side)contested++;
   }else low++;
   if(flight.rebound&&s.ball.carrierId)recovered++;
   flight=null;
  }
 }
}
assert.ok(low>20&&high>20&&contested>0&&contested<high);
assert.ok(contacts>0&&receiving>0&&rebounds>0&&recovered>0);
console.log({contacts,receiving,rebounds,recovered,low,high,contested,maxWaitSeconds:maxWait*FIFOSSpatial.DT*FIFOSSpatial.STRIDE});
