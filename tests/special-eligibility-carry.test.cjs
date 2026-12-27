"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const n of ["engine","competitions","world-season"])require("../game/"+n+".js");
const C=FIFOSCore,W=FIFOSWorldSeason,SC=require("../game/star-challenger-league.js"),LL=require("../game/legendary-league.js");
globalThis.FIFOSStarChallengerLeague=SC;globalThis.FIFOSLegendaryLeague=LL;
const l=C.world([require("../data/england-division-4.json")])[0],club=l.teams[0];
const teams=kind=>Array.from({length:15},(_,i)=>({id:kind+"-"+String(i+1).padStart(2,"0"),players:Array.from({length:18},()=>({}))}));
const rosterSC=[club,...teams("SC")],rosterLL=[club,...teams("LEG")];
const career=()=>C.createCareer("대회 자격 QA",l,club.id,"qualify-qa");
function finish(c,r){
 const ids=[...new Set(c.fixtures.flatMap(f=>[f.home,f.away]))].filter(id=>id!==c.clubId);ids.splice(r-1,0,c.clubId);
 return {...c,completedSeason:true,round:Math.max(...c.fixtures.map(f=>f.round))+1,fixtures:c.fixtures.map(f=>({...f,homeGoals:ids.indexOf(f.home)<ids.indexOf(f.away)?2:0,awayGoals:ids.indexOf(f.away)<ids.indexOf(f.home)?2:0}))};
}
function reload(c){return JSON.parse(C.decode(C.encode([c])))[0];}
test("2nd place survives actual season rollover and promotion archive lookup",()=>{
 const old=finish(career(),2),next=W.advance(old,[l]);
 assert.equal(next.season,"2027/28");assert.equal(next.completedSeason,false);
 assert.equal(next.seasonHistory[0].tables[l.id].find(r=>r.id===club.id).rank,2);
 const promoted={...reload(next),leagueId:"ENG3",worldMembership:{ENG3:[club.id,"ENG3-B"]},fixtures:C.schedule([club.id,"ENG3-B"])};
 const e=SC.eligibility(promoted);assert.equal(e.canEnter,true);assert.equal(e.rank,2);assert.equal(e.qualificationSeason,"2026/27");assert.equal(e.qualificationLeague,"ENG4");
 assert.equal(LL.eligibility(promoted).canEnter,false);
 const entered=SC.start(promoted,rosterSC);assert.equal(entered.starChallengerLeague.season,"2027/28");assert.equal(entered.starChallengerLeague.qualificationSeason,"2026/27");assert.equal(entered.starChallengerLeague.fixtures.length,240);assert.equal(SC.due(entered).round,1);
 assert.equal(SC.eligibility(reload(entered)).canEnter,false);
 const withdrawn=reload(SC.withdraw(entered));assert.equal(withdrawn.starChallengerHistory[0].qualificationSeason,"2026/27");assert.throws(()=>SC.start(withdrawn,rosterSC));assert.equal(SC.due(withdrawn),null);
});
test("season rank boundaries and no qualification from unfinished standings or stale archive",()=>{
 const initial=career();assert.equal(SC.eligibility(initial).canEnter,false);
 for(const r of [1,2,3,4,5]){const c=finish(initial,r);assert.equal(SC.eligibility(c).canEnter,r<=4);assert.equal(LL.eligibility(c).canEnter,r===1);const next=W.advance(c,[l]);assert.equal(SC.eligibility(next).canEnter,r<=4);assert.equal(LL.eligibility(next).canEnter,r===1);}
 const end=finish(initial,2),newSeason=W.advance(end,[l]);assert.equal(SC.eligibility({...newSeason,season:"2028/29"}).canEnter,false);
 assert.equal(SC.eligibility({...end,fixtures:end.fixtures.slice(0,-1)}).canEnter,false);
});
test("legacy used or withdrawn tickets do not reopen; unused new qualification survives",()=>{
 const end=finish(career(),2),used=SC.withdraw(SC.start(end,rosterSC)),next=W.advance(used,[l]);
 assert.equal(SC.eligibility(next).canEnter,false);assert.equal(SC.eligibility(next).status,"previous-used");
 const legacy=reload(next);for(const h of legacy.starChallengerHistory)delete h.qualificationSeason;delete legacy.starChallengerLeague.qualificationSeason;
 assert.equal(SC.eligibility(legacy).canEnter,false);
 // Starting in the following season consumes the previous qualification only.
 const unused=W.advance(end,[l]),oldTicket=SC.withdraw(SC.start(unused,rosterSC)),finished=finish(oldTicket,2);
 assert.equal(SC.eligibility(finished).canEnter,false);
 const third=reload(W.advance(finished,[l]));
 assert.equal(SC.eligibility(third).canEnter,true);assert.equal(SC.eligibility(third).qualificationSeason,"2027/28");
 const started=SC.start(third,rosterSC);assert.equal(started.starChallengerLeague.qualificationSeason,"2027/28");
});
test("champion ticket persists independently of challenger and is consumed once",()=>{
 const end=finish(career(),1),next=W.advance(end,[l]);assert.equal(LL.eligibility(next).canEnter,true);assert.equal(SC.eligibility(next).canEnter,true);
 const legend=LL.start(next,rosterLL);assert.equal(legend.legendaryLeague.qualificationSeason,"2026/27");assert.ok(LL.due(legend));assert.equal(SC.eligibility(legend).canEnter,true);
 const withdrawn=reload(LL.withdraw(legend));assert.equal(withdrawn.legendaryHistory[0].qualificationSeason,"2026/27");assert.throws(()=>LL.start(withdrawn,rosterLL));
 const old=LL.start(end,rosterLL),rolled=W.advance(old,[l]);assert.equal(rolled.legendaryHistory[0].status,"withdrawn");assert.equal(LL.eligibility(rolled).canEnter,false);
});
test("completed special competitions persist the original qualification through settlement",()=>{
 const next=W.advance(finish(career(),1),[l]);for(const [api,teams,key,history] of [[SC,rosterSC,"starChallengerLeague","starChallengerHistory"],[LL,rosterLL,"legendaryLeague","legendaryHistory"]]){
  let current=api.start(next,teams),f;
  while((f=api.due(current))){const result={...f,homeGoals:f.home===club.id?1:0,awayGoals:f.away===club.id?1:0};current=api.settle(current,result,teams).next;}
  current=reload(current);assert.equal(current[key].status,"completed");assert.equal(current[history].length,1);
  assert.equal(current[history][0].qualificationSeason,"2026/27");assert.equal(current[history][0].season,"2027/28");
  assert.equal(api.eligibility(current).canEnter,false);assert.throws(()=>api.start(current,teams));
 }
});
