"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view","match-display"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"scoop",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};
function block(side,lateral,speed=26,z=.17){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const k=w.players.find(p=>!p.row&&p.side!==side),s=w.players.find(p=>p.row&&p.side===side),d=w.players.find(p=>p.row&&p.side!==side);
 const dir=s.dir,fx=x=>dir>0?x:105-x;
 Object.assign(k,{x:fx(103),y:34});
 Object.assign(s,{x:fx(91),y:34});
 Object.assign(d,{x:fx(97.1),y:34+lateral,vx:-3*dir});
 const origin={x:fx(91),y:34},point={x:fx(105),y:34};
 Object.assign(w.ball,{x:fx(95.4),y:34,z,vx:speed*dir,vy:0,vz:.1,owner:null,side,flight:{playerId:s.id,playerName:s.name,origin,point,age:.19,kind:"shot",dir,side,xg:.3,keeperId:k.id}});
 const r=S.run(home,away,{...options,seed:"boot-3",endMinute:1,previous:w,captureFrames:true});
 const e=r.timeline[0];
 assert.equal(e.blockerId,d.id);
 assert.ok(e.blocked&&e.type==="miss"&&!e.contact);
 return {r,e};
}
for(const side of ["home","away"])test(side+" low blocks glance away from the boot without crediting a save",()=>{
 for(const lateral of [-.8,.8]){
  let pace=0;
  for(const speed of [20,30]){
   const {r,e}=block(side,lateral,speed),hit=e.bootBlock;
   assert.ok(hit&&hit.vy*lateral<0&&hit.vz>0);
   assert.ok(Math.abs(hit.vy)>pace&&Math.hypot(hit.vx,hit.vy)<speed*.65);
   pace=Math.abs(hit.vy);
   const session={frames:r.frames,fixture:{report:r},ownHome:side==="home"};
   const view=t=>FIFOSPitch.spatialFrame(session,1,t,{});
   const f=view(e.at);
   assert.equal(f.ball.carrierId,null);
   assert.equal(f.challenge.id,e.blockerId);
   assert.equal(f.challenge.leadLeft,hit.left);
   assert.ok(Math.hypot((f.ball.x-e.end.x)*105,(f.ball.y-e.end.y)*68,f.ball.height/4-hit.height)<1e-5);
   assert.ok((view(e.at+.03).ball.y-e.end.y)*lateral<0);
  }
  const {r,e}=block(side,lateral,26,.85);
  assert.equal(e.bootBlock,undefined);
  const {ball}=FIFOSPitch.spatialFrame({frames:r.frames,fixture:{report:r},ownHome:side==="home"},1,e.at,{});
  assert.ok(e.end.height/4>.7);
  assert.ok(Math.hypot((ball.x-e.end.x)*105,(ball.y-e.end.y)*68,ball.height-e.end.height)<1e-5);
 }
});
