"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto"),path=require("node:path");
const root=path.join(__dirname,"..");
require("../game/engine.js");require("../game/competitions.js");require("../game/world-season.js");require("../data/stadium-assets.js");
const C=FIFOSCore,W=FIFOSWorldSeason,comp=FIFOSCompetitions,world=C.world(C.FILES.map(f=>require("../data/"+f+".json")));
assert.equal(world.length,17);assert.equal(world.flatMap(l=>l.teams).length,306);assert.equal(world.flatMap(l=>l.teams.flatMap(t=>t.players)).length,8118);
assert(world.every(l=>l.ready));
const clips=require("../data/portrait-clips-italy-lower.json").clips,manifest=new Map(require("../data/portrait-manifest.json").files.map(x=>[x.path,x]));
const teams=world.filter(l=>["ITA3","ITA4"].includes(l.id)).flatMap(l=>l.teams);
const players=teams.flatMap(t=>t.players);assert.equal(new Set(players.map(p=>p.id)).size,864);assert.equal(teams.length,32);assert.equal(Object.keys(clips).length,864);
for(const t of teams){
 const staged=require("../staging/ita"+t.id[3]+"/"+t.id+".json");assert.deepEqual(t.players,staged.players);assert.equal(t.players.length,27);assert.equal(t.portraitSheets.length,3);assert(FORZAStadiums.resolve(t));assert.equal(t.assetStatus,undefined);
 const xi=t.players.filter(p=>t.startingXI.includes(p.id)),bench=t.players.filter(p=>!t.startingXI.includes(p.id)),mean=ps=>ps.reduce((s,p)=>s+p.overall,0)/ps.length;assert.equal(t.strength.rating,Number((.8*mean(xi)+.2*mean(bench)).toFixed(1)));
 for(const m of t.portraitSheets){const b=fs.readFileSync(path.join(root,m.path));assert.equal(crypto.createHash("sha256").update(b).digest("hex"),m.sha256);assert.equal(manifest.get(m.path).sha256,m.sha256);}
 for(const p of t.players)assert.deepEqual(clips[p.id],[0,0,418,0,418,418,0,418]);
 for(const f of [t.crest.primaryPath,t.crest.reversePath])assert(fs.existsSync(path.join(root,f)));
}
const italy=world.filter(l=>l.id.startsWith("ITA"));assert.deepEqual(italy.map(l=>l.teams.length),[20,16,16,16]);
for(const l of italy.slice(2)){assert.equal(C.schedule(l.teams.map(t=>t.id)).length,240);assert.equal(comp.leagueRules(l.id).automatic,2);assert.deepEqual(comp.leagueRules(l.id).playoff,[3,4]);assert.equal(comp.leagueRules(l.id).relegation,l.id==="ITA3"?2:0);}
const cup=comp.cupDraw(italy.flatMap(l=>l.teams.map(t=>t.id)),"release");assert.equal(cup.entrants,68);assert.equal(cup.fixtures.length,4);assert.equal(cup.byes.length,60);
const c=C.createCareer("QA",italy[1],italy[1].teams[0].id,"legacy");c.worldMembership=W.membership(world.filter(l=>!["ITA3","ITA4"].includes(l.id)));delete c.italyCupTierCount;assert.equal(W.leagues(c,world).length,17);
const app=fs.readFileSync(path.join(root,"app.js"),"utf8");assert.deepEqual(JSON.parse(app.match(/const leagueFiles=(\[[^\]]+\])/)[1]),C.FILES);
for(const tier of [3,4])for(const asset of ["leagues/ITA"+tier+".svg","trophies/ITA"+tier+"-3D.webp"])assert(fs.existsSync(path.join(root,"public/assets/brand",asset)));
console.log("PASS: Italian release, 32 clubs / 864 players / 96 verified atlases, 68-team cup, migration and promotion rules.");
