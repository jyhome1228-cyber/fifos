"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
globalThis.FIFOSSpecialCompetitionRewards=require("../special-competition-rewards.js");
const LL=require("../legendary-league.js"),{materialize}=require("../legendary-roster.js");
for(const m of ["engine","competitions","referees","lineup","tactics","fitness","discipline","ratings","roster","spatial-engine","match","ai","live","player-packs","world-season"])require("../"+m+".js");
const teams=materialize(require("../../data/legendary-league.json"),require("../../data/special-players.json"));
const src=teams[0],id="USER-TEST",replace=x=>x.replace(src.id,id);
const user={...src,id,name:"Test Club",nameKo:"테스트 구단",players:src.players.map(p=>({...p,id:replace(p.id)})),startingXI:src.startingXI.map(replace),bench:src.bench.map(replace)};
const {qualifiedSeason}=require("./qualified-season.cjs");
function career(seed="test"){return qualifiedSeason({version:1,id:seed,manager:"Test Coach",legacyWinTickets:0,clubId:id,season:"2026/27",leagueId:"ENG3",round:7,fixtures:[{round:7,home:id,away:"OTHER"}],fitness:{test:81},discipline:{},specialPacks:{owned:[],spent:0}});}
function result(f,win=true){const home=f.home===id;return {...f,homeGoals:home===win?2:0,awayGoals:home===win?0:2};}
test("16 entrants, seeded draw, unique matches, isolation and full champion path with persisted history",()=>{
 const original=career(),before=JSON.stringify(original);let c=LL.start(original,teams);
 assert.equal(JSON.stringify(original),before);assert.equal(c.legendaryLeague.entrants.length,16);assert.equal(new Set(c.legendaryLeague.entrants).size,16);assert.deepEqual(c.legendaryLeague,LL.start(original,teams).legendaryLeague);
 assert.throws(()=>LL.start(c,teams));
 let raw="";const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};
 FIFOSCore.write(storage,c);
 for(let i=0;i<4;i++){
  const f=LL.due(c);assert.equal(f.round,201+i);assert.equal(f.cup,LL.LABELS[i]);
  const {next,fixture}=LL.settle(c,result(f),teams,{fitness:{isolated:77},discipline:{}});
  assert.equal(LL.winner(fixture),id);assert.equal(LL.allFixtures(next.legendaryLeague).filter(LL.scored).length,[8,12,14,15][i]);
  const key=c.season+"|cup|"+f.id+"|"+f.home+"|"+f.away;
  const rewarded=FIFOSPlayerPacks.reward(next,[],fixture,key,()=>.5,0);assert.equal(rewarded.matchRewards[key].ticket,1);assert.equal(rewarded.matchRewards[key].ep,450);assert.equal(FIFOSPlayerPacks.reward(rewarded,[],fixture,key,()=>.5,0),rewarded);
  FIFOSCore.update(storage,c,rewarded);assert.throws(()=>FIFOSCore.update(storage,c,rewarded));c=FIFOSCore.read(storage)[0];assert.throws(()=>LL.settle(c,result(f),teams));
  for(const a of ["round","fixtures","fitness","discipline","specialPacks"])assert.deepEqual(c[a],original[a]);
 }
 assert.equal(c.legendaryLeague.champion,id);assert.equal(c.legendaryHistory.length,1);assert.equal(c.legendaryHistory[0].stage,"우승");assert.equal(LL.due(c),null);assert.throws(()=>LL.start(c,teams));
 assert.equal(LL.current({...c,season:"2027/28"}),null);assert.equal(LL.start(qualifiedSeason({...c,season:"2027/28"}),teams).legendaryHistory.length,1);
});
test("loss finalizes AI tournament, all 15 scores, no user champion and no duplicate entry",()=>{
 const c=LL.start(career("loss"),teams),f=LL.due(c),{next}=LL.settle(c,result(f,false),teams);
 assert.notEqual(next.legendaryLeague.champion,id);assert.equal(next.legendaryLeague.status,"completed");assert.equal(next.legendaryHistory[0].stage,"16강 탈락");
 assert.equal(LL.allFixtures(next.legendaryLeague).filter(LL.scored).length,15);
 assert.equal(LL.due(next),null);assert.throws(()=>LL.start(next,teams));
});
test("draw shootout is deterministic, fair finite winner, legal kick sequence, invalid result rejected",()=>{
 const c=LL.start(career("draw"),teams),f=LL.due(c),played={...f,homeGoals:1,awayGoals:1};const a=LL.settle(c,played,teams),b=LL.settle(c,played,teams);
 assert.deepEqual(a,b);assert([f.home,f.away].includes(a.fixture.penaltyWinner));
 const h=a.fixture.kicks.filter((x,i)=>i%2===0&&x).length,A=a.fixture.kicks.filter((x,i)=>i%2===1&&x).length;
 assert.equal(a.fixture.shootout,h+"–"+A);assert.equal(a.fixture.penaltyWinner,h>A?f.home:f.away);assert.throws(()=>LL.settle(c,{...played,home:"bad"},teams));
});
test("actual interactive 2D/3D spatial engine finishes a legendary fixture; player ids and stats remain isolated",async()=>{
 const c=LL.start(career("live"),teams),f=LL.due(c),t=LL.current(c),opp=teams.find(x=>[f.home,f.away].includes(x.id));
 const tmp={...c,round:f.round,fixtures:[FIFOSReferees.attach(c,f)],completedSeason:false,fitness:t.fitness,discipline:t.discipline};
 const session=await FIFOSLive.create(tmp,{id:c.leagueId,nameKo:"레전더리 리그",ready:true,teams:[user,opp]}, "balanced",false,true);
 assert.equal(session.fixture.id,f.id);assert.equal(session.fixture.report.engine,"spatial-v1");assert(session.frames.length>0);assert.equal(session.team.id,id);assert.equal(session.opponent.id,opp.id);
 FIFOSLive.finish(session);const {next,fixture}=LL.settle(c,session.fixture,teams,{fitness:session.next.fitness,discipline:session.next.discipline});assert(LL.scored(fixture));assert.equal(fixture.report.engine,"spatial-v1");assert.deepEqual(next.fixtures,c.fixtures);assert.equal(next.round,c.round);assert.deepEqual(next.fitness,c.fitness);
});
test("bracket rendering includes both assets, own team, stages and completed history",()=>{
 const esc=x=>String(x??"").replace(/&/g,"&amp;").replace(/</g,"&lt;"),markup={esc,logo:t=>'<img alt="'+esc(t?.nameKo)+'">',asset:esc};
 let c=career("render"),html=LL.render(c,[user,...teams],markup);assert(html.includes("data-legendary=\"enter\""));assert(html.includes("trophies/LEGENDARY-3D.webp"));c=LL.start(c,teams);html=LL.render(c,[user,...teams],markup);assert(html.includes("data-legendary=\"play\""));assert(html.includes("테스트 구단"));for(const label of LL.LABELS)assert(html.includes(label));c=LL.settle(c,result(LL.due(c),false),teams).next;html=LL.render(c,[user,...teams],markup);assert(html.includes("15 / 15경기 완료"));assert(!html.includes("data-legendary=\"play\""));
});

test("entry requires a completed season at first place, including real final tie-breaks and once-only attempt",()=>{
 const c=career("entry");assert.equal(LL.eligibility(c).rank,1);assert(LL.eligibility(c).canEnter);
 const incomplete={...c,completedSeason:false};assert.equal(LL.eligibility(incomplete).status,"pending");assert.throws(()=>LL.start(incomplete,teams));
 const missing={...c,fixtures:c.fixtures.slice(1)};assert.throws(()=>LL.start(missing,teams));
 const second=qualifiedSeason(c,2,6);assert.equal(LL.eligibility(second).rank,2);assert.throws(()=>LL.start(second,teams));
 const tied={...c,fixtures:c.fixtures.map(f=>({...f,homeGoals:0,awayGoals:0}))};const final=FIFOSWorldSeason.table(tied,{id:c.leagueId,teams:c.worldMembership[c.leagueId].map(id=>({id}))},true).find(r=>r.id===c.clubId);assert.equal(LL.eligibility(tied).canEnter,final.rank===1);
});
test("withdrawn legendary entry persists, keeps played scores and rewards, no replay, next season requires qualification",()=>{
 let c=LL.start(career("withdraw"),teams);const f=LL.due(c),settled=LL.settle(c,result(f,true),teams),key=c.season+"|cup|"+f.id+"|"+f.home+"|"+f.away;
 c=FIFOSPlayerPacks.reward(settled.next,[],settled.fixture,key,()=>.5,0);const before=JSON.stringify(c),next=LL.withdraw(c);
 assert.equal(JSON.stringify(c),before);assert.equal(next.legendaryLeague.status,"withdrawn");assert.equal(next.legendaryHistory.at(-1).played,1);assert.deepEqual(next.matchRewards,c.matchRewards);assert.deepEqual(next.legendaryLeague.rounds,c.legendaryLeague.rounds);assert.equal(LL.due(next),null);
 let raw="";const mem={getItem:()=>raw,setItem:(_,v)=>raw=v};FIFOSCore.write(mem,next);const restored=FIFOSCore.read(mem)[0];assert.throws(()=>LL.start(restored,teams));assert.throws(()=>LL.withdraw(restored));assert.throws(()=>LL.settle(restored,result(f,true),teams));
 const html=LL.render(restored,[user,...teams],{esc:String,logo:()=>"",asset:String});assert(html.includes("중도 포기"));assert(!html.includes('data-legendary="play"'));assert(!html.includes('data-legendary="enter"'));
 const future={...restored,season:"2027/28",completedSeason:false};assert.throws(()=>LL.start(future,teams));assert(LL.start(qualifiedSeason(future),teams));
});
