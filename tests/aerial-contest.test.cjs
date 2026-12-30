"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,league=FIFOSCore.world([require("../data/england-division-1.json")])[0];
const detail=FIFOSTactics.normalize(),options={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:"drop18",endMinute:1};
function situation({defender=false,cross=false,offset=.75,height=2.3,captureFrames=true}={}){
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
 w.ball={x:x-1,y:34,z:height,vx:16,vy:0,vz:-4,owner:null,side:"home",flight:{kind:"pass",loft:true,keeperBall:!cross,cross,
   side:"home",playerId:w.players[0].id,origin:{x:5,y:34},point:{x:x+1,y:34},age:2,travelTime:2.25,receiver:attacker.id}};
 const r=S.run(home,away,{...options,previous:w,captureFrames});
 const session={team:home,opponent:away,ownHome:true,frames:r.frames,fixture:{report:r}};
 return {r,attacker,marker,view:t=>FIFOSPitch.spatialFrame(session,1,t/5,{})};
}
test("a descending cross produces a header or an actual defensive headed clearance at the same impact",()=>{
 for(const defender of [true,false]){
  const {r,attacker,marker,view}=situation({defender,cross:true});
  const touch=view(.1).release;
  // Use the swept impact, which can fall before the end of the tick.
  const frame=view(.1-touch.age);
  assert.ok(Math.abs(frame.release.age)<1e-6);
  assert.equal(touch.playerId,defender?marker.id:attacker.id);
  assert.equal(touch.aerial.rivalId,defender?attacker.id:marker.id);
  assert.equal(touch.kind,defender?"clearance":"shot");
  assert.equal(frame.ball.carrierId,null);assert.ok(touch.height>1.42&&touch.height<2.5);
  assert.ok(Math.abs(frame.ball.height/4-touch.height)<1e-5);
  assert.ok(Math.abs(frame.ball.x-touch.x)<1e-5);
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
