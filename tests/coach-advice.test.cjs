"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const n of ["engine","competitions","world-season","growth","onboarding-missions","operations-guide","career-journey","manager-book","season-plan","player-packs","enhancement","fitness","discipline","mindset","club-desk","coach-advice"])require("../game/"+n+".js");
const A=FIFOSCoachAdvice,teams=["A","B","C","D","E","F"],players=Array.from({length:16},(_,i)=>({id:"P"+i,nameKo:"선수 "+i,position:i===0?"GK":"CM",overall:65,age:25})),team={id:"A",players},plan={ids:players.slice(0,11).map(p=>p.id)};
const next={home:"A",away:"B",round:3};
let seq=0;
const create=()=>({id:"advice-"+ ++seq,manager:"QA",season:"2026/27",clubId:"A",leagueId:"ENG3",round:3,fixtures:FIFOSCore.schedule(teams),welcomeTour:{version:2,step:6},postMatchTour:{version:1,step:8},contracts:Object.fromEntries(players.map(p=>[p.id,{years:3,wage:300,renewedSeason:"2026/27"}]))});
function results(c,scores){let i=0;return {...c,round:scores.length+1,fixtures:c.fixtures.map(f=>{if(![f.home,f.away].includes(c.clubId)||i>=scores.length)return f;const [gf,ga]=scores[i++],home=f.home===c.clubId;return {...f,homeGoals:home?gf:ga,awayGoals:home?ga:gf};})};}
const rows=c=>FIFOSCompetitions.standings(teams,c.fixtures);
const model=(c,n=next,r=rows(c),p=plan)=>A.model(c,team,p,r,n);
const kind=(c,id,n=next,r=rows(c),p=plan)=>model(c,n,r,p).find(a=>a.id===id);
const after2=()=>results(create(),[[1,1],[1,1]]);
test("no coach prompt until the prior onboarding is finished; healthy team has no empty panel",()=>{
 const c=create();assert.equal(A.view(c,team,plan,rows(c),next),"");
 const mature=after2();assert.equal(A.view(mature,team,plan,rows(mature),next),"");
 const novice={...mature,postMatchTour:{version:1,step:2},fitness:{P1:50}};assert.equal(A.view(novice,team,plan,rows(novice),next),"");
});
test("contract, unavailable players and actual selected fatigue take priority and link to the real destination",()=>{
 let c=after2();c={...c,contracts:{...c.contracts,P0:{years:0,wage:300}},discipline:{P2:{injury:2},P3:{ban:1}},fitness:{P1:50,P2:40,P14:40}};
 const before=JSON.stringify(c),a=model(c);
 assert.deepEqual(a.map(x=>x.id),["contract","availability","fitness"]);
 assert.equal(a[0].action,"contracts");assert.match(a[0].copy,/선수 0/);
 assert.equal(a[1].action,"news");assert.match(a[1].copy,/부상 2경기/);assert.match(a[1].copy,/정지 1경기/);
 assert.equal(a[2].action,"condition");assert.match(a[2].copy,/선수 1 50/);assert.doesNotMatch(a[2].copy,/선수 2|선수 14/);
 assert.equal(JSON.stringify(c),before);
 assert.match(A.view(c,team,plan,rows(c),next),/다른 조언 2개/);
 const due={...after2(),contracts:Object.fromEntries(players.map((p,i)=>[p.id,{years:i<5?1:3,wage:300,renewedSeason:"2025/26"}]))};
 assert.match(kind(due,"contract").title,/5명/);
 assert.equal(kind({...due,settledContracts:true},"contract"),undefined);
 assert.equal(kind(c,"fitness",null),undefined);assert.equal(kind(c,"availability",null),undefined);
 assert.equal(kind({...after2(),fitness:{P14:40}},"fitness"),undefined);
});
test("real consecutive losses only; draws, wins, unplayed fixtures and previous appointment break the streak",()=>{
 let c=results(create(),[[0,3],[1,2],[0,1]]);
 assert.match(kind(c,"form").title,/3연패/);assert.match(kind(c,"form").copy,/1득점 · 6실점/);
 c=results(c,[[0,3],[1,2],[2,2]]);assert.equal(kind(c,"form"),undefined);
 c=results(c,[[1,0],[0,2],[0,1]]);assert.match(kind(c,"form").title,/2연패/);
 const moved={...c,journey:{appointmentSeason:c.season,appointmentRound:3,history:[]}};assert.equal(kind(moved,"form"),undefined);
 const skipped={...c,fixtures:c.fixtures.map(f=>f.round===2&&[f.home,f.away].includes(c.clubId)?{...f,homeGoals:null,awayGoals:null}:f)};assert.equal(kind(skipped,"form"),undefined);
});
test("promotion advice uses actual remaining league fixtures, cutoff rows, and playoff status",()=>{
 const c=results(create(),[[2,0],[2,0],[2,0],[2,0],[2,0]]);
 const r=[{id:"B",rank:1,points:16,p:5},{id:"A",rank:2,points:15,p:5},{id:"C",rank:3,points:13,p:5},{id:"D",rank:4,points:12,p:5},{id:"E",rank:5,points:8,p:5},{id:"F",rank:6,points:6,p:5}];
 assert.match(kind(c,"promotion",next,r).title,/자동 승격권/);
 assert.match(kind(c,"promotion",next,r).copy,/리그 5경기 남음/);
 const outside=r.map(x=>x.id==="A"?{...x,rank:5,points:9}:x);
 assert.match(kind(c,"promotion",next,outside).copy,/3점 차/);
 assert.equal(kind(c,"promotion",next,r.map(x=>x.id==="A"?{...x,rank:6,points:0}:x)),undefined);
 assert.equal(kind(c,"promotion",next,r.map(x=>x.id==="A"?{...x,p:4}:x)),undefined);
 assert.equal(kind({...c,leagueId:"ENG1"},"promotion",next,r),undefined);
 assert.equal(kind({...c,completedSeason:true},"promotion",next,r),undefined);
 assert.match(kind({...c,completedSeason:true},"promotion",{competition:"PO"},r).title,/승강 플레이오프/);
});
test("dismiss is career/browser-scoped, does not touch the save, restores on explicit reset, changed condition or three matches",()=>{
 let c={...after2(),fitness:{P1:61}},a=kind(c,"fitness"),before=JSON.stringify(c);
 A.dismiss(c,a.id,a.fingerprint);assert.deepEqual(A.visibleItems(c,model(c)),[]);
 assert.equal(JSON.stringify(c),before);assert.match(A.view(c,team,plan,rows(c),next),/조언 다시 보기/);
 assert.equal(A.visibleItems({...c,id:"another"},model(c)).length,1);
 A.clear(c);assert.equal(A.visibleItems(c,model(c)).length,1);
 A.dismiss(c,a.id,a.fingerprint);
 const changed={...c,fitness:{P1:50}};assert.equal(A.visibleItems(changed,model(changed)).length,1);
 A.dismiss(c,a.id,a.fingerprint);
 A.visibleItems({...c,fitness:{}},[]);assert.equal(A.visibleItems(c,model(c)).length,1);
 A.dismiss(c,a.id,a.fingerprint);
 c=results(c,[[1,1],[1,1],[1,1],[1,1],[1,1]]);
 assert.ok(A.visibleItems(c,model(c)).some(x=>x.id==="fitness"));
 A.dismiss(c,a.id,a.fingerprint);
 assert.ok(A.visibleItems({...c,season:"2027/28"},model(c)).some(x=>x.id==="fitness"));
});
