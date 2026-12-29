"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
for(const n of ["engine","competitions","world-season","growth","onboarding-missions","operations-guide","career-journey","manager-book","season-plan","player-packs","enhancement"])require("../game/"+n+".js");
const M=FIFOSOnboardingMissions,P=FIFOSSeasonPlan,B=FIFOSManagerBook,E=FIFOSEnhancement;
const world=[1,2,3,4].map(t=>({id:"ENG"+t,nameKo:"잉글랜드 "+t+"부",ready:true,teams:["A","B","C","D","E","F"].map(id=>({id}))}));
const team={id:"A",players:[{id:"Y",nameKo:"유망주",age:21}]};
const make=()=>({id:"s4",clubId:"A",manager:"QA",season:"2026/27",leagueId:"ENG3",round:1,fixtures:FIFOSCore.schedule(["A","B","C","D","E","F"]),welcomeTour:{version:2,step:6},postMatchTour:{version:1,step:8}});
const wins=(c,n)=>{let i=0;return {...c,fixtures:c.fixtures.map(f=>{if(![f.home,f.away].includes(c.clubId)||i++>=n)return f;const home=f.home===c.clubId,side=home?"home":"away";return {...f,homeGoals:home?2:0,awayGoals:home?0:2,report:{ratings:{[side]:[["Y","ST",90]]}}};})};};
const rows=c=>FIFOSCompetitions.standings(world[2].teams.map(t=>t.id),c.fixtures);
test("coach plan starts after two completed games and only after previous tour",()=>{
 let c=M.syncSeason(make(),team.players);
 assert.equal(P.visible(c),false);
 c=M.syncSeason(wins(c,2),team.players);
 assert.equal(P.visible(c),true);assert.equal(P.visible({...c,postMatchTour:{version:1,step:4}}),false);
 const before=JSON.stringify(c),html=P.view(c,world[2],team,world,rows(c));
 for(const t of ["수석 코치","시즌 목표","3부","2부","1부","유망주","리그 출전 2 / 5","data-season-plan=\"missions\"","data-growth-go=\"Y\"","data-tab=\"achievements\""])assert.ok(html.includes(t),t);
 assert.equal(JSON.stringify(c),before);
 assert.deepEqual(P.model(c,world[2],team,world,rows(c)).route.map(r=>r.id),["ENG3","ENG2","ENG1"]);
});
test("engine-recorded league challenges, promotion history, growth progress and EP receipt projection",()=>{
 let c=M.syncSeason(make(),team.players);c=M.syncSeason(wins(c,5),team.players);
 c=M.syncSeason({...c,growth:{allocations:{Y:{pace:2}}}},team.players);
 let x=P.model(c,world[2],team,world,rows(c));assert.equal(x.youth.done,true);assert.equal(x.ready,3);
 const before=E.earned(c);c=M.claimSeason(c,c.season,"streak3");assert.equal(E.earned(c)-before,1000);assert.throws(()=>M.claimSeason(c,c.season,"streak3"));
 const old=c.season;const h={season:old,clubId:"A",ownLeague:"ENG3",newLeague:"ENG2",tables:{ENG3:[{id:"A",rank:1,w:5,d:0,l:0,gf:10,ga:0}]},managedStats:{w:5,d:0,l:0,gf:10,ga:0}};
 c=M.syncSeason({...c,season:"2027/28",leagueId:"ENG2",clubId:"B",fixtures:[],seasonHistory:[h]},[]);
 assert.equal(M.seasonRows(c,old).find(r=>r.id==="promotion").done,true);
 const book=B.summarize(c);assert.equal(book.promotions.length,1);assert.equal(book.total.w,5);assert.equal(book.path.second,old);
 const route=P.road(c,world,book.records);assert.equal(route.find(r=>r.id==="ENG2").season,old);
 assert.equal(M.seasonRows(c,old).find(r=>r.id==="streak3").claimed,true);
 assert.equal(P.road({...make(),leagueId:"ENG1"},world,[]).length,1);
});
test("AI results before appointment cannot count as manager league wins or appearances",()=>{
 const c={...wins(make(),5),journey:{appointmentSeason:"2026/27",appointmentRound:4,history:[]}};
 const next=M.syncSeason(c,team.players);
 assert.equal(M.seasonRows(next).find(r=>r.id==="wins10").progress,2);
 assert.equal(M.seasonRows(next).find(r=>r.id==="youth").best.played,2);
 assert.equal(B.summarize(next).league.w,2);
});
