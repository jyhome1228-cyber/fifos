"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics",
 "season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+name+".js");
test("same-minute tactics and substitution in one simulation preserve the two-step replay",async()=>{
 const league=FIFOSCore.world([require("../data/england-division-3.json")])[0];
 league.teams=league.teams.slice(0,2);
 const career=FIFOSCore.createCareer("전술점검",league,league.teams[0].id,"fe-qa-88");
 const s=await FIFOSLive.create(career,league,"balanced",false,true);
 s.minute=50;s.paused=true;s.spatialProgress=1;
 const oldFrames=s.frames.slice(0,50),prefix=structuredClone(FIFOSLive.snapshot(s.fixture,50));
 const {tactic,detail}=FIFOSTactics.PRESETS.counter;
 const out=7,slot=FIFOSLineup.slots(s.plan.formation)[out];
 const id=s.plan.bench.find(id=>FIFOSLineup.fit(s.team.players.find(p=>p.id===id),slot.position)>0);
 assert.ok(id);
 const joint=await FIFOSLive.planTacticalSub(s,50,tactic,detail,out,id);
 assert.equal(s.actions.length,0);assert.deepEqual(s.windows,[]);
 assert.ok(oldFrames.every((frame,i)=>joint.frames[i]===frame));
 assert.deepEqual(FIFOSLive.snapshot(joint.fixture,50),prefix);
 await FIFOSLive.setTactics(s,tactic,detail,true);
 await FIFOSLive.substitute(s,out,id,true);
 for(const k of ["plan","tactic","detail","actions","changes","windows","subCount","fixture","trace","frames"])
  assert.deepEqual(joint[k],s[k],k);
});
