"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])require("../game/"+m+".js");
test("3D segments validate both XIs without rebuilding statistical team averages",t=>{
 const league=FIFOSCore.world([require("../data/england-division-3.json")])[0];
 const [home,away]=league.teams.slice(0,2).map(team=>FIFOSLineup.apply(team,FIFOSLineup.defaultPlan(team)));
 let reads=0;
 for(const team of [home,away]){
  const keeper=team.players.find(p=>team.startingXI.includes(p.id)&&(p.position==="GK"||p.role==="GK"));
  const stats=keeper.stats;
  keeper.stats={...stats,get handling(){reads++;return stats.handling;}};
  const full=FIFOSMatch.profile(team);
  assert.equal(full.xi.length,11);assert.ok(Number.isFinite(full.keeper));
 }
 assert.equal(reads,2);reads=0;
 const original=FIFOSSpatial.runSteps;
 t.after(()=>{FIFOSSpatial.runSteps=original;});
 let entered=0;
 FIFOSSpatial.runSteps=function*(...args){
  assert.equal(reads,0,"the 3D engine itself should be the first reader of handling during a segment");
  entered++;
  return yield* original(...args);
 };
 const options={spatial:true,captureFrames:true,seed:"first-orders",endMinute:1};
 const r=FIFOSMatch.simulate(home,away,options);
 assert.equal(entered,1);
 assert.deepEqual(r.report.homeXI.map(p=>p.id),home.startingXI);
 assert.deepEqual(r.report.awayXI.map(p=>p.id),away.startingXI);
 assert.equal(r.frames.length,1);
 const broken={...home,startingXI:home.startingXI.map((id,i)=>i?id:home.startingXI[1])};
 assert.throws(()=>FIFOSMatch.simulate(broken,away,options),/선발 XI/);
 const missing={...home,startingXI:home.startingXI.map((id,i)=>i?id:"missing")};
 assert.throws(()=>FIFOSMatch.simulate(missing,away,options),/선발 선수/);
 const noKeeper={...home,players:home.players.map(p=>({...p,position:"ST",role:"ST"}))};
 assert.throws(()=>FIFOSMatch.simulate(noKeeper,away,options),/골키퍼/);
 assert.equal(entered,1);
});
