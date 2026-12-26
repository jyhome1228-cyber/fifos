"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const context={livePhase:()=>"후반전",formatLiveClock:()=>"20′",broadcastProgress:()=>50,minuteSpan:()=>1,byClub:id=>({nameKo:id}),logo:()=>'',esc:String,eventMinute:e=>e.minute+"′",phaseElapsed:()=>0,live:{snapshot:()=>snap(0,1)}};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf("function broadcastDismissals("),source.indexOf("function broadcastCommands(")),context);
vm.runInContext(source.slice(source.indexOf("function pitchEndMarkup("),source.indexOf("function broadcastPhaseScene(")),context);
const {aggregateScoreMarkup,broadcastScore,pitchEndMarkup}=context;
const snap=(home,away)=>({home:{goals:home},away:{goals:away},events:[],incidents:[]});
const first={leg:1,home:"A",away:"B",homeGoals:2,awayGoals:1};
const second={leg:2,home:"B",away:"A",firstHome:2,firstAway:1,homeGoals:4,awayGoals:6};
const live=(f,h,a)=>broadcastScore({minute:20,fixture:f},snap(h,a));
test("first leg starts 0:0 and tracks only revealed goals",()=>{
 assert.match(aggregateScoreMarkup(first),/1차전 합산 스코어 0 대 0/);
 assert.match(live(first,1,0),/1차전 합산 스코어 1 대 0/);
});
test("second leg reverses first-leg sides and does not reveal simulated fulltime goals",()=>{
 assert.match(aggregateScoreMarkup(second),/2차전 합산 스코어 1 대 2/);
 assert.match(live(second,0,0),/2차전 합산 스코어 1 대 2/);
 assert.match(live(second,1,0),/2차전 합산 스코어 2 대 2/);
 assert.match(live(second,2,0),/2차전 합산 스코어 3 대 2/);
 assert.match(live(second,2,1),/2차전 합산 스코어 3 대 3/);
});
test("fulltime outcome distinguishes match result from aggregate result",()=>{
 assert.match(pitchEndMarkup("fulltime",{fixture:second,ownHome:false,minute:90,cupBase:{}}),/합산 승리/);
 context.live.snapshot=()=>snap(1,0);
 assert.match(pitchEndMarkup("fulltime",{fixture:second,ownHome:true,minute:90,cupBase:{}}),/합산 동점 · 승부차기 진행/);
});
test("single-leg games and missing first-leg scores are not given fabricated aggregates",()=>{
 assert.equal(aggregateScoreMarkup({home:"A",away:"B"}),"");
 assert.equal(aggregateScoreMarkup({leg:2,firstHome:0}),"");
 assert.doesNotMatch(live({home:"A",away:"B"},2,0),/fe-aggregate-score/);
});
test("aggregate component is wired to preparation, match preview, and fulltime report",()=>{
 assert.match(source,/function matchPrepFixture[\s\S]*?aggregateScoreMarkup\(f\)/);
 assert.match(source,/function prematchPreview[\s\S]*?aggregateScoreMarkup\(s.fixture\)/);
 assert.match(source,/function matchReport[\s\S]*?aggregateScoreMarkup\(f,f.homeGoals,f.awayGoals\)/);
 const css=fs.readFileSync(require.resolve("../game/matchday-ui.css"),"utf8");
 assert.match(css,/@media\(max-width:560px\)[\s\S]*?\.fe-aggregate-score/);
});
