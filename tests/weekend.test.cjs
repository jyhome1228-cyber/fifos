const assert=require('node:assert/strict');
require('../game/player-packs.js');
const p=globalThis.FIFOSPlayerPacks;
const sat=Date.parse('2026-12-25T15:00:00Z'),day=86400000;
const initial={clubId:'A',season:'2026',fixtures:[]};
assert.equal(p.weekendAccess(initial,sat-1),initial);
const first=p.weekendAccess(initial,sat);
assert.equal(p.earned(first).total,13);
for(const device of ['pc','mobile','pc']){
 const c=JSON.parse(JSON.stringify(first));
 assert.equal(p.weekendAccess(c,sat+day-1),c,device);
 assert.equal(p.earned(c).total,13,device);
}
const sunday=p.weekendAccess(first,sat+day);
assert.equal(p.earned(sunday).total,23);
assert.equal(p.weekendAccess(sunday,sat+2*day),sunday);
assert.equal(p.earned(p.weekendAccess(sunday,sat+7*day)).total,33);
console.log('Weekend KST days, independent device reloads and no duplicate grants passed');
