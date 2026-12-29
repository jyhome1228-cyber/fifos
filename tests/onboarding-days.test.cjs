"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const name of ["engine","growth","onboarding-missions","player-packs","enhancement"])require("../game/"+name+".js");
const M=FIFOSOnboardingMissions,P=FIFOSPlayerPacks,E=FIFOSEnhancement;
const date=Date.UTC(2026,11,27,14,59),day=86400000;
const career=()=>({id:"onboarding-days",manager:"Coach",clubId:"A",season:"2026/27",fixtures:[]});
const add=(c,n=1,g=1,a=0)=>({...c,fixtures:[...c.fixtures,...Array.from({length:n},(_,i)=>({round:c.fixtures.length+i+1,home:"A",away:"B",homeGoals:g,awayGoals:a}))]});
test("KST rollover, repeat login and skipped dates advance one day only",()=>{
 let c=M.visit(career(),date);assert.equal(M.dailyStatus(c).day,1);assert.equal(M.visit(c,date),c);
 assert.throws(()=>M.claimDaily(c,"day1"));assert.throws(()=>M.claimDaily(c,"day7"));
 c=M.visit(c,date+60000);assert.equal(M.dailyStatus(c).day,2);
 assert.equal(M.visit(c,date-1),c);c=M.visit(c,date+8*day);assert.equal(M.dailyStatus(c).day,3);
 assert.equal(M.dailyStatus(c).rows[0].open,true);assert.equal(M.dailyStatus(c).rows[3].open,false);
});
test("all seven milestones use real saved action ledgers and grant active EP rewards once and preserve old receipts",()=>{
 let c=M.visit(add(career(),1),date);assert.equal(M.dailyStatus(c).rows[0].progress,0);
 c=add(c);c=M.claimDaily(c,"day1");assert.equal(P.freeCount(c,"premium"),0);assert.equal(M.totals(c).ep,1000);
 c=M.visit(c,date+day);c=add(c,2);c=M.claimDaily(c,"day2");
 c=M.visit(c,date+2*day);c={...c,growth:{allocations:{P1:{pace:1}}}};c=M.claimDaily(c,"day3");
 c=M.visit(c,date+3*day);c=add(c);c=M.claimDaily(c,"day4");
 c=M.visit(c,date+4*day);c=add(c);c=M.claimDaily(c,"day5");
 c=M.visit(c,date+5*day);c=add(c,1,3);c=M.claimDaily(c,"day6");
 c=M.visit(c,date+6*day);c=add(c,3);c=M.claimDaily(c,"day7");
 c=JSON.parse(JSON.stringify(c));assert.equal(M.dailyStatus(c).claimed,7);assert.equal(M.visit(c,date+10*day),c);
 assert.deepEqual(M.totals(c),{tickets:0,ep:8000,packs:{}});
 for(const m of M.DAYS)assert.throws(()=>M.claimDaily(c,m.id));
 for(const id of ["premium","sc60","sc70","legendary","special85"])assert.equal(P.freeCount(c,id),0,id);
 const blank={...c,onboardingDays:undefined,fmMissionRewards:undefined};
 assert.equal(E.earned(c)-E.earned(blank),8000);assert.equal(P.earned(c).total-P.earned(blank).total,0);
 const legacy={...c,fmMissionRewards:undefined};
 assert.deepEqual(M.totals(legacy),{tickets:20,ep:1000,packs:{premium:1,sc60:1,sc70:1,legendary:1,special85:1}});
 for(const m of M.DAYS)assert.throws(()=>M.claimDaily(legacy,m.id));
});
test("earlier unfinished days remain available and fold preferences are independent",()=>{
 let c=M.visit(career(),date);c=M.visit(c,date+day);c=add(c,2);assert.equal(M.dailyStatus(c).rows[0].done,true);c=M.claimDaily(c,"day1");
 assert.match(M.view(c),/data-onboard-toggle="debut"/);assert.match(M.dailyView(c),/data-onboard-toggle="daily"/);
 M.toggle(c,"daily");assert.match(M.dailyView(c),/id="om-body-daily" hidden/);assert.doesNotMatch(M.view(c),/id="om-body-debut" hidden/);M.toggle(c,"daily");M.selectDay(c,"day7");assert.doesNotMatch(M.dailyView(c),/data-onboard-daily="day7"/);
});
