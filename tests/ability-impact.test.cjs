"use strict";
// Paired fixtures use identical player IDs, formation, tactics and RNG seeds.
// Swap which XI is stronger to cancel home-field and player-ID effects.
const assert = require("node:assert/strict");
for (const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])
 require("../game/"+name+".js");
const L=FIFOSLineup, sample=require("../data/england-division-1.json").teams[0];
const club=L.apply(sample,L.defaultPlan(sample));
function team(id,rating){
 const players=club.players.map(p=>({...p,id:id+p.id,overall:rating,stats:Object.fromEntries(Object.keys(p.stats).map(k=>[k,rating]))}));
 return {...club,id,players,startingXI:club.startingXI.map(key=>id+key)};
}
const pairs=Number(process.env.PAIRS||20);
function compare(gap){
 const stats=[0,1].map(()=>({goals:0,shots:0,passes:0,completedPasses:0,possession:0,wins:0,tackles:0,interceptions:0,targets:0}));
 for(let k=0;k<pairs;k++)for(const invert of [false,true]){
  const high=75+Math.ceil(gap/2),low=high-gap;
  const {report:r}=FIFOSMatch.simulate(team("a",invert?low:high),team("b",invert?high:low),{spatial:true,seed:"pair"+k});
  const sides=invert?["away","home"]:["home","away"];
  const score=sides.map(side=>r.timeline.filter(e=>e.side===side&&e.type==="goal").length);
  sides.forEach((side,i)=>{
   const s=stats[i];
   s.wins+=Number(score[i]>score[1-i]);s.goals+=score[i];s.shots+=r[side].shots;s.possession+=r[side].possession;s.targets+=r[side].onTarget;
   for(const m of r.spatialMetrics)for(const key of ["passes","completedPasses","tackles","interceptions"])s[key]+=m[side][key];
  });
 }
 const avg=n=>+(n/(pairs*2)).toFixed(2);
 const results=stats.map(s=>({gf:avg(s.goals),w:avg(s.wins*100),sh:avg(s.shots),pos:avg(s.possession),cm:+(100*s.completedPasses/s.passes).toFixed(2),tk:avg(s.tackles),int:avg(s.interceptions),on:avg(s.targets)}));
 console.log(gap,JSON.stringify(results));
 return results;
}
const gaps=(process.env.GAPS||"0,5,10,20").split(",").map(Number);
const outcomes=gaps.map(compare);
for(const [i,gap] of gaps.entries()){
 const [high,low]=outcomes[i];
 if(!gap) assert.deepEqual(high,low,"symmetric control");
 if(gap>=10&&pairs>=20){
  assert.ok(high.sh>low.sh&&high.cm>low.cm,"stronger skills should create more chances and completed passes");
  assert.ok(high.gf>low.gf&&high.w>low.w,"stronger skills should improve goal and win rates");
  assert.ok(low.gf>0&&high.w<100,"upsets and draws must remain possible");
 }
}
