"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","roster","match-view","match-highlights"])require("../game/"+m+".js");
const C=globalThis.FIFOSCore,M=globalThis.FIFOSMatch,A=globalThis.FIFOSAI,L=globalThis.FIFOSLive,T=globalThis.FIFOSTactics,P=globalThis.FIFOSPitch,H=globalThis.FORZAHighlights;
const league=C.world([require("../data/england-division-1.json")])[0],club=league.teams[0],base=C.createCareer("QA 감독",league,club.id,"penalty-qa"),f=base.fixtures.find(f=>f.home===club.id||f.away===club.id),home=league.teams.find(t=>t.id===f.home),away=league.teams.find(t=>t.id===f.away),plan=globalThis.FIFOSDiscipline.plan(club,null,{},{});
let sample;
test("seeded actual matches generate confirmed and overturned VAR, scored, saved and missed penalties",()=>{
 const totals={penalties:0,review:0,overturned:0,confirmed:0,goal:0,save:0,miss:0};
 for(let i=0;i<240;i++){
  const r=M.simulate(home,away,{seed:"box-qa-"+i}),report=r.report;
  for(const d of report.decisions){
   assert.ok(report.incidents.some(e=>e.minute===d.minute&&e.side!==d.side&&(e.foul||e.type==="foul")&&e.playerId===d.offenderId));
   const shots=report.timeline.filter(e=>e.decisionId===d.decisionId&&e.restart==="penalty");
   if(d.type==="var"){totals.review++;totals[d.result]++;assert.equal(shots.length,d.result==="confirmed"?1:0);}
   else {totals.penalties++;assert.equal(shots.length,1);assert.equal(shots[0].assistId,null);assert.ok(shots[0].xg>=.60&&shots[0].xg<=.88);totals[shots[0].type]++;}
  }
  for(let j=1;j<report.timeline.length;j++){const a=report.timeline[j-1],b=report.timeline[j];assert.ok(a.minute!==b.minute||b.restart!=="penalty"||a.restart==="penalty");}
  for(const side of ["home","away"]){const shots=report.timeline.filter(e=>e.side===side);assert.equal(shots.length,report[side].shots);assert.equal(shots.filter(e=>e.type==="goal").length,r[side+"Goals"]);assert.ok(Math.abs(shots.reduce((s,e)=>s+e.xg,0)-report[side].xg)<.011);}
 }
 assert.ok(totals.penalties>35&&totals.penalties<200,JSON.stringify(totals));for(const key of ["confirmed","overturned","goal","save","miss"])assert.ok(totals[key]>0,JSON.stringify(totals));
 console.log("240 match distribution",totals);
});
test("full AI simulation and live snapshot agree; changes retain earlier VAR and penalty records",()=>{
 for(let i=0;i<80;i++){
  const career={...base,id:"live-penalty-"+i};
  const run=A.run(home,away,career,f,plan,"balanced",T.normalize()).result;
  if(run.report.decisions.some(e=>e.type==="var"&&e.result==="confirmed")&&run.report.timeline.some(e=>e.restart==="penalty"&&e.minute<89)){sample={career,run};break;}
 }
 assert.ok(sample);const s=L.create(sample.career,league,"balanced"),pk=s.fixture.report.timeline.find(e=>e.restart==="penalty");assert.ok(pk);assert.deepEqual(s.fixture.report.decisions,sample.run.report.decisions);
 s.minute=pk.minute;s.paused=true;const before=L.snapshot(s.fixture,s.minute);L.setTactics(s,"attacking",T.normalize({...s.detail,pressing:"high"}));assert.deepEqual(L.snapshot(s.fixture,s.minute),before);L.finish(s);const final=L.snapshot(s.fixture,90);assert.equal(final.home.goals,s.fixture.homeGoals);assert.equal(final.away.goals,s.fixture.awayGoals);assert.equal(final.home.penalties+final.away.penalties,s.fixture.report.timeline.filter(e=>e.restart==="penalty").length);
 const saved=L.forStorage(s);assert.deepEqual(saved.fixtures.find(x=>x.home===f.home&&x.away===f.away&&x.round===f.round).report.decisions,s.fixture.report.decisions);
 console.log("QA career",sample.career.id,"penalty",pk.minute,pk.type);
 const stages=H.decisionStages(sample.run.report,pk.minute);assert.ok(stages.some(e=>e.type==="penalty"));assert.equal(stages[0].stage,"officiating");assert.ok(!H.remainingIncidents(sample.run.report,pk.minute).some(e=>e.playerId===stages[0].playerId&&e.side===stages[0].side));if(stages.some(e=>e.type==="var"))assert.deepEqual(stages.filter(e=>e.type==="var").map(e=>e.stage),["checking","result"]);
 const source=P.replaySession(s.fixture,home,away),scene=P.replayScene(source,s.fixture.report.timeline.find(e=>e.decisionId===pk.decisionId));assert.ok(scene);assert.equal(scene.stages[0].label,"페널티킥 준비");assert.equal(P.sample(scene,0).ball.y,.5);assert.equal(scene.outcomeAt,.82);
});
