"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,V=FIFOSLive,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
let placedKicks=0,overheadThrows=0;
let totalGoals=0,totalShots=0,totalPasses=0,totalCompleted=0,topThrows=0,bottomThrows=0,totalFouls=0,totalPK=0,totalFK=0,oneShots=0,oneGoals=0,redObserved=false,flightObserved=false,distinctMovement=false,corners=0,cornerCrosses=0,cornerShots=0,topCorner=0,bottomCorner=0,multiScoringSides=0,eligibleScoringSides=0;
for(let i=0;i<12;i++){
 const career=C.createCareer("엔진 QA",league,home.id,"spatial"+i),run=A.run(home,away,career,fixture,plan,"balanced",{},[],true),{result,frames}=run,r=result.report;
 assert.equal(r.engine,"spatial-v1");assert.equal(frames.length,90);assert.equal(r.possessions.length,90);assert.equal(r.spatialMetrics.length,90);assert.ok(r.home.passes+r.away.passes>50);assert.ok(r.home.completedPasses+r.away.completedPasses>10);assert.ok(r.home.interceptions+r.away.interceptions>0);
 totalGoals+=result.homeGoals+result.awayGoals;totalShots+=r.home.shots+r.away.shots;totalPasses+=r.home.passes+r.away.passes;totalCompleted+=r.home.completedPasses+r.away.completedPasses;
 const calls=r.decisions.filter(e=>e.type==="corner");corners+=calls.length;
 assert.equal(r.home.corners+r.away.corners,calls.length);
 for(const call of calls){assert.ok(call.location.x<.01||call.location.x>.99);assert.ok(call.location.y<.01||call.location.y>.99);assert.ok(Number.isFinite(call.at)&&call.at>0&&call.at<=1);assert.ok(call.playerId);}
 for(const side of ["home","away"]){const goals=r.timeline.filter(e=>e.side===side&&e.type==="goal");if(goals.length>=2){eligibleScoringSides++;if(new Set(goals.map(g=>g.playerId)).size>1)multiScoringSides++;}}
 for(const e of r.timeline.filter(e=>e.restart==="corner")){cornerShots++;assert.ok(calls.some(c=>c.decisionId===e.decisionId&&c.side===e.side&&c.minute<=e.minute),"corner shot must follow awarded corner");}
 totalFouls+=r.home.fouls+r.away.fouls;totalPK+=r.home.penalties+r.away.penalties;totalFK+=r.home.freeKicks+r.away.freeKicks;
 for(const d of r.decisions.filter(e=>e.type==="penalty"||e.type==="freekick")){
  const foul=r.incidents.find(e=>e.minute===d.minute&&e.playerId===d.offenderId&&e.side!==d.side&&e.foul&&e.at===d.at);
  assert.ok(foul,"every set piece must follow a real contact");const spot=d.location,depth=((d.side==="home")===(d.minute<=45)?spot.x:1-spot.x)*105;
  const inside=depth>=88.5-1e-8&&Math.abs(spot.y*68-34)<=20.15+1e-8;
  assert.equal(d.type==="penalty",inside,"a box foul gives a penalty, an outside foul gives a free kick");
 }
 assert.equal(r.home.freeKicks+r.away.freeKicks,r.decisions.filter(e=>e.type==="freekick").length);
 oneShots+=r.timeline.filter(e=>e.chance==="one-on-one").length;oneGoals+=r.timeline.filter(e=>e.chance==="one-on-one"&&e.type==="goal").length;
 const again=A.run(home,away,career,fixture,plan,"balanced",{});assert.deepEqual(again.result,result);
 for(const side of ["home","away"]){
  const shots=r.timeline.filter(e=>e.side===side);
  assert.equal(shots.length,r[side].shots);assert.equal(shots.filter(e=>e.type==="goal").length,result[side+"Goals"]);
  assert.equal(shots.filter(e=>e.type!=="miss").length,r[side].onTarget);
  for(const e of shots){assert.ok(e.at>0&&e.at<=1);assert.ok(e.xg>0&&e.xg<=1);assert.ok(Number.isFinite(e.origin.x)&&Number.isFinite(e.end.x));
   if(!e.restart){const d=(e.side==="home"?1:-1)*(e.minute>45?-1:1),distance=Math.hypot((d===1?1-e.origin.x:e.origin.x)*105,(e.origin.y-.5)*68);assert.ok(distance<=28.8,"open-play shots must not exceed the calibrated finishing range");}
   if(e.type==="goal"){assert.ok(e.end.x===0||e.end.x===1);assert.ok(e.end.y>30.34/68&&e.end.y<37.66/68);}
  }
 }
 for(const [m,samples] of frames.entries()){
  const added=m===44?r.addedTime.first.minutes:m===89?r.addedTime.second.minutes:0;
  assert.equal(samples.length,Math.ceil(FIFOSSpatial.STEPS/FIFOSSpatial.STRIDE)*(1+added)+1);
  assert.equal(samples.at(-1).step,FIFOSSpatial.STEPS*(1+added));
  const ids=new Set(samples[0].players.map(p=>p.id));assert.equal(ids.size,samples[0].players.length);
  for(const [i,sample] of samples.entries()){
   const prior=samples[i-1];
   if(prior?.restart&&!sample.restart){
    const kind=prior.restart.kind;
    if(kind==="goalkick"||kind==="throw"){
     assert.equal(prior.ball.carrierId,null);
     assert.equal(sample.release?.restart,kind);
     assert.equal(sample.release.playerId,prior.restart.takerId);
     if(kind==="throw"){
      assert.ok(sample.ball.height/4>=2,"throw must leave from above the head");
      overheadThrows++;
     }else{
      assert.equal(prior.ball.height,0);
      assert.equal(sample.release.x,prior.restart.x);
      assert.equal(sample.release.y,prior.restart.y);
      placedKicks++;
     }
    }
   }
   assert.ok(sample.players.length>=18&&sample.players.length<=22);
   assert.ok(sample.players.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&Number.isFinite(p.vx)&&Number.isFinite(p.vy)));
   assert.ok(Number.isFinite(sample.ball.x)&&Number.isFinite(sample.ball.y)&&sample.ball.height>=0);
   if(sample.ball.carrierId){
    const p=sample.players.find(p=>p.id===sample.ball.carrierId);
    if(p){
     const dx=(sample.ball.x-p.x)*105,dy=(sample.ball.y-p.y)*68,gap=Math.hypot(dx,dy);
     if(p.duel?.knockDuration){
      assert.ok(!p.receiving&&!sample.restart&&!sample.trail&&sample.ball.height===0);
      assert.ok(p.duel.knockAge>=0&&p.duel.knockAge<=p.duel.knockDuration+1e-6);
      assert.ok(gap<1.8&&dx*p.dir>0,"a longer touch must stay on the ground ahead of the carrier");
     }else if(p.position==="GK"&&gap>=1.1){
      // A catch is measured at the gloves. Check the actual intercept,
      // a short withdrawal to the chest, and the recorded shot clock.
      const elapsed=e=>((m+1-e.minute)+sample.step/FIFOSSpatial.STEPS-
       e.at*(e.minute===45?1+r.addedTime.first.minutes:e.minute===90?1+r.addedTime.second.minutes:1))*5;
      const catchEvent=sample.scoop?.event??r.timeline.findLast(e=>e.keeperId===p.id&&
       e.type==="save"&&e.contact&&!e.contact.parry&&elapsed(e)>=-1e-6&&elapsed(e)<=.54);
      assert.ok(catchEvent&&catchEvent.keeperId===p.id,"extended possession needs a real save");
      const {end,contact}=catchEvent,t=sample.scoop?.seconds??elapsed(catchEvent);
      const u=Math.min(1,Math.max(0,t/(contact.gather||contact.claim?.39:.54)));
      const pull=u*u*(3-2*u);
      const forward=contact.smother?.94:.42;
      assert.ok(Math.abs(dx-((end.x-p.x)*105*(1-pull)+p.dir*forward*pull))<.005,"catch tracks glove horizontally");
      assert.ok(Math.abs(dy-(end.y-p.y)*68*(1-pull))<.005,"catch tracks glove laterally");
     }else if(sample.bootTouch&&gap>=1.1){
      // A receiving boot can be beyond the normal dribble radius ONLY
      // while drawing a recorded extended touch back onto the stride.
      const hit=sample.bootTouch,u=hit.age/hit.duration;
      assert.equal(hit.id,p.id);
      assert.ok(p.receiving&&u>=0&&u<1&&hit.duration<=.66&&hit.reach<=1.8);
      assert.ok(gap<=1.05+(hit.reach-1.05)*(1-u*u*(3-2*u))+.005);
      if(!hit.age)assert.ok(Math.hypot((hit.ballX-sample.ball.x)*105,(hit.ballY-sample.ball.y)*68)<.005);
     }else assert.ok(gap<1.1);
    }
   }
   if(sample.trail&&!sample.ball.carrierId)flightObserved=true;
   if(sample.restart?.kind==="corner"){assert.equal(sample.ball.carrierId,null);assert.ok(Math.abs(sample.ball.x-sample.restart.x)<1e-9&&Math.abs(sample.ball.y-sample.restart.y)<1e-9);if(sample.restart.y<.5)topCorner++;else bottomCorner++;}
   if(sample.trail?.cross&&sample.trail.restart){
    const trail=sample.trail;
    assert.ok(!sample.ball.carrierId);
    if(trail.restart==="freekick"){
     // Wide and deep free kicks use the set-play runs without becoming corners.
     assert.ok(trail.receiver&&trail.pairs.some(pair=>pair.runnerId===trail.receiver));
     assert.ok(r.decisions.some(d=>d.type==="freekick"&&d.delivery&&d.side===sample.ball.side&&
       d.minute<=sample.minute&&Math.hypot((d.location.x-trail.x)*105,(d.location.y-trail.y)*68)<1e-6),
       "a free-kick cross must start at the awarded spot");
    }else{
     assert.equal(trail.restart,"corner");
     cornerCrosses++;
     const d=sample.players.find(p=>p.side===sample.ball.side)?.dir;
     if(d)assert.ok((d===1?sample.ball.x:1-sample.ball.x)*105>=83.5,"corner delivery must stay near the penalty area");
    }
   }
   if(sample.restart?.kind==="throw"){assert.equal(sample.ball.carrierId,null);assert.ok(sample.ball.y===0||Math.abs(sample.ball.y-1)<1e-9);assert.ok(Math.abs(sample.restart.y-sample.ball.y)<.02,"throw-in must use the sideline crossed by the actual ball");if(sample.restart.y<.5)topThrows++;else bottomThrows++;}
  }
  const a=samples[3],b=samples[4],deltas=b.players.map(p=>{const q=a.players.find(q=>q.id===p.id);return q?Math.round(Math.hypot(p.x-q.x,p.y-q.y)*10000):0;});
  if(new Set(deltas).size>8)distinctMovement=true;
  if(m>0&&m!==45){const prev=frames[m-1].at(-1);for(const p of samples[0].players){const q=prev.players.find(q=>q.id===p.id);if(q&&Math.abs(p.x-q.x)<1e-8&&Math.abs(p.y-q.y)<1e-8)continue;/* a penalty setup can explicitly reposition players */assert.ok(r.decisions.some(e=>e.minute===m+1&&e.type==="penalty")||!q);}}
 }
 for(const e of r.incidents.filter(x=>x.type==="red"&&x.minute<90)){redObserved=true;assert.ok(frames[e.minute].every(f=>f.players.every(p=>p.id!==e.playerId)));}
 assert.equal(frames[0][0].players.find(p=>p.side==="home").dir,1);assert.equal(frames[45][0].players.find(p=>p.side==="home").dir,-1);
}
assert.ok(placedKicks&&overheadThrows);
// A 12-match sample can legitimately have no penalties. Extend only
// decision coverage, keeping all aggregate balance checks on the original 12.
let coveredPK=totalPK;
for(let i=12;!coveredPK&&i<48;i++){
 const career=C.createCareer("엔진 QA",league,home.id,"spatial"+i);
 const r=A.run(home,away,career,fixture,plan,"balanced",{},[],true).result.report;
 const awards=r.decisions.filter(e=>e.type==="penalty");
 assert.equal(awards.length,r.home.penalties+r.away.penalties);
 for(const d of awards){
  assert.ok(r.incidents.some(e=>e.minute===d.minute&&e.playerId===d.offenderId&&e.side!==d.side&&e.foul&&e.at===d.at));
  const depth=((d.side==="home")===(d.minute<=45)?d.location.x:1-d.location.x)*105;
  assert.ok(depth>=88.5-1e-8&&Math.abs(d.location.y*68-34)<=20.15+1e-8);
 }
 coveredPK+=awards.length;
}
assert.ok(flightObserved&&distinctMovement);assert.ok(corners>=12&&cornerCrosses>0&&cornerShots>0&&topCorner>0&&bottomCorner>0);assert.ok(topThrows>0&&bottomThrows>0,"both touchlines exercised");assert.ok(totalCompleted/totalPasses>.60&&totalCompleted/totalPasses<.94,"pass completion must not be near-perfect");assert.ok(totalGoals/12>=1.5&&totalGoals/12<4.5);assert.ok(coveredPK>0&&totalFK>0&&oneShots>0&&oneGoals>0);assert.ok(totalShots/12>12&&totalShots/12<55);
// Driving down the wing changes which side initiates contact. Exercise
// both home and away legs before checking the same average-foul limits.
// Keep the original full-match sample and multi-league checks intact.
let returnFouls=0;
const returnPlan=L.defaultPlan(away),reverse={round:1,home:away.id,away:home.id};
for(let i=0;i<12;i++){
 const career=C.createCareer("엔진 QA",league,away.id,"spatial"+i);
 const r=A.run(away,home,career,reverse,returnPlan,"balanced",{},[],false).result.report;
 returnFouls+=r.home.fouls+r.away.fouls;
}
const pairedFouls=(totalFouls+returnFouls)/24;
assert.ok(pairedFouls>=4&&pairedFouls<=13.5,"fouls per game across both legs: "+pairedFouls);
const career=C.createCareer("엔진 QA",league,home.id,"spatial-live");const s=V.create(career,league,"balanced");
assert.equal(s.frames.length,90);assert.equal(s.fixture.report.engine,"spatial-v1");const before=V.snapshot(s.fixture,30),prefix=JSON.stringify(s.frames.slice(0,30));
s.minute=30;s.paused=true;V.setTactics(s,"attacking",{...s.detail,pressing:"high"});assert.deepEqual(V.snapshot(s.fixture,30),before);assert.equal(JSON.stringify(s.frames.slice(0,30)),prefix);
const mid=FIFOSPitch.spatialFrame(s,31,.35);assert.ok(mid.players.length<=22);assert.ok(mid.players.every(p=>p.own===(p.side===(s.ownHome?"home":"away"))));
s.minute=44;s.paused=false;V.tick(s);assert.equal(s.minute,45);assert.equal(s.paused,false);
V.finish(s);assert.equal(V.snapshot(s.fixture,90).home.goals,s.fixture.homeGoals);const stored=V.forStorage(s);assert.ok(!JSON.stringify(stored).includes('"frames"'));assert.equal(stored.round,2);
// Directly test a clear one-on-one with a striker who just shot. No sideways
// pass or ordinary shooting cooldown may postpone the next clear finish.
for(const dir of [1,-1]){
 const striker={row:3,x:dir===1?88:17,y:33,dir,hold:.26,lastShot:99.9,shotCount:9};
 const keeper={row:0,x:dir===1?103:2,y:34,dir:-dir},trailing={row:1,x:dir===1?82:23,y:38,dir:-dir};
 const c=FIFOSSpatial.chanceFor(striker,[keeper,trailing]);assert.ok(c.one);assert.equal(FIFOSSpatial.shouldShoot({...striker,vx:-dir*3},c,100,()=>0),false);assert.equal(FIFOSSpatial.shouldShoot(striker,c,100,()=>.99),true);
 const approach={...striker,vx:dir*3,vy:0};
 for(const runIn of [0,1,2,3,4]){
  assert.equal(FIFOSSpatial.shouldShoot({...approach,runIn},c,100,()=>0),runIn===4);
 }
 const runner={...striker,x:dir===1?93:12,y:41,vx:0,vy:5};
 assert.equal(FIFOSSpatial.shouldShoot(runner,FIFOSSpatial.chanceFor(runner,[keeper]),100,()=>0),false);
 assert.equal(FIFOSSpatial.shouldShoot({...runner,vy:-5},FIFOSSpatial.chanceFor(runner,[keeper]),100,()=>0),true);
 const blocking={row:1,x:dir===1?94:11,y:34,dir:-dir};const blocked=FIFOSSpatial.chanceFor(striker,[keeper,blocking]);assert.equal(blocked.one,false);assert.equal(FIFOSSpatial.shouldShoot(striker,blocked,100,()=>.99),false);
 const remote={...striker,x:dir===1?70:35,y:34,hold:3,lastShot:0,shoot:99};assert.equal(FIFOSSpatial.shouldShoot(remote,FIFOSSpatial.chanceFor(remote,[keeper]),100,()=>0),false);
}
console.log("PASS spatial match: autonomous movement, ball flight, goal-plane validation, determinism, continuity, tactical prefix, halftime and compact save",{averageGoals:totalGoals/12,averageShots:totalShots/12,redObserved,passCompletion:totalCompleted/totalPasses,topThrows,bottomThrows,averageFouls:totalFouls/12,averagePenalties:totalPK/12,averageFreeKicks:totalFK/12,oneShots,oneGoals,corners,cornerCrosses,cornerShots,multiScoringSides,eligibleScoringSides});


// Use 40 different fixtures across two leagues, not only a fixed rivalry.
// Every scoring and corner event is still produced by the spatial engine.
let allGoals=0,leadingGoals=0,allShots=0,leadingShots=0,allCorners=0,allFouls=0,multiGoalTeams=0,singleScorerTeams=0;
for(const name of ["england-division-1","france-division-1"]){
 const world=C.world([require("../data/"+name+".json")])[0];
 for(let i=0;i<20;i++){
  const h=world.teams[i%world.teams.length];let a=world.teams[(i*3+1)%world.teams.length];if(h.id===a.id)a=world.teams[(i+1)%world.teams.length];
  const c=C.createCareer("분포 QA",world,h.id,"corner-prod-"+i),r=A.run(h,a,c,{home:h.id,away:a.id,round:1},L.defaultPlan(h),"balanced",{},[],false).result.report;
  allCorners+=r.home.corners+r.away.corners;allFouls+=r.home.fouls+r.away.fouls;
  const top=arr=>Math.max(0,...Object.values(arr.reduce((counts,e)=>(counts[e.playerId]=(counts[e.playerId]||0)+1,counts),{})));
  for(const side of ["home","away"]){
   const shots=r.timeline.filter(e=>e.side===side),goals=shots.filter(e=>e.type==="goal");
   allGoals+=goals.length;leadingGoals+=top(goals);allShots+=shots.length;leadingShots+=top(shots);
   if(goals.length>=2){multiGoalTeams++;if(top(goals)===goals.length)singleScorerTeams++;}
  }
 }
}
assert.ok(allGoals/40>=2&&allGoals/40<=3.5);
assert.ok(leadingGoals/allGoals<.80&&leadingShots/allShots<.70);
// Pool multi-goal performances across both samples as fewer sides score twice.
assert.ok(multiScoringSides+multiGoalTeams-singleScorerTeams>=(eligibleScoringSides+multiGoalTeams)*.40);
assert.ok(singleScorerTeams/multiGoalTeams<.45);
assert.ok(allCorners/40>=2&&allCorners/40<=12);
// A physical-contact gate must prevent the previous whistle-heavy range.
assert.ok(allFouls/40>=4&&allFouls/40<=13.5);
console.log("PASS multi-league shot/scorer/corner calibration",{goalsPerGame:allGoals/40,topGoalShare:leadingGoals/allGoals,topShotShare:leadingShots/allShots,soleScorerRate:singleScorerTeams/multiGoalTeams,cornersPerGame:allCorners/40,foulsPerGame:allFouls/40});
