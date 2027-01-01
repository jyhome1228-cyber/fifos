"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const read=file=>fs.readFileSync(require.resolve("../game/"+file+".js"),"utf8");
const source=read("game");
const part=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const playback=[
 part("const SPATIAL_MINUTE_MS=","// A hidden browser tab"),
 part("function addedMinutes(","function livePossession("),
 part("function addedClockMinute(","function livePeriod("),
 part("function broadcastVisible(","function phaseElapsed("),
 part("function spatialVisible(","function refreshEventDock("),
 part("const popupPriority=","function renderSpatialLive("),
 part("const pendingReplacements=","function fatigueSub("),
 part("function runningOrder(","function showPostmatch(")
].join("\n");

// Drive actual order, commit and replay code with a worker we can deliberately
// delay or reject. The old and new futures have distinct shots and must never mix.
function setup(minute,{paused=false,injury=false,verified=1}={}){
 let now=0,id=0,resolve,reject,progress,ready=true;
 const queue=new Map(),cues=[],calls=[];
 function fixture(type){
  const event={minute:minute+verified,at:.1,type,side:"home",xg:.2};
  const away={shots:0,onTarget:0,xg:0},home=minute===90?{...away}:{shots:1,onTarget:type==="miss"?0:1,xg:.2};
  const incidents=injury?[{minute,type:"injury",side:"away",at:.96,playerId:"hurt",games:1}]:[];
  const addedTime=minute===45?{first:{minutes:1}}:minute===90?{second:{minutes:1}}:{};
  return {home:"A",away:"B",round:1,homeGoals:Number(type==="goal"),awayGoals:0,report:{home,away,incidents,addedTime,decisions:[],timeline:minute===90?[]:[event]}};
 }
 const initial=fixture("miss"),frames=Array.from({length:90},()=>[{step:0,players:[]},{step:50,players:[]}]);
 const s={frames,fixture:initial,previous:{},league:{teams:[]},next:{fixtures:[initial]},spatialHTML:{},tactic:"balanced",detail:{},
  team:{players:[{id:"out"},{id:"in"}]},ownHome:true,plan:{ids:["out"],bench:["in"]},selectedOut:0,selectedIn:"in",windows:[],subCount:0,actions:[],
  paused,minute,speed:4,spatialProgress:.1,spatialRevealed:0,spatialIncidents:0,spatialDecisions:0,matchViewStatus:"3d"};
 const worker=new Promise((ok,fail)=>{resolve=ok;reject=fail;});
 const ctx=vm.createContext({liveSession:s,state:{page:"live"},spatialRAF:null,spatialLast:null,
  document:Object.assign(new EventTarget(),{hidden:false,documentElement:{dataset:{}}}),setTimeout:()=>1,el:{querySelector:()=>null},pitchController:{readyForFrame:()=>ready,spatial(){}},performance:{now:()=>now},
  requestAnimationFrame(cb){queue.set(++id,cb);return id;},cancelAnimationFrame(i){queue.delete(i);},
  ForzaStadium:{event:e=>cues.push(e.type),frame(){}},
  FIFOSAI:{runAsync(...args){calls.push(args[7].at(-1));progress=args[10];return worker;}},
  FIFOSSpatial:{STEPS:50},FIFOSLineup:{slots:()=>[{position:"CM"}],fit:()=>1,validate:(_,p)=>p},
  FIFOSMatch:{TACTICS:{attacking:{name:"Attack"}}},FIFOSTactics:{normalize:d=>d},
  FIFOSFitness:{recover(){}},FIFOSDiscipline:{recover(){}},
  fatigueSub(){},showPitchGoal(){},stadiumCaption(){},broadcastAlert(){},refreshEventDock(){},spatialRefresh(){},formatLiveClock(){return "";},
  returnToBroadcast(){},stopLiveTimer(){queue.clear();ctx.spatialRAF=ctx.spatialLast=null;},renderLive(){if(!s.paused)ctx.spatialLoop(s);}});
 ctx.window=ctx;
 vm.runInContext(read("live")+"\nconst live=FIFOSLive,match=FIFOSMatch,details=FIFOSTactics;\n"+playback+"\nspatialLoop(liveSession);",ctx);
 function advance(count=1,available=true){
  ready=available;
  for(let i=0;i<count;i++){
   now+=16;
   const callbacks=[...queue.values()];queue.clear();
   for(const cb of callbacks)cb(now);
  }
 }
 advance();
 const updated=frames.map((row,i)=>i<minute+verified-1?row:row.map(frame=>({...frame,updated:true})));
 return {s,advance,cues,calls,initial,click:dataset=>ctx.handleLive({dataset}),
  hide(){ctx.document.hidden=true;ctx.document.dispatchEvent(new Event("visibilitychange"));},
  score:()=>ctx.spatialVisible(s).home.goals,
  stream(through,type="save"){
   assert.equal(typeof progress,"function");
   progress({through,frames:updated.slice(0,through),trace:[],result:fixture(type)});
  },
  finish:()=>resolve({result:fixture("save"),frames:updated,trace:[]}),fail:()=>reject(Error("worker failed"))};
}

// Observe every draw through contact. The shot clock controls the speed of
// the approach, but the report still owns the precise moment of the save.
function checkSaveAtContact(h,minute,limit){
 const {s}=h;
 let sawApproach=false;
 for(let frame=0;frame<limit;frame++){
  h.advance();
  assert.ok(s.minute<=minute,"never skip the contact minute");
  if(s.minute===minute&&s.spatialProgress>=.1-1e-6){
   assert.ok(sawApproach,"show the approach before contact");
   assert.deepEqual(h.cues,["save"],"reveal the new save on the first draw at contact");
   return;
  }
  if(s.minute===minute)sawApproach=true;
  assert.deepEqual(h.cues,[],"do not reveal the save during its approach");
 }
 assert.fail("the shot did not reach contact at 4x");
}

test("live orders play the verified minute then reveal only the updated future",async()=>{
 for(const m of [10,75]){
  const h=setup(m),{s}=h;
  const job=h.click({liveTactic:"attacking"});
  assert.equal(s.orderPending,true);
  assert.equal(h.calls[0].minute,m);
  h.advance(10);
  assert.ok(Math.abs(s.spatialProgress-(.1+160/750))<1e-6,"keep the committed pace");
  h.advance(100);
  assert.equal(s.minute,m);assert.equal(s.spatialProgress,1);
  assert.deepEqual(h.cues,[]);
  assert.equal(s.fixture,h.initial);
  h.finish();await job;
  assert.ok(!s.orderPending&&!s.paused);
  assert.equal(s.tactic,"attacking");
  h.advance();
  assert.equal(s.minute,m+1);
  // This shot is at .10, so its .12 approach already began in the
  // previous minute. Only one 16 ms draw can play after the worker wait.
  // At the boundary the approach is halfway through its .04 easing ramp.
  const base=3000/s.speed,flight=1000+.66*base;
  assert.ok(Math.abs(s.spatialProgress-16/((base+flight)/2))<1e-6,"do not repay time held at the boundary");
  h.advance(40);
  assert.deepEqual(h.cues,["save"]);
  assert.equal(s.next.fixtures[0],s.fixture);
 }
});

test("a buffered instruction can play one extra immutable minute, never a second",async()=>{
 const h=setup(11,{verified:2}),{s}=h;
 const command=h.click({liveTactic:"attacking"});
 h.advance(55);
 assert.equal(h.calls[0].minute,12);
 assert.equal(s.minute,12);
 assert.ok(Math.abs(s.spatialProgress-(55*16-675)/750)<1e-6);
 h.advance(70);assert.equal(s.minute,12);assert.equal(s.spatialProgress,1);
 assert.deepEqual(h.cues,[]);
 h.finish();await command;
 checkSaveAtContact(h,13,10);
 assert.equal(s.minute,13);assert.deepEqual(h.cues,["save"]);
});

test("a hidden tab releases a completed order without another animation frame",async()=>{
 const h=setup(11,{verified:2}),{s}=h;
 const command=h.click({liveTactic:"attacking"});
 h.finish();await new Promise(resolve=>setImmediate(resolve));
 assert.ok(s.orderPending);assert.equal(s.tactic,"balanced");
 h.hide();await command;
 assert.ok(!s.orderPending);assert.equal(s.tactic,"attacking");
 assert.equal(s.actions[0].minute,12);
 assert.equal(s.minute,11);assert.deepEqual(h.cues,[]);
});

test("a resumed substitution keeps playing without spending a window twice",async()=>{
 const h=setup(75,{paused:true}),{s}=h;
 const sub=h.click({action:"live-sub"});
 await h.click({action:"live-sub"});
 await h.click({action:"live-toggle"});
 h.advance(11);
 assert.equal(h.calls.length,1);
 assert.ok(Math.abs(s.spatialProgress-(.1+160/750))<1e-6);
 assert.equal(s.plan.ids[0],"out");assert.equal(s.windows.length,0);
 h.advance(100);assert.equal(s.minute,75);assert.equal(s.spatialProgress,1);
 h.advance(25,false);
 h.finish();await sub;
 assert.equal(s.plan.ids[0],"in");assert.equal(s.subCount,1);
 assert.deepEqual(s.windows,[75]);
 h.advance();assert.ok(s.minute===76&&s.spatialProgress<=.022,"no delayed GPU budget after release");
 h.advance(40);assert.deepEqual(h.cues,["save"]);
});

test("a rejected order releases the committed clock with its original report",async()=>{
 const h=setup(10),{s}=h;
 const order=h.click({liveTactic:"attacking"});
 h.advance(110);assert.equal(s.spatialProgress,1);h.fail();await order;
 assert.equal(s.fixture,h.initial);
 assert.equal(s.tactic,"balanced");
 assert.ok(!s.orderPending&&!s.paused);
 assert.equal(s.actionError,"worker failed");
 h.advance(40);assert.deepEqual(h.cues,["miss"]);
});

test("an injury at the verified boundary is delivered once after the worker returns",async()=>{
 const h=setup(10,{injury:true}),{s}=h;
 const order=h.click({liveTactic:"attacking"});
 h.advance(110);
 assert.equal(s.minute,10);
 h.finish();await order;h.advance(4);
 assert.equal(s.minute,10);
 assert.equal(s.medicalScene?.event?.playerId,"hurt");
 assert.deepEqual(h.cues,["injury"]);
 h.advance(400);
 assert.deepEqual(h.cues,["injury","save"]);
});

test("additional time edits preserve the original step and paused halftime never restarts",async()=>{
 for(const m of [45,90]){
  const h=setup(m),{s}=h;
  s.spatialProgress=.675;
  const order=h.click({liveTactic:"attacking"});
  h.advance(50);
  assert.ok(s.paused);
  assert.equal(s.spatialProgress,.675);
  assert.equal(h.calls[0].step,18);
  h.finish();await order;
  assert.equal(s.spatialProgress,.675);
  assert.equal(s.tactic,"attacking");
  assert.equal(s.paused,false);
 }
 const h=setup(45,{paused:true}),{s}=h;
 Object.assign(s,{halftimeBreak:true,halftimeShown:true,spatialProgress:1});
 const order=h.click({liveTactic:"attacking"});
 h.finish();await order;h.advance(10);
 assert.ok(s.paused&&s.halftimeBreak);
 assert.equal(s.minute,45);
 assert.equal(s.tactic,"attacking");
});

test("an obsolete reply cannot replace a newer fixture after a live command",async()=>{
 const h=setup(10),{s}=h;
 const command=h.click({liveTactic:"attacking"});
 h.advance(5);
 const replacement=s.fixture={...s.fixture};
 h.finish();await command;
 assert.equal(s.fixture,replacement);
 assert.equal(s.tactic,"balanced");
 assert.ok(s.actionError&&!s.orderPending);
});

test("early packets extend the verified clock without committing a provisional result",async()=>{
 const h=setup(10),{s}=h;
 const command=h.click({liveTactic:"attacking"});
 h.advance(10);h.stream(12);
 assert.equal(s.fixture,h.initial);
 assert.equal(s.orderThrough,10);
 h.advance(34);
 assert.equal(s.minute,11);
 assert.equal(s.orderThrough,12);
 assert.ok(s.frames[10][0].updated);
 assert.ok(s.spatialProgress<.1);
 assert.deepEqual(h.cues,[]);
 checkSaveAtContact(h,11,10);
 assert.deepEqual(h.cues,["save"]);
 assert.equal(s.actions.length,0);
 assert.equal(s.next.fixtures[0],h.initial);
 h.advance(95);
 assert.equal(s.minute,12);
 assert.ok(s.spatialProgress>0&&s.spatialProgress<1,"save recovery uses its own clock");
 h.advance(16);
 assert.equal(s.minute,12);
 assert.equal(s.spatialProgress,1);
 h.finish();await command;
 const final=s.fixture;
 h.stream(14,"miss");h.advance(8);
 assert.equal(s.fixture,final);
 assert.equal(s.minute,13);
 assert.equal(s.actions.length,1);
 assert.ok(!s.orderPending&&s.orderThrough==null);
 assert.deepEqual(h.cues,["save"]);
});

test("failure after a streamed goal restores the original clock, score and next shot",async()=>{
 const h=setup(10),{s}=h;
 const command=h.click({liveTactic:"attacking"});
 h.stream(12,"goal");h.advance(64);
 assert.ok(s.goalScene);assert.equal(h.score(),1);
 assert.deepEqual(h.cues,["goal"]);
 h.fail();await command;
 assert.equal(s.fixture,h.initial);
 assert.equal(s.minute,10);assert.equal(s.spatialProgress,1);
 assert.equal(s.spatialRevealed,0);assert.equal(h.score(),0);
 assert.ok(!s.goalScene&&!s.spatialAlertItem&&!s.orderPending);
 assert.equal(s.tactic,"balanced");
 h.advance(40);assert.deepEqual(h.cues,["goal","miss"]);
});

test("a streamed substitution cannot spend a window while paused or before final validation",async()=>{
 const h=setup(75,{paused:true}),{s}=h;
 const sub=h.click({action:"live-sub"});
 h.stream(77);h.advance(100);
 assert.ok(s.paused);
 assert.equal(s.fixture,h.initial);
 assert.equal(s.subCount,0);assert.equal(s.plan.ids[0],"out");
 await h.click({action:"live-toggle"});
 h.advance(70);
 assert.equal(s.minute,76);
 assert.deepEqual(h.cues,["save"]);
 assert.equal(s.windows.length,0);
 assert.equal(s.subCount,0);assert.equal(s.plan.ids[0],"out");
 h.finish();await sub;
 assert.equal(s.plan.ids[0],"in");
 assert.equal(s.subCount,1);
 assert.deepEqual(s.windows,[75]);
 assert.deepEqual(h.cues,["save"]);
});

test("provisional data cannot cross a half or full time",async()=>{
 for(const minute of [44,89]){
  const h=setup(minute),{s}=h;
  const command=h.click({liveTactic:"attacking"});
  h.stream(minute+1);h.advance(110);
  assert.equal(s.minute,minute);
  assert.equal(s.spatialProgress,1);
  assert.deepEqual(h.cues,[]);
  assert.ok(!s.halftimeBreak&&!s.finished);
  h.finish();await command;
  assert.equal(s.tactic,"attacking");
 }
});

test("an order with a slow historical p95 still draws every ready sample exactly once",async()=>{
 let now=0,blocked=false;
 const draws=[];
 const view={busy:()=>blocked,metrics:()=>({p95:140}),setCamera(){},draw:model=>draws.push(model.progress),destroy(){}};
 const root={performance:{now:()=>now},FIFOSSpatial:{STEPS:50},
  FIFOSPitch:{mount:()=>({destroy(){}}),spatialFrame:(_,minute,progress)=>({minute,progress})}};
 vm.runInNewContext(read("match-display"),root);
 const display=root.FIFOSMatchDisplay.mount({style:{}},{dataset:{}},null,null,async()=>({mount:async()=>view}));
 const s={fixture:{report:{timeline:[]}},frames:[[]],orderPending:true};
 display.spatial(s,1,0);display.setMode("3d");
 await new Promise(done=>setImmediate(done));
 for(const progress of [.1,.2,.3,.3]){
  now+=16;
  const ready=display.readyForFrame(s);
  assert.equal(ready,true);
  display.spatial(s,1,progress,false,ready);
 }
 blocked=true;now+=17;assert.equal(display.readyForFrame(s),false);
 blocked=false;now+=17;display.spatial(s,1,.4,false,display.readyForFrame(s));
 assert.deepEqual(draws,[0,.1,.2,.3,.4]);
 display.destroy();
});

test("mobile command replies keep the scoreboard mounted and refresh hidden panels only on selection",()=>{
 const hits=[],panels={"#broadcast-feed":{},"#broadcast-stats":{},"#broadcast-highlights":{}};
 const phase={},progress={setAttribute(){},firstElementChild:{style:{}}};
 const layout=panels[".broadcast-layout"]={dataset:{livePanel:"command"}};
 panels["#broadcast-score"]={querySelector:sel=>sel===".broadcast-progress"?progress:phase,
  set innerHTML(_){assert.fail("replaced a scoreboard for the same match");}};
 const session={minute:10,paused:true,spatialHTML:{scoreKey:"unchanged",phase:"live",feedKey:"live|0|0|0|0"},
  spatialHighlightFixture:{},spatialHighlightKey:"0|0",fixture:{report:{timeline:[]}}};
 const ctx={liveSession:session,window:{},el:{querySelector:q=>panels[q]},state:{page:"live"},
  spatialVisible:()=>({events:[],incidents:[],decisions:[]}),shownHighlights:[],broadcastScoreKey:()=>"unchanged",
  broadcastPhaseKey:()=>"live",livePhase:()=>"live",broadcastProgress:()=>10,formatLiveClock:()=>"10",setBroadcastText(){},
  broadcastStats:()=>{hits.push("stats");return null;},broadcastTimeline:()=>hits.push("feed"),highlightPanel:()=>hits.push("clips"),
  broadcastControls:()=>"",liveManagerPanel:()=>"",broadcastCommands:()=>"",announcingHalftime:()=>false};
 vm.runInNewContext(part("function spatialRefresh(","// The event dock follows"),ctx);
 ctx.spatialRefresh(session,true);
 assert.deepEqual(hits,[]);
 for(const panel of ["feed","highlights","stats"]){
  layout.dataset.livePanel=panel;
  ctx.spatialRefresh(session);
 }
 assert.deepEqual(hits,["feed","clips","stats"]);
});

test("a validated stream removes the extra 4x minute for early orders but keeps the late-click guard",async()=>{
 const early=setup(73,{verified:1});early.s.streamReady=true;
 const order=early.click({liveTactic:"attacking"});
 assert.equal(early.calls[0].minute,73);
 early.stream(75);
 early.advance(42);
 assert.equal(early.s.minute,73,"keep the original minute until the boundary");
 assert.ok(early.s.spatialProgress>=.98&&early.s.spatialProgress<1);
 early.advance();
 assert.equal(early.s.minute,74);
 assert.ok(early.s.spatialProgress>0&&early.s.spatialProgress<.1);
 assert.deepEqual(early.cues,[]);
 assert.equal(early.s.orderPlayback.playingPlan.tactic,"attacking");
 early.finish();await order;
 assert.equal(early.s.tactic,"attacking");
 assert.equal(early.s.actions[0].minute,73);
 const late=setup(73,{verified:2});late.s.streamReady=true;late.s.spatialProgress=.8;
 const later=late.click({liveTactic:"attacking"});
 assert.equal(late.calls[0].minute,74);
 late.advance(14);late.finish();await later;
 assert.equal(late.s.actions[0].minute,74);
});
