"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+m+".js");
require("../game/match-view.js");
const [league]=FIFOSCore.world([require("../data/france-division-1.json")]);
const home=league.teams.find(t=>t.id==="FRA1-K"),away=league.teams.find(t=>t.id==="FRA1-N");

test("open play produces a delay, a covering runner and a recovery from the same duel",()=>{
 let delay=0,cover=0,turn=0;
 for(let n=14;n<20&&!(delay&&cover&&turn);n++){
  const career=FIFOSCore.createCareer("엔진 QA",league,home.id,"transition-check-"+n);
  const fixture={home:home.id,away:away.id,round:1};
  const {frames}=FIFOSAI.run(home,away,career,fixture,FIFOSLineup.defaultPlan(home),"balanced",{},[],true);
  for(const row of frames)for(const f of row){
   const d=f.defense;
   if(!d)continue;
   assert.ok(!f.restart&&d.runner===f.ball.carrierId);
   const find=id=>f.players.find(p=>p.id===id);
   const marker=find(d.id),runner=find(d.runner);
   assert.ok(marker.row&&runner.row&&marker.side!==runner.side);
   assert.ok(d.weight>=0&&d.weight<=1);
   if(d.mode==="contain"){
    assert.ok(!d.beatenId&&marker.row<=2);
    delay++;
   }
   if(d.otherId){
    assert.notEqual(d.otherId,d.id);
    const other=find(d.otherId);
    assert.ok(other.row&&other.side===marker.side);
    if(d.mode==="contain")cover++;
   }
   if(d.beatenId){
    assert.equal(d.mode,"chase");
    const chasing=find(d.beatenId);
    assert.ok(chasing.row&&chasing.side===marker.side);
    if(!f.recovery&&!f.rejoin)turn++;
   }
  }
 }
 assert.ok(delay&&cover&&turn,JSON.stringify({delay,cover,turn}));
});
