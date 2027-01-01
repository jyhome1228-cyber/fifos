"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const worker=fs.readFileSync(require.resolve("../game/order-worker.js"),"utf8");
const ai=fs.readFileSync(require.resolve("../game/ai.js"),"utf8");
test("opening pressure delivers one simulated minute, then six, without waiting for a segment",()=>{
 for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])require("../game/"+mod+".js");
 const league=FIFOSCore.world([require("../data/england-division-1.json")])[0],[home,away]=league.teams;
 const career=FIFOSCore.createCareer("QA",league,home.id,"task3-1"),plan=FIFOSLineup.defaultPlan(home),detail=FIFOSTactics.normalize();
 const fixture={round:1,home:home.id,away:away.id};
 const action={minute:10,plan,tactic:"attacking",detail,change:{type:"tactics",minute:10,tactic:"attacking",detail}};
 const received=[],done=new Error("stop after preview");
 const emit=(frames,partial)=>{
  if(!partial)return;
  assert.equal(frames.length,partial.through);
  assert.ok(frames.at(-1)?.length);
  received.push(partial.through);
  if(received.length===2)throw done;
 };
 assert.throws(()=>FIFOSAI.run(home,away,career,fixture,plan,"balanced",detail,[action],true,new Array(90),emit,true),e=>e===done);
 assert.deepEqual(received,[11,16]);
});

test("worker keeps pending catch metadata local until the next validated preview",async t=>{
 let transport;
 const packets=[];
 const self={postMessage:(p,transfer)=>{
  const data=structuredClone(p,{transfer});
  packets.push(data);
  queueMicrotask(()=>transport.onmessage({data}));
 }};
 const minute=n=>[{players:{motion:new Float64Array([n])}}];
 const FIFOSAI={simulateOrder(data,emit){
  const frames=new Array(10),part=[minute(11)];
  const progress=through=>({through,result:{report:{}},trace:[]});
  emit(frames.concat(part),progress(11));
  const claim={keeperId:"keeper"};
  for(let i=12;i<=15;i++)part.push(minute(i));
  part[1][0].claim=claim;
  assert.equal(packets.length,1);
  claim.plan="roll";
  part.push(minute(16));
  emit(frames.concat(part),progress(16));
  frames.push(...part,minute(17));
  return {run:{frames,result:{},trace:[]},seed:"ABC",segments:new Map()};
 }};
 vm.runInNewContext(worker,{self,FIFOSAI});
 class Worker{
  constructor(){transport=this;}
  postMessage(data){if(!data.versions)self.onmessage({data});}
  terminate(){}
 }
 const env={Worker,URL,performance,structuredClone,setTimeout,clearTimeout,
  document:{currentScript:{src:"https://example.org/game/ai.js"},scripts:[]},
  FIFOSSpatial:{restoreSample(s){s.players=[s.players.motion[0]];}}};
 vm.runInNewContext(ai,env);
 t.after(()=>env.FIFOSAI.releaseOrders([]));
 const progress=[];
 const final=await env.FIFOSAI.runAsync({},{},{},{},{},"balanced",{},[{minute:10}],true,new Array(17),p=>progress.push(p));
 assert.deepEqual(packets.filter(p=>p.batch).map(p=>[p.start,p.batch.length,p.progress?.through]),
  [[10,1,11],[11,3,undefined],[14,2,16],[16,1,undefined]]);
 assert.equal(final.frames[11][0].claim.plan,"roll");
 assert.deepEqual(progress.map(p=>p.through),[11,16]);
 for(let j=10;j<17;j++)assert.equal(final.frames[j][0].players[0],j+1);
 assert.equal(final.frames[10],progress[0].frames[10]);
});

test("only worker-owned completed metric rows can be shared with a checkpoint",()=>{
 const checkpoint=vm.runInNewContext(ai.slice(ai.indexOf("function orderCheckpoint"),ai.indexOf("function segmentThrough"))+"\ncheckpointResult",{structuredClone});
 const spatialMetrics=Array.from({length:15},()=>({playerHeat:{home:[["F","x"]]}}));
 const result={endMinute:45,report:{spatialMetrics},spatialState:{players:[]}};
 const worker=checkpoint(result,true),local=checkpoint(result);
 assert.equal(worker.report.spatialMetrics[0],spatialMetrics[0]);
 assert.notEqual(local.report.spatialMetrics[0],spatialMetrics[0]);
 spatialMetrics.at(-1).playerHeat.home.push(["G","y"]);
 assert.equal(worker.report.spatialMetrics.at(-1).playerHeat.home.length,1);
 assert.equal(local.report.spatialMetrics.at(-1).playerHeat.home.length,1);
});
