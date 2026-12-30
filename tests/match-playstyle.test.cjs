"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,S=FIFOSSpatial,T=FIFOSTactics;
const sum=(report,side,key)=>report.spatialMetrics.reduce((n,m)=>n+(m[side]?.[key]||0),0);
test("trait grade and existing signature change action affinity rather than permanent ratings",()=>{
 const player={id:"QA-player",age:25,overall:75,stats:{shooting:75,passing:75,dribbling:75,pace:75,defending:75,reflexes:75}},saved=structuredClone(player);
 const original=FIFOSPlayerTraits,model=entries=>{globalThis.FIFOSPlayerTraits={...original,entries:()=>entries};return S.styleProfile(player);};
 try{
  const plain=model([]),dribbler=model([{id:"dribbler",level:3},{id:"trickster",level:3}]),creative=model([{id:"creative-pass",level:3},{id:"link-play",level:3}]),
   low=model([{id:"distance-shot",level:1}]),high=model([{id:"distance-shot",level:3}]);
  assert.ok(dribbler.carry>plain.carry+.4&&dribbler.flair>plain.flair+.4);
  assert.equal(dribbler.vision,plain.vision);
  assert.ok(creative.vision>plain.vision+.4&&creative.link>plain.link+.4);
  assert.equal(creative.distance,plain.distance);
  assert.ok(high.distance>low.distance&&low.distance>plain.distance);
  globalThis.FIFOSPlayerTraits={...original,entries:()=>[]};
  assert.ok(S.styleProfile({...player,matchSkills:["through"]}).vision>plain.vision+.4);
  for(const row of [plain,dribbler,creative,high])assert.ok(Object.values(row).every(n=>n>=0&&n<=1));
 }finally{globalThis.FIFOSPlayerTraits=original;}
 assert.deepEqual(player,saved);
});
test("60 real fixtures: style actions, actual ball releases, and varied results",()=>{
 const total={},scorelines=new Set(),observed={},players={},shots=[];let goals=0,shotCount=0,saves=0;
 const passKeys=new Set(["creativePasses","oneTouchPasses","overlapPasses"]);
 // Two consecutive take-ons require two different beaten/closing markers.
 // Include a second ten-game block per division to cover these rare runs.
 const divisions=["england-division-1","england-division-3","france-division-1"];
 const perDivision=20,fixtures=divisions.length*perDivision;
 for(const name of divisions){
  const league=C.world([require("../data/"+name+".json")])[0];
  for(let i=0;i<perDivision;i++){
   const h=league.teams[(i*3)%league.teams.length];let a=league.teams[(i*5+1)%league.teams.length];if(h===a)a=league.teams[(i*5+2)%league.teams.length];
   const career=C.createCareer("스타일 QA",league,h.id,"play-style-"+i),fixture={home:h.id,away:a.id,round:1},plan=L.defaultPlan(h),attack=i%3===2,
    args=[h,a,career,fixture,plan,attack?"attacking":"balanced",attack?{fullbacks:"overlap",width:"wide"}:{}];
   const out=A.run(...args,[],true),r=out.result.report,seen=new Set(),releases=new Set();
   for(const row of r.spatialMetrics)for(const side of ["home","away"])for(const [k,v] of Object.entries(row[side]))total[k]=(total[k]||0)+v;
   goals+=out.result.homeGoals+out.result.awayGoals;shotCount+=r.timeline.length;scorelines.add(out.result.homeGoals+"-"+out.result.awayGoals);
   for(const e of r.timeline){
    if(e.superSave){assert.equal(e.type,"save");assert.ok(e.keeperId);saves++;}
    if(e.style==="surpriseShots"){
     const d=(e.side==="home"?1:-1)*(e.minute>45?-1:1),dist=Math.hypot((d===1?1-e.origin.x:e.origin.x)*105,(e.origin.y-.5)*68);
     assert.ok(dist>=18&&dist<=28.8);assert.equal(e.restart,undefined);shots.push(e);
    }
   }
   for(const minute of out.frames)for(const f of minute){
    const release=f.release;
    if(release?.style){
     const key=release.style+"|"+release.playerId+"|"+release.time;
     if(!releases.has(key)){
      releases.add(key);
      if(passKeys.has(release.style))assert.equal(release.kind,"pass");
      if(release.style==="surpriseShots")assert.equal(release.kind,"shot");
      if(release.style==="oneTouchPasses")assert.equal(release.quick,true);
     }
    }
    const e=f.styleAction;if(!e)continue;const key=e.key+"|"+e.id+"|"+e.time;if(seen.has(key))continue;seen.add(key);
    const p=f.players.find(p=>p.id===e.id&&p.side===e.side);assert.ok(p,"style actor is an active player");
    (observed[e.key]??=new Set()).add(name+"|"+i+"|"+key);(players[e.key]??=new Set()).add(e.id);
    if(e.key==="overlapRuns")assert.match(p.position,/^(LB|RB|LWB|RWB)$/);
    if(e.key==="overlapPasses"){
     const target=f.players.find(q=>q.id===e.receiverId&&q.side===e.side);
     assert.ok(target);assert.match(target.position,/^(LB|RB|LWB|RWB)$/);
    }
    if(e.key==="chainDribbles"){assert.ok(e.markerId);assert.notEqual(e.markerId,e.id);}
   }
   if(i===0){
    assert.deepEqual(A.run(...args,[],false).result,out.result);
    const action={step:0,minute:60,plan,tactic:"defensive",detail:T.normalize({fullbacks:"stay",pressing:"low"}),change:{type:"tactics",minute:60,tactic:"defensive"}};
    const after=A.run(...args,[action],true,out.frames);
    assert.deepEqual(after.frames.slice(0,60),out.frames.slice(0,60));
    assert.deepEqual(after.result,A.run(...args,[action],false).result);
    for(const m of after.result.report.spatialMetrics.slice(60))assert.equal(m.home.overlapRuns,0);
   }
  }
 }
 console.log("playstyle fixtures",{fixtures},{total,goalsPerGame:goals/fixtures,shotsPerGame:shotCount/fixtures,completion:total.completedPasses/total.passes,scorelines:scorelines.size});
 for(const key of ["takeOns","chainDribbles","creativePasses","oneTouchPasses","overlapRuns","overlapPasses","surpriseShots","readInterceptions","superSaves"])assert.ok(total[key]>0&&observed[key]?.size>0,key+" must occur in physical simulation");
 assert.ok(total.chainDribbles<total.takeOns&&total.overlapPasses<=total.overlapRuns);
 assert.equal(saves,total.superSaves);
 assert.ok(shots.length>0&&shots.length<=total.surpriseShots);
 assert.ok(players.creativePasses.size>=5&&players.oneTouchPasses.size>=3&&players.surpriseShots.size>=2);
 assert.ok(goals/fixtures>=1.4&&goals/fixtures<=4.5&&shotCount/fixtures>=12&&shotCount/fixtures<=45);
 assert.ok(total.completedPasses/total.passes>=.65&&total.completedPasses/total.passes<=.92&&scorelines.size>=6);
});
test("stay-back fullback instructions suppress personal overlap; roster stays unchanged",()=>{
 const league=C.world([require("../data/england-division-3.json")])[0],h=league.teams[0],a=league.teams[1],saved=structuredClone(h);
 const fixture={home:h.id,away:a.id,round:1};
 for(let i=0;i<3;i++){
  const c=C.createCareer("후방 대기 QA",league,h.id,"stay-back-"+i);
  const {result}=A.run(h,a,c,fixture,L.defaultPlan(h),"attacking",{fullbacks:"stay",width:"wide"},[],false);
  assert.equal(sum(result.report,"home","overlapRuns"),0);
  assert.equal(sum(result.report,"home","overlapPasses"),0);
 }
 assert.deepEqual(h,saved);
});
