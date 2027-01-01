"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const workerSource=fs.readFileSync(require.resolve("../game/order-worker.js"),"utf8");
const requests=[];
let worker;
class LocalWorker{
 constructor(){
  worker=this;
  this.self={postMessage:(msg,transfer)=>{
   const data=structuredClone(msg,{transfer});
   queueMicrotask(()=>this.onmessage?.({data}));
  }};
  vm.runInNewContext(workerSource,{self:this.self,FIFOSAI:{simulateOrder:(data,emit)=>{
   this.request.hits=data.segments?.size||0;
   return FIFOSAI.simulateOrder(data,emit);
  }}});
 }
 postMessage(msg){
  if(msg.versions)return;
  const data=structuredClone(msg);
  this.request={key:data.cacheKey,copied:[...(data.segments?.values()||[])].map(s=>s.until)};
  requests.push(this.request);
  queueMicrotask(()=>{
   globalThis.packedOrderReplay=true;
   try{this.self.onmessage({data});}finally{delete globalThis.packedOrderReplay;}
  });
 }
 terminate(){}
}
globalThis.Worker=LocalWorker;
globalThis.document={currentScript:{src:"https://example.org/game/ai.js"},scripts:[]};
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])require("../game/"+name+".js");
test("orders stream validated playable minutes and reuse only their own worker checkpoints",async t=>{
 t.after(()=>worker?.onerror?.());
 const league=FIFOSCore.world([require("../data/france-division-1.json")])[0],[home,away]=league.teams;
 const career=FIFOSCore.createCareer("QA",league,home.id,"orders-3"),plan=FIFOSLineup.defaultPlan(home),detail=FIFOSTactics.normalize();
 const fixture={round:1,home:home.id,away:away.id},start=FIFOSAI.run(home,away,career,fixture,plan,"balanced",detail,[],true);
 async function order(previous,history,minute,tactic,expected){
  const action={minute,step:0,plan,tactic,detail,change:{minute,type:"tactics",tactic,detail}};
  const actions=[...history,action],progress=[];
  const args=[home,away,career,{...fixture,...previous.result},plan,"balanced",detail,actions,true,previous.frames];
  const run=await FIFOSAI.runAsync(...args,p=>progress.push(p));
  assert.deepEqual(progress.map(p=>p.through),expected);
  for(const p of progress){
   assert.equal(p.frames.length,p.through);
   assert.equal(p.frames[minute-1],previous.frames[minute-1]);
   assert.deepEqual(FIFOSLive.snapshot(p.result,p.through),FIFOSLive.snapshot(run.result,p.through));
   assert.deepEqual(p.frames.slice(minute),run.frames.slice(minute,p.through));
   assert.deepEqual(FIFOSAI.at(p.trace,p.result.report.incidents,p.through),FIFOSAI.at(run.trace,run.result.report.incidents,p.through));
  }
  assert.equal(run.frames[minute-1],previous.frames[minute-1]);
  return {run,actions,args};
 }
 const first=await order(start,[],41,"attacking",[43,44]);
 assert.ok(requests[0].copied.length&&requests[0].copied.every(m=>m<=41));
 const next=await order(first.run,first.actions,68,"defensive",[70,74]);
 assert.ok(requests[1].key&&requests[1].hits>0);
 assert.deepEqual(requests[1].copied,[]);
 // Previewing another option can evict an older key. It must recompute the
 // exact same branch and never borrow the speculative result.
 const current={...fixture,...next.run.result};
 const session={previous:career,fixture:current,next:{fixtures:[current]},league:{...league,teams:[home,away]},
  ownHome:true,team:home,opponent:away,plan,detail,initialPlan:plan,initialDetail:detail,initialTactic:"balanced",
  tactic:"defensive",actions:next.actions,minute:87,paused:true,windows:[],subCount:0,frames:next.run.frames,trace:next.run.trace};
 const replacement=plan.bench.map(id=>home.players.find(p=>p.id===id)).find(p=>p.position!=="GK");
 const index=FIFOSLineup.slots(plan.formation).findIndex(s=>FIFOSLineup.fit(replacement,s.position));
 const previews=[];
 await FIFOSLive.substitute(session,index,replacement.id,true,p=>previews.push([session.subCount,p]));
 assert.equal(session.subCount,1);
 assert.equal(session.plan.ids[index],replacement.id);
 assert.deepEqual(previews.map(([spent,p])=>[spent,p.through]),[[0,89]]);
 assert.deepEqual(previews[0][1].frames.slice(87),session.frames.slice(87,89));
 const retry=await order(first.run,first.actions,68,"defensive",[70,74]);
 assert.equal(requests[3].key,requests[1].key);
 assert.equal(requests[3].hits,0);
 assert.deepEqual(retry.run.result,next.run.result);
 assert.deepEqual(retry.run.frames.slice(68),next.run.frames.slice(68));
 worker.onerror();
 const cold=await order(retry.run,retry.actions,89,"balanced",[]);
 assert.equal(requests[4].key,undefined);
 assert.equal(requests[4].hits,0);
 // A retired worker has no snapshots on the main thread.
 delete globalThis.Worker;
 let called=false;
 const local=await FIFOSAI.runAsync(...cold.args,()=>{called=true;});
 assert.equal(called,false);
 assert.deepEqual(local.result,cold.run.result);
});
