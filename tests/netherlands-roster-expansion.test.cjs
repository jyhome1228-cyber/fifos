"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto");
require("../data/player-profiles.js");
for(const x of ["engine","lineup","fitness","discipline","growth","enhancement","player-packs","roster","mindset","club-desk","career-journey","competitions"])require("../game/"+x+".js");
const C=FIFOSCore,R=FIFOSRoster,P=FIFOSPlayerPacks,J=FIFOSJourney;
const raw=C.FILES.map(f=>require("../data/"+f+".json")),world=C.world(raw.map(FORZAPlayerProfiles.enrichLeague));
const dutch=world.find(l=>l.id==="NED1"),en=world.find(l=>l.id==="ENG3"),club=en.teams[0];
const expanded=dutch.teams.filter(t=>t.players.some(p=>p.rosterExpansion));
assert(expanded.some(t=>t.id==="NED1-A"));assert(expanded.some(t=>t.id==="NED1-B"));assert(expanded.some(t=>t.id==="NED1-C"));assert(expanded.some(t=>t.id==="NED1-D"));assert(expanded.some(t=>t.id==="NED1-E"));assert(expanded.some(t=>t.id==="NED1-F"));assert(expanded.some(t=>t.id==="NED1-G"));assert(expanded.some(t=>t.id==="NED1-H"));assert(expanded.some(t=>t.id==="NED1-I"));assert(expanded.some(t=>t.id==="NED1-J"));assert(expanded.some(t=>t.id==="NED1-K"));assert(expanded.some(t=>t.id==="NED1-L"));assert(expanded.some(t=>t.id==="NED1-M"));assert(expanded.some(t=>t.id==="NED1-N"));assert(expanded.some(t=>t.id==="NED1-O"));assert(expanded.some(t=>t.id==="NED1-P"));
assert.equal(expanded.length,16);assert.equal(dutch.teams.reduce((n,t)=>n+t.players.length,0),432);assert.equal(require("../data/netherlands-division-1.json").league.playersPerTeam,27);
assert.equal(dutch.teams.length,16);assert.equal(dutch.teams.flatMap(t=>t.players).filter(p=>p.rosterExpansion===true).length,144);
assert.equal(world.flatMap(l=>l.teams.flatMap(t=>t.players)).length,9126);
assert(!C.CAREER_LEAGUE_IDS.includes("NED1"));assert(!C.CAREER_LEAGUE_IDS.includes("ESP1"));assert(!C.CAREER_LEAGUE_IDS.includes("ESP2"));
const leagueResults=Object.fromEntries(world.filter(l=>l.id.endsWith("1")).map(l=>{const ids=l.teams.map(t=>t.id);return [l.id,C.schedule(ids).map(f=>({...f,homeGoals:ids.indexOf(f.home)<ids.indexOf(f.away)?1:0,awayGoals:ids.indexOf(f.home)>ids.indexOf(f.away)?1:0}))];}));
const qualification=FIFOSCompetitions.qualifyEurope(world,leagueResults);
for(const id of ["CEC","CONF"]){assert.equal(qualification[id].filter(e=>e.country==="NED").length,4);assert.equal(qualification[id].length,24);const draw=FIFOSCompetitions.europeanDraw(id,qualification[id],"2026/27");assert.equal(draw.groups.length,4);assert(draw.groups.every(g=>g.teamIds.length===6));}
console.log("PASS Netherlands full roster: 16 clubs, 432 players, 144 additions, 9,126 world players, AI-only career scope and UEFA-style qualification");
require("../game/player-trait-index.js");require("../game/player-traits.js");
for(const a of expanded){
const newPlayers=a.players.filter(p=>p.rosterExpansion);
const storyRecords=require("../data/player-stories/"+a.id.toLowerCase()+".json").players;assert.equal(Object.keys(storyRecords).length,27);
for(const p of newPlayers){const r=storyRecords[p.id];assert(r);assert.equal(r.baseOverall,p.overall);assert.equal(r.baseAge,p.age);const expected=[...r.positive.map(t=>({id:t.id,level:["","bronze","silver","gold"].indexOf(t.grade)})),...r.negative.map(t=>({id:t.id,level:t.risk==="high"?3:2}))];assert.deepEqual(FIFOSPlayerTraits.entries(p.id),expected);assert.deepEqual(FIFOSPlayerTraits.entries("PACK-"+p.id),expected);}
assert.equal(a.players.length,27);assert.equal(newPlayers.length,9);assert.equal(a.players.filter(p=>p.position==="GK").length,3);
assert.equal(new Set(a.players.map(p=>p.shirtNumber)).size,27);assert.equal(new Set(a.players.map(p=>p.id)).size,27);
assert.equal(a.startingXI.length,11);assert.equal(a.bench.length,7);assert(a.startingXI.concat(a.bench).every(id=>!newPlayers.some(p=>p.id===id)));
assert.equal(C.isCareerCountry("NED"),false);assert(dutch.ready);
assert.equal(C.schedule(dutch.teams.map(t=>t.id)).length,240);
assert.equal(FIFOSCompetitions.domesticCups(world,"2026/27").find(c=>c.code==="NED").draw.entrants,16);
const atlas=newPlayers[0].portrait.path,b=fs.readFileSync(require("node:path").join(__dirname,"..",atlas)),hash=crypto.createHash("sha256").update(b).digest("hex");
assert.equal(b.toString("ascii",8,12),"WEBP");assert.equal(b.readUIntLE(24,3)+1,1254);assert.equal(b.readUIntLE(27,3)+1,1254);assert(b[20]&0x10);
assert.equal(require("../data/portrait-manifest.json").files.find(x=>x.path===atlas).sha256,hash);
const norm=x=>x.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const all=world.flatMap(l=>l.teams.flatMap(t=>t.players)).concat(require("../data/special-players.json").players);
newPlayers.forEach((p,i)=>{
 assert.equal(p.id,a.id+"-"+(i+19));assert.equal(p.age,FORZAPlayerProfiles.ageAt(p.birthDate));assert(!p.legacySourceId);
 assert.equal(p.portrait.path,atlas);assert.equal(p.portrait.assetVersion,hash.slice(0,12));
 assert.deepEqual(p.portrait.crop,{x:i%3*418,y:Math.floor(i/3)*418,width:418,height:418});
 for(const key of ["name","nameKo"])assert.equal(all.filter(q=>norm(q[key])===norm(p[key])).length,1,p.id+" duplicate "+key);
});
global.window=global;require("../portrait-boundaries.js");require("../player-cards.js");
for(const p of newPlayers){const style=FIFOSPlayerCards.portraitCss(p.portrait,p.id,new URL("https://example.test/"));assert(style.includes("clip-path:polygon"));assert(style.includes(hash.slice(0,12)));}
const c={...C.createCareer("네덜란드보강 검수",en,club.id,"ned-reserve-qa"),seasonCarry:{ep:100000}};
assert(a.players.every(p=>!R.quote(c,a,p).unavailable));assert(R.quote(c,{...a,players:a.players.slice(0,18)},a.players[1]).unavailable);
const old=a.players.slice(0,18),snapshot={players:old,startingXI:a.startingXI,formation:a.formation};
assert.equal(J.snapshot({...c,journey:{clubs:{[a.id]:snapshot}}},a).players.length,27);
const modern={...snapshot,players:a.players.filter(p=>p.id!==newPlayers[0].id),rosterExpansionIds:newPlayers.map(p=>p.id)};
assert.equal(J.snapshot({...c,journey:{clubs:{[a.id]:modern}}},a).players.length,26);
const purchase=(save,p)=>{const source=R.withTeam(save,a),q=R.quote(save,source,p),terms=R.negotiation(save,club,source,p,en.teams,3);assert(!q.unavailable);let n=R.bid(save,en,a.id,p.id,"offer",world,{fee:Math.max(q.price,terms.minimum),years:3});return R.bid(n,en,a.id,p.id,"sign",world,{years:3,wage:terms.wage});};
let signed=purchase(c,newPlayers[0]);assert.equal(R.withTeam(signed,a).players.length,26);
assert(R.quote(signed,R.withTeam(signed,a),a.players[0]).unavailable);
for(const p of newPlayers.slice(1))signed=purchase(signed,p);
const reload=JSON.parse(C.decode(C.encode([signed])))[0],seller=R.withTeam(reload,a),buyer=R.withTeam(reload,club);
assert.equal(seller.players.length,18);assert.equal(seller.players.filter(p=>p.position==="GK").length,2);
assert.equal(buyer.players.length,club.players.length+9);
assert(seller.players.every(p=>R.quote(reload,seller,p).unavailable));assert(newPlayers.every(p=>buyer.players.some(q=>q.id===p.id)));
const filtered=world.map(l=>l.id==="NED1"?{...l,teams:l.teams.map(t=>({...t,players:t.players.filter(p=>p.rosterExpansion===true&&!p.legacySourceId)}))}:l);
const cards=P.catalog([],filtered).filter(p=>p.id.startsWith("PACK-"+a.id+"-"));
assert(cards.length>0);assert(cards.every(p=>newPlayers.some(q=>"PACK-"+q.id===p.id)));
assert(fs.readFileSync(require("node:path").join(__dirname,"../game/game.js"),"utf8").includes('p.rosterExpansion===true&&!p.legacySourceId'));
console.log("PASS "+a.id+": 27 players, 3 GK, nine distinct atlas tiles, old/new save migration, nine actual cross-league purchases, 18/2 protection, "+cards.length+" normal pack candidates, AI cup unchanged");
}
