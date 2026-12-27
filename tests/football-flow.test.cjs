'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,...opponents]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams,detail=FIFOSTactics.normalize();
test('12 seeded matches retain goals, useful passing and tackles with fewer routine whistles',()=>{
 const totals={goals:0,shots:0,fouls:0,penalties:0,passes:0,tackles:0};
 for(let i=0;i<12;i++){
  const r=S.run(home,opponents[i],{homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:"flow-qa-"+i});
  totals.goals+=r.timeline.filter(e=>e.type==="goal").length;
  totals.shots+=r.timeline.length;
  totals.fouls+=r.incidents.filter(e=>['yellow','red','foul'].includes(e.type)).length;
  totals.penalties+=r.decisions.filter(e=>e.type==="penalty").length;
  for(const m of r.teamMetrics)for(const side of ["home","away"]){totals.passes+=m[side].passes;totals.tackles+=m[side].tackles;}
  for(const decision of r.decisions.filter(e=>e.type==="penalty"||e.type==="freekick"&&e.offenderId)){
   assert.ok(r.incidents.some(e=>e.decisionId===decision.decisionId),'a real contact precedes a restart');
  }
 }
 const mean=Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,v/12]));console.log('FLOW_QA',mean);
 assert.ok(mean.goals>=2.3&&mean.goals<=3.4);
 assert.ok(mean.shots>=15&&mean.shots<=32);
 assert.ok(mean.fouls>=5&&mean.fouls<=13.5,'reduce the previous 15.9 fouls without turning fouls off');
 assert.ok(mean.penalties>0&&mean.penalties<=1.2);
 assert.ok(mean.passes>125&&mean.tackles>4);
});
