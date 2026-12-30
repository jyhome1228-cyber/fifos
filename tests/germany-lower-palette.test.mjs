import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../game/engine.js';
import '../game/player-packs.js';
import {getPalette} from '../game/portrait-palette.mjs';
const world=FIFOSCore.world(FIFOSCore.FILES.map(f=>JSON.parse(fs.readFileSync(new URL('../data/'+f+'.json',import.meta.url)))));
const ids=new Set(), names=new Map(), localNames=new Map();
const norm=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
for(const l of world)for(const t of l.teams)for(const p of t.players){
 const isLower=/^GER[34]-/.test(p.id);
 for(const [m,s] of [[names,p.name],[localNames,p.nameKo]]){
  const key=norm(s),prev=m.get(key);
  if(prev&&(isLower||/^GER[34]-/.test(prev)))assert.fail('Duplicate lower-division name: '+p.id+', '+prev);
  m.set(key,p.id);
 }
 if(!isLower)continue;
 assert(!ids.has(p.id));ids.add(p.id);
 const a=getPalette(p),b=getPalette({...p,id:'PACK-'+p.id});
 assert(a.skin?.every(Number.isFinite),p.id);assert(a.hair?.every(Number.isFinite),p.id);
 assert(Number.isFinite(a.cut),p.id);assert.deepEqual({...a,id:b.id},b);
}
const cards=FIFOSPlayerPacks.catalog([],world).filter(p=>/^PACK-GER[34]-/.test(p.id));
assert.equal(ids.size,864);assert.equal(new Set(cards.map(p=>p.id.slice(5,11))).size,32);
console.log('PASS: 864 new portrait palettes + pack aliases, unique names, all 32 clubs represented in the existing pack pool.');
