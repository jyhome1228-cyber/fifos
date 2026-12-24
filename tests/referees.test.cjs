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

// All 18 fictional officials have independent, bounded traits.
for(const p of R.profiles){for(const k of ["strictness","warning","foul"])assert.ok(Number.isInteger(p.traits[k])&&p.traits[k]>=0&&p.traits[k]<=100);}
assert.equal(new Set(R.profiles.map(p=>JSON.stringify(p.traits))).size,18);
const fixtureFor=(chief,assistants=["AR-01","AR-02"])=>({...legacyFixture,referees:{version:1,chief,assistants}});
const lenient=R.policy(career,fixtureFor("RF-08")),strict=R.policy(career,fixtureFor("RF-02"));
assert.ok(strict.strictness>lenient.strictness&&strict.warning>lenient.warning&&strict.foul>lenient.foul);
assert.notDeepEqual(R.policy(career,fixtureFor("RF-01",["AR-04","AR-09"])),R.policy(career,fixtureFor("RF-01",["AR-03","AR-07"])));
const D=globalThis.FIFOSDiscipline,F=globalThis.FIFOSFitness,T=globalThis.FIFOSTactics,A=globalThis.FIFOSAI;
const detail=T.normalize(),model=F.model(club,{},detail,"balanced");
const aggregate=policy=>{
 const out={fouls:0,yellow:0,red:0};
 for(let i=0;i<240;i++){
  const events=D.incidents(club,model,detail,"balanced","paired-ref-"+i,"home",0,[],policy),c=D.counts(events,"home");
  for(const k of Object.keys(out))out[k]+=c[k];
  assert.ok(c.yellow>=c.red||events.some(e=>e.reason==="direct"));
  assert.ok(c.fouls>=events.filter(e=>e.type==="yellow"||e.type==="red").length);
  assert.ok(events.filter(e=>e.type==="red"||e.type==="injury").length<=D.MAX_REMOVALS);
  const excluded=new Set();for(const e of events){assert.ok(!excluded.has(e.playerId));if(e.type==="red"||e.type==="injury")excluded.add(e.playerId);}
 }
 return out;
};
const loose=aggregate(lenient),tight=aggregate(strict);
assert.ok(tight.fouls>loose.fouls*1.35,JSON.stringify({loose,tight}));assert.ok(tight.yellow>loose.yellow*1.5,JSON.stringify({loose,tight}));
const lowWarning=aggregate({strictness:50,warning:15,foul:50}),highWarning=aggregate({strictness:50,warning:90,foul:50});
assert.ok(highWarning.yellow>lowWarning.yellow*1.4);
const home=league.teams.find(t=>t.id===legacyFixture.home),away=league.teams.find(t=>t.id===legacyFixture.away),plan=globalThis.FIFOSDiscipline.plan(club,null,{},{});
let totals={looseFouls:0,tightFouls:0,looseYellow:0,tightYellow:0,changedShots:0};
for(let i=0;i<16;i++){
 const c={...career,id:"paired-match-"+i};
 const lo=A.run(home,away,c,fixtureFor("RF-08"),plan,"balanced",detail).result.report,hi=A.run(home,away,c,fixtureFor("RF-02"),plan,"balanced",detail).result.report;
 assert.deepEqual(lo.officiating,lenient);assert.deepEqual(hi.officiating,strict);
 for(const r of [lo,hi])for(const side of ["home","away"])assert.deepEqual({fouls:r[side].fouls,yellow:r[side].yellow,red:r[side].red},D.counts(r.incidents,side));
 totals.looseFouls+=lo.home.fouls+lo.away.fouls;totals.tightFouls+=hi.home.fouls+hi.away.fouls;
 totals.looseYellow+=lo.home.yellow+lo.away.yellow;totals.tightYellow+=hi.home.yellow+hi.away.yellow;
 if(lo.home.shots!==hi.home.shots||lo.away.shots!==hi.away.shots)totals.changedShots++;
}
assert.ok(totals.tightFouls>totals.looseFouls&&totals.tightYellow>totals.looseYellow&&totals.changedShots>0,JSON.stringify(totals));
// Same assigned officials and past stats survive a tactical edit at minute 30.
const edited=L.create(career,league);edited.minute=30;edited.paused=true;
const before=L.snapshot(edited.fixture,30),officiating=edited.fixture.report.officiating;
L.setTactics(edited,"attacking",T.normalize({...edited.detail,pressing:"high"}));
assert.deepEqual(L.snapshot(edited.fixture,30),before);assert.deepEqual(edited.fixture.report.officiating,officiating);
L.finish(edited);const full=L.snapshot(edited.fixture,90);assert.equal(full.home.fouls,edited.fixture.report.home.fouls);assert.equal(full.away.yellow,edited.fixture.report.away.yellow);
const compact=L.forStorage(edited);for(const f of compact.fixtures.filter(f=>f.round===1&&f.home!==career.clubId&&f.away!==career.clubId)){assert.ok(Number.isInteger(f.report.home.fouls));assert.ok(!f.report.incidents.some(e=>e.type==="foul"));}
console.log("PASS: traits, assistant advice, paired simulations, foul/card statistics, tactics prefix and compact storage",{loose,tight,totals});
