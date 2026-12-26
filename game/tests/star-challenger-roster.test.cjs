"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
require("../lineup.js");require("../engine.js");
const data=require("../../data/star-challenger-league.json"),R=require("../star-challenger-roster.js");
test("active challenger clubs, 18 original players per club, 88–98 OVR, full lineups",()=>{
 R.validate(data);const t=data.teams[0],plan=FIFOSLineup.defaultPlan(t);
 assert.equal(data.competition.enabled,true);assert.equal(data.competition.cardPackEnabled,true);
 assert.equal(t.city,"Paris");assert.equal(t.players.length,18);assert.equal(Math.min(...t.players.map(p=>p.overall)),88);assert.equal(Math.max(...t.players.map(p=>p.overall)),98);assert.equal(plan.ids.length,11);assert.equal(plan.bench.length,7);
 assert.deepEqual(new Set(plan.ids),new Set(t.startingXI));
 for(const club of data.teams){const plan=FIFOSLineup.defaultPlan(club);assert.equal(club.players.length,18);assert.equal(plan.ids.length,11);assert.equal(plan.bench.length,7);const files=[club.crest.primaryPath,club.crest.reversePath,...new Set(club.players.map(p=>p.face.path))];for(const p of files)assert(fs.existsSync(path.resolve(__dirname,"../..",p)),p);}
});
test("AI instance IDs isolated from original card IDs; active pack contains exactly 270 cards",()=>{
 const ai=R.materialize(data)[0],source=data.teams[0],known=new Set(source.players.map(p=>p.id));
 assert(ai.players.every(p=>!known.has(p.id)&&known.has(p.sourcePlayerId)&&p.aiOnly));
 assert.equal(R.cardPool(data).length,270);assert.equal(FIFOSLineup.defaultPlan(ai).ids.length,11);
 const bad=JSON.parse(JSON.stringify(data));bad.teams.pop();bad.competition.teamCountPrepared=bad.teams.length;bad.competition.playerCountPrepared=bad.teams.length*18;bad.competition.enabled=true;bad.competition.status="ACTIVE";assert.throws(()=>R.validate(bad));
});
test("16-team double round robin has 240 fixtures, 30 home/away matches for every participant",()=>{
 const ids=["USER",...Array.from({length:15},(_,i)=>"SC-"+String(i+1).padStart(2,"0"))],f=FIFOSCore.schedule(ids);
 assert.equal(f.length,240);assert.equal(new Set(f.map(x=>x.round)).size,30);
 for(const id of ids){assert.equal(f.filter(x=>x.home===id).length,15);assert.equal(f.filter(x=>x.away===id).length,15);}
});

test("all 15 clubs and 270 cards are prepared; activation and staged fallback are validated",()=>{
 assert.equal(data.teams.length,15);assert.equal(data.competition.playerCountPrepared,270);
 const players=data.teams.flatMap(t=>t.players);
 assert.equal(new Set(players.map(p=>p.id)).size,270);assert.equal(new Set(players.map(p=>p.name)).size,270);
 const active=JSON.parse(JSON.stringify(data));active.competition.enabled=true;active.competition.status="ACTIVE";active.competition.cardPackEnabled=true;
 R.validate(active);assert.equal(R.materialize(active).length,15);const cards=R.cardPool(active);assert.equal(cards.length,270);assert.equal(new Set(cards.map(p=>p.id)).size,270);
 const aiIds=new Set(R.materialize(active).flatMap(t=>t.players.map(p=>p.id)));assert(cards.every(p=>!aiIds.has(p.id)));
 const staged=JSON.parse(JSON.stringify(data));staged.competition.enabled=false;staged.competition.cardPackEnabled=false;staged.competition.status="STAGED";assert.deepEqual(R.cardPool(staged),[]);
});
