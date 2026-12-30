"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+m+".js");
require("../game/match-view.js");
const [league]=FIFOSCore.world([require("../data/france-division-1.json")]);
const home=league.teams.find(t=>t.id==="FRA1-K"),away=league.teams.find(t=>t.id==="FRA1-N");
test("individual dribble preferences respond independently to skill and technique",()=>{
 const profile=(matchSkills,level=70)=>FIFOSSpatial.styleProfile({...home.players[2],matchSkills,stats:{dribbling:level,physical:level,pace:level}});
 const plain=profile([]);
 for(const [skill,key] of Object.entries({escape:"tight",sprint:"directTouch",shield:"protect",feint:"flair"})){
  assert.ok(profile([skill])[key]>plain[key]);
  assert.ok(profile([],90)[key]>plain[key]);
 }
});
// Losing balance on a feint is a checked step, not a wet-pitch fall,
// tackle or whistle. Exercise real possession and playback on both outcomes.
test("a fooled marker checks the step or stumbles under load, without a foul",()=>{
 const kinds=new Set();
 // Heavy wrong-foot recoveries require a high-load lateral plant.
 for(let match=0;match<24&&kinds.size<2;match++){
  const career=FIFOSCore.createCareer("엔진 QA",league,home.id,"transition-check-"+(14+match));
  const fixture={home:home.id,away:away.id,round:1};
  const {frames,result}=FIFOSAI.run(home,away,career,fixture,FIFOSLineup.defaultPlan(home),"balanced",{},[],true);
  const session={frames,team:home,opponent:away,ownHome:true,fixture:{report:result.report}};
  for(const row of frames)for(const f of row){
   const r=f.recovery;
   if(!r)continue;
   assert.ok(r.age>=0&&r.age<.62);
   assert.ok(r.load>=0&&r.load<=1);
   assert.notEqual(r.id,r.runner);
   assert.notEqual(f.ball.carrierId,r.id);
   const p=f.players.find(p=>p.id===r.id),attacker=f.players.find(p=>p.id===r.runner);
   assert.notEqual(p.side,attacker.side);
   if(r.kind==="stumble")assert.ok(r.load>.72);
   else assert.equal(r.kind,"wrong-foot");
   assert.ok(!f.challenge?.foul||f.challenge.time!==r.time);
   const sample=FIFOSPitch.spatialFrame(session,f.minute,f.step/row.at(-1).step,{});
   if(!f.restart&&!sample.goal&&sample.recovery){
    assert.equal(sample.recovery.id,r.id);
    assert.ok(Math.abs(sample.recovery.age-r.age)<1e-5);
    kinds.add(r.kind);
   }
  }
 }
 assert.deepEqual(kinds,new Set(["stumble","wrong-foot"]));
});
