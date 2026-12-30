"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+m+".js");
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
test("a beaten marker can recover upright or skid under load without a foul",()=>{
 // A change in an earlier attack can remove the duel from a full match.
 const kinds=new Set();
 for(let i=14;i<24&&kinds.size<2;i++){
  const career=FIFOSCore.createCareer("엔진 QA",league,home.id,"transition-check-"+i);
  const fixture={home:home.id,away:away.id,round:1};
  const {frames}=FIFOSAI.run(home,away,career,fixture,FIFOSLineup.defaultPlan(home),"balanced",{},[],true);
  for(const row of frames)for(const {challenge:c} of row){
   if(!c?.wrongId)continue;
   kinds.add(c.kind);
   assert.equal(c.foul,false);
   if(c.kind==="slip"){
    assert.ok(c.load>.42&&c.fall);
    assert.equal(c.victim,c.wrongId);
   }else assert.ok(!c.fall);
  }
 }
 assert.deepEqual(kinds,new Set(["slip","wrong-foot"]));
});
