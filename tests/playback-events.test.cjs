"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const vm=require("node:vm"),source=require("node:fs").readFileSync(require.resolve("../game/game.js"),"utf8");
for(const file of ["discipline","match","live"])require("../game/"+file+".js");
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const playback=[
 section("const SPATIAL_MINUTE_MS=","// A hidden browser tab"),
 section("function addedMinutes(","function livePossession("),
 section("function addedClockMinute(","function livePeriod("),
 section("function broadcastVisible(","function phaseElapsed("),
 section("function spatialVisible(s)","function refreshEventDock("),
 section("const popupPriority=","function renderSpatialLive(")
].join("\n");

function replay(speed,minute,timeline,decisions=[]){
 const report={timeline,incidents:[],decisions,home:{},away:{}};
 const frames=Array.from({length:90},()=>[{step:0},{step:50}]);
 const s={fixture:{report},frames,speed,minute,spatialProgress:0,spatialRevealed:0,spatialDecisions:0,spatialIncidents:0,
  matchView:"3d",matchViewStatus:"3d"};
 let raf,now=0,ready=true;
 const cues=[],draws=[];
 const stadium={event(e,stage){cues.push([stage||e.type,now]);},frame(){},halftime(){cues.push(["half",now]);}};
 const ctx={liveSession:s,state:{page:"live"},spatialRAF:null,spatialLast:null,document:{hidden:false},
  live:FIFOSLive,match:FIFOSMatch,discipline:FIFOSDiscipline,el:{querySelector:()=>null},
  pitchController:{readyForFrame:()=>ready,spatial(_,m,p){draws.push((m-minute+p)*3000/speed);}},
  window:{ForzaStadium:stadium,requestAnimationFrame(callback){raf=callback;},performance:{now:()=>now}},
  stadiumCaption(){},fatigueSub(){},broadcastAlert(){},refreshEventDock(){},spatialRefresh(){},showPitchGoal(){},renderLive(){}};
 vm.runInNewContext(playback+"\nspatialLoop(liveSession)",ctx);
 function frame(ms=16,available=true){ready=available;const next=raf;raf=null;next(now+=ms);}
 frame(0);
 for(let n=0;n<5;n++)frame();
 return {s,cues,draws,frame,now:()=>now,score:()=>ctx.spatialVisible(s).home.goals};
}

function continuousUntil(sim,t){
 while(sim.now()<t)sim.frame(Math.min(16,t-sim.now()));
 return sim.draws.at(-1);
}

test("ordinary play recovers the exact wall clock after clustered hitches",()=>{
 for(const speed of [1,1.5,4]){
  const {draws,frame,now}=replay(speed,13,[]);
  frame(400);
  for(let n=0;n<100;n++)frame();
  frame(399);frame(600);
  for(let n=0;n<500;n++)frame();
  assert.ok(Math.abs(draws.at(-1)-now())<1e-6);
 }
});
test("visible play recovers clustered hitches without combining two shots into one frame",()=>{
 for(const speed of [1,1.5,4]){
  // The two events are 240 ms apart in playback time, including at 4×.
  const shots=[210,450].map((t,i)=>({minute:13,at:t*speed/3000,type:i?"save":"miss",side:"home",xg:.15}));
  const {draws,cues,frame,now}=replay(speed,13,shots);
  frame(400);
  assert.ok(draws.at(-1)<210,"the first touch belongs to a later frame");
  for(let n=0;n<100;n++)frame();
  frame(399);frame(600);
  for(let n=0;n<500;n++)frame();
  assert.deepEqual(cues.map(e=>e[0]),["miss","save"]);
  assert.ok(cues[0][1]<cues[1][1]);
  assert.ok(draws.every((t,i)=>!i||t>=draws[i-1]));
  // Shot approach and keeper recovery have their own rate curve. Compare
  // to uninterrupted replay of the same shots within one 60 Hz draw.
  const reference=continuousUntil(replay(speed,13,shots),now());
  assert.ok(reference<now(),"the shot windows were actually played");
  assert.ok(Math.abs(draws.at(-1)-reference)<16,"no frame of drift after recovery");
 }
});

const goal={minute:13,at:.34,side:"home",type:"goal",playerId:"ST",xg:.28,origin:{x:.9,y:.4},end:{x:1,y:.48}};
test("a blocked GPU cannot reveal the kick or start a goal scene off screen",()=>{
 const {s,cues,draws,frame,now,score}=replay(4,13,[goal]);
 const initial=draws.length;
 for(let n=0;n<25;n++)frame(16,false);
 assert.equal(draws.length,initial);
 assert.equal(s.spatialRevealed,0);
 assert.equal(score(),0);
 frame();
 assert.equal(score(),0,"do not jump to the goal on the first ready frame");
 for(let n=0;n<60&&!s.goalScene;n++)frame();
 assert.equal(s.spatialProgress,goal.at);
 assert.equal(score(),1);
 const crossing=now(),duration=s.goalScene.durationMs;
 for(let n=0;n<300&&s.goalScene;n++)frame();
 assert.ok(!s.goalScene&&now()-crossing>=duration);
 assert.deepEqual(cues.map(e=>e[0]),["goal"]);
});

test("a hitch spanning the end of a celebration resumes the restart before the next shot",()=>{
 const miss={minute:13,at:.75,side:"away",type:"miss",xg:.2};
 const {s,cues,draws,frame,now,score}=replay(4,13,[goal,miss]);
 for(let i=0;i<50&&!s.goalScene;i++)frame();
 const scene=s.goalScene;
 for(let n=0;n<300&&scene.durationMs-scene.elapsedMs>75;n++)
  frame(Math.min(16,scene.durationMs-scene.elapsedMs-75));
 assert.equal(scene.durationMs-scene.elapsedMs,75);
 const start=draws.at(-1),restartAt=now()+75;
 frame(600);
 assert.ok(!s.goalScene);
 assert.equal(s.spatialRevealed,1);
 assert.equal(score(),1);
 assert.ok(draws.at(-1)-start<130,"do not spend all 525 ms of open play at once");
 for(let i=0;i<250;i++)frame();
 assert.deepEqual(cues.map(e=>e[0]),["goal","miss"]);
 const reference=continuousUntil(replay(4,13,[goal,miss]),now());
 assert.ok(reference-start<now()-restartAt,"keep the missed shot's approach");
 assert.ok(Math.abs(draws.at(-1)-reference)<16);
});

test("2D fallback and renderer startup continue without a ready 3D surface",()=>{
 const {s,draws,frame,now}=replay(1,13,[]);
 for(const status of ["2d","waiting","loading"]){
  s.matchViewStatus=status;
  frame(16,false);
  assert.ok(Math.abs(draws.at(-1)-now())<1e-6,status);
 }
});

test("a late VAR crossing is held through the verdict before one halftime whistle",()=>{
 for(const result of ["confirmed","overturned"]){
  const at=.18,common={minute:45,at,side:"home",decisionId:"line",playerId:"ST",origin:{x:.9,y:.45},end:{x:1,y:.5}};
  const approved=result==="confirmed",goal={...common,type:"goal",xg:.25};
  const call={...common,type:"var",subject:"goal",result};
  const {s,cues,frame,now,score}=replay(4,45,approved?[goal]:[],[call]);
  frame(600);
  for(let i=0;i<80&&!s.goalScene;i++)frame();
  assert.ok(s.goalScene?.event.provisional);
  const crossing=now(),duration=s.goalScene.durationMs;
  while(s.goalScene&&now()-crossing<duration+100){
   assert.equal(score(),0);
   assert.equal(s.spatialProgress,at);
   frame();
  }
  assert.ok(now()-crossing>=duration,"hitch debt must not shorten the celebration");
  assert.equal(s.ruling.stage,"checking");
  assert.equal(score(),0);
  for(let i=0;i<200&&s.ruling?.stage==="checking";i++)frame();
  assert.equal(s.ruling.stage,"result");
  assert.equal(score(),Number(approved));
  for(let i=0;i<250&&!s.paused;i++)frame();
  assert.ok(s.halftimeBreak&&s.paused);
  assert.equal(s.spatialProgress,1);
  assert.equal(s.spatialRevealed,Number(approved));
  assert.deepEqual(cues.map(e=>e[0]),["goal","checking","result","half"]);
 }
});

test("4x tactical cut keeps the impact, full reaction and restart clock without waiting out the whole cut",()=>{
 const matches=[12,13,11,undefined];
 for(const input of matches){
  const {s,cues,frame,now,score}=replay(4,13,[goal]);
  s.goalOrderMinute=input;
  for(let n=0;n<65&&!s.goalScene;n++)frame();
  const start=now(),scene=s.goalScene;
  assert.ok(scene?.style);
  // Keep the new net reaction's 125 ms per-draw cap at the impact.
  for(let i=0;i<3;i++)frame(100);
  assert.equal(scene.elapsedMs,300);
  frame(80);frame(80);assert.equal(scene.elapsedMs,460);
  const overlap=input===12||input===13;
  frame(100);assert.equal(scene.elapsedMs,overlap?660:560);
  const total=overlap?460+(scene.durationMs-460)/2:scene.durationMs;
  while(scene.elapsedMs<900)frame(100);
  frame(total-(now()-start)-24);
  assert.ok(s.goalScene);
  assert.equal(scene.durationMs-scene.elapsedMs,overlap?48:24);
  frame(32);
  assert.equal(s.goalScene,null);
  assert.equal(score(),1);assert.deepEqual(cues.map(c=>c[0]),['goal']);
  assert.ok(Math.abs((s.spatialProgress-goal.at)*750-8)<1e-6);
 }
});

test("a slow first draw cannot consume the impact or double-count the restart",()=>{
 const {s,frame,score}=replay(4,13,[goal]);
 s.goalOrderMinute=13;
 for(let n=0;n<65&&!s.goalScene;n++)frame();
 frame(300);
 assert.equal(s.goalScene.elapsedMs,125);
 assert.equal(s.spatialProgress,goal.at);
 assert.equal(score(),1);
});

test("a pending order never compresses VAR, penalties, corner runs, reduced motion or the opposite half",()=>{
 const ctx=vm.createContext({Math});
 vm.runInContext(section('const SPATIAL_MINUTE_MS=','// A hidden browser tab')+section('function advanceGoalClock(','function goalDistance('),ctx);
 for(const config of [{speed:1},{speed:2},{minute:46,goalOrderMinute:45},{matchViewStatus:'2d'},
   {scene:{style:'corner'}},{scene:{review:{}}},{scene:{event:{provisional:true}}},{scene:{event:{restart:'penalty'}}},{scene:{style:undefined}}]){
  const state={speed:4,minute:23,goalOrderMinute:22,matchViewStatus:'3d',...config};
  const scene=state.goalScene={event:goal,style:'wings',durationMs:3100,elapsedMs:900,...config.scene};
  assert.equal(ctx.advanceGoalClock(state,220,true),-1);
  assert.equal(scene.elapsedMs,1120);
  assert.equal(ctx.advanceGoalClock(state,2010,true),30);
 }
});
