"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+m+".js");
const S=FIFOSSpatial,T=FIFOSTactics,teams=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const newStats=()=>({pressSamples:0,backs:0,depth:0,pressure:0,runs:0,attackers:0,passGain:0,passes:0,counters:0,fitness:0,count:0,goals:0,against:0});
function measure(out,match,side){
 const opponent=side==="home"?"away":"home";
 const releases=new Set();
 for(const samples of match.frames)for(const f of samples){
  if(!f.step||f.restart)continue;
  const team=f.players.filter(p=>p.side===side&&p.row);
  const d=team[0].dir,ball=(d>0?f.ball.x:1-f.ball.x)*S.W;
  const release=f.release;
  if(release?.kind==="pass"&&!release.restart&&!releases.has(release.time)&&team.some(p=>p.id===release.playerId)){
   releases.add(release.time);
   if(f.phase==="역습 전진 패스")out.counters++;
  }
  if(!f.ball.carrierId)continue;
  if(f.ball.side===opponent&&ball>=42){
   if(ball>S.W/2)out.pressSamples++;
   for(const p of team){
    if(p.row===1&&ball<=70){out.depth+=(d>0?p.x:1-p.x)*S.W;out.backs++;}
    if(ball>S.W/2&&Math.hypot((p.x-f.ball.x)*S.W,(p.y-f.ball.y)*S.H)<=6)out.pressure++;
   }
  }else if(f.ball.side===side&&ball>=30&&ball<=68){
   for(const p of team)if(p.row>1&&!p.active){
    out.attackers++;
    if(p.vx*d*S.W>3.5)out.runs++;
   }
  }
 }
 // Network endpoints are normalized to attack toward x=100, including after half-time.
 for(const m of match.teamMetrics)for(const [, , n, x1, , x2] of m.network[side]){
  out.passes+=n;out.passGain+=(x2-x1)*S.W/100;
 }
 for(const p of match.world.players)if(p.side===side&&p.row){out.fitness+=p.fatigue;out.count++;}
 out.goals+=match.world.score[side];out.against+=match.world.score[opponent];
}
const fixtures=8;
test("same opponents and seeds, different tactical instructions in the spatial simulation",()=>{
 const totals={balanced:newStats(),press:newStats(),counter:newStats()};
 for(let i=0;i<fixtures;i++){
  const side=i%2?"away":"home",home=teams[2*i],away=teams[2*i+1];
  for(const [key,out] of Object.entries(totals)){
   const p=T.PRESETS[key];
   const opts={seed:"phase3-tactics-"+i,homeTactic:"balanced",awayTactic:"balanced",homeDetails:T.normalize(),awayDetails:T.normalize(),trackAnalysis:true,captureFrames:true};
   opts[side+"Tactic"]=p.tactic;opts[side+"Details"]=T.normalize(p.detail);
   measure(out,S.run(home,away,opts),side);
  }
 }
 const result=Object.fromEntries(Object.entries(totals).map(([key,s])=>[key,{
  lineM:s.depth/s.backs,within6M:s.pressure/s.pressSamples,forwardM:s.passGain/s.passes,runsPct:s.runs/s.attackers*100,
  counters:s.counters/fixtures,stamina:s.fitness/s.count,goals:s.goals,conceded:s.against
 }]));
 console.table(result);
 const {press,balanced,counter}=result;
 assert.ok(press.lineM>balanced.lineM+3&&balanced.lineM>counter.lineM+3,"press higher, defend deeper on the counter");
 assert.ok(press.within6M>counter.within6M,"more pressure in the opposing half");
 assert.ok(counter.forwardM>press.forwardM,"a counter has more space for longer forward passes");
 assert.ok(counter.runsPct>balanced.runsPct,"counter runners attack space after recovering the ball");
 assert.ok(press.stamina<counter.stamina&&counter.stamina<balanced.stamina,"sustained pressure costs energy");
});
test("a live instruction keeps earlier play intact and can be reversed without replacing players",()=>{
 const [home,away]=teams;
 const play=commands=>S.run(home,away,{seed:"phase3-live",endMinute:1,homeTactic:"balanced",awayTactic:"balanced",
  homeDetails:T.normalize(),awayDetails:T.normalize(),captureFrames:true,
  commandAt(step){const p=T.PRESETS[commands[step]];return p&&{team:home,side:"home",base:{},tactic:p.tactic,detail:T.normalize(p.detail)};}
 });
 const original=play({}),press=play({16:"press"}),counter=play({16:"counter"}),reset=play({16:"press",40:"balanced"});
 const positions=(m,end)=>m.frames[0].filter(f=>f.step<end).map(f=>f.players.map(p=>[p.id,p.x,p.y]));
 assert.deepEqual(positions(original,16),positions(press,16));
 assert.deepEqual(positions(original,16),positions(counter,16));
 assert.deepEqual(positions(press,40),positions(reset,40));
 assert.notDeepEqual(positions(press,40),positions(counter,40));
 for(const [m,key] of [[press,"press"],[counter,"counter"],[reset,"balanced"]]){
  const players=m.world.players.filter(p=>p.side==="home");
  assert.deepEqual(players.map(p=>p.id),home.startingXI);
  for(const p of players){
   assert.equal(p.tactic,T.PRESETS[key].tactic);
   assert.deepEqual(p.detail,T.normalize(T.PRESETS[key].detail));
  }
 }
});
