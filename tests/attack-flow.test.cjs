"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
const stats={relay:0,cross:0,loftHeader:0,header:0,cornerHeader:0,long:0,wall:0,returned:0,counter:0,timedRun:0,timedRunReceived:0,goals:0};
for(let i=0;i<12;i++){
 const c=C.createCareer("공격 QA",league,home.id,"attack-"+i);
 const {frames,result}=A.run(home,away,c,fixture,plan,"balanced",{},[],true);
 stats.goals+=result.homeGoals+result.awayGoals;
 let prev,wall,first,delivery,runReceiver;
 for(const packet of frames)for(const t of packet){
  if(!t.step)continue;
  const r=t.release;
  if(r&&r.time!==prev){
   prev=r.time;
   if(r.header){
    assert.ok(r.height>1.23&&r.height<=2.55);
    if(r.relay){
     assert.equal(r.cross,false);
     assert.ok(r.aerial?.rivalId&&r.aerial.rivalId!==r.playerId);
     assert.equal(r.kind,"pass");
     assert.ok(t.trail?.receiver&&t.trail.receiver!==r.playerId&&t.trail.receiver!==r.aerial.rivalId);
     stats.relay++;
    }else{
     if(!r.restart){
      assert.ok(delivery&&r.time>delivery.time&&r.time-delivery.time<3&&delivery.playerId!==r.playerId);
      assert.equal(r.deliveredBy,delivery.playerId);
      if(delivery.cross){
       assert.equal(r.delivery,"cross");assert.ok(r.cross&&r.fromCross);
      }else{
       assert.ok(delivery.loft&&delivery.through);
       assert.equal(r.delivery,"lobThrough");assert.equal(r.cross,false);
       assert.ok(!r.fromCross&&r.early>=0&&r.early<=FIFOSSpatial.DT);stats.loftHeader++;
      }
     }
     stats[r.restart==="corner"?"cornerHeader":"header"]++;
    }
   }
   if(t.trail?.cross&&!r.restart){
    assert.ok(Math.abs(r.y-.5)*68>12);
    assert.equal(r.kind,"pass");
    stats.cross++;
   }
   delivery=r.kind==="pass"&&(t.trail?.cross||r.loft)?r:null;
   if(t.phase==="원투 준비")first=r;
   if(t.phase==="원투패스"){
    assert.ok(first&&r.time-first.time<3);
    assert.notEqual(first.playerId,r.playerId);
    assert.equal(t.trail.receiver,first.playerId);
    stats.wall++;wall=t.trail.receiver;
   }
   if(t.phase==="역습 전진 패스")stats.counter++;
   if(r.timedRun){
    assert.equal(r.kind,"pass");
    assert.ok(t.trail?.receiver&&t.trail.receiver!==r.playerId);
    stats.timedRun++;
    runReceiver=t.trail.receiver;
   }
   if(r.kind==="shot"&&!r.header&&!r.restart&&Math.hypot(Math.min(r.x,1-r.x)*105,(r.y-.5)*68)>=20)stats.long++;
  }
  if(runReceiver&&(t.ball.carrierId||t.restart)){if(runReceiver===t.ball.carrierId)stats.timedRunReceived++;runReceiver=null;}
  if(wall&&(t.ball.carrierId||t.restart)){if(wall===t.ball.carrierId)stats.returned++;wall=null;}
 }
}
console.log(stats);
assert.ok(stats.header>stats.loftHeader&&stats.header-stats.loftHeader<=stats.cross&&stats.cornerHeader>0);
assert.ok(stats.wall>=stats.returned&&stats.returned>0);
assert.ok(stats.counter>0&&stats.long>0);
assert.ok(stats.timedRun>0&&stats.timedRunReceived>0,"timed runs should produce real received passes");
