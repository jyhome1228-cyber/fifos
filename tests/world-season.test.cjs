"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
for(const n of ["engine","competitions","referees","fitness","discipline","lineup","tactics","ratings","season-stats","mindset","office","growth","player-packs","enhancement","roster","club-desk","finance","press","spatial-engine","match","ai","live","world-season"])require(path.join(root,"game",n+".js"));
const C=FIFOSCore,W=FIFOSWorldSeason,M=FIFOSMatch,P=FIFOSPlayerPacks,E=FIFOSEnhancement,G=FIFOSGrowth;
const base=C.world(C.FILES.map(n=>JSON.parse(fs.readFileSync(path.join(root,"data",n+".json")))));
assert.equal(base.length,C.FILES.length);assert(base.every(l=>l.ready));
const pairCount=base.filter(l=>base.some(q=>q.id===l.id.slice(0,3)+(Number(l.id.slice(3))+1))).length,euTeams=base.filter(l=>l.id.endsWith("1")).length*4;
const all=base.flatMap(l=>l.teams.map(t=>t.id)),counts=Object.fromEntries(base.map(l=>[l.id,l.teams.length]));
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};};
function checkMembership(c){const world=W.leagues(c,base);assert.deepEqual(world.flatMap(l=>l.teams.map(t=>t.id)).sort(),all.slice().sort());for(const l of world)assert.equal(l.teams.length,counts[l.id]);assert(world.find(l=>l.id===c.leagueId).teams.some(t=>t.id===c.clubId));}
function resolveExtra(c){let f;while((f=W.extraDue(c,base)))c=W.storeExtra(c,base,{...f,homeGoals:1,awayGoals:0});return c;}
function finish(c,win=true){
 const own=c.clubId;
 // Controlled full table guarantees a particular club's promotion/relegation; other results are deterministic.
 return {...c,round:Math.max(...c.fixtures.map(f=>f.round))+1,completedSeason:true,fixtures:c.fixtures.map((f,i)=>({...f,homeGoals:f.home===own?(win?4:0):f.away===own?(win?0:4):i%3,awayGoals:f.away===own?(win?4:0):f.home===own?(win?0:4):(i*7)%3}))};
}
for(const l of base){
 let c=C.createCareer("시즌테스트",l,l.teams[0].id,"test-"+l.id),mem=storage();C.write(mem,c);
 assert.throws(()=>W.complete(c,base));
 const old=W.leagues(c,base).find(q=>q.id!==l.id),mid=W.fixtures({...c,round:5},old),late=W.fixtures({...c,round:9},old);
 for(let i=0;i<mid.length;i++)if(M.played(mid[i]))assert.deepEqual(mid[i],late[i]);
 for(let s=0;s<4;s++){
  const prior=c,cnext=resolveExtra(finish(c,s%2===0));C.update(mem,prior,cnext);c=cnext;
  const summary=W.complete(c,base);assert.equal(summary.moves.length,pairCount*4+2*Object.values(summary.playoffs).flat().filter(f=>f.away===f.winner).length);assert.equal(new Set(summary.moves.map(m=>m.id)).size,summary.moves.length);
  assert.equal(summary.europe.CEC.length,euTeams);assert.equal(summary.europe.CONF.length,euTeams);assert.equal(new Set([...summary.europe.CEC,...summary.europe.CONF]).size,euTeams*2);
  for(const q of base){assert.equal(summary.tables[q.id].length,counts[q.id]);assert(summary.tables[q.id].every(r=>r.p===2*(counts[q.id]-1)));}
  const beforeEP=E.ledger(c).balance,beforeTickets=P.earned(c).total,beforeLevel=P.managerProgress(c).level;
  const next=C.advanceSeason(mem,c,base);checkMembership(next);assert.equal(next.round,1);assert(!next.completedSeason);assert.equal(next.seasonHistory.length,s+1);assert.equal(next.fixtures.length,counts[next.leagueId]*(counts[next.leagueId]-1));assert(next.fixtures.every(f=>!M.played(f)));
  assert.equal(E.ledger(next).balance,beforeEP);assert.equal(P.earned(next).total,beforeTickets);assert.equal(P.managerProgress(next).level,beforeLevel);
  assert.deepEqual(C.read(mem)[0],JSON.parse(JSON.stringify(next)));assert.throws(()=>C.advanceSeason(mem,c,base));
  c=C.read(mem)[0];
  const actual=W.leagues(c,base).find(q=>q.id===c.leagueId);assert(actual.teams.some(t=>t.id===c.clubId));
 }
}
console.log(base.length+" league origins × 4 seasons: "+(base.length*4)+" rollovers, balanced moves, exact club counts, carryover, persistent reload and stale write checks passed");
if(process.env.FIFOS_FULL_SEASON_QA==="1"){
 let c=C.createCareer("시즌테스트",base.find(l=>l.id==="ENG4"),"ENG4-A","season-multitest"),rounds=0,leagueGames=0;
 for(let s=0;s<3;s++){
  const l=W.leagues(c,base).find(l=>l.id===c.leagueId),opening=E.ledger(c).balance;
  while(!c.completedSeason){
   const old=c;let next=M.advanceRound(c,l),f=next.fixtures.find(f=>f.round===old.round&&[f.home,f.away].includes(c.clubId)),key=c.season+"|league|"+f.round+"|"+f.home+"|"+f.away;
   next=ClubFinance.post(next,f,key,FIFOSRoster.withTeam(old,l.teams.find(t=>t.id===c.clubId)),l,false);
   next=P.reward(next,[],f,key);next=LeaguePress.settle(next,l,f,key,false);
   c=next;rounds++;leagueGames+=l.teams.length/2;
   if(rounds%10===0)console.log("full match engine",c.season,"round",c.round-1);
  }
  c=resolveExtra(c);
  const pre=E.ledger(c).balance,tickets=P.earned(c).total,apps=G.appearances(c),mgr=P.managerProgress(c,undefined,true),summary=W.complete(c,base),next=W.advance(c,base);
  assert.equal(E.ledger(next).balance,pre);assert.equal(P.earned(next).total,tickets);assert.equal(P.managerProgress(next,undefined,true).xp,mgr.xp);assert.deepEqual(G.appearances(next),apps);checkMembership(next);
  // Serializing each season mirrors the game's persistent save format.
  c=JSON.parse(C.decode(C.encode([next])))[0];console.log("completed",summary.season,l.id,"→",c.leagueId,"EP",opening,"→",pre,"tickets",tickets);
 }
 console.log("FULL match engine QA",rounds,"manager matches",leagueGames,"league fixtures, 3 seasons");
}
