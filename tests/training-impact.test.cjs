"use strict";
const assert=require("node:assert/strict");
for(const name of ["fitness","spatial-engine","growth","enhancement","roster"])require("../game/"+name+".js");
const G=FIFOSGrowth,R=FIFOSRoster,S=FIFOSSpatial,F=FIFOSFitness;
const keeper={id:"gk",position:"GK",overall:85,stats:{leadership:75,stamina:75,reflexes:90}};
const team={id:"club",players:[keeper]};
const career={season:"2026/27",clubId:team.id,fixtures:[],seasonCarry:{appearances:{gk:7}}};
const spend=key=>R.withTeam(G.spend(career,team,keeper.id,key),team).players[0];
assert.equal(F.drain(keeper),6/90);
assert(F.drain(spend("stamina"))<F.drain(keeper));
assert.equal(F.drain({...keeper,stats:{}}),F.drain(keeper));
const trained=spend("leadership").stats;
for(const d of [2,4]){
 const base=S.passPressure(d,{},{}),adjusted=S.passPressure(d,trained,keeper.stats);
 assert(adjusted<base&&adjusted>=base*.9);
 assert.equal(S.passPressure(d,keeper.stats,trained),adjusted);
 assert.equal(S.passPressure(d,keeper.stats,keeper.stats),base);
}
assert.equal(S.passPressure(7,trained,trained),0);
assert.equal(G.info(career,keeper.id).points,1);
console.log("PASS: goalkeeper stamina, paired passing under pressure, neutral legacy defaults");
