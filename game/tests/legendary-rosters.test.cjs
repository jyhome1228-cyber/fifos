"use strict";
const assert=require("node:assert/strict"),test=require("node:test"),fs=require("node:fs"),path=require("node:path");
const {materialize}=require("../legendary-roster.js");
const data=require("../../data/legendary-league.json"),catalog=require("../../data/special-players.json");
require("../lineup.js");
const sourceIds=new Set(catalog.players.map(p=>p.id));
test("staged single-elimination competition stays inactive, 15 AI teams and one user",()=>{
 const c=data.competition;
 assert.equal(c.enabled,false);assert.equal(c.aiTeamCount+c.userTeamCount,16);assert.equal(c.format,"single-elimination");
 assert.equal(data.teams.length,15);
});
test("270 roster instances cover the full 148-player catalog with no intra-team repeats",()=>{
 const before=JSON.stringify(catalog),teams=materialize(data,catalog),ids=new Set(),used=new Map(),captains=new Set();
 for(const team of teams){
  assert.equal(team.players.length,18);
  assert.equal(new Set(team.players.map(p=>p.sourcePlayerId)).size,18);
  for(const p of team.players){
   assert(sourceIds.has(p.sourcePlayerId));assert(!sourceIds.has(p.id));assert(!ids.has(p.id));ids.add(p.id);
   const source=catalog.players.find(x=>x.id===p.sourcePlayerId);
   assert.deepEqual(p.stats,source.stats);assert.deepEqual(p.face,source.face);
   used.set(p.sourcePlayerId,(used.get(p.sourcePlayerId)||0)+1);
  }
  assert.equal(team.startingXI.length,11);assert.equal(team.bench.length,7);
  assert(team.startingXI.includes(team.captainId));assert(!captains.has(team.captainSourceId));captains.add(team.captainSourceId);
  assert.equal(team.players.filter(p=>p.position==="GK").length,2);
  for(const asset of [team.crest.primaryPath,team.crest.reversePath])assert(fs.existsSync(path.resolve(__dirname,"../..",asset)),asset);
 }
 assert.equal(ids.size,270);assert.equal(used.size,148);assert(Math.max(...used.values())<=3);
 assert.equal(JSON.stringify(catalog),before);
});
test("ratings, formation slots and bench pass actual game lineup validation",()=>{
 const teams=materialize(data,catalog),lineup=globalThis.FIFOSLineup;
 for(const team of teams){
  const plan=lineup.defaultPlan(team);
  assert.deepEqual(new Set(plan.ids),new Set(team.startingXI));
  assert.equal(plan.bench.length,7);
  const source=team.players.find(p=>p.id===plan.ids[0]);assert.equal(source.position,"GK");
  assert(team.strength.startingXI>=92&&team.strength.startingXI<=95);
 }
});
