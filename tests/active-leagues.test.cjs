"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const root=path.resolve(__dirname,"..");
require("../game/engine.js");require("../game/competitions.js");require("../data/player-profiles.js");require("../data/stadium-assets.js");
const {FIFOSCore:core,FIFOSCompetitions:comp,FORZAPlayerProfiles:P,FORZAStadiums:stadiums}=globalThis;
const data=core.FILES.map(f=>require("../data/"+f+".json"));
const world=core.world(data);
assert.deepEqual(Object.keys(core.COUNTRIES),["ENG","GER","FRA","ITA","NED","ESP"]);assert.equal(world.length,19);assert.ok(world.every(l=>l.ready));
const dutchAdded=world.find(l=>l.id==="NED1").teams.flatMap(t=>t.players).filter(p=>p.rosterExpansion===true).length;
assert.equal(world.flatMap(l=>l.teams).length,338);assert.equal(world.flatMap(l=>l.teams.flatMap(t=>t.players)).length,8982+dutchAdded);
// Career selection is deliberately narrower than the simulated world.
assert.deepEqual(core.CAREER_COUNTRIES,["ENG","GER","FRA","ITA"]);
const selected=world.filter(l=>core.CAREER_LEAGUE_IDS.includes(l.id)),aiOnly=world.filter(l=>!core.CAREER_LEAGUE_IDS.includes(l.id));
assert.equal(selected.length,16);assert.equal(selected.flatMap(l=>l.teams).length,284);assert.equal(selected.flatMap(l=>l.teams.flatMap(t=>t.players)).length,7668);
assert.deepEqual(aiOnly.map(l=>l.id),["NED1","ESP1","ESP2"]);assert.equal(aiOnly.flatMap(l=>l.teams).length,54);
assert.equal(aiOnly.flatMap(l=>l.teams.flatMap(t=>t.players)).length,1314+dutchAdded);
for(const l of aiOnly){assert.equal(core.isCareerCountry(l.id.slice(0,3)),false);
 // Old saves and the internal AI test engine remain valid, even though these leagues are no longer new-career choices.
 const saved=core.createCareer("기존 커리어",l,l.teams[0].id,"qa-"+l.id);
 assert(core.validSave(saved));assert.deepEqual(JSON.parse(core.decode(core.encode([saved])))[0],saved);
}
const qualificationFixtures=Object.fromEntries(world.filter(l=>l.id.endsWith("1")).map(l=>{
 const ids=l.teams.map(t=>t.id);return [l.id,core.schedule(ids).map(f=>({...f,homeGoals:ids.indexOf(f.home)<ids.indexOf(f.away)?1:0,awayGoals:ids.indexOf(f.home)>ids.indexOf(f.away)?1:0}))];
}));
const qualification=comp.qualifyEurope(world,qualificationFixtures);
for(const id of ["CEC","CONF"]){assert.equal(qualification[id].length,24);for(const code of ["ESP","NED"])assert.equal(qualification[id].filter(e=>e.country===code).length,4);}

const cups=comp.domesticCups(world,"2026/27");assert.deepEqual(cups.map(c=>[c.code,c.draw.entrants]),[["ENG",80],["GER",68],["FRA",68],["ITA",68],["NED",16],["ESP",38]]);
const app=fs.readFileSync(path.join(root,"app.js"),"utf8");assert.deepEqual(JSON.parse(app.match(/const leagueFiles=(\[[^\]]+\])/)[1]),core.FILES);
for(const [id,meta] of Object.entries(comp.EU)){const entries=Object.keys(core.COUNTRIES).flatMap(code=>(id==="CEC"?[1,2,3,4]:[5,6,7,8]).map(place=>({country:code,clubId:world.find(l=>l.id===code+"1").teams[place-1].id,place})));assert.equal(entries.length,24);const draw=comp.europeanDraw(id,entries,"2026/27");assert.equal(draw.groups.length,4);for(const g of draw.groups){assert.equal(g.teamIds.length,6);assert.equal(new Set(g.teamIds.map(id=>id.slice(0,3))).size,6);assert.equal(g.fixtures.length,15);}}
const clips={...require("../data/portrait-clips.json").clips,...require("../data/portrait-clips-italy-lower.json").clips},manifest=new Map(require("../data/portrait-manifest.json").files.map(x=>[x.path,x]));
const names=new Set(),ko=new Set(),ids=new Set(),slots=new Set(),hashes=new Set();const norm=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");const add=(set,key)=>{assert.ok(!set.has(key),key);set.add(key)};
let clubs=0,players=0,sheets=0;
for(const d of data.filter(d=>d.league.id.startsWith("ITA"))){let l=world.find(x=>x.id===d.league.id);let fixtures=core.schedule(l.teams.map(t=>t.id));assert.equal(fixtures.length,d.league.competitionPlan.fixturesPerSeason);
 for(const t of l.teams){clubs++;assert.equal(t.players.length,27);assert.equal(t.players.filter(p=>p.role==="GK").length,3);assert.equal(new Set(t.players.map(p=>p.shirtNumber)).size,27);assert.equal(t.portraitSheets.length,3);assert.ok(stadiums.resolve(t));
 for(const crest of [t.crest.primaryPath,t.crest.reversePath])assert.match(fs.readFileSync(path.join(root,crest),"utf8"),/<svg\b/);
 for(const m of t.portraitSheets){sheets++;const b=fs.readFileSync(path.join(root,m.path)),digest=crypto.createHash("sha256").update(b).digest("hex");assert.equal(digest,m.sha256);assert.equal(b.length,m.bytes);assert.equal(manifest.get(m.path).sha256,digest);assert.equal(b.toString("ascii",8,12),"WEBP");assert.ok(b[20]&0x10);assert.equal(b.readUIntLE(24,3)+1,m.width);assert.equal(b.readUIntLE(27,3)+1,m.height);add(hashes,digest)}
 for(const p of t.players){players++;add(ids,p.id);add(names,norm(p.name));add(ko,norm(p.nameKo));assert.equal(P.ageAt(p.birthDate,d.league.ageReferenceDate),p.age);assert.ok(P.nationalityLabel(p.nationality)!==p.nationality);
 const keys=d.league.attributeKeys[p.role==="GK"?"goalkeeper":"outfield"],w=d.league.overallWeights[p.position];assert.equal(Math.round(keys.reduce((sum,k,i)=>sum+p.stats[k]*w[i],0)),p.overall,p.id);
 const q=p.portrait,m=t.portraitSheets[q.sheet-1],index=(Number(p.id.split("-").at(-1))-1)%9;assert.equal(q.index,index);assert.equal(q.path,m.path);assert.deepEqual(q.crop,{x:(index%3)*m.width/3,y:Math.floor(index/3)*m.height/3,width:m.width/3,height:m.height/3});add(slots,q.path+"|"+index);assert.ok(clips[p.id]?.length>=6);assert.ok(clips[p.id].every((v,i)=>Number.isFinite(v)&&v>=0&&v<=(i%2?q.crop.height:q.crop.width)));}
 const xi=t.startingXI.map(id=>t.players.find(p=>p.id===id)),bench=t.players.filter(p=>!t.startingXI.includes(p.id)),mean=a=>a.reduce((n,p)=>n+p.overall,0)/a.length;assert.equal(t.strength.rating,Number((mean(xi)*.8+mean(bench)*.2).toFixed(1)),t.id);}
}
assert.deepEqual([clubs,players,sheets],[68,1836,204]);console.log("PASS: six simulated countries, nineteen world leagues, 338 clubs; sixteen selectable leagues, 284 selectable clubs; domestic and European cups; all 68 Italy clubs, 1836 players and 204 verified atlases.");
