import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {league,teams,rivalries,calendar,releaseChecklist} from '../staging/italy-division-3.mjs';
const require=createRequire(import.meta.url);
require('../game/engine.js');
assert.equal(league.enabled,false);assert.equal(league.ready,false);assert.equal(teams.length,16);assert.equal(new Set(teams.map(t=>t.name)).size,16);assert.equal(new Set(teams.map(t=>t.shortName)).size,16);
const slots=teams.flatMap(t=>t.slots);assert.equal(slots.length,432);assert.equal(new Set(slots.map(s=>s.id)).size,432);
for(const t of teams){assert.equal(t.slots.length,27);assert.equal(t.slots.filter(s=>s.position==='GK').length,3);for(let n=1;n<=3;n++)assert.equal(t.slots.filter(s=>s.sheet===n).length,9);}
assert.equal(new Set(rivalries.flatMap(r=>r.teamIds)).size,16);assert.equal(calendar(FIFOSCore).length,240);assert.equal(releaseChecklist.assets.portraitSheets,48);
assert(FIFOSCore.FILES.includes('italy-division-3'));
console.log('PASS: private ITA3 plan: 16 clubs, 432 player slots, 48 sheets, 240 fixtures; staged source retained.');
