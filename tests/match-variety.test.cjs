"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI;
const depth=p=>(p.dir===1?p.x:1-p.x)*105;
const stats=frames=>{
 const n={fieldCarries:0,advancingCarries:0,wideCarry:0,nonProgressRuns:0,completed:0,wideCrosses:0,volley:0,through:0,passReleases:0};
 let carry=null,pass=null,side=null,peak=0,stale=0,releaseKey=null;
 const finish=()=>{if(carry){n.fieldCarries++;if(carry.peak-carry.start>=5){n.advancingCarries++;if(carry.wide)n.wideCarry++;}}carry=null;};
 for(const minute of frames)for(const f of minute.slice(1)){
  if(f.restart){finish();pass=null;side=null;stale=0;releaseKey=null;continue;}
  const owner=f.players.find(p=>p.id===f.ball.carrierId);
  if(f.ball.side!==side){side=f.ball.side;stale=0;peak=0;pass=null;}
  const r=f.release,key=r&&r.playerId+"|"+r.time;
  if(r&&key!==releaseKey){
   releaseKey=key;
   if(r.kind==="pass"){
    n.passReleases++;if(r.cross&&!r.restart)n.wideCrosses++;if(r.through)n.through++;
    const p=f.players.find(p=>p.id===r.playerId);
    pass=p&&!r.restart?{id:p.id,side:p.side,d:depth(p),y:r.y}:null;
   }else{pass=null;if(r.volley)n.volley++;}
  }
  if(!owner||owner.row===0){finish();continue;}
  const d=depth(owner);
  if(pass&&owner.id!==pass.id){
   if(owner.side===pass.side){
    n.completed++;
    if(d>peak+3||Math.abs(owner.y-pass.y)*68>21&&d>pass.d-5)stale=0;
    else if(++stale===3)n.nonProgressRuns++;
   }
   pass=null;
  }
  if(d>peak+3)stale=0;
  peak=Math.max(peak,d);
  if(carry?.id!==owner.id){finish();carry={id:owner.id,start:d,peak:d,wide:false};}
  carry.peak=Math.max(carry.peak,d);
  if(d>45&&Math.abs(owner.y-.5)*68>15)carry.wide=true;
 }
 finish();return n;
};
test("progressive carrying, genuine wide deliveries and varied match results",()=>{
 let total={},goals=0,shots=0,complete=0,passes=0;const scorelines=new Set();
 for(const name of ["england-division-1","england-division-3","france-division-1"]){
  const league=C.world([require("../data/"+name+".json")])[0];
  for(let i=0;i<4;i++){
   const h=league.teams[(i*3)%league.teams.length],a=league.teams[(i*5+1)%league.teams.length],career=C.createCareer("엔진 QA",league,h.id,"audit-play-"+i),fixture={home:h.id,away:a.id,round:1};
   const {result,frames}=A.run(h,a,career,fixture,L.defaultPlan(h),"balanced",{},[],true);
   const s=stats(frames);for(const k in s)total[k]=(total[k]||0)+s[k];
   goals+=result.homeGoals+result.awayGoals;shots+=result.report.timeline.length;
   scorelines.add(result.homeGoals+"-"+result.awayGoals);
   for(const side of ["home","away"]){complete+=result.report[side].completedPasses;passes+=result.report[side].passes;}
  }
 }
 console.log("match variety sample",total,{scorelines:scorelines.size,goals:goals/12,shots:shots/12,completion:complete/passes});
 // Broad aggregate guardrails, no promised outcome for any specific fixture.
 assert.ok(total.advancingCarries/12>=11);
 assert.ok(total.wideCarry/12>=3.5&&total.wideCrosses/12>=6.5);
 assert.ok(total.through/12>=4&&total.volley>0);
 assert.ok(total.nonProgressRuns/12<3);
 assert.ok(scorelines.size>=5&&goals/12>=1.4&&goals/12<=4.5);
 assert.ok(shots/12>=12&&shots/12<=45&&complete/passes>=.65&&complete/passes<=.92);
});
test("fixture route is deterministic in quick match and live tactical replay",()=>{
 const league=C.world([require("../data/england-division-3.json")])[0],h=league.teams[0],a=league.teams[1],career=C.createCareer("엔진 QA",league,h.id,"variety-parity"),fixture={home:h.id,away:a.id,round:1},plan=L.defaultPlan(h);
 const first=A.run(h,a,career,fixture,plan,"balanced",{},[],true),quick=A.run(h,a,career,fixture,plan,"balanced",{},[],false);
 assert.deepEqual(first.result,quick.result);
 const action={step:0,minute:30,plan,tactic:"attacking",detail:FIFOSTactics.normalize({tempo:"fast",width:"wide"}),change:{type:"tactics",minute:30,tactic:"attacking"}};
 const next=A.run(h,a,career,fixture,plan,"balanced",{},[action],true,first.frames);
 assert.deepEqual(next.frames.slice(0,30),first.frames.slice(0,30));
 assert.deepEqual(next.result.report.timeline.filter(e=>e.minute<=30),first.result.report.timeline.filter(e=>e.minute<=30));
});
