"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
require("../data/player-profiles.js");
const P=globalThis.FORZAPlayerProfiles;
const leagues=["england-division-1","england-division-2","england-division-3","england-division-4","germany-division-1","germany-division-2","france-division-1","france-division-2","italy-division-1","italy-division-2","spain-division-1","spain-division-2"];
const ids=new Set(),cells=new Set(),assets=new Set(),missing=[],allCountries=new Set();
let count=0,curated=0;
for(const file of leagues){
 const raw=require("../data/"+file+".json"),expanded=P.enrichLeague(raw);
 for(let i=0;i<raw.teams.length;i++)for(let j=0;j<raw.teams[i].players.length;j++){
  const team=raw.teams[i],src=team.players[j],p=expanded.teams[i].players[j],q=p.portrait;count++;
  assert.ok(!ids.has(p.id),"Duplicate player ID: "+p.id);ids.add(p.id);
  assert.ok(p.id.startsWith(team.id+"-"),"Player club mismatch: "+p.id);
  assert.equal(p.overall,src.overall);assert.equal(p.id,src.id);assert.equal(p.name,src.name);assert.equal(p.position,src.position);assert.deepEqual(p.secondaryPositions,src.secondaryPositions);assert.deepEqual(q,src.portrait);
  assert.ok(p.heightCm>=150&&p.heightCm<=220,p.id);assert.ok(p.weightKg>=45&&p.weightKg<=125,p.id);
  if(!src.nationality){curated++;if(!P.nationalityChoices[p.id])missing.push(p.id);}else assert.equal(p.nationality,src.nationality);
  assert.ok(p.nationality,p.id);allCountries.add(p.nationality);assert.notEqual(P.nationalityLabel(p.nationality),p.nationality,"Missing Korean country label: "+p.nationality);
  assert.ok(Number.isInteger(p.age)&&p.age>=17&&p.age<=45,p.id);
  assert.equal(P.ageAt(p.birthDate,raw.league.ageReferenceDate),p.age,p.id);
  if(src.id!=="ENG1-N-18"&&!src.birthDate)assert.equal(p.age,src.age,p.id);
  assert.ok(["R","L","B"].includes(p.preferredFoot),p.id);
  if(raw.league.id==="ENG4"){
   // Fourth division profiles are authored and complete, including the legacy A-C squads.
   for(const field of ["heightCm","weightKg","preferredFoot","birthDate","nationality"])assert.ok(src[field]!==undefined&&src[field]!==null&&src[field]!=="",p.id+" missing "+field);
   assert.ok(src.weightKg/(src.heightCm/100)**2>=17&&src.weightKg/(src.heightCm/100)**2<=35,p.id+" invalid fictional body proportions");
   for(const field of ["stamina","leadership"])assert.ok(Number.isInteger(src.stats[field]),p.id+" missing "+field);
  }
  for(const [k,v] of Object.entries(src.stats))assert.equal(p.stats[k],v);
  for(const k of ["stamina","leadership"])assert.ok(Number.isInteger(p.stats[k])&&p.stats[k]>=1&&p.stats[k]<=99,p.id);
  assert.deepEqual(P.enrich(src,raw.league.id,raw.league.ageReferenceDate),p);assert.deepEqual(P.enrich(p,raw.league.id,raw.league.ageReferenceDate),p);
  // Portrait links must remain unique by source atlas and slot, and match their immutable ID.
  assert.ok(q&&typeof q.path==="string"&&/^public\/assets\/players\/[a-z0-9_./-]+$/i.test(q.path)&&!q.path.includes(".."),p.id);
  const n=Number(p.id.split("-").at(-1))-1,cell=q.path+"|"+q.index,c=q.crop;
  assert.ok(!cells.has(cell),"Duplicate portrait slot: "+p.id);cells.add(cell);assets.add(q.path);
  assert.equal(q.sheet,Math.floor(n/9)+1,p.id);assert.equal(q.index,n%9,p.id);assert.equal(q.column,q.index%3,p.id);assert.equal(q.row,Math.floor(q.index/3),p.id);
  assert.ok(c&&[q.sheetWidth,q.sheetHeight,c.x,c.y,c.width,c.height].every(Number.isFinite)&&c.x>=0&&c.y>=0&&c.width>0&&c.height>0&&c.x+c.width<=q.sheetWidth&&c.y+c.height<=q.sheetHeight,p.id);
 }
}
// Full checkout checks actual image files (the historical manifest is not complete).
const root=path.resolve(__dirname,"..");
for(const asset of assets)assert.ok(fs.existsSync(path.join(root,asset)),"Missing portrait asset: "+asset);
assert.deepEqual(missing,[],"New fictional players need an explicit nationality before publishing");
assert.ok(count>0);assert.equal(Object.keys(P.nationalityChoices).length,873);
const hanzo=P.enrich(require("../data/france-division-1.json").teams.flatMap(t=>t.players).find(p=>p.id==="FRA1-B-09"),"FRA1");
const moreau=P.enrich(require("../data/england-division-1.json").teams.flatMap(t=>t.players).find(p=>p.id==="ENG1-N-18"),"ENG1");
assert.equal(hanzo.nationality,"Japan");assert.equal(hanzo.name,"Haruto Hanzo");assert.equal(hanzo.nameKo,"한조 하루토");assert.equal(hanzo.age,23);assert.equal(moreau.nationality,"France");assert.equal(moreau.age,34);
assert.equal(P.nationalityLabel(moreau.nationality),"프랑스");assert.equal(P.facts(moreau).length,8);
assert.equal(P.ageAt("2003-03-19","2026-03-18"),22);assert.equal(P.ageAt("2003-03-19","2026-03-19"),23);
assert.equal(P.ageAt("2026-02-30","2026-12-23"),null);assert.equal(P.ageAt("2003-01-01","2002-12-31"),null);
assert.equal(P.profileDate({season:"2027/28"},{}),"2027-12-23");assert.equal(P.profileDate({season:"2026/27",gameDate:"2026-05-01"},{}),"2026-05-01");
assert.equal(P.profileAge(hanzo,"2027-03-19"),24);
const fixed={id:"ENG1-Z-01",position:"GK",heightCm:191,weightKg:85,nationality:"Ghana",age:25,birthDate:"2001-05-01",preferredFoot:"L",overall:80,stats:{diving:81,stamina:77,leadership:88}};
assert.deepEqual(P.enrich(fixed,"ENG1"),fixed);
assert.equal(P.enrich({...fixed,nationality:""},"ENG1").nationality,"");
assert.equal(P.nationalityLabel("Ghana"),"가나");assert.equal(P.nationalityLabel(""),"미등록");
console.log("PASS: "+count+" fictional players, "+curated+" legacy nationality completions, "+assets.size+" atlas files, "+allCountries.size+" nationalities; identity, age, positions, profile and portrait mapping validated");
