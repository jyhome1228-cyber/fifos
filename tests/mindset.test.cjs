"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","match","live","enhancement","growth","roster"])require("../game/"+name+".js");
const {FIFOSCore:C,FIFOSGrowth:G,FIFOSLive:L,FIFOSRoster:R,FIFOSLineup:LU,FIFOSRatings:RA,FIFOSMatch:M,FIFOSAI:A,FIFOSFitness:F}=globalThis;
const league=C.world([require("../data/england-division-1.json")])[0],club=league.teams.find(t=>t.id==="ENG1-A");
const striker=club.players.find(p=>p.position==="ST"&&club.startingXI.includes(p.id)),keeper=club.players.find(p=>p.position==="GK"&&club.startingXI.includes(p.id));
require("../game/mindset.js");
const mind=globalThis.FIFOSMindset;
const base=C.createCareer("Coach Kim",league,club.id,"mindset-test");
test("same striker, same fixture, changing psychological state affects actual live match inputs",()=>{
 const actual=M.simulate,values=[],raw=JSON.stringify(striker);
 M.simulate=(h,a,opts)=>{
  const result=actual(h,a,opts);
  if(opts.spatial&&!opts.afterMinute){
   const p=result.spatialState.players.find(x=>x.id===striker.id);
   values.push([p.shoot,p.pass]);
  }
  return result;
 };
 try{
  for(const value of [20,100]){
   const career={...base,mindset:{[striker.id]:{morale:value,trust:value,satisfaction:value}}};
   const session=L.create(career,league,"balanced");L.finish(session);
   const after=mind.settle(career,L.forStorage(session),session.fixture,club,"game1");
   assert.ok(after.mindset[striker.id].reason.includes("출전"));
   assert.equal(mind.settle(after,after,session.fixture,club,"game1"),after);
   assert.equal(JSON.stringify(striker),raw);
  }
 }finally{M.simulate=actual}
 console.log(values);
 assert.equal(values.length,2);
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
 const actual=M.simulate,values=[];
 M.simulate=(h,a,opts)=>{
  const r=actual(h,a,opts);
  if(opts.spatial&&!opts.afterMinute){
   const player=r.spatialState.players.find(p=>p.id===striker.id);
   values.push([player.shoot,player.pass]);
  }
  return r;
 };
 try{
  for(const level of [0,4]){
   const c={...base,unrest:{[striker.id]:{level}}};
   L.finish(L.create(c,league,"balanced"));
  }
 }finally{M.simulate=actual}
 assert.deepEqual(values[1],values[0].map(x=>x-3));
});
