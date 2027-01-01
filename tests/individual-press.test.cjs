"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+m+".js");
const S=FIFOSSpatial,T=FIFOSTactics,F=FIFOSPlayerTraits;
const [attack,defense]=structuredClone(FIFOSCore.world([require("../data/england-division-1.json")])[0].teams.slice(0,2));
const runner=attack.startingXI[9],marker=defense.startingXI[2],cover=defense.startingXI[3];
const eager=["competitive","hard-worker"],patient=["anticipation","marking"];
// Change trait entries only. Keep identities, feet, physical attributes,
// random streams and formation constant across the two reads.
function withProfile(keys,fn){
 const saved=globalThis.FIFOSPlayerTraits;
 globalThis.FIFOSPlayerTraits={...F,entries:p=>p.id===marker?keys.map(id=>({id,level:3})):[]};
 try{return fn()}finally{globalThis.FIFOSPlayerTraits=saved}
}
function duel(keys,{mirror=false,lead=0,pressing="normal",order=false,lateContact=false}={}){
 return withProfile(keys,()=>{
  const [home,away]=mirror?[defense,attack]:[attack,defense],side=mirror?"home":"away";
  const opts={seed:"read-0",homeDetails:T.normalize(),awayDetails:T.normalize(),homeTactic:"balanced",awayTactic:"balanced",trackAnalysis:true};
  opts[side+"Details"].pressing=pressing;
  if(order)opts[side+"Details"].opposition={[runner]:{press:true}};
  const w=S.run(home,away,{...opts,endMinute:0}).world;
  const d=mirror?-1:1,put=(p,x,y,v=0)=>{
   p.x=p.tx=d>0?x:S.W-x;p.y=p.ty=d>0?y:S.H-y;
   p.vx=v*d;p.vy=p.think=0;
  };
  for(const p of w.players){
   if(!p.row)put(p,p.side===side?102:3,34);
   else put(p,14+p.index*3,p.side===side?64:4);
  }
  const find=id=>w.players.find(p=>p.id===id),r=find(runner);
  put(r,57,31,2.5);r.hold=.3;
  put(find(marker),61.2,32.8,-1);put(find(cover),61.2+lead,29.2,-1);
  if(lateContact){
   // Exercise the booking on an actual late step across the runner.
   // A press from four metres out may end cleanly without a whistle.
   Object.assign(r,{vx:3.4*d,tx:r.x+5*d,think:1});
   Object.assign(find(marker),{x:r.x+.8*d,y:r.y+1.1*d,vx:-2*d,vy:-2*d,tx:r.x-1.2*d,ty:r.y-.9*d,think:1});
  }
  w.time=10;w.restart=null;
  Object.assign(w.ball,{owner:r.id,x:r.x+.65*d,y:r.y,side:r.side});
  const result=S.run(home,away,{...opts,previous:w,endMinute:1,captureFrames:true});
  return {incidents:result.incidents,first:result.frames[0][1].defense,player:result.world.players.find(p=>p.id===marker),metrics:result.teamMetrics[0]};
 });
}
test("tackling skill and deciding to step out are independent",()=>{
 const p=defense.players.find(p=>p.id===marker);
 const drive=keys=>withProfile(keys,()=>S.styleProfile(p).press);
 assert.ok(drive(eager)>drive([])&&drive(patient)<drive([]));
 assert.equal(drive(["tackle"]),drive([]));
 assert.ok(drive(["low-defence"])<drive([]));
});
for(const mirror of [false,true]){
 test("nearby defenders choose who steps and who covers, respecting a clear distance advantage when attacking "+(mirror?"left":"right"),()=>{
  assert.equal(duel(eager,{mirror}).first.id,marker);
  assert.equal(duel(patient,{mirror}).first.id,cover);
  assert.equal(duel(eager,{mirror,lead:-1.3}).first.id,cover);
  const slow=duel(patient,{mirror,lead:2}).first;
  assert.equal(slow.id,marker);assert.equal(slow.mode,"contain");
  for(const command of [{pressing:"high"},{order:true}]){
   const a=duel(eager,{mirror,lead:2,...command}).first,b=duel(patient,{mirror,lead:2,...command}).first;
   assert.equal(b.mode,"press");assert.equal(a.id,b.id);
  }
 });
}
test("a booking and fatigue restrain a presser; a position swap carries the player's own style",()=>{
 // Use kickoff to isolate the change of position from fouls in the duel.
 const kickoff=(opts={})=>withProfile(eager,()=>S.run(attack,defense,{
  homeDetails:T.normalize(),awayDetails:T.normalize(),homeTactic:"balanced",awayTactic:"balanced",
  seed:"drive",endMinute:1,...opts
 }).world.players.find(p=>p.id===marker));
 const fresh=kickoff().pressDrive,booked=kickoff({incidents:[{type:"yellow",minute:1,playerId:marker}]});
 assert.ok(booked.pressDrive<fresh);
 const inPlay=duel(eager,{lateContact:true});
 assert.ok(inPlay.incidents.some(e=>e.type==="yellow"&&e.playerId===marker&&e.contactEvidence?.closing>0));
 assert.equal(inPlay.player.pressDrive,booked.pressDrive);
 const awayFitness={[marker]:50},tired=kickoff({awayFitness});
 assert.ok(tired.pressDrive<fresh);
 const team=structuredClone(defense);
 [team.startingXI[2],team.startingXI[3]]=[cover,marker];
 const player=kickoff({awayFitness,commandAt:i=>i===15?{team,side:"away",detail:T.normalize(),tactic:"balanced"}:null});
 assert.equal(player.index,3);assert.equal(player.pressDrive,tired.pressDrive);
 assert.equal(player.fatigue,tired.fatigue);
});
test("individual pressure and committed tackle events reconcile with team totals, including stoppage time",()=>{
 const league=FIFOSCore.world([require("../data/england-division-1.json")])[0];
 const [h,a]=league.teams,c=FIFOSCore.createCareer("감독",league,h.id,"pressure-actions");
 const args=[h,a,c,{round:1,home:h.id,away:a.id},FIFOSLineup.defaultPlan(h),"balanced",{},[]];
 const report=FIFOSAI.run(...args,false).result.report;
 const samples=report.spatialMetrics;
 assert.deepEqual(samples,FIFOSAI.run(...args,true).result.report.spatialMetrics);
 let attempts=0,presses=0;
 for(const m of samples)for(const side of ["home","away"]){
  const actions=(m.defensiveActions||[]).filter(x=>x[0]===side);
  const total=key=>actions.filter(x=>x[2]===key).length;
  for(const key of ["presses","contains","tackles"])assert.equal(m[side][key],total(key));
  assert.equal(m[side].tackleAttempts,total("tackles")+total("missed"));
  attempts+=total("tackles")+total("missed");presses+=total("presses");
 }
 assert.ok(attempts>0&&presses>0);
});
