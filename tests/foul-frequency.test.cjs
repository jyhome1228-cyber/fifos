"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require('../game/'+m+'.js');
const league=FIFOSCore.world([require('../data/england-division-1.json')])[0],[home,...opponents]=league.teams,detail=FIFOSTactics.normalize();
const career=FIFOSCore.createCareer("QA",league,home.id,"foul-qa"),fixture=career.fixtures.find(f=>f.home===home.id||f.away===home.id);
const refereePolicy=FIFOSReferees.policy(career,{...fixture,referees:{version:1,chief:"RF-02",assistants:["AR-01","AR-02"]}});
test('strict official and frequent high press do not repeatedly stop ordinary play',()=>{
 let fouls=0,peak=0,goals=0,passes=0,penalties=0;
 for(let i=0;i<12;i++){
  const options=FIFOSTactics.normalize({...detail,pressing:i%3===0?"high":detail.pressing});
  const r=FIFOSSpatial.run(home,opponents[i],{homeDetails:options,awayDetails:options,homeTactic:"balanced",awayTactic:"balanced",seed:"contact-qa-"+i,refereePolicy});
  const calls=r.incidents.filter(e=>e.foul),first=calls.filter(e=>e.minute<=45).length,second=calls.length-first;
  assert.ok(first<10&&second<10,JSON.stringify({i,first,second}));
  for(const e of calls){
   if(e.challengeKind==="trip"||e.challengeKind==="slide"){
    assert.ok(e.contactEvidence?.stride>=1.25&&e.contactEvidence.closing>=1.45&&e.contactEvidence.reach<=1.50);
   }
   assert.ok(e.contactAt<e.at);
   assert.equal(r.decisions.filter(d=>d.decisionId===e.decisionId&&(d.type==="penalty"||d.type==="freekick")).length,1);
  }
  assert.equal(new Set(calls.map(e=>e.decisionId)).size,calls.length);
  fouls+=calls.length;peak=Math.max(peak,first,second);goals+=r.timeline.filter(e=>e.type==="goal").length;
  passes+=r.teamMetrics.reduce((s,m)=>s+m.home.passes+m.away.passes,0);
  penalties+=r.decisions.filter(e=>e.type==="penalty").length;
 }
 console.log({foulsPerGame:fouls/12,peakHalf:peak,goalsPerGame:goals/12,passesPerGame:passes/12,penalties});
 assert.ok(fouls/12>=4&&fouls/12<=12);assert.ok(goals/12>=2.2&&goals/12<=4);assert.ok(passes/12>=125&&penalties>0);
});
