"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
require("../game/growth.js");require("../game/engine.js");
const G=FIFOSGrowth,C=FIFOSCore;
const players=[69,70,89,90,99].map(overall=>({id:"P"+overall,overall,age:25,stats:{pace:60}}));
const league={id:"ENG4",ready:true,teams:[{id:"OWN",players},{id:"OTHER",players:[]}]};
G.configureTraits([league],()=>null);
const career=()=>{const c=C.createCareer("Coach",league,"OWN","test");c.talents={version:1,players:{},baseline:{}};return c};
test("OVR boundaries and repeated growth, using base rating not enhancement",()=>{
 for(const [ovr,need] of [[69,3],[70,5],[89,5],[90,7],[99,7]]){
  const c=career(),id="P"+ovr;
  for(const n of [need-1,need,need*2,need*2+1]){
   c.seasonCarry={appearances:{[id]:n}};
   const p=G.info(c,id);assert.equal(p.need,need);assert.equal(p.earned,Math.floor(n/need));assert.equal(p.played,n%need);
  }
  assert.equal(G.required("PACK-"+id,1),need);
 }
});
test("legacy high-rated player retains allocated and unspent levels, then advances every 7 appearances",()=>{
 const old=career(),id="P90";delete old.growthRules;
 old.seasonCarry={appearances:{[id]:18}};
 old.growth={version:1,allocations:{[id]:{pace:2}}};
 const before=G.info(old,id);assert.ok(before.earned>=3);
 const next=JSON.parse(JSON.stringify(old));G.initialize(next,old);
 assert.deepEqual(G.info(next,id),before);
 next.seasonCarry.appearances[id]+=7-before.played;
 assert.equal(G.info(next,id).earned,before.earned+1);
 assert.equal(G.info(JSON.parse(JSON.stringify(next)),id).points,before.points+1);
});
test("special cards use their saved base OVR and preserve talent bonuses",()=>{
 const c=career(),id="LEG-X";c.recruits=[{id,overall:99,baseOverall:89}];c.seasonCarry={appearances:{[id]:5}};
 assert.equal(G.info(c,id).need,5);assert.equal(G.info(c,id).points,1);
 c.talents.players.P69="hidden";c.seasonCarry.appearances.P69=3;
 assert.equal(G.info(c,"P69").points,2);
});
