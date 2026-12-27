"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto"),path=require("node:path");
const root=path.resolve(__dirname,"..");
for(const n of ["engine","competitions","referees","fitness","discipline","lineup","tactics","ratings","season-stats","mindset","office","growth","player-packs","enhancement","roster","club-desk","finance","press","spatial-engine","match","ai","live","world-season"])require("../game/"+n+".js");
require("../data/player-profiles.js");require("../data/stadium-assets.js");
const C=FIFOSCore,W=FIFOSWorldSeason,K=FIFOSCompetitions;
const raw=C.FILES.map(n=>require("../data/"+n+".json")),spain=[1,2].map(n=>require("../data/spain-division-"+n+".json"));
const live=C.world(raw);assert.equal(C.world(raw.concat(spain)).length,10);assert(!Object.hasOwn(C.COUNTRIES,"ESP"));assert(!Object.hasOwn(K.NATIONS,"ESP"));
assert(!fs.readFileSync(path.join(root,"app.js"),"utf8").match(/const leagueFiles=\[[^\]]*spain-division/));
const manifest=new Map(require("../data/portrait-manifest.json").files.map(m=>[m.path,m])),clips=require("../data/portrait-clips.json").clips;
const unique=new Map();const add=(k,v)=>{const set=unique.get(k)||new Set();assert(!set.has(v),k+" duplicate: "+v);set.add(v);unique.set(k,set);};
const norm=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
for(const d of spain){
 const l=d.league;assert.equal(l.releaseStatus,"IN_DEVELOPMENT");assert.equal(d.teams.length,l.teamCount);
 for(const t of d.teams){
  assert.equal(t.players.length,27);assert.equal(t.players.filter(p=>p.role==="GK").length,3);assert.equal(new Set(t.players.map(p=>p.shirtNumber)).size,27);assert.equal(new Set(t.startingXI).size,11);assert(t.startingXI.every(id=>t.players.some(p=>p.id===id)));assert(FORZAStadiums.resolve(t));add("clubs",t.id);
  for(const f of [t.crest.primaryPath,t.crest.reversePath])assert.match(fs.readFileSync(path.join(root,f),"utf8"),/<svg\b/);
  for(const m of t.portraitSheets){const b=fs.readFileSync(path.join(root,m.path));const h=crypto.createHash("sha256").update(b).digest("hex");assert.equal(h,m.sha256);assert.equal(h,manifest.get(m.path).sha256);assert.equal(b.length,m.bytes);assert.equal(b.toString("ascii",8,12),"WEBP");assert(b[20]&0x10);assert.equal(b.readUIntLE(24,3)+1,1254);assert.equal(b.readUIntLE(27,3)+1,1254);add("images",h);}
  for(const p of t.players){add("ids",p.id);add("names",norm(p.name));add("namesKo",norm(p.nameKo));assert.equal(FORZAPlayerProfiles.ageAt(p.birthDate,l.ageReferenceDate),p.age);const keys=l.attributeKeys[p.role==="GK"?"goalkeeper":"outfield"],weights=l.overallWeights[p.position];assert.deepEqual(Object.keys(p.stats).sort(),keys.slice().sort());assert(Object.values(p.stats).every(v=>Number.isInteger(v)&&v>=1&&v<=99));assert.equal(p.overall,Math.round(keys.reduce((s,k,i)=>s+p.stats[k]*weights[i],0)),p.id);const q=p.portrait,m=t.portraitSheets[q.sheet-1],i=(Number(p.id.split("-").at(-1))-1)%9;assert.equal(q.path,m.path);assert.equal(q.assetVersion,m.sha256.slice(0,12));assert.equal(q.index,i);assert.deepEqual(q.crop,{x:i%3*418,y:Math.floor(i/3)*418,width:418,height:418});add("slot",q.path+"|"+i);assert(clips[p.id]?.length>=6&&clips[p.id].every((v,i)=>Number.isFinite(v)&&v>=0&&v<=418));}
  const mean=ps=>ps.reduce((a,p)=>a+p.overall,0)/ps.length;assert.equal(t.strength.rating,Number((.8*mean(t.players.filter(p=>t.startingXI.includes(p.id)))+.2*mean(t.players.filter(p=>!t.startingXI.includes(p.id)))).toFixed(1)),t.id);
 }
}
assert.equal(unique.get("clubs").size,38);assert.equal(unique.get("ids").size,1026);assert.equal(unique.get("images").size,114);
console.log("PASS: 38 squads, 1026 players, 114 alpha WebP assets, 76 SVG crests, all mappings and rating/age formulas; release remains disabled.");
// Spain is registered ONLY inside this disposable Node process, never in production.
C.NAMES.ESP1=spain[0].league.nameKo;C.NAMES.ESP2=spain[1].league.nameKo;C.COUNTRIES.ESP="스페인";K.NATIONS.ESP={id:"ESP-CUP",name:"Copa Real",nameKo:"코파 레알"};
const world=C.world(raw.concat(spain));assert.equal(world.length,12);const esp=world.filter(l=>l.id.startsWith("ESP")),ids=esp.flatMap(l=>l.teams.map(t=>t.id));assert.deepEqual(esp.map(l=>C.schedule(l.teams.map(t=>t.id)).length),[380,306]);assert.deepEqual(K.leagueRules("ESP2"),{automatic:2,playoff:[3,4],relegation:0});assert.equal(K.leagueRules("ESP1").relegation,2);
const old=Object.fromEntries(live.map(l=>[l.id,l.teams.map(t=>t.id)]));assert.equal(W.leagues({worldMembership:old},world).length,12);
const cup=K.domesticCups(world,"2026/27").find(c=>c.code==="ESP");assert.equal(cup.draw.entrants,38);assert.equal(cup.draw.fixtures.length,6);assert.equal(cup.draw.byes.length,26);let draw=cup.draw,played=0;while(!draw.champion){played+=draw.fixtures.length;draw=K.advanceCup({...draw,fixtures:draw.fixtures.map(f=>({...f,homeGoals:1,awayGoals:1,penaltyWinner:f.home}))},"esp-test");}assert.equal(played,37);assert(ids.includes(draw.champion));
const complete=(c,rank)=>{const l=W.leagues(c,world).find(l=>l.id===c.leagueId),order=l.teams.map(t=>t.id).filter(id=>id!==c.clubId);order.splice(rank-1,0,c.clubId);return {...c,completedSeason:true,round:Math.max(...c.fixtures.map(f=>f.round))+1,fixtures:c.fixtures.map(f=>({...f,homeGoals:order.indexOf(f.home)<order.indexOf(f.away)?2:0,awayGoals:order.indexOf(f.home)>order.indexOf(f.away)?2:0}))};};
let scenarios=0;for(const [tier,rank,win,target] of [[2,1,true,1],[2,2,true,1],[2,3,true,1],[2,4,false,2],[1,20,false,2],[1,19,false,2],[1,17,false,2],[1,18,true,1],[2,18,false,2]]){
 const l=esp[tier-1];let c=complete(C.createCareer("Spain QA",l,l.teams[0].id,"ES-"+tier+"-"+rank),rank),f;
 while((f=W.extraDue(c,world))){assert.equal(f.competition,"PO");assert.throws(()=>W.advance(c,world));c=W.storeExtra(c,world,{...f,homeGoals:(f.home===c.clubId)===win?2:0,awayGoals:(f.away===c.clubId)===win?2:0});}
 const summary=W.complete(c,world),next=W.advance(c,world);assert.equal(next.leagueId,"ESP"+target);assert.deepEqual(summary.europe.CEC.length,20);assert.deepEqual(summary.europe.CONF.length,20);assert.equal(new Set([...summary.europe.CEC,...summary.europe.CONF]).size,40);
 const moved=W.leagues(C.decode(C.encode([next]))[0],world);assert.deepEqual(moved.filter(l=>l.id.startsWith("ESP")).map(l=>l.teams.length),[20,18]);assert.deepEqual(moved.filter(l=>l.id.startsWith("ESP")).flatMap(l=>l.teams.map(t=>t.id)).sort(),ids.slice().sort());scenarios++;
}
console.log("PASS: 686 league fixtures; 38-club domestic cup; "+scenarios+" promotion/relegation scenarios including save/reload and legacy membership.");
// European expanded groups and progression; old four-country saves must also remain playable.
for(const type of ["CEC","CONF"]){
 let c=complete(C.createCareer("Europe QA",esp[0],esp[0].teams[0].id,"ES-EU-"+type),type==="CEC"?1:5);
 c=W.advance(c,world);const entry=W.europe(c,world)[type];assert(entry.qualified);assert.equal(entry.groups.length,4);assert(entry.groups.every(g=>g.teamIds.length===5&&g.fixtures.length===10&&new Set(g.teamIds.map(id=>id.slice(0,3))).size===5));
 let gcount=0,kcount=0;for(let r=1;r<=34;r++){c={...c,round:r};let f;while((f=W.extraDue(c,world))){assert.equal(f.competition,type);if(f.leg)kcount++;else if(!f.knockout)gcount++;c=W.storeExtra(c,world,{...f,homeGoals:f.home===c.clubId?3:0,awayGoals:f.away===c.clubId?3:0});}}
 assert.equal(gcount,4);assert.equal(kcount,6);assert.equal(W.europe(c,world)[type].champion,c.clubId);console.log("PASS: "+type+" 20 entrants, five-country groups, 16-team knockout, six home/away legs and single final.");
}
// Real live-engine sessions in three Spanish competition types, separate from controlled ranking assertions.
const allTeams=world.flatMap(l=>l.teams),club=esp[1].teams[0],career=C.createCareer("Live Spain QA",esp[1],club.id,"esp-live");
const leagueFixture=career.fixtures.find(f=>[f.home,f.away].includes(club.id)),cupFixture={id:"ESP-CUP-QA",round:101,home:club.id,away:esp[0].teams[0].id,cup:"예선",domestic:"ESP",knockout:true},poFixture={id:"SURV-ESP2-QA",round:201,home:esp[0].teams.at(-3).id,away:club.id,cup:"단판 결정전",competition:"PO",knockout:true};
for(const f of [leagueFixture,cupFixture,poFixture]){
 const temporary={...career,round:f.round,fixtures:[FIFOSReferees.attach(career,f)]},session=FIFOSLive.create(temporary,{id:"ESP2",nameKo:"리가 레알 2",ready:true,teams:[allTeams.find(t=>t.id===f.home),allTeams.find(t=>t.id===f.away)]},"balanced");
 assert(session.frames.length>0);assert(session.fixture.report.timeline);FIFOSLive.finish(session);assert(Number.isInteger(session.fixture.homeGoals)&&Number.isInteger(session.fixture.awayGoals));
 console.log("PASS: Spanish live-engine",f.cup||"league",session.fixture.homeGoals,session.fixture.awayGoals);
}
