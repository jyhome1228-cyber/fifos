"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const file of ["engine","competitions","onboarding-missions"])require("../game/"+file+".js");
const M=FIFOSOnboardingMissions;
const league={id:"ENG3",nameKo:"잉글랜드 3부 리그",ready:true,teams:Array.from({length:18},(_,i)=>({id:"C"+i}))};
const make=()=>({...FIFOSCore.createCareer("테스트",league,"C0","coach-qa"),welcomeTour:{version:2,step:0}});
test("coach tour follows real screens, persists only its own field, and resumes without regressing",()=>{
 let c=make();
 assert.match(M.tourView(c,{nameKo:"구단"},"overview",league),/18개 구단 · 팀당 34경기/);
 assert.match(M.tourView(c,{nameKo:"구단"},"overview",league),/1–2위 자동 승격/);
 for(const [step,tab,next] of [[1,"club","squad"],[2,"squad","market"],[3,"market","lineup"],[4,"lineup","match"],[5,"match",null]]){
  const prior=c;c=M.advanceTour(c,tab);assert.equal(c.welcomeTour.step,step);
  assert.deepEqual({...c,welcomeTour:prior.welcomeTour},prior);
  const copy=JSON.parse(JSON.stringify(c));assert.equal(M.tourStep(copy),step);
  const view=M.tourView(copy,{nameKo:"구단"},tab,league);
  assert.match(view,/수석 코치/);if(next)assert.ok(view.includes('data-onboard-tour="'+next+'"'));
  assert.equal(M.advanceTour(c,"overview"),c);
  assert.match(M.tourView(copy,{},"overview",league),/이어하기/);
 }
 assert.equal(M.tourView(c,{},"training",league),"");
 assert.match(M.tourView(c,{},"lineup",league,true),/data-onboard-tour="match" disabled/);
});
test("market is optional, skipping persists, replay is isolated, and completed games end first-match guidance",()=>{
 const c=make(),squad=M.advanceTour(c,"squad");
 assert.match(M.tourView(squad,{},"squad",league),/영입 건너뛰기/);
 const lineup=M.advanceTour(squad,"lineup");
 assert.equal(M.tourStep(lineup),4);
 const skip=M.dismissTour(lineup);assert.equal(M.tourStep(skip),null);
 assert.equal(M.advanceTour(skip,"match"),skip);assert.equal(M.tourView(skip,{},"overview",league),"");
 assert.equal(M.tourStep(M.restartTour(skip)),0);assert.deepEqual({...skip,welcomeTour:c.welcomeTour},c);
 const played={...lineup,fixtures:lineup.fixtures.map((f,i)=>i===lineup.fixtures.findIndex(f=>[f.home,f.away].includes(lineup.clubId))?{...f,homeGoals:0,awayGoals:0}:f)};
 assert.equal(M.tourStep(played),null);assert.equal(M.restartTour(played),played);assert.equal(M.tourView(played,{},"overview",league),"");
});
test("previous welcome tours remain compatible and old dismissed tours stay dismissed",()=>{
 const c=make();
 for(const step of [0,1,2]){
  const old={...c,welcomeTour:{version:1,step}};
  assert.equal(M.tourStep(old),step);
  assert.deepEqual(M.advanceTour(old,"match").welcomeTour,{version:2,step:5});
 }
 assert.equal(M.tourStep({...c,welcomeTour:{version:1,step:3}}),null);
 assert.equal(M.tourStep({...c,welcomeTour:undefined}),null);
});
test("completed welcome steps do not crowd revisited management screens",()=>{
 const c=M.advanceTour(make(),"match");
 assert.equal(M.tourView(c,{},"squad",league),"");
 assert.equal(M.tourView(c,{},"club",league),"");
 assert.match(M.tourView(c,{},"overview",league),/남은 첫 경기 준비/);
 assert.match(M.tourView(c,{},"lineup",league,true),/선발 변경 사항/);
});
