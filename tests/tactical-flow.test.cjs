"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,V=FIFOSLive,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
const test=require("node:test");
test("cooperative tactics preserve every score, incident and sampled player position",async()=>{
 const c=C.createCareer("전술 검수",league,home.id,"press-0");
 const detail=FIFOSTactics.normalize({tempo:"fast",pressing:"high"});
 const action={step:0,minute:31,plan,tactic:"balanced",detail,change:{minute:31,type:"tactics",tactic:"balanced",detail}};
 const args=[home,away,c,fixture,plan,"balanced",{},[action],true];
 const expected=A.run(...args);
 let turns=0;
 const timer=setInterval(()=>turns++,0);
 try{
  const actual=await A.runAsync(...args);
  assert.ok(turns>0);
  assert.deepEqual(actual.result,expected.result);
  assert.equal(actual.frames.length,90);
  for(let i=0;i<90;i++)assert.deepEqual(actual.frames[i],expected.frames[i]);
 }finally{clearInterval(timer);}
});
test("a missed standing tackle lets play continue and prevents an instant second tackle",()=>{
 let attempts=0;
 for(let i=0;i<4;i++){
  const c=C.createCareer("회복 검수",league,home.id,"press-"+i);
  const frames=A.run(home,away,c,fixture,plan,"balanced",{},[],true).frames.flat();
  for(let n=0;n<frames.length;n++){
   const h=frames[n].challenge;
   if(h?.kind!=="missed-tackle"||h.age>=.2)continue;
   attempts++;assert.equal(h.foul,false);
   assert.notEqual(frames[n].ball.carrierId,h.id);
   for(const f of frames.slice(n+1,n+3)){
    const next=f.challenge;
    if(next?.id===h.id)assert.notEqual(next.kind,"tackle");
   }
  }
 }
 assert.ok(attempts>0);
});

test("consecutive orders reuse completed segments without changing the second half or added time",()=>{
 const c=C.createCareer("재계산 검수",league,home.id,"resume-check");
 const initial=FIFOSTactics.normalize({}),args=[home,away,c,fixture,plan,"balanced",initial];
 const orders=[];
 let prior=A.run(...args,orders,true);
 for(const minute of [14,53,78]){
  const detail=FIFOSTactics.normalize({tempo:minute===53?"fast":"normal",pressing:minute===14?"high":"low"});
  orders.push({step:0,minute,plan,tactic:"balanced",detail,change:{minute,type:"tactics",tactic:"balanced",detail}});
  const full=A.run(...args,orders,true);
  const simulate=FIFOSMatch.spatialSteps,starts=[];
  FIFOSMatch.spatialSteps=function*(h,a,opts){starts.push(opts.afterMinute);return yield* simulate(h,a,opts);};
  let resumed;
  try{resumed=A.run(...args,orders,true,prior.frames);}
  finally{FIFOSMatch.spatialSteps=simulate;}
  if(minute>45)assert.ok(starts[0]>=45);
  assert.deepEqual(resumed.result,full.result);
  assert.deepEqual(resumed.trace,full.trace);
  assert.equal(resumed.frames[minute-1],prior.frames[minute-1]);
  for(let m=minute;m<90;m++)assert.deepEqual(resumed.frames[m],full.frames[m]);
  prior=resumed;
 }
});
