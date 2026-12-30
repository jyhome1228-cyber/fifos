import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {league,teams,rivalries,calendar,competitionPlan,releaseChecklist} from '../staging/germany-division-3.mjs';
import '../game/engine.js';
import '../game/competitions.js';
assert.equal(league.enabled,false);assert.equal(league.ready,false);assert.equal(teams.length,16);
const active=[1,2].flatMap(n=>JSON.parse(readFileSync(new URL('../data/germany-division-'+n+'.json',import.meta.url))).teams);
for(const property of ['id','name','nameKo','city','shortName'])assert.equal(new Set([...active,...teams].map(t=>t[property])).size,new Set(active.map(t=>t[property])).size+16,property);
for(const team of teams){
 assert.equal(team.slots.length,27);assert.equal(team.slots.filter(s=>s.position==='GK').length,3);
 assert.equal(new Set(team.slots.map(s=>[s.sheet,s.row,s.column].join(':'))).size,27);
 assert.equal(team.portraitPlan.length,3);
 assert(team.targetRating>=70&&team.targetRating<=73);
}
assert.equal(new Set(teams.flatMap(t=>t.slots.map(p=>p.id))).size,432);
assert.equal(teams.flatMap(t=>t.portraitPlan).length,48);
const fixtures=calendar(FIFOSCore);
assert.equal(fixtures.length,240);assert.equal(new Set(fixtures.map(f=>f.round)).size,30);
assert.equal(new Set(fixtures.map(f=>f.home+'|'+f.away)).size,240);
assert.equal(rivalries.length,8);assert.equal(new Set(rivalries.flatMap(r=>r.teamIds)).size,16);
assert.equal(releaseChecklist.release,false);
assert.equal(FIFOSCore.FILES.includes('germany-division-3'),true);
assert.equal(FIFOSCore.NAMES.GER3,'마이스터리가 3');
assert.equal(FIFOSCompetitions.leagueRules('GER2').relegation,2);
assert.equal(competitionPlan.domesticCupEntrantsAfterRelease,active.length+teams.length);
console.log('PASS: GER3 historical plan / public registry · 16 clubs · 432 player slots · 48 sheets · 240 fixtures · 52 future cup entrants · GER2 relegation linked');
