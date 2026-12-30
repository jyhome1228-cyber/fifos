"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,league=FIFOSCore.world([require("../data/england-division-1.json")])[0];
const detail=FIFOSTactics.normalize(),options={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:"drop18",endMinute:1};
function situation({defender=false,cross=false,offset=.75,relay=false,collision=false,height=2.3,captureFrames=true}={}){
 const [home,away]=structuredClone(league.teams.slice(0,2));
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 w.players.forEach((p,i)=>Object.assign(p,{x:i<11?10:95,y:2+(i%11)*5,vx:0,vy:0}));
 const attacker=w.players[9],marker=w.players[15],x=cross?94:57;
 for(const [team,p,strong] of [[home,attacker,!defender],[away,marker,defender]]){
  const player=team.players.find(q=>q.id===p.id);
  player.heightCm=strong?194:170;player.stats.physical=strong?92:62;
 }
 Object.assign(attacker,{x,y:34-offset});Object.assign(marker,{x,y:34+offset});
 if(relay)Object.assign(w.players[8],{x:x+5,y:36,tx:x+5,ty:36,think:1});
 if(collision){attacker.vy=4;marker.vy=-3;}
 w.ball={x:x-1,y:34,z:height,vx:16,vy:0,vz:-4,owner:null,side:"home",flight:{kind:"pass",loft:true,keeperBall:!cross,cross,
   side:"home",playerId:w.players[0].id,origin:{x:5,y:34},point:{x:x+1,y:34},age:2,travelTime:2.25,receiver:attacker.id}};
 const r=S.run(home,away,{...options,previous:w,captureFrames});
 const session={team:home,opponent:away,ownHome:true,frames:r.frames,fixture:{report:r}};
 return {r,attacker,marker,view:t=>FIFOSPitch.spatialFrame(session,1,t/5,{})};
}
test("a descending cross produces a header or an actual defensive headed clearance at the same impact",()=>{
 for(const defender of [true,false]){
  const {r,attacker,marker,view}=situation({defender,cross:true});
  // The cross arrives partway through the first engine step. Read its
  // swept contact from the simulation, independent of the replay clock.
  const hit=r.frames[0].find(f=>f.release?.fromCross).release;
  assert.ok(hit.early>0&&hit.early<S.DT);
  const impact=hit.time-hit.early,frame=view(impact),touch=frame.release;
  assert.equal(touch.age,0);
  assert.equal(touch.playerId,defender?marker.id:attacker.id);
  assert.equal(touch.aerial.rivalId,defender?attacker.id:marker.id);
  assert.equal(touch.kind,defender?"clearance":"shot");
  assert.equal(frame.ball.carrierId,null);assert.ok(touch.height>1.42&&touch.height<2.5);
  const gap=ball=>Math.hypot((ball.x-hit.x)*S.W,(ball.y-hit.y)*S.H,ball.height/4-hit.height);
  assert.ok(gap(frame.ball)<1e-5);
  for(const sign of [-1,1]){
   assert.ok(gap(view(impact+sign*1e-6).ball)<.0001,'no jump at contact');
   assert.ok(gap(view(impact+sign*.04).ball)>.25,'no pause before or after contact');
  }
  assert.ok(view(0).release.age<0&&view(.38).release.age>0);
  if(defender)assert.ok(view(.2).ball.x<touch.x);
  else assert.equal(touch.header,true);
  assert.deepEqual(r.timeline,situation({defender,cross:true,captureFrames:false}).r.timeline);
 }
});
test("a keeper delivery produces a live second ball only when both players reach the same aerial point",()=>{
 const {view}=situation();
 assert.equal(view(.1).release.kind,"loose");
 assert.equal(view(.1).phase,"경합 · 세컨드볼");
 assert.equal(view(.1).ball.carrierId,null);
 assert.ok(view(.2).ball.height>4);
 for(const settings of [{height:4.5},{height:.4},{offset:4}])assert.ok(!situation(settings).view(.1).release?.aerial);
});
test("a contested header can target a free teammate and the beaten jumper lands before falling",()=>{
 const {r,view,marker}=situation({relay:true,collision:true,offset:.8});
 const hit=view(.1);
 assert.equal(hit.release.kind,"pass");
 assert.ok(hit.release.relay&&hit.release.aerial.stumble);
 assert.equal(hit.phase,"헤더 연결");
 assert.ok(hit.ball.height>5.6);
 const drop=r.frames[0].find(f=>f.challenge?.kind==="landing"&&f.challenge.age>0);
 assert.equal(drop.challenge.victim,marker.id);
 assert.ok(drop.challenge.fall&&!drop.challenge.foul);
 assert.equal(drop.ball.carrierId,null);
 assert.ok(r.frames[0].slice(1,7).some(f=>f.ball.carrierId===league.teams[0].startingXI[8]));
});
