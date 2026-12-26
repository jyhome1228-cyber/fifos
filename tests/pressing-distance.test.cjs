"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,V=FIFOSLive,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
// Compare the same fixtures with only pressing changed. Measure actual player
// positions per opponent possession frame, excluding restarts and loose balls.
function measure(pressing){
 let n=0,near=0,pairs=0,closest=0;
 for(let i=0;i<12;i++){
  const c=C.createCareer("압박 검수",league,home.id,"press-"+i);
  const opponent=league.teams[i+1];const {frames}=A.run(home,opponent,c,{...fixture,away:opponent.id},plan,"balanced",{pressing,line:"normal",width:"normal",tempo:"normal",passing:"mixed"},[],true);
  for(const minute of frames)for(const f of minute){
   if(f.ball.side!=="away"||!f.ball.carrierId||f.restart)continue;
   const ds=f.players.filter(p=>p.side==="home").map(p=>Math.hypot((p.x-f.ball.x)*105,(p.y-f.ball.y)*68));
   const count=ds.filter(d=>d<6).length;
   n++;near+=count;pairs+=count>=2;closest+=Math.min(...ds);
  }
 }
 assert(n>1000);
 return {pressing,n,near:near/n,pairs:pairs/n,closest:closest/n};
}
const results=["low","normal","high"].map(measure);console.table(results);
const [low,normal,high]=results;
assert(high.near>normal.near&&normal.near>low.near,"High press should put more players within 6 m of the carrier");
assert(high.pairs>normal.pairs*1.15&&normal.pairs>low.pairs,"Two-player pressure should increase with intensity");
