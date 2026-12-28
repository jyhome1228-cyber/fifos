import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import '../game/engine.js';
import '../game/competitions.js';
import '../data/player-profiles.js';
import {build} from '../staging/preview-france.mjs';
import {teams} from '../staging/france-division-4.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const {league,teams:clubs}=build(4),players=clubs.flatMap(t=>t.players);
assert.equal(FIFOSCompetitions.leagueRules('FRA2').relegation,0);
const upper=[1,2].flatMap(i=>JSON.parse(read('data/france-division-'+i+'.json')).teams);
const all=[...upper,...build(3).teams,...clubs];
assert.equal(league.enabled,false);
assert(!FIFOSCore.FILES.includes('france-division-4'));
assert.equal(new Set(all.map(t=>t.shortName)).size,all.length);
for(const k of ['id','name','nameKo'])assert.equal(new Set(players.map(p=>p[k])).size,432);
for(const k of ['id','name','nameKo']){const upperNames=new Set(all.filter(t=>!t.id.startsWith('FRA4')).flatMap(t=>t.players.map(p=>p[k])));assert(players.every(p=>!upperNames.has(p[k])),k+' collision with FRA1–3');}
const sheets=new Set();
for(const [i,c] of clubs.entries()){
 const t=teams[i];
 assert.equal(t.id,c.id);
 assert.equal(t.shortName,c.shortName);
 assert.equal(c.players.length,27);
 assert.equal(new Set(c.players.map(p=>p.shirtNumber)).size,27);
 assert.equal(new Set(c.startingXI).size,11);
 assert(c.startingXI.every(id=>c.players.some(p=>p.id===id)));
 for(const f of [c.crest.primaryPath,c.crest.reversePath])assert.match(read(f).toString(),/<svg/);
 for(const s of c.portraitSheets){
  const b=read(s.path);
  assert.equal(b.length,s.bytes);
  assert.equal(createHash('sha256').update(b).digest('hex'),s.sha256);
  sheets.add(s.sha256);
 }
 c.players.forEach((p,j)=>{
  const slot=t.slots[j],v=p.portrait,s=c.portraitSheets[slot.sheet-1];
  assert.equal(p.id,slot.id);
  assert.equal(p.position,slot.position);
  assert.equal(p.age,FORZAPlayerProfiles.ageAt(p.birthDate,league.ageReferenceDate));
  assert.equal(p.overall,Math.round(Object.values(p.stats).reduce((sum,x,k)=>sum+x*league.overallWeights[p.position][k],0)));
  assert.equal(v.path,s.path);
  assert.equal(v.assetVersion,s.sha256.slice(0,12));
  assert.deepEqual(v.crop,{x:slot.column*418,y:slot.row*418,width:418,height:418});
 });
}
assert.equal(sheets.size,48);

console.log('FRA4: 16 clubs, 432 unique players, 48 sheets, 32 crests, all metadata valid; live registration disabled');
