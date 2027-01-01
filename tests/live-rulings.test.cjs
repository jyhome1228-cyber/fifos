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

function setup({timeline=[],incidents=[],decisions=[],speed=1,view="3d",minute=13,frames,addedTime}){
 let step;
 const alerts=[],sounds=[];
 const report={timeline,decisions,incidents,addedTime,home:{offsides:0},away:{offsides:0}};
 const s={fixture:{report},speed,minute,frames,spatialProgress:0,spatialRevealed:0,spatialDecisions:0,spatialIncidents:0,matchView:view,matchViewStatus:view};
 const ctx={stadiumCaption(){},fatigueSub(){},liveSession:s,state:{page:"live"},spatialRAF:null,spatialLast:null,document:{hidden:false},
  live:FIFOSLive,match:FIFOSMatch,discipline:FIFOSDiscipline,el:{querySelector:()=>null},pitchController:{spatial(){}},
  window:{ForzaStadium:{event(e,stage){sounds.push(stage||e.type);},frame(){}},requestAnimationFrame(callback){step=callback;}},broadcastAlert(e){if(e)alerts.push(e);},refreshEventDock(){},spatialRefresh(){},showPitchGoal(){},beginFulltime(){}};
 vm.runInNewContext(playback+"\nspatialLoop(liveSession)",ctx);
 let time=0;
 step(0);
 return {s,alerts,sounds,frame(ms){step(time+=ms);},visible:()=>ctx.spatialVisible(s),
  clock:()=>ctx.playedClock(s),penaltyRate:ctx.penaltyPlayRate,resume(){s.paused=false;ctx.spatialLast=null;ctx.spatialLoop(s);step(time);}};
}
const {test}=require("node:test");
const frames=Array.from({length:90},()=>[{},{}]);
const shot={minute:13,at:.94,side:"home",type:"miss",xg:.11,origin:{x:.85,y:.5},end:{x:1,y:.44}};
// Normal playback uses successive draws. Single long frames exercise the
// separate hitch budget, which intentionally carries time to later draws.
function play(h,ms){
 while(ms>0){const dt=Math.min(10,ms);h.frame(dt);ms-=dt;}
}
function advanceUntil(h,until){
 for(let t=0;t<=8000;t+=10){
  if(until())return t;
  const before=h.clock();h.frame(10);
  assert.ok(h.clock()>before||h.s.goalScene||h.s.ruling,"the ball clock must keep moving");
 }
 assert.fail("playback stalled");
}
test("wide shots, saves, blocks and woodwork play through a minute change without a cut or duplicate event",()=>{
 // Milliseconds from impact to the end of the moving reaction at each
 // selectable speed. Allow a couple of frames for the two eased edges.
 for(const view of ["2d","3d"])for(const [index,speed] of [1.5,2,4].entries())for(const [attrs,tail,ms] of [
  [{},.18,[430,380,300]],[{nearMiss:true},.20,[510,450,360]],[{woodwork:"bar"},.20,[530,460,380]],
  [{type:"save"},.22,[550,480,380]],[{type:"save",contact:{parry:true}},.18,[420,370,290]],[{blocked:true},.12,[270,240,180]]
 ]){
  const e=Object.freeze({...shot,...attrs});
  const h=setup({timeline:[e],frames,view,speed});
  advanceUntil(h,()=>h.s.spatialRevealed===1);
  const duration=advanceUntil(h,()=>h.clock()>=12+e.at+tail-1e-8);
  assert.ok(Math.abs(duration-ms[index])<=25,JSON.stringify({duration,attrs,speed}));
  assert.equal(h.s.minute,14);
  advanceUntil(h,()=>h.clock()>=13.25);
  const then=h.clock();play(h,60);
  assert.ok(Math.abs(h.clock()-then-60*speed/3000)<1e-8);
  assert.deepEqual(h.sounds,[e.type]);
  assert.equal(h.visible().home.shots,1);
  assert.equal(h.visible().home.goals,0);
 }
});
test("shot approaches follow the selected speed without a fixed slow-motion floor or a surge before goals",()=>{
 for(const [index,speed] of [1.5,2,4].entries())for(const [attrs,lead,ms] of [
  [{},.12,[270,225,165]],[{chip:true},.43,[990,840,625]],[{chance:"header"},.26,[595,510,375]],
  [{curl:2.8},.17,[385,330,240]],[{woodwork:"post"},.19,[435,370,265]]
 ]){
  const e={...shot,...attrs};
  const h=setup({speed,frames,timeline:[e]});
  const elapsed=advanceUntil(h,()=>h.s.spatialRevealed===1);
  const flight=elapsed-(e.at-lead)*3000/speed;
  assert.ok(Math.abs(flight-ms[index])<=20,JSON.stringify({speed,attrs,flight}));
  if(!attrs.woodwork){
   const goal=setup({speed,frames,timeline:[{...e,type:"goal",playerId:"ST"}]});
   assert.equal(advanceUntil(goal,()=>goal.s.goalScene),elapsed);
   assert.equal(goal.s.spatialProgress,e.at);
  }
 }
});
test("a chip spanning two minutes eases in before the boundary and only once",()=>{
 for(const speed of [1.5,2,4]){
  function time(at){
   const h=setup({speed,frames,timeline:[{...shot,at,chip:true}]});
   return advanceUntil(h,()=>h.s.spatialRevealed===1)-at*3000/speed;
  }
  const next=setup({speed,frames,timeline:[{...shot,minute:14,at:.16,chip:true}]});
  const spent=advanceUntil(next,()=>next.s.minute===14&&next.s.spatialRevealed===1);
  assert.ok(Math.abs(spent-1.16*3000/speed-time(.76))<=15);
  assert.deepEqual(next.sounds,["miss"]);
 }
});
test("a penalty keeps its run-up, accelerates only after the recorded strike and releases a parry",()=>{
 const {penaltyRate}=setup({frames});
 for(const speed of [1.5,2,4]){
  const base=3000/speed,kickClock=13.02,run={kickClock};
  assert.equal(penaltyRate(null,13,base),3400);
  assert.equal(penaltyRate({},13,base),5400);
  assert.equal(penaltyRate(run,12.99,base),5400);
  assert.equal(penaltyRate(run,kickClock,base),5400);
  const flight=penaltyRate(run,13.05,base);
  assert.ok(flight>=3100&&flight<=4000&&penaltyRate(run,13.03,base)>flight);
  Object.assign(run,{parried:true,resultClock:13.1});
  assert.equal(penaltyRate(run,13.1,base),flight);
  assert.equal(penaltyRate(run,13.19,base),base);
 }
});
test("additional time, slow frames and a pause do not discard the moving shot or leak into the second half",()=>{
 const e={...shot,minute:45,at:.25};
 const h=setup({minute:45,addedTime:{first:{minutes:3}},speed:4,timeline:[e],frames});
 h.frame(2500);
 assert.ok(h.clock()>44&&h.clock()<44.04,"a hitch cannot consume the entire approach");
 advanceUntil(h,()=>h.clock()>44.88);
 assert.ok(h.clock()<45);
 advanceUntil(h,()=>h.s.spatialRevealed===1);
 const at=h.clock();h.s.paused=true;h.frame(3000);h.resume();
 assert.equal(h.clock(),at);
 h.frame(1100);
 assert.ok(h.clock()>at&&h.clock()-at<.04);
 advanceUntil(h,()=>h.clock()>45.3);
 assert.equal(h.s.minute,45);
 assert.deepEqual(h.sounds,["miss"]);
 const after=setup({minute:46,speed:4,timeline:[{...shot,minute:45,at:.997}],frames});
 play(after,75);assert.ok(Math.abs(after.s.spatialProgress-.1)<1e-8);
});
test("a follow-up shot can score during a parry and a hitch cannot skip the net or the subsequent VAR",()=>{
 for(const approved of [true,false]){
  const save={...shot,type:"save",at:.4,contact:{parry:true}};
  const goal={...shot,type:"goal",at:.48,playerId:"ST",decisionId:"tight"};
  const call={...goal,type:"var",subject:"goal",result:approved?"confirmed":"overturned"};
  const h=setup({speed:4,timeline:approved?[save,goal]:[save],decisions:[call],frames});
  advanceUntil(h,()=>h.s.spatialRevealed===1);
  const continued=advanceUntil(h,()=>h.s.goalScene);
  assert.ok(continued>=105&&continued<=145);
  assert.ok(Math.abs(h.s.spatialProgress-.48)<1e-8);
  assert.equal(h.visible().home.goals,0);
  h.frame(1200);assert.equal(h.s.goalScene.elapsedMs,125);
  for(let i=0;i<40&&!h.s.ruling;i++)h.frame(100);
  assert.equal(h.s.ruling.stage,"checking");assert.equal(h.visible().home.goals,0);
  h.frame(h.s.ruling.durationMs);
  assert.equal(h.visible().home.goals,+approved);
  assert.deepEqual(h.sounds,["save","goal","checking","result"]);
 }
});
test("wide and deep free-kick runs and deliveries remain visible at every speed, while the direct wall is unchanged",()=>{
 for(const m of ["referees","engine","competitions","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","roster"])require("../game/"+m+".js");
 const [home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
 const opts={endMinute:0,seed:"test-playback",homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced"};
 for(const [x,y,direct] of [[80,5,false],[62,35,false],[82,34,true]]){
  const w=FIFOSSpatial.run(home,away,opts).world;
  const p=w.players.find(p=>p.row===3&&p.side==="home");
  w.restart={side:"home",kind:"freekick",direct,takerId:p.id,point:{x,y},left:0};
  Object.assign(w.ball,{x,y,z:0,side:"home",owner:null,flight:null,vx:0,vy:0,vz:0});
  const r=FIFOSSpatial.run(home,away,{...opts,previous:w,endMinute:1,captureFrames:true});
  const samples=r.frames[0],cross=samples.find(f=>f.trail?.restart==="freekick"&&f.trail.cross);
  const call={type:"freekick",minute:1,side:"home",delivery:!direct,direct,at:0};
  for(const speed of [1.5,2,4]){
   const h=setup({speed,minute:1,frames:r.frames,decisions:[call],timeline:r.timeline});
   if(direct){
    assert.ok(samples.some(f=>f.restart?.wall)&&!cross);
    play(h,120);assert.ok(Math.abs(h.clock()-120*speed/3000)<1e-8);
    continue;
   }
   assert.ok(samples[0].restart.delivery&&cross);
   const touch=samples.find(f=>f.step>cross.step&&!f.trail?.cross);
   const at=f=>f.step/samples.at(-1).step;
   const run=advanceUntil(h,()=>h.clock()>=at(cross)-1e-8);
   const flight=advanceUntil(h,()=>h.clock()>=at(touch)-1e-8);
   assert.ok(run>=1350&&run<=1650);
   assert.ok(flight>=800&&flight<=1500);
   assert.deepEqual(h.sounds,["freekick"]);
  }
 }
});
test("a delivery carries over into added time, ends on a clearance and cannot slow another restart",()=>{
 const replay=frames.slice(),setupBall={kind:"freekick",delivery:true},loft={restart:"freekick",cross:true};
 replay[43]=Array.from({length:26},(_,k)=>({step:2*k,restart:k>=17?setupBall:null}));
 replay[44]=Array.from({length:76},(_,k)=>({step:2*k,restart:k<4?setupBall:null,trail:k>=4&&k<12?loft:null}));
 const h=setup({speed:4,minute:44,frames:replay,addedTime:{first:{minutes:2}}});
 play(h,510);assert.ok(Math.abs(h.clock()-43.68)<1e-8);
 const run=advanceUntil(h,()=>h.clock()>=44.16-1e-8);
 assert.ok(run>=1350&&run<=1370);
 advanceUntil(h,()=>h.clock()>=44.48);
 const start=h.clock();play(h,75);assert.ok(Math.abs(h.clock()-start-.1)<1e-8);
 assert.deepEqual(h.sounds,[]);
});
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
 const {s,alerts,sounds,frame,visible}=setup({speed,view,decisions:[call],timeline:approved?[miss,goal]:[miss]});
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
 frame(1);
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
