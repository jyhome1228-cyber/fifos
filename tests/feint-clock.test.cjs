"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+m+".js");
require("../game/match-view.js");
const [league]=FIFOSCore.world([require("../data/france-division-1.json")]);
const home=league.teams.find(t=>t.id==="FRA1-K"),away=league.teams.find(t=>t.id==="FRA1-N");

test("the same defender reads the decoy, brakes and rejoins on the recorded feint clock",()=>{
 let checked=0,midpoints=0;
 for(let n=14;n<22&&!checked;n++){
  const career=FIFOSCore.createCareer("엔진 QA",league,home.id,"transition-check-"+n);
  const fixture={home:home.id,away:away.id,round:1};
  const {frames,result}=FIFOSAI.run(home,away,career,fixture,FIFOSLineup.defaultPlan(home),"balanced",{},[],true);
  const session={frames,team:home,opponent:away,ownHome:true,fixture:{report:result.report}};
  for(const row of frames)for(const [i,f] of row.entries()){
   const before=row[i-1],end=row.at(-1).step;
   if(!before||before.restart||f.restart)continue;
   const at=step=>FIFOSPitch.spatialFrame(session,f.minute,step/end,{});
   const runner=f.players.find(p=>p.duel?.kind==="feint");
   if(runner){
    const d=runner.duel,a=before.players.find(p=>p.id===runner.id)?.duel;
    assert.ok(d.markerId&&d.rate>0);
    if(a?.kind==="feint"&&a.markerId===d.markerId&&d.age>a.age&&Math.abs(d.rate-1)>.01){
     const m=at((before.step+f.step)/2).players.find(p=>p.id===runner.id).duel;
     assert.equal(m.markerId,d.markerId);
     assert.ok(Math.abs(m.age-(a.age+d.age)/2)<1e-5);
     midpoints++;
    }
   }
   const r=f.recovery;
   if(!r||r.age>.11||f.step<4||f.step+10>end)continue;
   const sample=t=>at(f.step+10*(t-r.age));
   const lead=sample(-.08),p=lead.players.find(p=>p.id===r.runner);
   if(lead.ball.carrierId!==r.runner||p?.duel?.markerId!==r.id)continue;
   assert.equal(lead.recovery.id,r.id);
   assert.ok(Math.abs(lead.recovery.age+.08)<1e-6);
   assert.equal(sample(-r.pre-.02).recovery?.time===r.time,false);
   for(const t of [.02,.32,.63]){
    const read=sample(t).recovery;
    assert.equal(read?.id,r.id);
    assert.ok(Math.abs(read.age-t)<1e-6);
   }
   assert.notEqual(sample(r.duration+.02).recovery?.time,r.time);
   assert.deepEqual(sample(-.08).recovery,lead.recovery);
   checked++;
  }
 }
 assert.ok(checked&&midpoints);
});
