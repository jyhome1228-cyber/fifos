"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize();
const base={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1};

// Shoot diagonally from inside the box, with room to plant and a defender
// still ahead. Mirror the run and cover across both flanks and both goals.
function attempt(seed,side,flank,shooting){
 const opts={...base,seed},w=S.run(home,away,{...opts,endMinute:0}).world;
 w.restart=null;
 const p=w.players.find(q=>q.side===side&&q.position==="ST");
 const keeper=w.players.find(q=>q.side!==side&&!q.row);
 const cover=w.players.find(q=>q.side!==side&&q.row);
 const d=p.dir,x=n=>d>0?n:S.W-n;
 const profile=team=>({...team,players:team.players.map(q=>q.id===p.id?
  {...q,stats:{...q.stats,shooting},matchSkills:[]}:q)});
 for(const q of w.players)Object.assign(q,{x:30+q.index*3,y:q.side===side?5:63,vx:0,vy:0,think:2});
 Object.assign(keeper,{x:x(103),y:S.H/2});
 Object.assign(cover,{x:x(100),y:S.H/2-d*flank*.35});
 Object.assign(p,{x:x(91),y:S.H/2+d*flank,vx:4*d,vy:-.8*d*Math.sign(flank),runIn:4,hold:1.6});
 Object.assign(w.ball,{x:p.x+.75*d,y:p.y,owner:p.id,side});
 const shot=S.run(profile(home),profile(away),{...opts,previous:w,trackAnalysis:true}).timeline[0];
 assert.equal(shot?.playerId,p.id);
 assert.equal(shot.chance,"open-play");
 assert.ok(shot.shotContext.openLane);
 return shot;
}

test("in matched open shots, stronger shooters convert more yet still miss and face saves",t=>{
 const ratings=[70,90,99],totals=ratings.map(()=>({goal:0,miss:0,save:0}));
 for(let i=0;i<96;i++){
  const attempts=ratings.map(rating=>attempt("elite-skill-isolation-"+i,i%2?"home":"away",i%4<2?-11.4:11.4,rating));
  for(const [j,shot] of attempts.entries()){
   assert.deepEqual(shot.origin,attempts[0].origin);
   assert.ok(Object.hasOwn(totals[j],shot.type));
   totals[j][shot.type]++;
  }
 }
 t.diagnostic(JSON.stringify(Object.fromEntries(ratings.map((r,i)=>[r,totals[i]]))));
 const [ordinary,strong,elite]=totals;
 assert.ok(ordinary.goal>0&&strong.goal>ordinary.goal&&elite.goal>strong.goal);
 assert.ok(elite.miss>0&&elite.save>0);
});
