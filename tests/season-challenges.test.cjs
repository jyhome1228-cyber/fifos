"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const x of ["engine","competitions","world-season","growth","onboarding-missions","player-packs","enhancement"])require("../game/"+x+".js");
const M=FIFOSOnboardingMissions,P=FIFOSPlayerPacks,E=FIFOSEnhancement;
const players=[{id:"Y",age:21,nameKo:"유망주"},{id:"OLD",age:24,nameKo:"선배"},{id:"BENCH",age:20,nameKo:"후보"}];
const make=(leagueId="ENG4")=>({id:"qa",clubId:"A",manager:"QA",leagueId,season:"2026/27",fixtures:FIFOSCore.schedule(["A","B","C","D","E","F"])});
function wins(c,n){let count=0;return {...c,fixtures:c.fixtures.map(f=>{if(![f.home,f.away].includes("A")||count++>=n)return f;const h=f.home==="A",side=h?"home":"away";return {...f,homeGoals:h?2:0,awayGoals:h?0:2,report:{ratings:{[side]:[["Y","CM",90],["OLD","ST",90],["BENCH","GK",0]]},growthBench:{clubId:"A",ids:["BENCH"]}}}})}}
const row=(c,id,season=c.season)=>M.seasonRows(c,season).find(m=>m.id===id);
test("streak, youth and season rewards are earned from actual fixture and allocation records",()=>{
 let c=M.syncSeason(make(),players);assert.equal(M.syncSeason(c,players),c);assert.throws(()=>M.claimSeason(c,c.season,"title"));
 c=M.syncSeason(wins(c,5),players);assert.equal(row(c,"streak3").done,true);assert.equal(row(c,"streak5").done,true);assert.equal(row(c,"youth").done,false);
 c={...c,growth:{allocations:{OLD:{pace:2},BENCH:{pace:2}}}};c=M.syncSeason(c,players);assert.equal(row(c,"youth").done,false,"older player and unused substitute do not count");
 c={...c,growth:{allocations:{Y:{pace:2},OLD:{pace:2}}}};c=M.syncSeason(c,players);assert.equal(row(c,"youth").done,true);
 for(const id of ["youth","streak3","streak5"]){c=M.claimSeason(c,c.season,id);assert.throws(()=>M.claimSeason(c,c.season,id));}
 assert.equal(P.freeCount(c,"sc60"),0);assert.equal(P.freeCount(c,"sc70"),0);assert.equal(M.totals(c).tickets,0);assert.equal(M.totals(c).ep,3000);
 assert.equal(M.totals(JSON.parse(JSON.stringify(c))).ep,3000);
 const legacy={...c,fmMissionRewards:undefined};const key=M.packKeys(legacy,"sc70")[0];assert.ok(key);assert.equal(P.freeCount({...legacy,specialPacks:{history:[{packId:"sc70",playerId:"P",matchKey:key}]}},"sc70"),0);
});
test("final title, actual promotion only after history, prior rewards survive rollover",()=>{
 let c=M.syncSeason(make(),players);c=wins(c,10);c={...c,fixtures:c.fixtures.map(f=>Number.isInteger(f.homeGoals)?f:{...f,homeGoals:0,awayGoals:0})};
 c=M.syncSeason(c,players);assert.equal(row(c,"title").done,false,"not final yet");
 c=M.syncSeason({...c,completedSeason:true},players);assert.equal(row(c,"title").done,true);assert.equal(row(c,"promotion").done,false);assert.equal(row(c,"wins10").done,true);
 const beforeTitle=E.earned(c);c=M.claimSeason(c,c.season,"title");assert.equal(E.earned(c)-beforeTitle,6000);
 const previous=c.season,history={season:previous,ownLeague:"ENG4",newLeague:"ENG3",tables:{ENG4:[{id:"A",rank:1,p:10,w:10}]}};
 c=M.syncSeason({...c,season:"2027/28",leagueId:"ENG3",completedSeason:false,fixtures:[],seasonHistory:[history]},players);
 assert.equal(row(c,"promotion",previous).done,true);assert.equal(row(c,"title",previous).claimed,true);const beforePromotion=E.earned(c);c=M.claimSeason(c,previous,"promotion");assert.equal(M.totals(c).tickets,0);assert.equal(E.earned(c)-beforePromotion,3000);assert.throws(()=>M.claimSeason(c,previous,"promotion"));
 assert.equal(row(c,"streak3").progress,0);assert.equal(row(c,"promotion").done,false);
 assert.equal(M.seasonRows(M.syncSeason(make("ENG1"),players)).some(m=>m.id==="promotion"),false);
 assert.equal(M.seasonRows(M.syncSeason(make("ENG1"),players)).some(m=>m.id==="top4"),true);
});
test("tour step and season selector markup",()=>{let c=M.syncSeason({...make(),welcomeTour:{version:1,step:0}},players);const guide=M.tourView(c,{nameKo:"구단"},"overview");assert.match(guide,/첫 경기 준비/);assert.match(guide,/data-onboard-tour="done"/);assert.doesNotMatch(guide,/data-onboard-tour="club"|coach-guide-next|<dialog/);assert.match(M.tourView(c,{nameKo:"구단"},"lineup"),/data-onboard-tour="match"/);assert.equal(M.tourView(M.dismissTour(c),{nameKo:"구단"},"overview"),"");assert.match(M.seasonView(c),/시즌 도전 미션/);M.toggle(c,"season");assert.match(M.seasonView(c),/id="om-body-season" hidden/);});

