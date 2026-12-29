"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,S=FIFOSSpatial,T=FIFOSTactics;
const zero={home:0,away:0};
test("score and clock change urgency, not ratings; explicit tactics limit the response",()=>{
 const normal=T.normalize({}),fast=T.normalize({tempo:"fast",pressing:"high"}),cautious=T.normalize({tempo:"slow",pressing:"low",approach:"possession"}),score={home:0,away:1};
 const get=(m,side="home",t="balanced",d=normal,g=null,time=350,offset=zero,firstLeg=false)=>S.flowFor(side,m,score,offset,g,time,t,d,firstLeg);
 assert.equal(get(20).chase,0);
 assert.ok(get(90).chase>get(75).chase);
 assert.ok(get(90).chase>0.55);
 assert.ok(get(90,"away").protect>0.4);
 assert.equal(get(90,"home","defensive",cautious).press,0);
 assert.ok(get(90,"home","defensive",cautious).chase<get(90).chase);
 assert.ok(get(90,"home","attacking",fast).chase>get(90).chase);
 assert.ok(get(90,"home","attacking",fast,null,350,zero,true).chase<get(90,"home","attacking",fast).chase);
 const goal={side:"away",time:100,minute:20};
 assert.ok(get(20,"home","balanced",normal,goal,101).chase>0);
 assert.equal(get(25,"home","balanced",normal,goal,125).chase,0);
 const tied={home:1,away:1},equalizer={side:"home",time:100,minute:30};
 assert.ok(S.flowFor("home",30,tied,zero,equalizer,101,"balanced",normal).chase>0);
 assert.equal(S.flowFor("away",30,tied,zero,equalizer,101,"balanced",normal).chase,0);
 assert.equal(get(90,"home","balanced",normal,null,350,{home:2,away:0}).diff,1);
 assert.equal(get(90,"home","balanced",normal,null,350,{home:2,away:0}).chase,0);
 assert.deepEqual(A.scoreOffset({leg:2,firstHome:2,firstAway:1}),{home:1,away:2});
 assert.deepEqual(A.scoreOffset({leg:1,firstHome:2,firstAway:1}),zero);
});
function checkMatch(out,offset,stats){
 const {result,frames}=out,goals=result.report.timeline.filter(x=>x.type==="goal");
 let h=0,a=0;
 for(let i=0;i<90;i++){
  const samples=frames[i],end=samples.at(-1),score=end.situation.score,agg=end.situation.aggregate;
  assert.deepEqual(samples[0].situation.score,{home:h,away:a},"no future goals may leak into the first sample");
  for(const x of goals.filter(x=>x.minute===i+1)){if(x.side==="home")h++;else a++;}
  assert.deepEqual(score,{home:h,away:a},"score must persist across halves and stoppage time");
  assert.deepEqual(agg,{home:h+offset.home,away:a+offset.away});
  for(const s of samples.slice(1)){
   const v=s.situation;
   assert.equal(v.home.diff,v.aggregate.home-v.aggregate.away);
   assert.equal(v.away.diff,v.aggregate.away-v.aggregate.home);
   if(i>=82&&!s.restart){
    const trailing=v.home.diff<0?"home":v.away.diff<0?"away":null;
    if(trailing&&Math.abs(v[trailing].diff)<=2&&v[trailing].chase>.55)stats.chaseFrames++;
    if(trailing&&v[trailing==="home"?"away":"home"].protect>.4)stats.protectFrames++;
   }
  }
 }
 assert.deepEqual({home:h,away:a},{home:result.homeGoals,away:result.awayGoals});
 const changes=result.report.changes.filter(x=>x.minute===82&&x.ai&&x.type==="tactics");
 for(const change of changes){
  assert.ok(change.reason);
  if(change.reason.startsWith("막판")&&change.reason.includes("추격")){
   const before=frames[81].at(-1).situation[change.side].diff;
   assert.ok(before<0&&before>=-2,"AI chase must reflect the real past score, including aggregate");
   assert.ok(["attacking","ultraAttacking"].includes(change.tactic));
   stats.lateChases++;
  }
 }
 const at82=frames[81].at(-1).situation.aggregate;
 const end=frames[89].at(-1).situation.aggregate;
 if(at82.home<at82.away&&end.home>=end.away||at82.away<at82.home&&end.away>=end.home)stats.lateRecoveries++;
 stats.goals+=h+a;
 stats.shots+=result.report.timeline.length;
}
test("real fixtures: confirmed goals, halftime and late AI response",()=>{
 const stats={chaseFrames:0,protectFrames:0,lateChases:0,lateRecoveries:0,goals:0,shots:0};
 for(const name of ["england-division-1","england-division-3","france-division-1"]){
  const league=C.world([require("../data/"+name+".json")])[0];
  for(let i=0;i<4;i++){
   const h=league.teams[(i*3)%league.teams.length],a=league.teams[(i*5+1)%league.teams.length],career=C.createCareer("경기 흐름 QA",league,h.id,"match-state-"+i);
   const fixture={home:h.id,away:a.id,round:1},out=A.run(h,a,career,fixture,L.defaultPlan(h),"balanced",{},[],true);
   checkMatch(out,zero,stats);
  }
 }
 console.log("match-state 12 games",stats);
 assert.ok(stats.chaseFrames>0&&stats.protectFrames>0&&stats.lateChases>0);
 assert.ok(stats.goals/12>=1.4&&stats.goals/12<=4.5&&stats.shots/12>=12);
});
test("second-leg aggregate affects urgency without changing displayed match goals; replay stays identical",()=>{
 const league=C.world([require("../data/england-division-3.json")])[0],h=league.teams[0],a=league.teams[1],career=C.createCareer("합산 QA",league,h.id,"match-state-cup");
 const fixture={round:1,home:h.id,away:a.id,leg:2,firstHome:2,firstAway:1},plan=L.defaultPlan(h),detail=T.normalize({});
 const stats={chaseFrames:0,protectFrames:0,lateChases:0,lateRecoveries:0,goals:0,shots:0};
 const prior=A.run(h,a,career,fixture,plan,"balanced",detail,[],true);
 checkMatch(prior,{home:1,away:2},stats);
 assert.deepEqual(prior.frames[0][0].situation.score,zero);
 assert.deepEqual(prior.frames[0][0].situation.aggregate,{home:1,away:2});
 const quick=A.run(h,a,career,fixture,plan,"balanced",detail,[],false);
 assert.deepEqual(quick.result,prior.result);
 const d=T.normalize({tempo:"fast",pressing:"high",passing:"direct"});
 const action={step:0,minute:81,plan,tactic:"attacking",detail:d,change:{type:"tactics",minute:81,tactic:"attacking",detail:d}};
 const next=A.run(h,a,career,fixture,plan,"balanced",detail,[action],true,prior.frames);
 assert.deepEqual(next.frames.slice(0,81),prior.frames.slice(0,81));
 assert.deepEqual(next.result.report.timeline.filter(x=>x.minute<=81),prior.result.report.timeline.filter(x=>x.minute<=81));
 checkMatch(next,{home:1,away:2},stats);
});
