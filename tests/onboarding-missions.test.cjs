"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const name of ["engine","growth","onboarding-missions","player-packs","enhancement"])require("../game/"+name+".js");
const M=FIFOSOnboardingMissions,P=FIFOSPlayerPacks,E=FIFOSEnhancement,G=FIFOSGrowth;
const career=()=>({id:"onboarding",manager:"Coach",clubId:"A",season:"2026/27",fixtures:[]});
const full=()=>({...career(),lineup:{ids:Array.from({length:11},(_,i)=>"P"+i)},specialPacks:{history:[{packId:"standard",playerId:"P0"}]},fixtures:[{home:"A",away:"B",homeGoals:1,awayGoals:0}],growth:{version:1,allocations:{P0:{pace:1}}}});
test("onboarding derives milestones from real saved actions; no pre-completion claim",()=>{
 const c=career();assert.equal(M.status(c).finished,1);assert.throws(()=>M.claim(c,"growth"));assert.throws(()=>M.claim(c,"complete"));
 assert.equal(M.status({...c,specialPacks:{history:[{packId:"trade",playerId:"P"}]}}).finished,1);
 const played={...c,fixtures:[{home:"B",away:"A",homeGoals:2,awayGoals:1}]};
 assert.equal(M.facts(played).match,true);assert.equal(M.facts(played).win,false);assert.equal(M.facts(played).lineup,true);
 assert.equal(M.status({...c,growth:{allocations:{P0:{pace:0}}}}).finished,1);
 assert.equal(M.status(full()).finished,6);
});
test("claims award EP exactly once after reload; old pack/ticket receipts stay compatible",()=>{
 let c=full();const oldEP=E.earned(c),oldTickets=P.earned(c).total;
 for(const m of M.MISSIONS){c=M.claim(c,m.id);assert.throws(()=>M.claim(c,m.id));}
 assert.equal(M.status(c).finalReady,true);c=M.claim(c,"complete");c=JSON.parse(JSON.stringify(c));
 assert.equal(E.earned(c)-oldEP,5500);assert.equal(P.earned(c).total-oldTickets,0);
 assert.equal(P.freeCount(c,"premium"),0);assert.equal(P.freeCount(c,"legendary"),0);
 assert.throws(()=>M.claim(c,"complete"));assert.equal(M.status(c).finalClaimed,true);
 const legacy={...c,fmMissionRewards:undefined};assert.equal(P.freeCount(legacy,"legendary"),1);assert.equal(M.totals(legacy).tickets,20);
});
test("legacy career history and season turnover retain mission entitlement",()=>{
 let c={...career(),seasonHistory:[{ownLeague:"ENG4",tables:{ENG4:[{id:"A",p:34,w:12}]}}]};assert.equal(M.facts(c).win,true);
 c=M.claim(c,"match");const next={...c,season:"2027/28",fixtures:[]};assert.equal(M.totals(next).tickets,0);assert.equal(M.totals(next).ep,500);assert.throws(()=>M.claim(next,"match"));
});
test("markup exposes mission status, actionable tabs and growth instruction",()=>{
 const html=M.view(career());assert.match(html,/신규 감독 미션/);assert.match(html,/data-tab="training"/);assert.match(html,/성장 포인트 1 PT/);assert.match(html,/aria-valuenow="1"/);assert.match(M.lineupGuide(career(),false),/data-onboard-lineup/);
});
