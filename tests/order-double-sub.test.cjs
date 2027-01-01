"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics",
 "season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+name+".js");

test("a manual and a fatigue change at 25' share the third window and one replay calculation",async t=>{
 const live=FIFOSLive;
 const league=FIFOSCore.world([require("../data/england-division-3.json")])[0];
 league.teams=league.teams.slice(0,2);
 const team=league.teams[0],id=n=>team.id+"-"+String(n).padStart(2,"0");
 const career=FIFOSCore.createCareer("교체점검",league,team.id,"fe-qa-88");
 career.lineup={...FIFOSLineup.defaultPlan(team),bench:[10,26,27,18,24,25,11].map(id)};
 const s=await live.create(career,league,"balanced",false,true);
 s.paused=true;s.spatialProgress=1;
 for(const [minute,out,incoming] of [[10,3,25],[15,9,26]]){
  s.minute=minute;
  await live.substitute(s,s.plan.ids.indexOf(id(out)),id(incoming),true);
 }
 s.minute=25;s.spatialProgress=.922;
 const manual=s.plan.ids.indexOf(id(5)),automatic=s.plan.ids.indexOf(id(7));
 const prefix=s.frames.slice(0,25),before=structuredClone({plan:s.plan,actions:s.actions,windows:s.windows});
 const run=FIFOSAI.runAsync;
 let calls=0;
 FIFOSAI.runAsync=(...args)=>{calls++;return run(...args);};
 t.after(()=>{FIFOSAI.runAsync=run;});
 const joint=live.stageReplacement(s,manual,id(27));
 assert.equal(calls,0);
 assert.equal(joint.paused,true);
 assert.equal(joint.subCount,3);
 assert.equal(joint.plan.ids[manual],id(27));
 assert.ok(!joint.plan.bench.includes(id(27)));
 assert.deepEqual(joint.windows,[10,15,25]);
 assert.equal(live.subWindowCost(joint),0);
 assert.equal(live.canSub(joint),true);
 assert.equal(joint.actions.length,3);
 joint.spatialProgress=1;
 await live.substitute(joint,automatic,id(18),true);
 assert.equal(calls,1);
 assert.deepEqual({plan:s.plan,actions:s.actions,windows:s.windows},before);
 assert.equal(s.spatialProgress,.922);assert.equal(s.subCount,2);
 assert.ok(prefix.every((packet,i)=>joint.frames[i]===packet));
 assert.deepEqual(joint.windows,[10,15,25]);
 assert.equal(joint.subCount,4);
 assert.equal(live.canSub({...joint,minute:35}),false);
 assert.deepEqual(joint.changes.slice(-2).map(e=>[e.minute,e.out,e.in]),
  [[25,id(5),id(27)],[25,id(7),id(18)]]);
 // Independent sequential path. A manual change commits before the
 // automated decision at the end of the same regulation minute.
 await live.substitute(s,manual,id(27),true);
 s.spatialProgress=1;
 await live.substitute(s,automatic,id(18),true);
 assert.equal(calls,3);
 for(const key of ["plan","windows","subCount","actions","changes","fixture","next","trace","frames"])
  assert.deepEqual(joint[key],s[key],key);
});
