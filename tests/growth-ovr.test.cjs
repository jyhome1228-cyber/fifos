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

require("../game/enhancement.js");require("../game/roster.js");
const E=FIFOSEnhancement,R=FIFOSRoster;
test("a full point of attribute average raises the catalog OVR only once, including old saves",()=>{
 const p={id:"TRAINED-CB",position:"CB",overall:83,stats:{pace:72,shooting:55,passing:76,dribbling:71,defending:90,physical:86,stamina:82,leadership:63}};
 const team={id:"OWN",players:[p],startingXI:[p.id]},c={id:"average-training",clubId:"OWN",season:"2026/27",fixtures:[],seasonCarry:{appearances:{[p.id]:120}},talents:{version:1,players:{},baseline:{}}};
 const first=G.spendMany(c,team,p.id,{pace:7});
 assert.equal(R.withTeam(first,team).players[0].overall,83);
 assert.equal(G.overallProgress(p,{pace:7}).next,1);
 const next=G.spend(first,team,p.id,"defending"),trained=R.withTeam(next,team).players[0];
 assert.equal(trained.overall,84);assert.equal(trained.stats.pace,79);assert.equal(trained.stats.defending,91);
 assert.equal(G.overallProgress(trained,{pace:7,defending:1}).gain,1);
 assert.equal(G.overallProgress(trained,{pace:7,defending:1}).next,8);
 assert.equal(R.withTeam(JSON.parse(JSON.stringify(next)),team).players[0].overall,84);
 assert.equal(R.withTeam(next,{...team,players:[trained]}).players[0].overall,84);
 const legacy={...trained,overall:83,growthSignature:"pace:7|defending:1"};
 assert.equal(G.apply(next,legacy).overall,84);
 assert.equal(p.overall,83);assert.equal(p.stats.pace,72);
 const boosts={levels:new Map([[p.id,2]]),stars:new Map([[p.id,3]])};
 const strengthened=E.player(next,trained,boosts);assert.equal(strengthened.overall,89);
 assert.equal(E.player(next,G.apply(next,strengthened),boosts).overall,89);
 const more={...next,growth:{version:1,allocations:{[p.id]:{pace:15,defending:1}}}};
 assert.equal(E.player(more,G.apply(more,strengthened),boosts).overall,90);
 const starOnly={levels:new Map(),stars:new Map([[p.id,3]])};
 assert.equal(E.player(next,G.apply(next,E.player(c,p,starOnly)),starOnly).overall,87);
});
test("keeper denominator follows available attributes and capped allocations do not give phantom OVR",()=>{
 const keeper={id:"KEEPER",position:"GK",overall:80,stats:{diving:80,handling:80,kicking:80,reflexes:80,positioning:80,stamina:80,leadership:60}};
 assert.equal(G.overallProgress(keeper,{diving:6}).overall,80);
 assert.equal(G.overallProgress(keeper,{diving:7}).overall,81);
 assert.equal(G.overallProgress(keeper,{diving:7}).count,7);
 const capped={id:"CAP",overall:108,stats:{pace:108,shooting:109}};
 const v=G.overallProgress(capped,{pace:20});
 assert.equal(v.delta,1);assert.equal(v.overall,108);assert.equal(v.next,null);
 const max=G.overallProgress({...capped,overall:109},{pace:1});
 assert.equal(max.overall,109);assert.equal(max.next,null);
});
