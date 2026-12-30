"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const file of ["engine","competitions","onboarding-missions"])require("../game/"+file+".js");
const M=FIFOSOnboardingMissions;
const league={id:"ENG3",nameKo:"잉글랜드 3부 리그",ready:true,teams:Array.from({length:18},(_,i)=>({id:"C"+i}))};
const make=()=>({...FIFOSCore.createCareer("테스트",league,"C0","coach-qa"),welcomeTour:{version:2,step:0}});
test("coach tour follows real screens, persists only its own field, and resumes without regressing",()=>{
 let c=make();
 const intro=M.tourView(c,{nameKo:"구단"},"overview",league);
 assert.match(intro,/기본 선발이 준비됐습니다/);
 assert.match(intro,/data-onboard-tour="done"/);
 assert.doesNotMatch(intro,/coach-guide-next/,"the existing home match button is the primary action");
 for(const [step,tab] of [[1,"club"],[2,"squad"],[3,"market"],[4,"lineup"],[5,"match"]]){
  const prior=c;c=M.advanceTour(c,tab);assert.equal(c.welcomeTour.step,step);
  assert.deepEqual({...c,welcomeTour:prior.welcomeTour},prior);
  const copy=JSON.parse(JSON.stringify(c));assert.equal(M.tourStep(copy),step);
  const view=M.tourView(copy,{nameKo:"구단"},tab,league);
  if(step<4)assert.equal(view,"","the compact guide stays off management screens");
  else{
   assert.match(view,/수석 코치/);
   assert.ok(view.includes('data-coach-tour-index="'+step+'"'));
   if(tab==="lineup")assert.match(view,/data-onboard-tour="match"\s*>경기 준비/);
   if(tab==="match")assert.match(view,/상대 팀을 확인하고 경기 시작/);
  }
  assert.equal(M.advanceTour(c,"overview"),c);
  assert.ok(M.tourView(copy,{},"overview",league).includes('data-coach-tour-index="'+step+'"'));
 }
 assert.equal(M.tourView(c,{},"training",league),"");
 assert.match(M.tourView(c,{},"lineup",league,true),/data-onboard-tour="match" disabled/);
});
test("market is optional, skipping persists, replay is isolated, and completed games end first-match guidance",()=>{
 const c=make(),squad=M.advanceTour(c,"squad");
 assert.equal(M.tourView(squad,{},"squad",league),"");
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
 assert.match(M.tourView(c,{},"overview",league),/첫 경기 준비/);
 assert.match(M.tourView(c,{},"lineup",league,true),/변경한 선발을 저장하거나 취소/);
});
