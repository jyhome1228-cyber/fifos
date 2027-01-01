"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])
 require("../game/"+m+".js");

test("frequent orders still simulate only unplayed minutes after the twelfth segment",t=>{
 const league=FIFOSCore.world([require("../data/england-division-1.json")])[0],[home,away]=league.teams;
 const career=FIFOSCore.createCareer("QA",league,home.id,"task3-1");
 const plan=FIFOSLineup.defaultPlan(home),fixture={round:1,home:home.id,away:away.id},detail=FIFOSTactics.normalize();
 const args=[home,away,career,fixture,plan,"balanced",detail];
 const history=[5,9,10,13,23,34,45,49,57,64,73,81,87].map((minute,i)=>{
  const tactic=["attacking","defensive","balanced"][i%3];
  return {minute,tactic,plan,detail,change:{type:"tactics",minute,tactic,detail}};
 });
 // Prime the same checkpoints as a session with ten completed commands.
 let previous=FIFOSAI.run(...args,history.slice(0,10),true);
 const reference=FIFOSAI.run(...args,history,true);
 const original=FIFOSSpatial.runSteps,calls=[];
 const clone=globalThis.structuredClone;
 let restored=0;
 globalThis.structuredClone=(value,...args)=>{
  if(value?.orderMotion||value?.spatialState?.orderMotion)restored++;
  return clone(value,...args);
 };
 t.after(()=>{globalThis.structuredClone=clone;});
 FIFOSSpatial.runSteps=function*(h,a,options){
  calls.push(options.afterMinute);
  return yield* original(h,a,options);
 };
 t.after(()=>{FIFOSSpatial.runSteps=original;});
 for(let i=10;i<history.length;i++){
  const minute=history[i].minute;
  calls.length=0;restored=0;
  const next=FIFOSAI.run(...args,history.slice(0,i+1),true,previous.frames);
  assert.equal(calls[0],minute);
  assert.equal(restored,1,"only the world actually resumed needs a private copy");
  assert.ok(calls.every(start=>start>=minute),JSON.stringify(calls));
  assert.ok(next.frames.slice(0,minute).every((packet,k)=>packet===previous.frames[k]));
  previous=next;
 }
 assert.deepEqual(previous.result,reference.result);
 assert.deepEqual(previous.trace,reference.trace);
 assert.deepEqual(previous.frames,reference.frames);
});
