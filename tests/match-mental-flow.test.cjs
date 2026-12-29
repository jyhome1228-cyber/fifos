"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,S=FIFOSSpatial,T=FIFOSTactics;
const old={id:"QA-OLD",age:29,stats:{passing:75,dribbling:75,shooting:75}};
test("personal form is fixture-seeded and temporary, including players without trait records",()=>{
 const saved=structuredClone(old),profile=S.mentalProfile(old,"fixture1","home");
 assert.deepEqual(S.mentalProfile(old,"fixture1","home"),profile);
 const sample=Array.from({length:40},(_,i)=>S.mentalProfile(old,"fixture"+i,"home").form);
 assert.ok(Math.max(...sample)-Math.min(...sample)>1);
 assert.ok(sample.every(x=>Math.abs(x)<=1.38));
 assert.deepEqual(old,saved);
 // Test the real trait grades, using the same player and independent seed
 // so only the mentality coefficients change between the two cases.
 const index=globalThis.FORZAPlayerTraitIndex;
 const p={...old,id:"QA-TRAITS"};
 const original=FIFOSPlayerTraits,proxy={...original,entries:()=>[{id:"consistent",level:3},{id:"composure",level:3}]};
 globalThis.FIFOSPlayerTraits=proxy;
 let steady,volatile;
 try{
  steady=S.mentalProfile(p,"fixture1","home");
  globalThis.FIFOSPlayerTraits={...proxy,entries:()=>[{id:"volatile",level:3},{id:"fragile-mentality",level:3}]};
  volatile=S.mentalProfile(p,"fixture1","home");
 }finally{globalThis.FIFOSPlayerTraits=original;}
 assert.ok(Math.abs(steady.form)<Math.abs(volatile.form));
 assert.ok(steady.composure>volatile.composure);
 assert.equal(globalThis.FORZAPlayerTraitIndex,index);
});
test("pressure, fatigue and concentration affect technical execution without overturning skill",()=>{
 const world={time:400,situation:{home:{diff:-1},away:{diff:1}}},p={side:"home",fatigue:95,mental:{form:.3,composure:.85}},fragile={...p,mental:{form:-.3,composure:.25},fatigue:60};
 const calm=S.mentalFor(p,world,2),stressed=S.mentalFor(fragile,world,2);
 assert.ok(calm.focus>stressed.focus&&calm.error<stressed.error&&calm.hesitation<stressed.hesitation);
 assert.ok(S.mentalFor(fragile,world,10).focus>stressed.focus);
 assert.equal(S.lapseRisk(p,world,7,65,"pass"),0);
 assert.ok(S.lapseRisk(fragile,world,2,65,"touch")>S.lapseRisk(fragile,world,2,90,"touch"));
 assert.ok(S.lapseRisk(fragile,world,2,75,"pass")>S.lapseRisk(p,world,2,75,"pass"));
 const recent={...fragile,errorAt:399};
 assert.ok(S.mentalFor(recent,world,2).focus<stressed.focus);
 assert.equal(S.lapseRisk(recent,world,2,75,"pass"),0);
 assert.equal(S.mentalFor(recent,{...world,time:414},2).focus,S.mentalFor(fragile,{...world,time:414},2).focus);
});
test("real fixtures produce rare physical mistakes, not scripted scores; replay retains the event",()=>{
 let pass=0,touch=0,attempts=0,completions=0,goals=0;const eventIds=new Set();
 for(const name of ["england-division-1","england-division-3","france-division-1"]){
  const league=C.world([require("../data/"+name+".json")])[0];
  for(let i=0;i<5;i++){
   const h=league.teams[i*3%league.teams.length],a=league.teams[(i*5+1)%league.teams.length],career=C.createCareer("집중력 QA",league,h.id,"mental-audit-"+i);
   const fixture={home:h.id,away:a.id,round:1},args=[h,a,career,fixture,L.defaultPlan(h),"balanced",{}];
   const out=A.run(...args,[],true),r=out.result.report,seen=new Set();
   for(const row of r.spatialMetrics)for(const side of ["home","away"]){
    pass+=row[side].hurriedPasses;touch+=row[side].heavyTouches;attempts+=row[side].passes;completions+=row[side].completedPasses;
   }
   goals+=out.result.homeGoals+out.result.awayGoals;
   for(const frames of out.frames)for(const f of frames){
    const e=f.lapse;if(!e)continue;
    const key=e.id+"|"+e.time;if(seen.has(key))continue;
    seen.add(key);eventIds.add(e.id);
    assert.ok(f.players.some(p=>p.id===e.id&&p.side===e.side));
    if(f.phase==="퍼스트 터치 실수 · 루즈볼"||f.phase==="압박 · 불안정한 패스")assert.equal(f.ball.carrierId,null);
   }
   if(i===0){
    const quick=A.run(...args,[],false);
    assert.deepEqual(out.result,quick.result);
    // Rebuild while preserving the prefix, including lapse and possession.
    const action={step:0,minute:61,plan:args[4],tactic:"attacking",detail:T.normalize({tempo:"fast"}),change:{minute:61,type:"tactics",tactic:"attacking"}};
    const replay=A.run(...args,[action],true,out.frames);
    assert.deepEqual(replay.frames.slice(0,61),out.frames.slice(0,61));
    assert.deepEqual(replay.result,A.run(...args,[action],false).result);
   }
  }
 }
 console.log("mental 15 games",{pass,touch,attempts,completions,goals,affectedPlayers:eventIds.size});
 assert.ok(pass>0&&touch>0&&eventIds.size>=5);
 assert.ok((pass+touch)/attempts<.06);
 assert.ok(completions/attempts>.65&&completions/attempts<.93);
 assert.ok(goals/15>=1.4&&goals/15<=4.5);
});
test("form and recent focus state persist across substitutions, halftime and added time",()=>{
 const league=C.world([require("../data/england-division-3.json")])[0],h=league.teams[0],a=league.teams[1],plan=L.defaultPlan(h),awayPlan=L.defaultPlan(a);
 const home=L.apply(h,plan),away=L.apply(a,awayPlan),detail=T.normalize({}),seed="mental-segment";
 const options={seed,homeFitness:{},awayFitness:{},homeTactic:"balanced",awayTactic:"balanced",homeDetails:detail,awayDetails:detail};
 const first=S.run(home,away,{...options,afterMinute:43,endMinute:44}).world;
 const hold=first.players.find(p=>p.id===plan.ids[0]),before={...hold.mental};hold.errorAt=first.time-1;
 const slot=L.slots(plan.formation),sub=plan.bench.flatMap(id=>slot.map((s,i)=>({id,i}))).find(({id,i})=>i>0&&L.fit(h.players.find(p=>p.id===id),slot[i].position));
 assert.ok(sub);
 const changed=L.apply(h,L.assign(h,plan,sub.i,sub.id));
 const second=S.run(home,away,{...options,afterMinute:44,endMinute:45,previous:first,commandAt:i=>i===2?{team:changed,side:"home",base:{},tactic:"balanced",detail}:undefined}).world;
 const entered=second.players.find(p=>p.id===sub.id);
 assert.deepEqual(entered.mental,S.mentalProfile(h.players.find(p=>p.id===sub.id),seed,"home"));
 assert.deepEqual(second.players.find(p=>p.id===hold.id).mental,before);
 assert.equal(second.players.find(p=>p.id===hold.id).errorAt,hold.errorAt);
 const added=S.run(changed,away,{...options,seed:seed+"|added|45|1",afterMinute:44,endMinute:45,previous:second,addedMinute:1}).world;
 const half=S.run(changed,away,{...options,afterMinute:45,endMinute:46,previous:added}).world;
 assert.deepEqual(half.players.find(p=>p.id===entered.id).mental,entered.mental);
 assert.deepEqual(half.players.find(p=>p.id===hold.id).mental,before);
});
