const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../game.js"),"utf8");
const context={window:{},esc:String,live:{SPEEDS:[1.5,2,4],snapshot:()=>({events:[],home:{goals:1},away:{goals:1}})},byClub:id=>({nameKo:id}),logo:()=>"",matchSideBadge:()=>"",button:(label,action)=>'<button data-action="'+action+'">'+label+'</button>'};
vm.createContext(context);
for(const [a,b] of [["function addedMinutes(","function broadcastCommands("],["function broadcastControls(","function liveFrame("]])vm.runInContext(source.slice(source.indexOf(a),source.indexOf(b)),context);
const cases=[
 [{minute:0},"00′"],[{minute:1},"01′"],[{minute:45,halftimeBreak:true,halftimeShown:true},"45′"],
 [{minute:45,secondKickoffDeadline:true,halftimeShown:true},"01′"],[{minute:45,halftimeShown:true},"01′"],
 [{minute:46},"01′"],[{minute:55},"10′"],[{minute:89},"44′"],[{minute:90,finished:true},"45′"],
 [{minute:45,stoppageMinute:2},"45′ + 2′"],[{minute:90,stoppageMinute:3},"45′ + 3′"],[{minute:92},"45′ + 2′"]
];
for(const [s,expected] of cases)assert.equal(context.formatLiveClock(s),expected,JSON.stringify(s));
assert.equal(context.livePhase({minute:45,halftimeShown:true}),"후반전");
const state={minute:55,fixture:{home:"홈",away:"원정"},previous:{clubId:"홈"},speed:2};
const score=context.broadcastScore(state);
assert.match(score,/후반전 <b>10′<\/b>/);
assert.match(score,/aria-valuenow="61"/);
assert.doesNotMatch(context.broadcastControls(state),/최종 결과 보기|live-skip/);
assert.match(context.broadcastControls(state),/일시정지/);
assert.match(context.broadcastControls(state),/4×/);
assert.match(context.broadcastControls(state),/data-speed="2" class="active" aria-pressed="true"/);
assert.match(context.broadcastControls(state),/1\.5×/);
assert.doesNotMatch(context.broadcastControls(state),/data-speed="1"/);
assert.match(context.broadcastControls({...state,finished:true,saveError:true}),/결과 저장 재시도/);
assert.doesNotMatch(source,/case "live-skip"/);
console.log("PASS: kickoff, half-relative clock, stoppage formatting, absolute progress, controls and result recovery");
