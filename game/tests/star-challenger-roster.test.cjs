"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
require("../lineup.js");require("../engine.js");
const data=require("../../data/star-challenger-league.json"),R=require("../star-challenger-roster.js");
test("prepared challenger clubs: staged, 18 original players per club, 88–98 OVR, full lineups",()=>{
 R.validate(data);const t=data.teams[0],plan=FIFOSLineup.defaultPlan(t);
 assert.equal(data.competition.enabled,false);assert.equal(data.competition.cardPackEnabled,false);
 assert.equal(t.city,"Paris");assert.equal(t.players.length,18);assert.equal(Math.min(...t.players.map(p=>p.overall)),88);assert.equal(Math.max(...t.players.map(p=>p.overall)),98);assert.equal(plan.ids.length,11);assert.equal(plan.bench.length,7);
 assert.deepEqual(new Set(plan.ids),new Set(t.startingXI));
 for(const club of data.teams){const plan=FIFOSLineup.defaultPlan(club);assert.equal(club.players.length,18);assert.equal(plan.ids.length,11);assert.equal(plan.bench.length,7);const files=[club.crest.primaryPath,club.crest.reversePath,...new Set(club.players.map(p=>p.face.path))];for(const p of files)assert(fs.existsSync(path.resolve(__dirname,"../..",p)),p);}
});
test("AI instance IDs isolated from original card IDs; staged pack remains empty",()=>{
 const ai=R.materialize(data)[0],source=data.teams[0],known=new Set(source.players.map(p=>p.id));
 assert(ai.players.every(p=>!known.has(p.id)&&known.has(p.sourcePlayerId)&&p.aiOnly));
 assert.deepEqual(R.cardPool(data),[]);assert.equal(FIFOSLineup.defaultPlan(ai).ids.length,11);
 const bad=JSON.parse(JSON.stringify(data));bad.competition.enabled=true;bad.competition.status="ACTIVE";assert.throws(()=>R.validate(bad));
});
test("16-team double round robin has 240 fixtures, 30 home/away matches for every participant",()=>{
 const ids=["USER",...Array.from({length:15},(_,i)=>"SC-"+String(i+1).padStart(2,"0"))],f=FIFOSCore.schedule(ids);
 assert.equal(f.length,240);assert.equal(new Set(f.map(x=>x.round)).size,30);
 for(const id of ids){assert.equal(f.filter(x=>x.home===id).length,15);assert.equal(f.filter(x=>x.away===id).length,15);}
});
