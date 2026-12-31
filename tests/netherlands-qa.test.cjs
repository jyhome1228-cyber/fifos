"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto");
require("../data/player-profiles.js");
for(const x of ["engine","lineup","fitness","discipline","growth","enhancement","player-packs","roster","competitions","world-season"])require("../game/"+x+".js");
const C=FIFOSCore,P=FIFOSPlayerPacks,R=FIFOSRoster,W=FIFOSWorldSeason,SC=require("../game/star-challenger-roster.js");
const d=require("../data/netherlands-division-1.json"),players=d.teams.flatMap(t=>t.players),manifest=require("../data/portrait-manifest.json").files;
assert.equal(players.length,432);for(const k of ["id","name","nameKo"])assert.equal(new Set(players.map(p=>p[k])).size,432);
const fresh=players.filter(p=>p.portraitQA==="nedqa17");assert.equal(fresh.length,45);
for(const t of d.teams){const records=require("../data/player-stories/"+t.id.toLowerCase()+".json").players;assert.equal(t.players.length,27);assert.equal(t.players.filter(p=>p.position==="GK").length,3);for(const p of t.players){assert.equal(FORZAPlayerProfiles.ageAt(p.birthDate,d.league.ageReferenceDate),p.age,p.id);assert.equal(records[p.id].baseAge,p.age,p.id);assert(!/[가-힣]/.test(p.nationality));assert(p.portrait.crop.x+p.portrait.crop.width<=1254);assert(p.portrait.crop.y+p.portrait.crop.height<=1254);}}
global.window=global;require("../portrait-boundaries.js");require("../player-cards.js");
for(const path of new Set(fresh.map(p=>p.portrait.path))){const b=fs.readFileSync(path),sha=crypto.createHash("sha256").update(b).digest("hex");assert.equal(manifest.find(r=>r.path===path).sha256,sha);assert(b[20]&16);assert.equal(b.readUIntLE(24,3)+1,1254);assert.equal(b.readUIntLE(27,3)+1,1254);for(const p of fresh.filter(p=>p.portrait.path===path)){assert.equal(p.portrait.assetVersion,sha.slice(0,12));assert(FIFOSPlayerCards.portraitCss(p.portrait,p.id,new URL("https://example.test/")).includes("clip-path:polygon"));}}
const world=C.world(C.FILES.map(f=>FORZAPlayerProfiles.enrichLeague(require("../data/"+f+".json")))),en=world.find(l=>l.id==="ENG3"),dutch=world.find(l=>l.id==="NED1"),sc=SC.cardPool(SC.validate(require("../data/star-challenger-league.json")));
const cards=P.careerCatalog(P.validate(require("../data/special-players.json")),world,sc);
assert.equal(new Set(cards.map(p=>p.id)).size,cards.length);
const old=cards.filter(p=>p.retiredFromPacks);assert(old.length>0);assert(players.every(p=>cards.some(c=>c.id==="PACK-"+p.id)));
for(const k of [...P.PACKS,...P.EP_PACKS.filter(k=>!k.box),...P.SHOP_PACKS.filter(k=>!P.PACKS.includes(k))]){
 const odds=P.cardOdds(cards,[],k.id);assert(Math.abs(odds.reduce((n,p)=>n+p.probability,0)-100)<1e-8,k.id);assert(odds.every(o=>!old.some(p=>p.id===o.id)||o.probability===0));if(k.blue)assert(Math.abs(odds.filter(o=>sc.some(p=>p.id===o.id)).reduce((n,p)=>n+p.probability,0)-k.chance)<1e-8);
}
const team=en.teams[0],c={...C.createCareer("네덜란드 QA",en,team.id,"ned-qa-17"),welcomeBundle:1};
const archived=old.find(p=>p.collection==="base70"),record={playerId:archived.id,cardId:"card-1",packId:"premium",matchKey:"welcome/premium/1",cost:0,priceVersion:2,openedAt:"2026-12-25T00:00:00Z"},prior={...c,specialPacks:{version:1,spent:0,owned:[archived.id],history:[record]}};
assert.equal(P.ledger(prior,cards).history.length,1);const opened=P.open(prior,cards,"premium",()=>.42);assert(!opened.player.retiredFromPacks);assert.equal(P.ledger(opened.next,cards).history.length,2);assert.throws(()=>P.open(opened.next,cards,"premium"),/판매가 종료/);assert.equal(P.ledger(JSON.parse(C.decode(C.encode([opened.next])))[0],cards).history.length,2);
R.setCatalog(cards,dutch.teams.flatMap(t=>t.players));const p=dutch.teams[0].players[9];const updated=R.withTeam({...c,signings:[{seller:dutch.teams[0].id,player:{...p,portrait:{path:"old.webp"},face:{path:"old.webp"},overall:p.overall-1}}]},team).players.find(x=>x.id===p.id);assert.equal(updated.portrait.path,p.portrait.path);assert.equal(updated.overall,p.overall-1);
const top=world.filter(l=>l.id.endsWith("1")),fixtures=Object.fromEntries(top.map(l=>[l.id,W.fixtures(c,l,true)])),qualified=FIFOSCompetitions.qualifyEurope(world,fixtures),tables=Object.fromEntries(top.map(l=>[l.id,W.table(c,l,true)]));
const simulated={...c,season:"2027/28",round:35,seasonHistory:[{season:c.season,tables,europe:Object.fromEntries(Object.entries(qualified).map(([k,v])=>[k,v.map(e=>e.clubId)]))}]};
for(const [k,v] of Object.entries(W.europe(simulated,world))){assert.equal(v.groups.length,4);assert.equal(qualified[k].filter(e=>e.country==="NED").length,4);assert(v.champion);assert(v.groups.every(g=>g.fixtures.every(f=>Number.isInteger(f.homeGoals))));console.log(k,"Dutch",qualified[k].filter(e=>e.country==="NED").map(e=>e.clubId).join(","),"champion",v.champion);}
console.log("PASS",players.length,"Dutch players;",fresh.length,"replacement portraits;",old.length,"retroactive card IDs;",cards.length,"catalog cards; receipt replay, saved transfer and AI European cups");
