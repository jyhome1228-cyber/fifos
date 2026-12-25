"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
for(const n of ["engine","competitions","referees","fitness","discipline","lineup","tactics","ratings","season-stats","mindset","office","growth","player-packs","enhancement","roster","club-desk","finance","press","spatial-engine","match","ai","live","world-season"])require(path.join(root,"game",n+".js"));
const L=FIFOSLineup,C=FIFOSCore,Live=FIFOSLive;
const formations=Object.keys(L.F);
assert.equal(formations.length,18);
for(const group of [["LW","RW","LM","RM"],["LB","RB","LWB","RWB"]])for(const from of group)for(const to of group){
 const p={position:from,overall:91,stats:{pace:92,passing:85}};
 const fit=L.fit(p,to);assert(fit>=.995);assert.equal(Math.round(91*fit),91);
 if(from!==to)assert.equal(L.fitLabel(fit),"측면 호환");
}
assert.equal(L.fit({position:"GK"},"LW"),0);
assert.equal(L.fit({position:"RW"},"GK"),0);
assert(L.fit({position:"ST"},"CB")<.9);
const raw=C.world(C.FILES.map(n=>JSON.parse(fs.readFileSync(path.join(root,"data",n+".json"))))).find(l=>l.ready);
const team=raw.teams[0],opponent=raw.teams[1],league={...raw,teams:[team,opponent],teamCount:2};
const base=C.createCareer("formation QA",league,team.id,"formations-qa");
const fixture=base.fixtures.find(f=>f.round===1);
for(const formation of formations){
 const slots=L.slots(formation);
 assert.equal(slots.length,11);assert.equal(slots[0].position,"GK");assert.equal(new Set(slots.map(s=>s.id)).size,11);
 const geometry=slots.map(s=>L.pitchSlot(formation,s));assert(geometry.every(g=>g.depth>=0&&g.depth<=105&&g.lane>=0&&g.lane<=68));
 assert.equal(new Set(geometry.map(g=>g.depth+","+g.lane)).size,11);
 const plan=L.auto(team,formation);L.validate(team,plan);
 const active=L.apply(team,plan);assert.deepEqual(active.startingXI,plan.ids);
 assert.deepEqual(plan.ids.map(id=>active.players.find(p=>p.id===id).position),slots.map(s=>s.position));
 const selected=L.auto(team,formation,L.defaultPlan(team),true);assert.deepEqual([...selected.ids].sort(),[...L.defaultPlan(team).ids].sort());
 const c={...base,round:1,fixtures:[fixture],lineup:plan};
 const session=Live.create(c,league,"balanced"),side=session.ownHome?"home":"away",report=session.fixture.report;
 assert.equal(report[side+"Formation"],formation);
 assert.deepEqual(report[side+"XI"].map(p=>p.position),slots.map(s=>s.position));
 assert(session.frames.length>=90);
 const samples=session.frames.flat();
 assert(samples.every(s=>Number.isFinite(s.ball.x)&&Number.isFinite(s.ball.y)&&s.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
 assert.equal(samples[0].players.filter(p=>p.side===side).length,11);
 Live.finish(session);Live.snapshot(session.fixture,90);
 console.log("PASS",formation,session.fixture.homeGoals+":"+session.fixture.awayGoals);
}
const initial=L.auto(team,"4-4-2"),slots=L.slots("4-4-2"),left=slots.findIndex(p=>p.position==="LM"),right=slots.findIndex(p=>p.position==="RM");
const swapped=L.assign(team,initial,left,initial.ids[right]);assert.equal(swapped.ids[right],initial.ids[left]);assert.equal(swapped.ids[left],initial.ids[right]);
console.log("PASS all 18 full live engine matches, mirrored flanks, roster retention, exact slot positions and valid frames");
