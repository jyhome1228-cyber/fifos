"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])require("../game/"+name+".js");
const source=fs.readFileSync(require.resolve("../game/order-worker.js"),"utf8");

test("slow tactical workers refill verified replay without crossing half-time or changing the final ledger",t=>{
 globalThis.packedOrderReplay=true;
 t.after(()=>{delete globalThis.packedOrderReplay;});
 const league=FIFOSCore.world([require("../data/england-division-3.json")])[0],[home,away]=league.teams;
 const career=FIFOSCore.createCareer("QA",league,home.id,"fe-qa-88"),plan=FIFOSLineup.defaultPlan(home),detail=FIFOSTactics.normalize();
 const fixture={round:1,home:home.id,away:away.id},params=[home,away,career,fixture,plan,"balanced",detail];
 const initial=FIFOSAI.simulateOrder({args:[...params,[],true]});
 const change=(minute,tactic)=>({minute,plan,tactic,detail,change:{type:"tactics",minute,tactic,detail}});
 function order(actions,previous,delay){
  const msgs=[];
  let now=0;
  const self={postMessage(payload,transfer){msgs.push(structuredClone(payload,{transfer}));}};
  let cleared=0;
  const ai={simulateOrder(data,emit){
   return FIFOSAI.simulateOrder(data,(frames,progress,segment)=>{
    emit(frames,progress,segment);
    if(progress){
     assert.ok(segment.length&&segment.every(m=>m===null),"release the generator's original packets as soon as sent");
     cleared++;
    }
   });
  }};
  vm.runInNewContext(source,{self,FIFOSAI:ai,performance:{now(){now+=delay;return now;}}});
  const minute=actions.at(-1).minute;
  self.onmessage({data:{args:[...params,actions,true,new Array(90)],seed:previous.seed,segments:previous.segments,progress:true}});
  const progress=[],frames=[];
  let cursor=minute;
  for(const msg of msgs){
   if(msg.batch){
    assert.equal(msg.start,cursor);
    for(const row of msg.batch)frames[cursor++]=row;
   }
   if(msg.progress){
    assert.equal(msg.progress.through,cursor);
    assert.ok(cursor<=(minute<45?44:89));
    progress.push(msg.progress);
   }
  }
  assert.equal(cursor,90);assert.equal(cleared,progress.length);
  const run=msgs.at(-1).run;
  for(const p of progress){
   assert.deepEqual(FIFOSLive.snapshot({report:{...run.result.report,...p.result.report}},p.through),FIFOSLive.snapshot(run.result,p.through));
   assert.deepEqual(FIFOSAI.at(p.trace,p.result.report.incidents,p.through),FIFOSAI.at(run.trace,run.result.report.incidents,p.through));
  }
  return {run,progress:progress.map(p=>p.through),frames};
 }
 const action=change(22,"attacking");
 const slow=order([action],initial,2400);
 assert.deepEqual(slow.progress,[24,28,32,36,40,44]);
 const fast=order([action],initial,1);
 assert.deepEqual(fast.progress,[24,28]);
 assert.deepEqual(slow.run,fast.run);
 assert.deepEqual(slow.frames,fast.frames);
 const late=order([change(75,"defensive")],initial,2400);
 assert.deepEqual(late.progress,[77,81,85,89]);
 const fresh=FIFOSAI.run(...params,[change(75,"defensive")],true);
 assert.deepEqual(late.run.result,fresh.result);
 assert.deepEqual(late.frames.slice(75),fresh.frames.slice(75));
});
