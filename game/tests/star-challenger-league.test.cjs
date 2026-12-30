"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["engine","competitions","referees","lineup","tactics","fitness","discipline","ratings","roster","spatial-engine","match","ai","live","player-packs","enhancement","world-season"])require("../"+m+".js");
const SC=globalThis.FIFOSStarChallengerLeague=require("../star-challenger-league.js"),R=globalThis.FIFOSSpecialCompetitionRewards=require("../special-competition-rewards.js"),adapter=require("../star-challenger-roster.js"),dataset=require("../../data/star-challenger-league.json");
const teams=adapter.materialize(dataset),cards=adapter.cardPool(dataset),P=FIFOSPlayerPacks,E=FIFOSEnhancement,core=FIFOSCore;
const template=teams[0],id="USER-TEST",replace=x=>x.replace("AI-"+template.id,id);
const user={...template,id,name:"Test Club",nameKo:"테스트 구단",players:template.players.map(p=>({...p,id:replace(p.id),clubId:id,aiOnly:false})),startingXI:template.startingXI.map(replace),bench:template.bench.map(replace)};
const {qualifiedSeason,archiveSeason}=require("./qualified-season.cjs");
function career(seed="TEST"){return qualifiedSeason({version:1,id:seed,manager:"Test Coach",legacyWinTickets:0,clubId:id,season:"2026/27",leagueId:"ENG4",round:7,fixtures:[{round:7,home:id,away:"OTHER"}],fitness:{test:81},discipline:{}});}
function pay(c,result){const settled=SC.settle(c,result,teams),f=settled.fixture,key=c.season+"|cup|"+f.id+"|"+f.home+"|"+f.away;const out=P.reward(settled.next,cards,f,key,()=>.5,0);assert(out.matchRewards[key].specialBonus);assert.equal(P.reward(out,cards,f,key,()=>.5,0),out);return {out,key};}
function result(f,mode){const h=f.home===id;return {...f,homeGoals:mode==="draw"?1:h===(mode==="win")?2:0,awayGoals:mode==="draw"?1:h===(mode==="win")?0:2};}
test("actual fixture rounds: 240 games, 15 home/away, paired opponents, isolated storage and replay guard",()=>{
 const original=career(),c=SC.start(original,teams),t=SC.current(c);assert.equal(t.fixtures.length,240);assert.deepEqual(t,SC.current(SC.start(original,teams)));
 for(const team of t.entrants){assert.equal(t.fixtures.filter(f=>f.home===team).length,15);assert.equal(t.fixtures.filter(f=>f.away===team).length,15);}
 assert.throws(()=>SC.start(c,teams));let raw="";const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};
 core.write(storage,c);let next=c;
 for(let i=1;i<=5;i++){const f=SC.due(next);assert.equal(f.round,i);const {out}=pay(next,result(f,i===2?"draw":"loss"));core.update(storage,next,out);assert.throws(()=>core.update(storage,next,out));next=core.read(storage)[0];assert.throws(()=>SC.settle(next,result(f,"win"),teams));assert.equal(SC.current(next).fixtures.filter(SC.scored).length,i*8);assert.deepEqual(next.fixtures,original.fixtures);assert.deepEqual(next.fitness,original.fitness);assert.equal(next.round,7);}
 assert.equal(P.freeCount(next,"star-challenger"),2);assert.equal(SC.table(SC.current(next)).find(r=>r.id===id).points,1);
 const pack=P.open(next,cards,"star-challenger",()=>.5);assert.equal(pack.record.cost,0);assert.equal(P.freeCount(pack.next,"star-challenger"),1);assert.equal(P.ledger(pack.next,cards).history.length,1);
 const forged=JSON.parse(JSON.stringify(pack.next));forged.specialPacks.history.push({...forged.specialPacks.history[0],cardId:"card-2"});assert.throws(()=>P.ledger(forged,cards));
});
test("all 30 losses still pay 150 tickets, 40,200 EP and 17 packs, excluding other bonuses; rank 16 once",()=>{
 let c=SC.start(career("loss"),teams);const base=P.earned(c).total,baseEP=E.earned(c),baseManager=P.managerProgress(c).tickets;
 for(let i=1;i<=30;i++)c=pay(c,result(SC.due(c),"loss")).out;
 assert.equal(SC.current(c).rank,16);assert.equal(c.starChallengerHistory.length,1);assert.equal(SC.due(c),null);assert.throws(()=>SC.start(c,teams));
 const totals=R.totals(c);assert.equal(totals.ticket,120);assert.equal(totals.ep,31200);
 assert.equal(E.earned(c)-baseEP,40200);assert.equal(P.earned(c).total-base-(P.managerProgress(c).tickets-baseManager)-(c.eventCampaigns?.burningTickets||0),150);
 assert.equal(P.freeCount(c,"star-challenger"),17);
 const played=c.fixtures.filter(f=>[f.home,f.away].includes(c.clubId)).length;
 const progress=P.managerProgress(c,undefined,true);
 const future={...c,season:"2027/28",completedSeason:false,seasonHistory:[archiveSeason(c)],fixtures:c.fixtures.map(({homeGoals,awayGoals,...f})=>f),seasonCarry:{matches:30+played,ep:9000+played*450,managerMatches:progress.played,managerXP:progress.xp}};
 assert.equal(P.freeCount(future,"star-challenger"),17);assert.equal(E.earned(future),E.earned(c));assert.equal(P.earned(future).total,P.earned(c).total);
 assert.equal(SC.start(qualifiedSeason(future),teams).starChallengerHistory.length,1);
});
test("30 victories produce a champion, top placement and separate pool; earned single/batch redemption and registration",()=>{
 let c=SC.start(career("win"),teams);
 for(let i=1;i<=30;i++)c=pay(c,result(SC.due(c),"win")).out;
 assert.equal(SC.current(c).rank,1);assert.equal(SC.current(c).champion,id);assert.equal(P.freeCount(c,"star-challenger"),21);
 assert.equal(SC.table(SC.current(c)).find(r=>r.id===id).points,90);
 const regular={id:"base80",nameKo:"일반",position:"ST",overall:83,collection:"base80"};
 const catalog=[...cards,regular];
 assert.equal(P.eligible(catalog,[],"star-challenger")[0].players.length,270);
 assert(P.eligible(catalog,[],"legendary").every(g=>g.players.every(p=>p.collection!=="star-challenger")));
 assert.equal(P.odds(catalog,[],"star-challenger").find(x=>x.id==="star-challenger").probability,100);
 let ten=P.openTen(c,catalog,"star-challenger",()=>.35);assert.equal(ten.next.specialPacks.spent,0);assert.equal(P.freeCount(ten.next,"star-challenger"),11);
 const opened=P.open(ten.next,catalog,"star-challenger",()=>.9);assert.equal(opened.player.collection,"star-challenger");assert(!opened.player.aiOnly);assert.equal(P.ledger(opened.next,catalog).history.length,11);
 const registered=FIFOSRoster.register(opened.next,catalog,user,opened.player.id);assert(registered.recruits.some(p=>p.id===opened.player.id));assert(!teams.flatMap(t=>t.players).some(p=>p.id===opened.player.id));
 assert.throws(()=>P.open({...career("paid"),giftTickets:200},catalog,"star-challenger",()=>.9),/판매가 종료/);
 assert.throws(()=>P.openTen({...career("paid"),giftTickets:2000},catalog,"star-challenger",()=>.5),/보유 보상팩 10개/);
});
test("actual interactive spatial match works with star challenger opponent without advancing ordinary league",async()=>{
 const c=SC.start(career("live"),teams),f=SC.due(c),t=SC.current(c),opp=teams.find(x=>[f.home,f.away].includes(x.id));
 const tmp={...c,round:f.round,fixtures:[FIFOSReferees.attach(c,f)],completedSeason:false,fitness:t.fitness,discipline:t.discipline};
 const session=await FIFOSLive.create(tmp,{id:c.leagueId,nameKo:"스타 챌린저 리그",ready:true,teams:[user,opp]},"balanced",false,true);
 assert.equal(session.fixture.id,f.id);assert.equal(session.fixture.report.engine,"spatial-v1");assert(session.frames.length>0);FIFOSLive.finish(session);
 const {out}=pay(c,session.fixture);assert.equal(SC.current(out).played,1);assert.equal(P.freeCount(out,"star-challenger"),1);assert.deepEqual(out.fixtures,c.fixtures);
});
test("league and pack shop render participation, standings, 30 fixtures and free pack inventory",()=>{
 const markup={esc:x=>String(x??""),logo:t=>'<img alt="'+t?.nameKo+'">',asset:p=>p};
 let c=career("render"),html=SC.render(c,[user,...teams],markup);assert(html.includes('data-challenger="enter"'));assert(html.includes("trophies/STAR-CHALLENGER-3D.webp"));assert(html.includes("리그 순위표"));assert(html.includes("최종 순위 추가 보상"));
 c=SC.start(c,teams);html=SC.render(c,[user,...teams],markup);assert(html.includes('data-challenger="play"'));assert.equal((html.match(/class="sc-fixture/g)||[]).length,30);
 c=pay(c,result(SC.due(c),"loss")).out;
 const shop=P.view(c,cards,new URL("https://forzaeleven.com/"),{surface:"shop",lazyOdds:true});assert(shop.includes("스타 챌린저 전용팩"));assert(shop.includes('data-pack-open="star-challenger"'));assert(shop.includes("보유 1개"));
});

test("final top-four cutoff, 5th blocked, incomplete season blocked even if top of table",()=>{
 const c=career("cutoff");for(const place of [1,2,3,4,5,6]){const row=qualifiedSeason(c,place,6);assert.equal(SC.eligibility(row).rank,place);assert.equal(SC.eligibility(row).canEnter,place<=4);if(place>4)assert.throws(()=>SC.start(row,teams));}
 assert.throws(()=>SC.start({...c,completedSeason:false},teams));assert.throws(()=>SC.start({...c,fixtures:c.fixtures.slice(0,-1)},teams));
});
test("withdrawal retains partial results and paid packs; no final-placement award, resume or repeat entry",()=>{
 const c=SC.start(career("withdraw"),teams),f=SC.due(c),{out}=pay(c,result(f,"win")),next=SC.withdraw(out);
 assert.equal(next.starChallengerLeague.status,"withdrawn");assert.equal(next.starChallengerHistory.at(-1).played,1);assert.equal(next.starChallengerHistory.at(-1).champion,null);assert.equal(SC.due(next),null);assert.deepEqual(next.matchRewards,out.matchRewards);assert.equal(P.freeCount(next,"star-challenger"),P.freeCount(out,"star-challenger"));assert.deepEqual(next.starChallengerLeague.fixtures,out.starChallengerLeague.fixtures);
 let raw="";const mem={getItem:()=>raw,setItem:(_,v)=>raw=v};core.write(mem,next);const saved=core.read(mem)[0];assert.throws(()=>SC.start(saved,teams));assert.throws(()=>SC.withdraw(saved));assert.throws(()=>SC.settle(saved,result(f,"win"),teams));
 const html=SC.render(saved,[user,...teams],{esc:String,logo:()=>"",asset:String});assert(html.includes("중도 포기"));assert(!html.includes('data-challenger="play"'));assert(!html.includes('data-challenger="enter"'));
 const future={...saved,season:"2027/28",completedSeason:false};assert.throws(()=>SC.start(future,teams));assert(SC.start(qualifiedSeason(future,4,6),teams));
});
