"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
function setup(minute=7,progress=.85){
 const s={minute,speed:1.5,spatialProgress:progress,fixture:{report:{incidents:[]}},paused:true,tactic:"balanced",windows:[]};
 const ctx={liveSession:s,SPATIAL_MINUTE_MS:3000,spatialRAF:1,state:{page:"live"},window:{requestAnimationFrame:cb=>setImmediate(cb)},
  live:{MAX_SUBS:5,async setTactics(draft,tactic){draft.tactic=tactic;draft.fixture={order:draft.minute};}}};
 vm.runInNewContext(source.slice(source.indexOf("function runningOrder("),source.indexOf("async function handleLive(")),ctx);
 return {s,order:()=>ctx.runningOrder(s,"attacking",{})};
}
test("early tactical response waits for the confirmed boundary and preserves the live clock",async()=>{
 const {s,order}=setup();const pending=order();s.paused=false;
 await new Promise(resolve=>setImmediate(resolve));assert.equal(s.tactic,"balanced");assert.equal(s.orderThrough,8);
 s.minute++;s.spatialProgress=.13;await pending;
 assert.equal(s.fixture.order,8);assert.equal(s.tactic,"attacking");assert.equal(s.spatialProgress,.13);assert.equal(s.paused,false);
});
test("orders cannot cross injury, substitution check, period boundary or replace another fixture",async()=>{
 for(const minute of [5,44,45,89,90,12]){
  const {s,order}=setup(minute);if(minute===12)s.fixture.report.incidents.push({type:"injury",minute});
  await order();assert.equal(s.fixture.order,minute);
 }
 const {s,order}=setup();const pending=order();s.fixture={};s.minute++;
 await assert.rejects(pending,/상태/);assert.equal(s.tactic,"balanced");
});

test("do not wait out the presentation of a goal, review, penalty or dismissal",async()=>{
 for(const [list,type] of [["timeline","goal"],["decisions","var"],["decisions","penalty"],["incidents","red"]]){
  const {s,order}=setup(22,.8);
  s.fixture.report[list]=[{type,minute:22,at:.88}];
  await order();assert.equal(s.fixture.order,22);assert.equal(s.minute,22);
  assert.equal(s.spatialProgress,.8);
 }
});
