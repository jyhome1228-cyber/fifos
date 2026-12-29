import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {league,teams} from '../staging/italy-division-4.mjs';
import '../game/engine.js';
import '../data/player-profiles.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const c=JSON.parse(read(teams[0].rosterPath)),plan=teams[0];
const reference=JSON.parse(read('data/italy-division-2.json')).league;
const norm=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const allFiles=readdirSync(new URL('../data/',import.meta.url)).filter(s=>s!=='italy-division-4.json').filter(s=>/division-\d+\.json$/.test(s)||/^(special-players|elevos-legends|legend-elite-portraits|red-elite-portraits|legendary-league|star-challenger-league)\.json$/.test(s));
const other=allFiles.flatMap(f=>{const d=JSON.parse(read('data/'+f));return [...(d.players||[]),...(d.teams||[]).flatMap(t=>t.players||[])];});
// Staged clubs must not reuse an active or another staged player's identity.
for(const dir of ['ita3','ita4']){
  for(const file of readdirSync(new URL('../staging/'+dir+'/',import.meta.url)).filter(x=>/^ITA[34]-[A-P]\.json$/.test(x)&&x!=='ITA4-A.json')){
    other.push(...JSON.parse(read('staging/'+dir+'/'+file)).players);
  }
}
assert.equal(league.enabled,false);
assert.equal(league.ready,false);
assert(FIFOSCore.FILES.includes('italy-division-4'));
assert.equal(c.assetStatus.active,false);
for(const k of ['id','name','nameKo','shortName','city','primaryColor','secondaryColor'])assert.equal(c[k],plan[k]);
assert.equal(c.players.length,27);
assert.equal(c.players.filter(p=>p.position==='GK').length,3);
assert.equal(c.portraitSheets.length,3);
assert.equal(c.startingXI.length,11);
assert.equal(new Set(c.startingXI).size,11);
assert(c.startingXI.every(id=>c.players.some(p=>p.id===id)));
for(const k of ['id','name','nameKo','shirtNumber'])assert.equal(new Set(c.players.map(p=>norm(p[k]))).size,27);
for(const k of ['id','name','nameKo']){
 const used=new Set(other.map(p=>norm(p[k])));
 assert(c.players.every(p=>!used.has(norm(p[k]))),'Existing player '+k+' collision');
}
for(const p of [c.crest.primaryPath,c.crest.reversePath])assert.match(read(p).toString(),/<svg[\s\S]+<\/svg>/);
assert.equal(c.kitPlan.branding,false);
const hashes=new Set();
for(const s of c.portraitSheets){
 const b=read(s.path);
 assert.equal(b.length,s.bytes);
 assert.equal(createHash('sha256').update(b).digest('hex'),s.sha256);
 hashes.add(s.sha256);
 assert.equal(b.toString('ascii',0,4),'RIFF');
 assert.equal(b.toString('ascii',8,12),'WEBP');
 assert.equal(b.toString('ascii',12,16),'VP8X');
 assert(b[20]&16,'Transparent WebP flag');
 assert.equal(b.readUIntLE(24,3)+1,1254);
 assert.equal(b.readUIntLE(27,3)+1,1254);
}
assert.equal(hashes.size,3);
for(const [i,p] of c.players.entries()){
 const slot=plan.slots[i],v=p.portrait,s=c.portraitSheets[slot.sheet-1];
 assert.equal(p.id,slot.id);assert.equal(p.position,slot.position);
 assert.equal(p.age,FORZAPlayerProfiles.ageAt(p.birthDate,reference.ageReferenceDate));
 assert.notEqual(FORZAPlayerProfiles.nationalityLabel(p.nationality),p.nationality);
 assert.equal(p.overall,Math.round(Object.values(p.stats).reduce((sum,x,k)=>sum+x*reference.overallWeights[p.position][k],0)));
 assert.equal(v.path,s.path);assert.equal(v.assetVersion,s.sha256.slice(0,12));
 assert.equal(v.sheet,slot.sheet);assert.equal(v.column,slot.column);assert.equal(v.row,slot.row);
 assert.deepEqual(v.crop,{x:slot.column*418,y:slot.row*418,width:418,height:418});
 assert(Number.isInteger(p.haircut)&&p.haircut>=0&&p.haircut<20);
 for(const rgb of [p.appearance.skinRgb,p.appearance.hairRgb])assert(rgb.length===3&&rgb.every(x=>Number.isInteger(x)&&x>=0&&x<=255));
}
console.log('PASS: ITA4-A private squad, 27 unique player profiles, weighted OVR/age, alpha WebP atlases, crop mapping, crest pair, palette, and staged source.');
