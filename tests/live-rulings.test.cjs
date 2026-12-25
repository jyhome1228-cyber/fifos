"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
for(const m of ["discipline","match","live"])require("../game/"+m+".js");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
function extract(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);
 return source.slice(a,b);
}
const playback=[
 extract("function addedMinutes(","function livePossession("),
 extract("function addedClockMinute(","function livePeriod("),
 extract("function broadcastVisible(","function phaseElapsed("),
 extract("function spatialVisible(s)","function refreshEventDock("),
 extract("const popupPriority=","function renderSpatialLive(")
].join("\n");

function setup({timeline=[],incidents=[],decisions=[],speed=1,view="3d",minute=13}){
 let step;
 const alerts=[];
 const report={timeline,decisions,incidents,home:{offsides:0},away:{offsides:0}};
 const s={fixture:{report},speed,minute,spatialProgress:0,spatialRevealed:0,spatialDecisions:0,spatialIncidents:0,matchView:view,matchViewStatus:view};
 const ctx={liveSession:s,state:{page:"live"},spatialRAF:null,spatialLast:null,document:{hidden:false},SPATIAL_MINUTE_MS:1500,
  live:FIFOSLive,match:FIFOSMatch,discipline:FIFOSDiscipline,el:{querySelector:()=>null},pitchController:{spatial(){}},
  window:{requestAnimationFrame(callback){step=callback;}},broadcastAlert(e){if(e)alerts.push(e);},refreshEventDock(){},spatialRefresh(){},showPitchGoal(){},beginFulltime(){}};
 vm.runInNewContext(playback+"\nspatialLoop(liveSession)",ctx);
 let time=0;
 step(0);
 return {s,alerts,frame(ms){step(time+=ms);},visible:()=>ctx.spatialVisible(s)};
}
for(const speed of [1,2,4]){
 const goal={minute:13,side:"home",at:.5,type:"goal",xg:.3};
 const {frame,s,visible}=setup({speed,view:"2d",timeline:[goal]});
 frame(1500/speed*.51);
 assert.equal(s.spatialProgress,.5);
 assert.equal(visible().home.goals,1);
 assert.ok(s.goalScene.durationMs>=950);
 frame(s.goalScene.durationMs-1);
 assert.equal(s.spatialProgress,.5);
 frame(5);
 assert.ok(!s.goalScene&&s.spatialProgress>.5);
 assert.equal(visible().home.goals,1);
}
for(const speed of [1,4])for(const view of ["2d","3d"])for(const result of ["confirmed","overturned"])for(const at of [.5,1]){
 const common={side:"home",minute:13,at,decisionId:"line"};
 const approved=result==="confirmed";
 const call={...common,type:"var",subject:"goal",reason:"offside",result};
 const miss={type:"miss",side:"away",minute:13,at:.05,xg:.03};
 const goal={...common,type:"goal",xg:.45};
 const {s,alerts,frame,visible}=setup({speed,view,decisions:[call],timeline:approved?[miss,goal]:[miss]});
 frame(1510/speed);
 assert.equal(s.ruling.stage,"checking");
 assert.equal(s.spatialProgress,at);
 assert.equal(visible().away.shots,1);
 assert.equal(visible().home.goals,0);
 assert.equal(visible().home.varReviews,0);
 assert.ok(!s.goalScene);
 frame(s.ruling.durationMs-1);
 assert.equal(visible().home.goals,0);
 frame(1);
 assert.equal(s.ruling.stage,"result");
 assert.equal(visible().home.goals,+approved);
 assert.equal(visible().home.varReviews,1);
 assert.equal(visible().home.offsides,+!approved);
 assert.equal(!!s.goalScene,approved);
 frame(s.ruling.durationMs+1);
 frame(1800);
 assert.ok(!s.ruling&&!s.goalScene&&s.minute>13);
 assert.equal(visible().home.goals,+approved);
 assert.deepEqual(alerts.map(a=>a.stage),["checking","result"]);
}
{
 const common={minute:13,at:.4,side:"away"};
 const {s,alerts,frame,visible}=setup({incidents:[{...common,type:"red"}],decisions:[{...common,type:"var",subject:"penalty",result:"confirmed"},{...common,type:"penalty"}]});
 frame(640);
 assert.equal(visible().incidents[0].type,"red");
 assert.equal(visible().decisions.length,0);
 frame(s.ruling.durationMs);
 assert.equal(s.ruling.stage,"checking");
 frame(s.ruling.durationMs);
 assert.equal(visible().decisions.length,1);
 frame(s.ruling.durationMs);
 assert.equal(visible().decisions.length,2);
 assert.deepEqual(alerts.map(a=>a.type),["red","var","var","penalty"]);
}
console.log("Live rulings passed: 2D, 3D, 1x, 4x, scoring, cancellation, minute boundaries and simultaneous red + penalty review.");
// A checking graphic cannot give away the result, even if the engine already knows it.
require("../game/decision-overlay.js");
const ui=ForzaDecisionOverlay;
const event={type:"var",subject:"goal",result:"overturned",marginM:.788,minute:87,playerName:"<선수>"};
const pending=ui.render({...event,stage:"checking"});
assert.match(pending,/VAR 판독 중/);
assert.doesNotMatch(pending,/79cm|골 취소|골 승인/);
const verdict=ui.render({...event,stage:"result"});
assert.match(verdict,/골 취소/);
assert.match(verdict,/79cm/);
assert.ok(verdict.includes("&lt;선수&gt;"));
assert.match(ui.ribbon({...event,stage:"result",result:"confirmed",marginM:-.1}),/골 승인/);
for(const [reason,label] of [["direct","직접 퇴장"],["second-yellow","경고 누적 퇴장"]]){
 const red={type:"red",reason};
 assert.ok(ui.render(red).includes(label)&&ui.ribbon(red).includes(label));
 assert.equal(ui.render(red).includes("<i></i>"),reason==="second-yellow");
}
console.log("Decision graphics passed: hidden verdict, flagged margin and two dismissal types.");
