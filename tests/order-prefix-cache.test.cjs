"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])require("../game/"+m+".js");

test("orders inside a tactical segment reuse its prefix and the completed first half without changing the replay",t=>{
 const league=FIFOSCore.world([require("../data/england-division-1.json")])[0],[home,away]=league.teams;
 const career=FIFOSCore.createCareer("QA",league,home.id,"task3-1"),plan=FIFOSLineup.defaultPlan(home),fixture={round:1,home:home.id,away:away.id},detail=FIFOSTactics.normalize();
 const params=[home,away,career,fixture,plan,"balanced",detail];
 const initial=FIFOSAI.run(...params,[],true);
 const action=(minute,tactic)=>({minute,tactic,plan,detail,change:{type:"tactics",minute,tactic,detail}});
 const first=action(66,"attacking"),second=action(73,"defensive");
 const original=FIFOSSpatial.runSteps,calls=[];
 FIFOSSpatial.runSteps=function*(h,a,options){
  calls.push([options.afterMinute,options.addedMinute]);
  return yield* original(h,a,options);
 };
 t.after(()=>{FIFOSSpatial.runSteps=original;});
 const middle=FIFOSAI.run(...params,[first],true,initial.frames);
 assert.ok(calls.length&&calls.every(([after])=>after>=66),JSON.stringify(calls));
 calls.length=0;
 const result=FIFOSAI.run(...params,[first,second],true,middle.frames);
 assert.ok(calls.length&&calls.every(([after])=>after>=73),JSON.stringify(calls));
 assert.ok(result.frames.slice(0,73).every((m,i)=>m===middle.frames[i]));
 const reference=FIFOSAI.run(...params,[first,second],true);
 assert.deepEqual(result.result,reference.result);
 assert.deepEqual(result.trace,reference.trace);
 assert.deepEqual(result.frames,reference.frames);
});
