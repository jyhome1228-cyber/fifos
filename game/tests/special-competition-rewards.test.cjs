"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
globalThis.FIFOSSpecialCompetitionRewards=require("../special-competition-rewards.js");
require("../engine.js");require("../competitions.js");require("../world-season.js");
require("../player-packs.js");require("../enhancement.js");
const {qualifiedSeason,archiveSeason}=require("./qualified-season.cjs");
const LL=require("../legendary-league.js"),R=FIFOSSpecialCompetitionRewards;
const roster=require("../legendary-roster.js").materialize(require("../../data/legendary-league.json"),require("../../data/special-players.json"));
function career(id="REWARD"){return {id,clubId:"USER",season:"2026/27",leagueId:"ENG3",fixtures:[],legacyWinTickets:0,manager:"Test",round:1,version:1};}
function pay(c,f,win){const h=f.home===c.clubId,result={...f,homeGoals:h===win?2:0,awayGoals:h===win?0:2};const {next,fixture}=LL.settle(c,result,roster),key=c.season+"|cup|"+fixture.id+"|"+fixture.home+"|"+fixture.away;const out=FIFOSPlayerPacks.reward(next,[],fixture,key,()=>.5,0);assert.equal(FIFOSPlayerPacks.reward(out,[],fixture,key,()=>.5,0),out);return {out,key,fixture};}
test("16강 defeat pays 8 total tickets and 2100 EP, even when immediately eliminated",()=>{
 const c=LL.start(qualifiedSeason(career()),roster),baseTickets=FIFOSPlayerPacks.earned(c).total,baseEP=FIFOSEnhancement.earned(c),{out,key}=pay(c,LL.due(c),false);
 assert.equal(out.legendaryLeague.status,"completed");assert.equal(out.matchRewards[key].ticket,1);assert.equal(out.matchRewards[key].ep,300);assert.deepEqual(R.totals(out),{ticket:7,ep:1800});assert.equal(FIFOSPlayerPacks.earned(out).total-baseTickets,8);assert.equal(FIFOSEnhancement.earned(out)-baseEP,2100);
 // Future season carry includes standard match reward only; persistent bonus is not lost or doubled.
 const played=out.fixtures.filter(f=>[f.home,f.away].includes(out.clubId)).length,progress=FIFOSPlayerPacks.managerProgress(out,undefined,true);
 const future={...out,season:"2027/28",completedSeason:false,seasonHistory:[archiveSeason(out)],fixtures:out.fixtures.map(({homeGoals,awayGoals,...f})=>f),seasonCarry:{matches:1+played,ep:300+played*450,managerMatches:progress.played,managerXP:progress.xp}};assert.equal(FIFOSPlayerPacks.earned(future).total,FIFOSPlayerPacks.earned(out).total);assert.equal(FIFOSEnhancement.earned(future),FIFOSEnhancement.earned(out));
});
test("four wins pay precisely 73 total tickets and 24,100 EP before manager/event bonuses",()=>{
 let c=LL.start(qualifiedSeason(career("WIN")),roster),base=FIFOSPlayerPacks.earned(c).total,baseEP=FIFOSEnhancement.earned(c),baseManager=FIFOSPlayerPacks.managerProgress(c).tickets;
 for(let i=0;i<4;i++)c=pay(c,LL.due(c),true).out;
 assert.equal(c.legendaryLeague.champion,c.clubId);assert.deepEqual(R.totals(c),{ticket:69,ep:22300});
 assert.equal(FIFOSPlayerPacks.earned(c).total-base-(FIFOSPlayerPacks.managerProgress(c).tickets-baseManager),73);assert.equal(FIFOSEnhancement.earned(c)-baseEP,24100);
});
test("ordinary league and cups stay unchanged; unsupported result cannot claim special payout",()=>{
 const c=career("NORMAL"),f={id:"C-1",home:"USER",away:"OTHER",homeGoals:2,awayGoals:1,competition:"CEC",cup:"16강"},k=c.season+"|cup|C-1|USER|OTHER",out=FIFOSPlayerPacks.reward(c,[],f,k,()=>.5,0);
 assert.equal(out.matchRewards[k].specialBonus,undefined);assert.deepEqual(R.totals(out),{ticket:0,ep:0});
 const t={...f,competition:"LEGENDARY"};assert.equal(R.forMatch(c,t,k),null);
});
test("challenger participation and 5-match milestones pay regardless of results; rank bonus adds at 30",()=>{
 assert.equal(R.quoteChallenger(1,"loss").packs,1);assert.equal(R.quoteChallenger(1,"loss").ticket,2);
 const five=R.quoteChallenger(5,"loss");assert.equal(five.ticket,7);assert.equal(five.ep,1500);
 const final=R.quoteChallenger(30,"loss",16);assert.equal(final.ticket,21);assert.equal(final.ep,6700);assert.equal(final.packs,5);
 const win=R.quoteChallenger(30,"win",1);assert.equal(win.ticket,38);assert.equal(win.ep,12750);assert.equal(win.packs,9);
 assert.throws(()=>R.quoteChallenger(4,"win",1));assert.equal(R.forMatch(career(),{id:"SC-1",round:1,competition:"STAR-CHALLENGER",home:"USER",away:"AI",homeGoals:1,awayGoals:0},"2026/27|cup|SC-1|USER|AI"),null);
});
test("challenger future committed double-round-robin fixture pays with accurate final placement",()=>{
 require("../engine.js");const c=career("STAR"),entrants=["USER",...Array.from({length:15},(_,i)=>"SC-"+String(i+1).padStart(2,"0"))];
 const fixtures=FIFOSCore.schedule(entrants).map((f,i)=>({...f,id:"SC-"+(i+1),competition:"STAR-CHALLENGER",cup:"챌린저",...(f.round<=5?{homeGoals:f.home==="USER"?0:1,awayGoals:f.away==="USER"?0:1}:{})}));
 const f=fixtures.find(g=>g.round===5&&[g.home,g.away].includes(c.clubId)),state={...c,starChallengerLeague:{season:c.season,clubId:c.clubId,entrants,fixtures}},key=c.season+"|cup|"+f.id+"|"+f.home+"|"+f.away;
 const out=FIFOSPlayerPacks.reward(state,[],f,key,()=>.5,0);assert.equal(out.matchRewards[key].specialBonus.ticket,7);assert.equal(out.matchRewards[key].specialBonus.ep,1500);assert.equal(FIFOSPlayerPacks.reward(out,[],f,key),out);
 // Finishing everyone with a 1-0 win for the user's club yields first place.
 const full=fixtures.map(g=>({...g,homeGoals:g.away===c.clubId?0:1,awayGoals:g.away===c.clubId?1:0})),last=full.find(g=>g.round===30&&[g.home,g.away].includes(c.clubId)),complete={...c,starChallengerLeague:{season:c.season,clubId:c.clubId,entrants,fixtures:full}},k=c.season+"|cup|"+last.id+"|"+last.home+"|"+last.away;
 assert.equal(R.forMatch(complete,last,k).ticket,38);
});
