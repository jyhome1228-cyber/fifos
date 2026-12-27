import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../game/engine.js';
import {getPalette} from '../game/portrait-palette.mjs';
const read=name=>JSON.parse(fs.readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const roster=name=>read(name).teams.flatMap(t=>t.players);
const all=[...FIFOSCore.FILES.flatMap(roster),...roster('star-challenger-league'),...read('elevos-legends').players];
const ids=new Set(), cuts=new Set();
for(const p of all){
 const color=getPalette(p);
 assert.equal(color.id,p.id);
 assert.equal(color.skin?.length,3,p.id);
 assert(color.skin.every(n=>Number.isInteger(n)&&n>0&&n<256),p.id);
 const d=p.portrait;
 const face=p.face||{path:d.path,cols:3,rows:3,x:d.column*50,y:d.row*50};
 const signed=getPalette({id:'PACK-'+p.id,face});
 assert.deepEqual(signed.skin,color.skin,p.id);
 assert.deepEqual(signed.hair,color.hair,p.id);
 assert.equal(signed.cut,color.cut,p.id);
 assert(Number.isInteger(color.cut)&&color.cut>=0&&color.cut<20,p.id);
 ids.add(p.id);cuts.add(color.cut);
}
assert.equal(ids.size,6520);assert.equal(cuts.size,20);
assert.equal(getPalette({id:'unmapped'}).skin,null);
console.log('PASS',ids.size,'synchronous card colours and pack aliases');
