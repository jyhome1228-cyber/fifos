"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","match","live","enhancement","growth","roster"])require("../game/"+name+".js");
const {FIFOSCore:C,FIFOSGrowth:G,FIFOSLive:L,FIFOSRoster:R,FIFOSLineup:LU,FIFOSRatings:RA,FIFOSMatch:M,FIFOSAI:A,FIFOSFitness:F}=globalThis;
const league=C.world([require("../data/england-division-1.json")])[0],club=league.teams.find(t=>t.id==="ENG1-A");
const striker=club.players.find(p=>p.position==="ST"&&club.startingXI.includes(p.id)),keeper=club.players.find(p=>p.position==="GK"&&club.startingXI.includes(p.id));
require("../game/mindset.js");
const mind=globalThis.FIFOSMindset;
const base=C.createCareer("Coach Kim",league,club.id,"mindset-test");
// A round also simulates the other clubs' fixtures. Inspect our own kickoff
// exactly once, so a missing starter still fails even when other games run.
function play(career){
 // The live and cooperative tactical paths now share this generator.
 const actual=M.spatialSteps;
 let stats;
 M.spatialSteps=function*(home,away,opts){
  const result=yield* actual(home,away,opts);
  if(opts.spatial&&!opts.afterMinute&&[home.id,away.id].includes(career.clubId)){
   assert.equal(stats,undefined,"duplicate kickoff");
   const p=result.spatialState.players.find(x=>x.id===striker.id);
   assert.ok(p,"starting striker missing from the managed fixture");
   stats=[p.shoot,p.pass];
  }
  return result;
 };
 try{
  const session=L.finish(L.create(career,league,"balanced"));
  assert.ok(stats,"missing managed fixture");
  return {session,stats};
 }finally{M.spatialSteps=actual}
}
test("same striker, same fixture, changing psychological state affects actual live match inputs",()=>{
 const values=[],raw=JSON.stringify(striker);
 for(const value of [20,100]){
  const career={...base,mindset:{[striker.id]:{morale:value,trust:value,satisfaction:value}}};
  const {session,stats}=play(career);
  values.push(stats);
  const after=mind.settle(career,L.forStorage(session),session.fixture,club,"game1");
  assert.match(after.mindset[striker.id].reason,/\d+분 출전/);
  assert.equal(mind.settle(after,after,session.fixture,club,"game1"),after);
  assert.equal(JSON.stringify(striker),raw);
 }
 assert.ok(values[1][0]>values[0][0]&&values[1][1]>values[0][1]);
});
test("availability, minutes, result, stable traits and bounds",()=>{
 const f={home:club.id,away:"opponent",homeGoals:2,awayGoals:0,report:{ratings:{home:[[striker.id,"ST",90]]}}};
 const c={...base,discipline:{[keeper.id]:{injury:1}}};
 const next=mind.settle(c,c,f,club,"cup");
 assert.equal(next.mindset[keeper.id],undefined);
 const old=mind.info(c,striker),now=mind.info(next,striker);
 assert.ok(now.morale>old.morale&&now.trust>old.trust&&now.satisfaction>old.satisfaction);
 assert.equal(old.name,now.name);
 const bench=club.players.find(p=>!club.startingXI.includes(p.id));
 assert.ok(mind.info(next,bench).satisfaction<mind.info(c,bench).satisfaction);
});
test("transfer request reduces live passing and shooting independently of morale",()=>{
 const values=[0,4].map(level=>play({...base,unrest:{[striker.id]:{level}}}).stats);
 assert.deepEqual(values[1],values[0].map(x=>x-3));
});
