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
 extract("const SPATIAL_MINUTE_MS=","// A hidden browser tab"),
 extract("function addedMinutes(","function livePossession("),
 extract("function addedClockMinute(","function livePeriod("),
 extract("function broadcastVisible(","function phaseElapsed("),
 extract("function spatialVisible(s)","function refreshEventDock("),
 extract("const popupPriority=","function renderSpatialLive(")
].join("\n");

function setup({timeline=[],incidents=[],decisions=[],speed=1,view="3d",minute=13}){
 let step;
 const alerts=[],sounds=[],panels=[],dock=[];
 const report={timeline,decisions,incidents,home:{offsides:0},away:{offsides:0}};
 const s={fixture:{report},speed,minute,spatialProgress:0,spatialRevealed:0,spatialDecisions:0,spatialIncidents:0,matchView:view,matchViewStatus:view};
 const ctx={stadiumCaption(){},fatigueSub(){},liveSession:s,state:{page:"live"},spatialRAF:null,spatialLast:null,document:{hidden:false},
  live:FIFOSLive,match:FIFOSMatch,discipline:FIFOSDiscipline,el:{querySelector:()=>null},pitchController:{spatial(){}},
  window:{ForzaStadium:{event(e,stage){sounds.push(stage||e.type);},frame(){}},requestAnimationFrame(callback){step=callback;}},broadcastAlert(e){if(e)alerts.push(e);},refreshEventDock(s){dock.push(s.ruling?.stage);},spatialRefresh(s){panels.push(s.ruling?.stage);},showPitchGoal(){},beginFulltime(){}};
 vm.runInNewContext(playback+"\nspatialLoop(liveSession)",ctx);
 let time=0;
 step(0);
 return {s,alerts,sounds,panels,dock,frame(ms){step(time+=ms);},visible:()=>ctx.spatialVisible(s)};
}
for(const speed of [1,2,4]){
 const goal={minute:13,side:"home",at:.5,type:"goal",xg:.3};
 const {frame,s,visible,alerts}=setup({speed,view:"2d",timeline:[goal]});
 frame(3000/speed*.51);
 assert.equal(s.spatialProgress,.5);
 assert.equal(visible().home.goals,1);
 assert.ok(s.goalScene.durationMs>=950);
 frame(s.goalScene.durationMs-1);
 assert.equal(s.spatialProgress,.5);
 frame(5);
 assert.ok(!s.goalScene&&s.spatialProgress>.5);
 assert.deepEqual(alerts,[goal]);
 assert.equal(visible().home.goals,1);
}
for(const speed of [1,1.5,2,4])for(const view of ["2d","3d"])for(const result of ["confirmed","overturned"])for(const at of [.5,1]){
 const common={side:"home",minute:13,at,decisionId:"line",playerId:"ST",origin:{x:.8,y:.5},end:{x:1,y:.5}};
 const approved=result==="confirmed";
 const call={...common,type:"var",subject:"goal",reason:"offside",result};
 const miss={type:"miss",side:"away",minute:13,at:.05,xg:.03};
 const goal={...common,type:"goal",xg:.45};
 const {s,alerts,sounds,panels,dock,frame,visible}=setup({speed,view,decisions:[call],timeline:approved?[miss,goal]:[miss]});
 frame(3010/speed);
 assert.ok(s.goalScene&&!s.ruling);
 assert.equal(s.goalScene.event.playerId,"ST");
 assert.equal(s.goalScene.event.end,call.end);
 assert.ok(s.goalScene.event.provisional);
 assert.equal(s.goalScene.event.result,undefined);
 assert.equal(visible().home.goals,0);
 assert.equal(visible().home.varReviews,0);
 assert.equal(visible().home.offsides,0);
 assert.equal(visible().events.length,1);
 frame(s.goalScene.durationMs-1);
 assert.equal(s.spatialProgress,at);
 assert.ok(!s.ruling);
 assert.deepEqual(sounds,["goal"]);
 const before=panels.length;
 frame(1);
 // Only the overlay and the clock dock change at this transition.
 if(view==="3d")assert.equal(panels.length,before);
 assert.equal(dock.at(-1),"checking");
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
 assert.equal(panels.at(-1),"result");
 assert.equal(dock.at(-1),"result");
 if(view==="3d")assert.equal(dock.filter(stage=>stage==="checking").length,1);
 assert.equal(visible().home.goals,+approved);
 assert.equal(visible().home.varReviews,1);
 assert.equal(visible().home.offsides,+!approved);
 assert.ok(!s.goalScene);
 frame(s.ruling.durationMs+1);
 frame(3100/speed);
 assert.ok(!s.ruling&&!s.goalScene&&s.minute>13);
 assert.equal(visible().home.goals,+approved);
 assert.deepEqual(alerts.map(a=>a.stage||a.type),["goal","checking","result"]);
 assert.deepEqual(sounds,["goal","checking","result"]);
 assert.equal(visible().home.shots,+approved);
 assert.equal(s.fixture.report.timeline.length,1+Number(approved));
}
{
 const common={minute:13,at:.4,side:"away"};
 const {s,alerts,frame,visible}=setup({incidents:[{...common,type:"red"}],decisions:[{...common,type:"var",subject:"penalty",result:"confirmed"},{...common,type:"penalty"}]});
 frame(1240);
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
const context={minute:"90+3′",team:"A&B",moment:{score:"2 : 1",label:"역전골"}};
for(const stage of ["checking","check"]){
 const review=ui.ribbon({...event,stage,result:"confirmed"},context);
 assert.match(review,/VAR 판독 중/);
 assert.match(review,/90\+3′ &lt;선수&gt;/);
 assert.match(review,/A&amp;B/);
 assert.doesNotMatch(review,/골 취소|골 승인|79cm|2 : 1|역전골/);
}
const allowed=ui.ribbon({...event,stage:"result",result:"confirmed",marginM:-.2},context);
assert.match(allowed,/골 승인.*VAR · 온사이드.*2 : 1.*역전골/);
const denied=ui.ribbon({...event,stage:"result"},context);
assert.match(denied,/골 취소.*VAR · 오프사이드/);
assert.doesNotMatch(denied,/2 : 1|역전골/);
for(const result of ["confirmed","overturned"]){
 const penalty=ui.ribbon({...event,subject:"penalty",stage:"result",result},context);
 assert.match(penalty,result==="confirmed"?/페널티킥 인정/:/페널티킥 취소/);
 assert.doesNotMatch(penalty,/2 : 1|역전골/);
}
// A later goal in the completed report must never affect the live ribbon.
{
 const timeline=[{type:"goal",side:"home"},{type:"goal",side:"away",decisionId:"v1"},{type:"goal",side:"home"}];
 const ribbon={},dock={dataset:{}};
 const ctx={stadiumCaption(){},el:{querySelector:id=>id==="#broadcast-ruling"?ribbon:dock},window:{ForzaDecisionOverlay:ui},
  liveSession:{fixture:{report:{timeline}}},eventActor:()=>({name:"선수"}),eventMinute:()=>"87′"};
 vm.runInNewContext(extract("function goalMoment(","function showPitchGoal(")+extract("function broadcastAlert(","function selectPitchPlayer("),ctx);
 const call={...event,subject:"goal",result:"confirmed",decisionId:"v1"};
 ctx.broadcastAlert({...call,stage:"checking"});
 assert.doesNotMatch(ribbon.innerHTML,/fe-pitch-score/);
 ctx.broadcastAlert({...call,stage:"result"});
 assert.match(ribbon.innerHTML,/1 : 1.*동점골/);
 assert.doesNotMatch(ribbon.innerHTML,/2 : 1/);
 ctx.broadcastAlert({...call,stage:"result",decisionId:"unknown"});
 assert.doesNotMatch(ribbon.innerHTML,/fe-pitch-score/);
}
for(const [reason,label] of [["direct","직접 퇴장"],["second-yellow","경고 누적 퇴장"]]){
 const red={type:"red",reason};
 assert.ok(ui.render(red).includes(label)&&ui.ribbon(red).includes(label));
 assert.equal(ui.render(red).includes("<i></i>"),reason==="second-yellow");
}
console.log("Decision graphics passed: hidden verdict, flagged margin and two dismissal types.");
// Contact must be visible before the referee's call, even at 4x. The
// decision should not keep the ball or players frozen after the whistle.
for(const view of ["2d","3d"])for(const speed of [1,4]){
 const pk={type:"penalty",side:"home",minute:13,contactAt:.4,at:.5,offenderId:"CB",victimId:"ST",playerId:"RW"};
 const {frame,s,alerts}=setup({decisions:[pk],speed,view});
 frame(.36*3000/speed+204+250);
 assert.ok(s.spatialProgress>.4&&s.spatialProgress<.5);
 assert.equal(alerts.length,0);
 frame(265);
 assert.equal(alerts[0],pk);
 assert.ok(s.spatialProgress>=.5&&s.spatialProgress<.51);
 frame(150);
 assert.ok(s.spatialProgress>.52&&!s.ruling);
 assert.equal(alerts.length,1);
}

// The penalty whistle precedes the kick. Save and wide attempts must
// interrupt the award just like a goal, without incrementing the score.
for(const type of ["goal","save","miss"])for(const speed of [1,4]){
 const call={type:"penalty",minute:13,side:"home",at:.12,decisionId:"spot"};
 const kick={...call,type,restart:"penalty",xg:.78,at:.69};
 const {s,alerts,frame,visible}=setup({speed,timeline:[kick],decisions:[call]});
 frame(.12*3000/speed+10);
 assert.equal(alerts.at(-1).type,"penalty");
 assert.equal(visible().events.length,0);
 for(let n=0;n<28&&!s.ruling&&!s.goalScene;n++)frame(100);
 assert.equal(alerts.at(-1).type,type);
 assert.deepEqual(alerts.map(e=>e.type),["penalty",type]);
 assert.equal(visible().home.goals,Number(type==="goal"));
 assert.equal(s.spatialProgress,kick.at);
 const duration=(s.ruling||s.goalScene).durationMs;
 assert.ok(duration>=950);
 frame(duration-1);
 assert.ok(s.ruling||s.goalScene);
 frame(2);
 assert.ok(!s.ruling&&!s.goalScene);
}
