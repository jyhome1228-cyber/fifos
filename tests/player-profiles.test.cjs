"use strict";
const assert=require("node:assert/strict");
require("../data/player-profiles.js");
const P=globalThis.FORZAPlayerProfiles;
const leagues=["england-division-1","england-division-2","england-division-3","england-division-4","germany-division-1","germany-division-2","france-division-1","france-division-2","italy-division-1","italy-division-2","spain-division-1","spain-division-2"];
let count=0;
for(const file of leagues){
 const raw=require("../data/"+file+".json"),expanded=P.enrichLeague(raw);
 for(let i=0;i<raw.teams.length;i++)for(let j=0;j<raw.teams[i].players.length;j++){
  const src=raw.teams[i].players[j],p=expanded.teams[i].players[j];count++;
  assert.equal(p.overall,src.overall);assert.equal(p.id,src.id);
  assert.ok(p.heightCm>=150&&p.heightCm<=220,p.id);assert.ok(p.weightKg>=45&&p.weightKg<=125,p.id);
  assert.ok(p.nationality,p.id);if(src.nationality)assert.equal(p.nationality,src.nationality);
  for(const [k,v] of Object.entries(src.stats))assert.equal(p.stats[k],v);
  for(const k of ["stamina","leadership"])assert.ok(Number.isInteger(p.stats[k])&&p.stats[k]>=1&&p.stats[k]<=99,p.id);
  assert.deepEqual(P.enrich(src,raw.league.id),p);assert.deepEqual(P.enrich(p,raw.league.id),p);
 }
}
const fixed={id:"ENG1-Z-01",position:"GK",heightCm:191,weightKg:85,nationality:"Ghana",overall:80,stats:{diving:81,stamina:77,leadership:88}};
assert.deepEqual(P.enrich(fixed,"ENG1"),fixed);
assert.equal(P.nationalityLabel("Ghana"),"가나");
console.log("Player profiles: "+count+" fictional players verified");
