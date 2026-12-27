import assert from 'node:assert/strict';
import '../game/engine.js';
import {league,teams,rivalries,calendar} from '../staging/france-division-3.mjs';
assert.equal(league.enabled,false);
assert.ok(!FIFOSCore.FILES.includes('france-division-3'));
assert.equal(teams.length,16);
const ids=teams.map(t=>t.id);
assert.equal(new Set(teams.map(t=>t.shortName)).size,16);
assert.equal(new Set(teams.flatMap(t=>t.slots.map(s=>s.id))).size,432);
assert.deepEqual(rivalries.flatMap(r=>r.teamIds).sort(),ids);
const fixtures=calendar(FIFOSCore);
assert.equal(fixtures.length,240);
assert.equal(new Set(fixtures.map(f=>f.home+'_'+f.away)).size,240);
for(let round=1;round<=30;round++)assert.deepEqual(fixtures.filter(f=>f.round===round).flatMap(f=>[f.home,f.away]).sort(),ids);
for(const t of teams){
 assert.equal(fixtures.filter(f=>f.home===t.id).length,15);
 assert.equal(fixtures.filter(f=>f.away===t.id).length,15);
 for(const p of t.portraitPlan)assert.equal(t.slots.filter(s=>s.sheet===p.sheet).length,9);
}
