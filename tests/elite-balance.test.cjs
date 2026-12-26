"use strict";
// Fixed-seed match sample against real league squads. Only the striker
// changes; the legend's card data and the actual match physics stay intact.
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])
 require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI;
const low=C.world([require("../data/england-division-3.json")])[0],
 high=C.world([require("../data/england-division-1.json")])[0];
const club=C.world([require("../data/england-division-4.json")])[0].teams.find(t=>t.id==="ENG4-B");
assert.ok(club);
const plan=L.defaultPlan(club),slot=L.slots(plan.formation).findIndex(s=>s.position==="ST"),id=plan.ids[slot];
const legend=require("../data/special-players.json").players.find(p=>p.id==="ELEVOS-BALLON-005");
assert.equal(legend.overall,97);
const elite={...club,players:club.players.map(p=>p.id===id?{...p,...legend,id:p.id,shirtNumber:p.shirtNumber}:p)};
function sample(team,league){
 const lineup=L.defaultPlan(team),striker=lineup.ids[slot],opponents=league.teams.filter(t=>t.id!==team.id);
 let goals=0,conceded=0,highScoring=0;
 for(let i=0;i<20;i++){
  // Use the same scheduled opponent and seed for regular and elite tests.
  const opponent=opponents[i%(league.teams.length-1)],career={id:"balance-"+i,season:"2026/27",clubId:team.id,fixtures:[],round:1,leagueId:low.id,fitness:{}};
  const {result}=A.run(team,opponent,career,{round:1,home:team.id,away:opponent.id},lineup,"balanced",{},[],false);
  assert.equal(result.report.engine,"spatial-v1");
  const g=result.report.timeline.filter(e=>e.type==="goal"&&e.side==="home"&&e.playerId===striker).length;
  goals+=g;conceded+=result.awayGoals;highScoring+=g>=5?1:0;
 }
 return {goals:goals/20,conceded:conceded/20,highScoring};
}
const regular=sample(club,low),third=sample(elite,low),first=sample(elite,high);
console.log({regular,third,first});
assert.ok(third.goals>regular.goals*1.3,"a legend must retain a noticeable advantage");
assert.ok(third.goals<3.2&&third.highScoring<=3,"five-goal outings should be exceptional, not routine");
assert.ok(first.goals<third.goals&&first.conceded>third.conceded,"higher-level opponents should constrain the same striker and challenge the club");
