"use strict";
const assert=require("node:assert/strict");
require("../game/engine.js");require("../game/competitions.js");require("../data/stadium-assets.js");
const a=require("../data/italy-division-1.json"),b=require("../data/italy-division-2.json");
const {FIFOSCore:core,FIFOSCompetitions:comp,FORZAStadiums:stadiums}=globalThis;
const [first,second]=core.world([a,b]),ids=second.teams.map(t=>t.id),all=new Set([...first.teams,...second.teams].map(t=>t.id));
assert.equal(first.teams.length,20);assert.deepEqual(ids,Array.from({length:16},(_,i)=>"ITA2-"+String.fromCharCode(65+i)));assert.equal(second.teamCount,16);assert.equal(second.plannedPlayerCount,432);assert.equal(second.plannedPortraitSheets,48);assert.equal(second.crestProgress.plannedClubs,16);assert.equal(second.competitionPlan.rounds,30);assert.equal(second.competitionPlan.fixturesPerSeason,240);
const fixtures=core.schedule(ids);assert.equal(fixtures.length,240);assert.equal(new Set(fixtures.map(f=>f.home+"|"+f.away)).size,240);
for(let round=1;round<=30;round++){const matches=fixtures.filter(f=>f.round===round);assert.equal(matches.length,8);assert.equal(new Set(matches.flatMap(f=>[f.home,f.away])).size,16);}
for(const id of ids){assert.equal(fixtures.filter(f=>f.home===id).length,15);assert.equal(fixtures.filter(f=>f.away===id).length,15);assert.ok(stadiums.assignments[id]);}
for(const league of [a,b]){for(const r of league.rivalries)assert.ok(r.teamIds.every(id=>all.has(id)),r.id);for(const team of league.teams)for(const r of team.rivalries||[])assert.ok(all.has(r.opponentTeamId),team.id);}
assert.deepEqual(Object.keys(stadiums.assignments).filter(id=>id.startsWith("ITA2-")).sort(),ids);
assert.deepEqual(comp.leagueRules("ITA2"),{automatic:2,playoff:[3,4],relegation:2});
// Rank by team ID, then verify that only the third and fourth clubs reach the playoff.
const results=fixtures.map(f=>({...f,homeGoals:f.home<f.away?1:0,awayGoals:f.home>f.away?1:0}));
assert.deepEqual(comp.promotionPlan(second,results),{automatic:ids.slice(0,2),playoff:ids.slice(2,4),retention:ids.slice(-4,-2),relegated:ids.slice(-2)});
const cup=comp.cupDraw([...all],"2026/27-ITA-CUP");assert.equal(cup.entrants,36);assert.equal(cup.fixtures.length,4);assert.equal(cup.byes.length,28);assert.equal(cup.nextSize,32);
console.log("PASS: ITA2 16 clubs, 30 rounds, 240 fixtures, legacy 36 cup entrants; valid stadiums and rivalries.");
