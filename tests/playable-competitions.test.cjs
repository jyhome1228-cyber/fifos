"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
for(const n of ["engine","competitions","referees","fitness","discipline","lineup","tactics","ratings","season-stats","mindset","office","growth","player-packs","enhancement","roster","club-desk","finance","press","spatial-engine","match","ai","live","world-season"])require(path.join(root,"game",n+".js"));
const C=FIFOSCore,W=FIFOSWorldSeason,L=FIFOSLive,P=FIFOSPlayerPacks,G=FIFOSGrowth;
const base=C.world(C.FILES.map(n=>JSON.parse(fs.readFileSync(path.join(root,"data",n+".json"))))),teams=base.flatMap(l=>l.teams),raw=id=>teams.find(t=>t.id===id);
const completeLeague=(c,order)=>({...c,completedSeason:true,round:Math.max(...c.fixtures.map(f=>f.round))+1,fixtures:c.fixtures.map(f=>({...f,homeGoals:order.indexOf(f.home)<order.indexOf(f.away)?2:0,awayGoals:order.indexOf(f.away)<order.indexOf(f.home)?2:0}))});
let games=0;
function play(c,f,override){
 const tmp={...c,growthAppearanceContext:G.appearances(c),round:f.round,fixtures:[FIFOSReferees.attach(c,f)],completedSeason:false};
 const session=L.create(tmp,{id:c.leagueId,nameKo:"대회",ready:true,teams:[raw(f.home),raw(f.away)]},"balanced");
 assert(session.frames.length>0);assert(session.fixture.report.timeline);L.finish(session);games++;
 // Optional controlled final score tests promotion/draw branches separately from engine output.
 const game=override?{...f,...override}:session.fixture;
 let next=W.storeExtra(c,base,game);const stored=next.extraMatches[f.id];
 assert.throws(()=>W.storeExtra(next,base,game));
 if(!override){
  // The simulated seasons all run within one real event week. Only these
  // cup fixtures issue receipts, including the 10th and 20th game bonuses.
  const now=Date.parse("2026-12-26T03:00:00Z"),key=c.season+"|cup|"+f.id+"|"+f.home+"|"+f.away;
  const count=Object.keys(c.matchRewards||{}).length+1;
  const bonus=count===10?10:count===20?20:0;
  next=P.reward(next,[],stored,key,undefined,now);
  const record=next.matchRewards[key],before=P.managerProgress(c),after=P.managerProgress(next);
  assert.equal(record.ticket,1);
  assert.equal(record.burning?.tickets??0,bonus);
  assert.equal(next.eventCampaigns.burningGames,Math.min(20,count));
  assert.equal(record.managerTickets??0,after.tickets-before.tickets);
  assert.equal(P.earned(next).total,P.earned(c).total+1+bonus+after.tickets-before.tickets);
  assert.equal(P.reward(next,[],stored,key,undefined,now),next);
 }
 return JSON.parse(C.decode(C.encode([next])))[0];
}
for(const id of ["ENG2","ENG3","ENG4","FRA2","GER2","ITA2"]){
 const l=base.find(l=>l.id===id),order=l.teams.map(t=>t.id),club=order[FIFOSCompetitions.leagueRules(id).playoff[0]-1];
 let c=completeLeague(C.createCareer("플레이오프",l,club,"PO-"+id),order),f=W.extraDue(c,base);
 assert(f&&f.competition==="PO");assert.throws(()=>W.advance(c,base));
 c=play(c,f,{homeGoals:f.home===club?2:0,awayGoals:f.away===club?2:0});
 assert.equal(f.cup,"단판 결정전");
 const record=W.seasonRecord(W.complete(c,base),club);
 assert.equal(record.playoff.winner,club);assert(record.up);
 const lost=W.storeExtra({...c,extraMatches:{}},base,{...f,homeGoals:1,awayGoals:0});
 assert.equal(W.advance(lost,base).leagueId,id);
 const tied=W.storeExtra({...c,extraMatches:{}},base,{...f,homeGoals:1,awayGoals:1});
 const decision=W.seasonRecord(W.complete(tied,base),club);
 assert.equal(decision.up,tied.extraMatches[f.id].penaltyWinner===club);
 assert.equal(W.extraDue(c,base),null);assert.equal(W.advance(c,base).leagueId,id.slice(0,3)+(Number(id[3])-1));
}
for(const [type,rank] of [["CEC",3],["CONF",4]]){
 const l=base.find(l=>l.id==="FRA1"),club=l.teams[rank].id;
 let c=C.createCareer("유럽대회",l,club,"EU-"+type);
 for(let season=0;season<4;season++){
  const league=W.leagues(c,base).find(l=>l.id===c.leagueId),order=league.teams.map(t=>t.id).filter(id=>id!==club);order.splice(rank,0,club);
  if(season){
   // This fixture skips the league schedule and the normal contract screen.
   // Renew expired players before the next season's European fixtures.
   const roster=raw(club),expired=ClubDesk.contractReview(c,roster).expired.map(r=>r.player.id);
   if(expired.length)c=ClubDesk.renewMany(c,roster,expired,3);
   const begin=W.europe(c,base);assert(begin[type].qualified);assert(!begin[type==="CEC"?"CONF":"CEC"].qualified);
   for(let r=1;r<=28;r++){c={...c,round:r};let f;while((f=W.extraDue(c,base))){assert.equal(f.competition,type);c=play(c,f);}}
   assert(Object.values(W.europe(c,base)).every(t=>t.champion));
  }
  c=completeLeague(c,order);assert.equal(W.extraDue(c,base),null);
  const pre=G.appearances(c),next=W.advance(c,base);assert.deepEqual(G.appearances(next),pre);assert.deepEqual(next.extraMatches,{});
  if(season)assert(next.seasonHistory.at(-1).continental[type].champion);
  c=JSON.parse(C.decode(C.encode([next])))[0];
 }
}
console.log("6 promotion divisions (one-leg playoffs), CEC and CONF across 3 active seasons each; "+games+" actual live engine matches; reload, rewards, archive and promotion verified.");
