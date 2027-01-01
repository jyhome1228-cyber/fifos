"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {runInNewContext}=require("node:vm");
const source=readFileSync(require.resolve("../game/game.js"),"utf8");
const section=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to));
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function setup(minute=49){
 const records=[];
 const session={minute,spatialProgress:.2,speed:4,orderPending:true,frames:[{}],windows:[],
  subCount:0,paused:true,autoFatigue:true,fixture:{id:0,report:{incidents:[]}},tactic:"balanced",
  team:{players:[{id:"cm",position:"CM"},{id:"bench",position:"CM",overall:80},{id:"other",position:"CM",overall:60}]},
  plan:{formation:"433",ids:["cm"],bench:["bench","other"]}};
 const live={MAX_SUBS:5,canSub:s=>s.paused&&s.windows.length<3,
  fitnessAt:s=>({cm:54,bench:80,other:80}),
  async setTactics(s,tactic){s.tactic=tactic;s.fixture={id:1,report:{incidents:[]}};},
  async substitute(s,index,id){
   assert.equal(s.paused,true);
   records.push([s.fixture.id,s.minute,index,id,s.tactic]);
   s.plan={...s.plan,ids:[id]};s.windows.push(s.minute);s.subCount++;
   s.fixture={id:2,report:{incidents:[]}};
  }};
 const ctx={liveSession:session,state:{page:"live"},spatialRAF:1,SPATIAL_MINUTE_MS:3000,live,
  lineup:{fit:()=>1,slots:()=>[{position:"CM"}]},fitness:{value:(vals,id)=>vals[id]},
  window:{requestAnimationFrame:setImmediate,Worker:true,FIFOSAI:{canPreviewOrder:()=>true}}};
 runInNewContext(section("const pendingReplacements=","function broadcastCommands(")+
  section("function runningOrder(","async function handleLive("),ctx);
 return {s:session,ctx,records};
}
test("a 49th minute instruction replaces the old forecast before the 50th minute without spending a window",async()=>{
 const {s,ctx,records}=setup();
 s.orderPending=false;ctx.prepareReplacement(s,0,"bench",50,true);await flush();
 s.orderPending=true;
 const order=ctx.runningOrder(s,"defensive",{});
 s.paused=false;
 await flush();
 assert.equal(s.minute,49);assert.equal(s.fixture.id,0);assert.equal(s.tactic,"balanced");
 assert.deepEqual(records,[[0,50,0,"bench","balanced"],[1,50,0,"bench","defensive"]]);
 s.minute=50;s.spatialProgress=.12;await order;s.orderPending=false;
 assert.equal(s.tactic,"defensive");assert.equal(s.subCount,0);assert.deepEqual(s.windows,[]);
 assert.equal(s.spatialProgress,.12);assert.equal(s.plan.ids[0],"cm");
 s.spatialProgress=1;
 await ctx.fatigueSub(s,true);
 assert.equal(records.length,2);assert.deepEqual(s.windows,[50]);assert.equal(s.subCount,1);
 assert.equal(s.plan.ids[0],"bench");assert.equal(s.paused,false);
 assert.equal(ctx.fatigueSub(s,true),undefined);assert.equal(records.length,2);
});
test("the boundary still checks bench eligibility after preparing an updated order",async()=>{
 const {s,ctx,records}=setup();
 const p=ctx.runningOrder(s,"defensive",{});s.paused=false;s.minute=50;
 await p;await flush();s.orderPending=false;s.spatialProgress=1;
 s.fixture.report.incidents.push({minute:50,playerId:"bench",type:"injury"});
 await ctx.fatigueSub(s,true);
 assert.deepEqual(records.map(r=>r[3]),["bench","other"]);
 assert.equal(s.subCount,1);assert.equal(s.plan.ids[0],"other");
});
test("skip invalid, early, disabled, already checked or fully spent fatigue checks",async()=>{
 for(const option of [{minute:0},{minute:47},{minute:44},{minute:45},{minute:89},{minute:90},
   {autoFatigue:false},{autoChecked:50},{quick:true},{finished:true},{subCount:5},{windows:[5,10,15]},{frames:[]}]){
  const {s,ctx,records}=setup();Object.assign(s,option);
  assert.equal(ctx.forecastAfterOrder(s),undefined);await flush();
  assert.equal(records.length,0);assert.equal(s.plan.ids[0],"cm");
 }
});
test("never reuse an obsolete forecast when a buffered order is no longer valid",async()=>{
 const {s,ctx,records}=setup();
 const order=ctx.runningOrder(s,"defensive",{});s.paused=false;await flush();
 s.fixture={id:10,report:{incidents:[]}};s.minute=50;
 await assert.rejects(order,/상태/);
 s.spatialProgress=1;s.orderPending=false;await ctx.fatigueSub(s,true);
 assert.equal(records.at(-1)[0],10);assert.equal(s.tactic,"balanced");assert.equal(s.subCount,1);
});

function paired(minute=49){
 const data=setup(minute),{ctx,s}=data;
 s.actions=[];s.orderPending=false;
 ctx.prepareReplacement(s,0,"bench",50,true);
 s.orderPending=true;
 ctx.live.planTacticalSub=async(s,at,tactic,detail,index,id)=>{
  const draft={...s,minute:at,tactic,detail,paused:true,windows:s.windows.slice(),actions:["tactics","sub"]};
  await ctx.live.substitute(draft,index,id);
  return draft;
 };
 return data;
}
test("a ready joint order releases the clock and publishes once at the exact boundary",async()=>{
 for(const m of [49,50]){
  const {s,ctx,records}=paired(m);
  const job=ctx.runningOrder(s,"defensive",{});s.paused=false;await flush();
  assert.ok(s.orderPlayback);assert.equal(s.orderThrough,50);
  assert.equal(s.fixture.id,0);assert.equal(s.subCount,0);assert.equal(s.tactic,"balanced");
  s.minute=50;s.spatialProgress=.95;await flush();
  assert.equal(s.subCount,0);
  s.spatialProgress=1;await job;s.orderPending=false;
  assert.equal(s.autoChecked,50);
  assert.equal(s.subCount,1);assert.deepEqual(s.windows,[50]);assert.deepEqual(s.actions,["tactics","sub"]);
  assert.equal(s.tactic,"defensive");assert.equal(s.selectedIn,null);
  assert.equal(ctx.fatigueSub(s,true),undefined);assert.equal(records.length,2);
 }
});
test("a late change of eligibility or a failed prediction preserves tactics without spending a window",async()=>{
 for(const change of ["injury","off","failed"]){
  const {s,ctx}=paired();
  if(change==="failed")ctx.live.planTacticalSub=async()=>{throw Error("preview unavailable");};
  const job=ctx.runningOrder(s,"defensive",{});s.paused=false;await flush();
  if(change==="injury")s.fixture.report.incidents.push({type:"injury",minute:50,playerId:"bench"});
  if(change==="off")s.autoFatigue=false;
  s.minute=50;s.spatialProgress=1;await job;
  assert.equal(s.tactic,"defensive");
  assert.equal(s.autoChecked,undefined);assert.equal(s.subCount,0);assert.deepEqual(s.windows,[]);
 }
});
test("changing the active match discards both parts of a simultaneous command",async()=>{
 const {s,ctx}=paired();
 const job=ctx.runningOrder(s,"defensive",{});s.paused=false;await flush();
 ctx.liveSession=null;
 await assert.rejects(job,/상태/);
 assert.equal(s.tactic,"balanced");assert.deepEqual(s.windows,[]);
});

test("joint streams cross only the confirmed substitution and never spend an early window",async()=>{
 const {s,ctx}=paired(50);
 const frames=Array.from({length:90},()=>[{}]);
 s.frames=frames;s.trace=[{}];s.autoChecked=45;
 ctx.live.snapshot=()=>({home:0,away:0});
 let finish;
 ctx.live.planTacticalSub=(state,at,tactic,detail,index,id,progress)=>{
  const fixture={id:3,report:{incidents:[]}},next={fixture,trace:[{}],frames:frames.slice()};
  progress({through:56,result:fixture,frames:next.frames,trace:next.trace});
  return new Promise(resolve=>{finish=()=>resolve({...state,...next,tactic,detail,
   plan:{...s.plan,ids:[id]},actions:["tactics","sub"],windows:[at],subCount:1});});
 };
 const command=ctx.runningOrder(s,"defensive",{});s.paused=false;
 assert.equal(s.fixture.id,0);assert.equal(s.orderPlayback.playingPlan,undefined);
 s.spatialProgress=1;s.orderPlayback.extend();
 assert.equal(s.orderThrough,55);
 assert.equal(s.fixture.id,3);assert.equal(s.orderPlayback.playingPlan.tactic,"defensive");
 assert.equal(s.subCount,0);assert.equal(s.tactic,"balanced");assert.equal(s.autoChecked,45);
 s.minute=55;s.orderPlayback.extend();assert.equal(s.orderThrough,55);
 finish();await command;s.orderPlayback.close();s.orderPending=false;
 assert.equal(s.tactic,"defensive");assert.equal(s.autoChecked,50);assert.equal(s.subCount,1);
 assert.deepEqual(s.windows,[50]);assert.equal(s.plan.ids[0],"bench");
});

test("a hidden tab never waits on RAF to confirm a future fatigue substitution",async()=>{
 const {s,ctx}=paired(49);
 ctx.document={hidden:true};
 const order=ctx.runningOrder(s,"defensive",{});s.paused=false;
 await order;s.orderPlayback.close();
 assert.equal(s.minute,49);assert.equal(s.tactic,"defensive");assert.equal(s.subCount,0);
 assert.deepEqual(s.windows,[]);assert.equal(s.plan.ids[0],"cm");
});

test("joint order finishing in minutes 51–55 preserves exactly one preview for the next fatigue check",async()=>{
 for(const finishAt of [51,52,53,54,55]){
  const {s,ctx,records}=paired(50);
  runInNewContext(section("function spatialNextMinute(","function rulingDistance("),ctx);
  ctx.live.tick=state=>{state.minute++;};
  ctx.live.snapshot=()=>({home:0,away:0});
  ctx.live.fitnessAt=state=>({cm:54,bench:state.minute>=55?54:80,other:80,spare:80});
  s.team.players.push({id:"spare",position:"CM",overall:50});
  s.frames=Array.from({length:90},()=>[{}]);s.autoChecked=45;
  let finish;
  ctx.live.planTacticalSub=(state,at,tactic,detail,index,id,progress)=>{
   const fixture={id:3,report:{incidents:[]}},frames=s.frames.slice(),trace=[{}];
   progress({through:56,result:fixture,frames,trace});
   return new Promise(resolve=>{finish=()=>resolve({...state,fixture,frames,trace,tactic,detail,
    plan:{...s.plan,ids:[id],bench:["other","spare"]},actions:["tactics","sub"],windows:[at],subCount:1});});
  };
  const command=ctx.runningOrder(s,"defensive",{});s.paused=false;
  s.spatialProgress=1;s.orderPlayback.extend();
  for(let m=51;m<=55;m++){
   s.spatialProgress=1;ctx.spatialNextMinute(s);assert.equal(s.minute,m);
   if(m===finishAt){
    assert.deepEqual(s.windows,[]);assert.equal(s.subCount,0);
    finish();await command;s.orderPlayback.close();s.orderPending=false;
   }
  }
  await flush();
  const previews=()=>records.filter(row=>row[1]===55);
  assert.deepEqual(previews(),[[3,55,0,"other","defensive"]],"finish at "+finishAt);
  assert.equal(s.autoChecked,50);assert.equal(s.plan.ids[0],"bench");
  assert.deepEqual(s.windows,[50]);assert.equal(s.subCount,1);
  // A late injury invalidates the forecast; otherwise use its result exactly once.
  const injured=finishAt===54;
  if(injured)s.fixture.report.incidents.push({minute:55,playerId:"other",type:"injury"});
  s.spatialProgress=1;await ctx.fatigueSub(s,true);
  assert.equal(ctx.fatigueSub(s,true),undefined);
  assert.equal(s.plan.ids[0],injured?"spare":"other");assert.equal(previews().length,injured?2:1);
  assert.deepEqual(s.windows,[50,55]);assert.equal(s.subCount,2);assert.equal(s.autoChecked,55);
 }
});
