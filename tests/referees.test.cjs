"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","roster"])require("../game/"+m+".js");
const R=globalThis.FIFOSReferees,C=globalThis.FIFOSCore,M=globalThis.FIFOSMatch,L=globalThis.FIFOSLive;
assert.equal(R.profiles.length,18);
assert.equal(new Set(R.profiles.map(x=>x.id)).size,18);
assert.equal(new Set(R.profiles.map(x=>x.nameKo)).size,18);
for(const role of ["chief","assistant"]){
 const ps=R.profiles.filter(p=>p.role===role);assert.equal(ps.length,9);
 assert.deepEqual(ps.map(p=>p.index),[0,1,2,3,4,5,6,7,8]);
 const b=fs.readFileSync(path.join(root,"public/assets/referees",role+".webp"));
 assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.toString("ascii",8,12),"WEBP");assert.ok(b[20]&0x10);assert.equal(b.readUIntLE(24,3)+1,1254);assert.equal(b.readUIntLE(27,3)+1,1254);
}
const league=C.world([require("../data/france-division-2.json")])[0],club=league.teams[0],career=C.createCareer("Test",league,club.id,"ref-test");
const own=career.fixtures.filter(f=>f.home===career.clubId||f.away===career.clubId);
assert.equal(own.length,34);
assert.ok(own.every(f=>R.valid(f.referees)));
assert.ok(career.fixtures.filter(f=>!own.includes(f)).every(f=>!f.referees));
assert.ok(new Set(own.map(f=>f.referees.chief)).size>=6);
for(const f of own){const crew=R.crew(career,f);assert.equal(crew.length,3);assert.equal(new Set(crew.map(p=>p.id)).size,3);assert.equal(crew[0].role,"chief");assert.ok(crew.slice(1).every(p=>p.role==="assistant"));assert.deepEqual(R.assign(career,f),R.assign(career,{...f,referees:undefined}));}
const f=own[0],{referees,...legacyFixture}=f;
assert.deepEqual(R.crew(career,legacyFixture,true),[]);assert.deepEqual(R.assign(career,legacyFixture),referees);
assert.deepEqual(R.assign(career,{...legacyFixture,referees:{version:1,chief:"AR-01",assistants:["AR-02","AR-02"]}}),referees);
const legacy={...career,fixtures:career.fixtures.map(({referees,...f})=>f)};
const quick=M.advanceRound(legacy,league),q=quick.fixtures.find(g=>g.round===1&&(g.home===club.id||g.away===club.id));
assert.deepEqual(q.referees,referees);
const live=L.create(legacy,league);assert.deepEqual(live.fixture.referees,referees);
L.finish(live);const saved=L.forStorage(live);assert.deepEqual(saved.fixtures.find(g=>g.round===1&&(g.home===club.id||g.away===club.id)).referees,referees);
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};C.write(mem,legacy);C.update(mem,legacy,saved);assert.deepEqual(C.read(mem)[0].fixtures.find(g=>g.round===1&&(g.home===club.id||g.away===club.id)).referees,referees);
console.log("PASS: 18 original officials and two alpha WebP atlases; three distinct roles, deterministic assignment, legacy saves, live and quick results, persistence.");
