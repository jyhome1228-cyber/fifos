"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
// Use actual match packets: a label alone is not evidence of a bent shot.
const moves={shield:0,cut:0,feint:0,burst:0,touch:0,dives:0};
let bent=0,duels=0,wayward=0,long=0,onTarget=0,penalty=0,tackles=0,corners=0,free=0;
// Sample two dozen matches to include rare penalty challenges.
for(let i=0;i<24;i++){
 const c=C.createCareer("공격 QA",league,home.id,"attack-"+i);
 const {frames,result}=A.run(home,away,c,fixture,plan,"balanced",{},[],true);
 for(const e of result.report.timeline){
  if(e.chance==="one-on-one"&&e.type==="save"){
   assert.ok(e.contact.reaction>0&&e.contact.reaction<=.56);
   moves.dives++;
  }
  if(e.chance==="one-on-one"){
   duels++;
   if(e.type==="miss"&&!e.blocked)assert.ok(Math.abs(e.end.y-.5)*68<4.66,"miss within one metre of post");
   if(!e.blocked&&Math.abs(e.end.y-.5)*68>7)wayward++;
  }
  if(e.chance==="open-play"&&Math.hypot(Math.min(e.origin.x,1-e.origin.x)*105,(e.origin.y-.5)*68)>=20){
   long++;if(e.type!=="miss")onTarget++;
  }
 }
 const samples=frames.flat().filter(t=>t.step);
 for(let j=0;j<samples.length;j++){
  const t=samples[j],r=t.release,ref=t.official;
  assert.ok(ref.x>0&&ref.x<1&&ref.y>0&&ref.y<1);
  assert.ok(Math.hypot(ref.vx*105,ref.vy*68)<=9.101);
  assert.ok(t.players.length<=22&&!t.players.some(p=>p.id==="match-official"));
  for(const p of t.players){
   if(p.receiving){assert.ok(p.active);moves.touch++;}
   if(p.duel){
    assert.equal(p.id,t.ball.carrierId);
    assert.ok(Math.abs(p.duel.lean)<=.7);
    moves[p.duel.kind]++;
   }
  }
  if(t.challenge&&!t.restart)tackles++;
  if(t.restart?.kind==="penalty"&&t.challenge)penalty++;
  if(!r?.curl)continue;
  if(r.restart==="corner")corners++;
  if(r.restart==="freekick")free++;
  const next=samples[j+1],last=samples[j+2];
  if(![t,next,last].every(q=>q?.trail?.shot&&q.trail.x===r.x&&q.trail.y===r.y))continue;
  const a=t.ball,b=next.ball,z=last.ball;
  const chord=a.y+(z.y-a.y)*(b.x-a.x)/(z.x-a.x);
  if((b.y-chord)*Math.sign(r.curl)*68>.05)bent++;
 }
}
console.log(moves);
assert.ok(Object.values(moves).every(n=>n>0));
console.log({duels,wayward,long,onTarget,bent,free,corners,tackles,penalty});
assert.ok(duels>10&&wayward/duels<.05);
assert.ok(long>5&&onTarget/long>.45);
assert.ok(bent&&free&&corners&&tackles&&penalty);
