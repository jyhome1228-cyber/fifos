"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","match-view"])require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize();
const options={seed:"loft-1",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1,captureFrames:true};
function receive(z,markerY){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const receiver=w.players[6],marker=w.players[17];
 Object.assign(receiver,{x:44,y:34,tx:44,ty:34,think:.45});
 Object.assign(marker,{x:42,y:markerY,tx:42,ty:markerY,think:.45});
 const point={x:44,y:34.25},origin={x:20,y:34.25};
 Object.assign(w.ball,{x:41,y:34.25,z,vx:18,vy:0,vz:z?-.6:0,owner:null,side:"home",
  flight:{kind:"pass",loft:true,side:"home",dir:1,playerId:w.players[4].id,receiver:receiver.id,point,origin,age:1,travelTime:1.3}});
 const report=S.run(home,away,{...options,previous:w});
 const f=report.frames[0].find(frame=>frame.loftTouch);
 assert.ok(f,"expected a controlled first touch");
 const session={frames:report.frames,fixture:{report},ownHome:true};
 const hit=f.loftTouch,step=f.step-hit.age/S.DT;
 return {hit,receiver,marker,step,at:t=>FIFOSPitch.spatialFrame(session,1,(step+t/S.DT)/S.STEPS,{})};
}
function checkContact({hit,at},winner,surface){
 assert.equal(hit.id,winner.id);
 assert.equal(hit.surface,surface);
 assert.equal(at(-.00001).passTouch,undefined);
 assert.equal(at(0).passTouch,winner.side==="home"?hit.time:undefined);
 const first=at(0).ball;
 assert.equal(at(-.00001).ball.carrierId,null);
 assert.equal(first.carrierId,hit.id);
 assert.ok(Math.abs(first.x-hit.x)<1e-8&&Math.abs(first.y-hit.y)<1e-8);
 assert.ok(Math.abs(first.height/4-hit.height)<1e-8);
 for(const t of [-.00001,.00001]){
  const b=at(t).ball;
  assert.ok(Math.hypot((first.x-b.x)*105,(first.y-b.y)*68,(first.height-b.height)/4)<.001);
 }
 let previous=first.height;
 for(let i=1;i<=36;i++){
  const b=at(i*.01).ball;
  assert.equal(b.carrierId,winner.id);
  assert.ok(b.height>=0&&b.height<=previous+1e-7);
  previous=b.height;
 }
 assert.ok(previous<1e-6);
}
test("a loft passes a marker outside his reach and drops from the receiving thigh",()=>{
 const scene=receive(.95,35.7);
 assert.ok(scene.step>1&&scene.step<2);
 assert.ok(scene.hit.height>.6);
 assert.ok(Math.abs(scene.hit.x*105-44)<.01);
 assert.ok(Math.abs(scene.hit.y*68-34.25)<.01);
 checkContact(scene,scene.receiver,"thigh");
 assert.equal(scene.at(0).chest.id,scene.receiver.id);
});
test("a reachable interception meets the incoming ball between frames at boot height",()=>{
 const scene=receive(.27,34.52);
 assert.ok(scene.step>0&&scene.step<1);
 assert.ok(scene.hit.height>.15&&scene.hit.height<.3);
 checkContact(scene,scene.marker,"instep");
 assert.equal(scene.at(0).groundTouch.id,scene.marker.id);
});
test("a loft already on the turf is not lifted again by the trap",()=>{
 const scene=receive(0,35.7);
 assert.equal(scene.hit.height,0);
 checkContact(scene,scene.receiver,"instep");
});
test("a scissors kick meets a dropping pass at the swept contact, even on a saved tick",()=>{
 const receiver="ENG3-A-08",players=[{id:receiver,side:"home",x:.9,y:.42,vx:0,vy:0}];
 const hit={playerId:receiver,x:94.196454/105,y:28.105593/68,height:.95209,age:0,early:.023521,
  kind:"shot",volley:true,shotSkill:"scissorsKick"};
 const a={step:0,players,ball:{x:.88,y:.45,height:7.56,carrierId:null},trail:{receiver}};
 const b={step:2,players,ball:{x:hit.x,y:hit.y,height:hit.height*4,carrierId:null},trail:{shot:true},release:hit};
 const state={frames:[[a,b]],fixture:{report:{timeline:[]}}};
 const frame=FIFOSPitch.spatialFrame(state,1,1-hit.early/.2);
 assert.equal(frame.release.age,0);
 assert.ok(Math.abs(frame.ball.x-hit.x)<1e-8&&Math.abs(frame.ball.y-hit.y)<1e-8);
 assert.ok(Math.abs(frame.ball.height/4-hit.height)<1e-8);
});
test("a contested fallen loft uses its exact contact time instead of a whole tick",()=>{
 const id="winner",players=[{id,side:"away",x:.4,y:.42,vx:0,vy:0}];
 const cue={id,x:.4,y:.42,height:.06,age:.125,lead:.25,kind:"loose",swept:true,clear:false};
 const a={step:0,players,ball:{x:.395,y:.42,height:.32,carrierId:null},trail:{}};
 const b={step:2,players,ball:{x:.402,y:.42,height:0,carrierId:id},secondBall:cue};
 const state={frames:[[a,b]],fixture:{report:{timeline:[]}}};
 const at=q=>FIFOSPitch.spatialFrame(state,1,q).ball;
 assert.equal(at(.37499).carrierId,null);
 assert.equal(at(.375).carrierId,id);
 assert.equal(at(.375).x,cue.x);
 assert.equal(at(.375).height,4*cue.height);
});
test("an intercepted release on a sample boundary agrees from both sides of the clock",()=>{
 const id="winner",players=[{id,side:"away",x:.4,y:.42,vx:0,vy:0}];
 const cue={id,x:.4,y:.42,height:.511,age:.20000000000004547,duration:.28,side:"away",surface:"instep"};
 const a={step:0,players,ball:{x:.37,y:.42,height:0,carrierId:"passer"}};
 const b={step:2,players,ball:{x:.4,y:.42,height:.511*4,carrierId:null},trail:{},
  release:{kind:"pass",age:.1,x:.38,y:.42,height:.12,playerId:"passer"}};
 const c={step:4,players,ball:{x:.403,y:.42,height:.93,carrierId:id},loftTouch:cue};
 const state={frames:[[a,b,c]],fixture:{report:{timeline:[]}}};
 const at=q=>FIFOSPitch.spatialFrame(state,1,q).ball;
 assert.equal(at(.4999).carrierId,null);
 for(const q of [.5-1e-13,.5,.5+1e-13]){
  assert.equal(at(q).carrierId,id);
  assert.equal(at(q).x,cue.x);
 }
});
test("a tackle interrupting a thigh trap brings the ball down to the winning boot",()=>{
 const players=[{id:"runner",side:"home",x:.11,y:.64,vx:0,vy:0},{id:"marker",side:"away",x:.1,y:.64,vx:0,vy:0}];
 const touch={id:"runner",x:.111,y:.64,height:.99,age:.1065,duration:.396,side:"home",surface:"thigh"};
 const a={step:0,players,loftTouch:touch,ball:{x:.108,y:.64,height:S.loftHeight(touch,touch.age)*4,carrierId:"runner"}};
 const b={step:2,players,challenge:{id:"marker",age:0,ballX:.1,ballY:.64,kind:"tackle"},
  ball:{x:.1,y:.64,height:0,carrierId:"marker"}};
 const state={frames:[[a,b]],fixture:{report:{timeline:[]}}};
 const at=q=>FIFOSPitch.spatialFrame(state,1,q).ball;
 assert.equal(at(.99).carrierId,"runner");
 assert.ok(at(.99999).height<.001);
 assert.equal(at(1).carrierId,"marker");
 assert.equal(at(1).height,0);
});

test("a descending through ball in volley range can be struck before the thigh trap",()=>{
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:8+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0,think:.45});
 Object.assign(w.players[11],{x:103,y:34,tx:103,ty:34});
 const runner=w.players[10];
 Object.assign(runner,{x:92,y:34,tx:96,ty:34,vx:3});
 const point={x:96,y:34.68},origin={x:72,y:34.68};
 // A 68 cm lateral reach fits an extended volley, outside a raised thigh.
 Object.assign(w.ball,{x:90.5,y:34.68,z:1.51,vx:18,vy:0,vz:-4,owner:null,side:"home",
  flight:{kind:"pass",loft:true,through:true,side:"home",dir:1,playerId:w.players[4].id,receiver:runner.id,point,origin,age:1,travelTime:1.3}});
 const frames=S.run(home,away,{...options,previous:w}).frames[0];
 const hit=frames[1].release;
 assert.equal(hit?.playerId,runner.id);
 assert.equal(hit.kind,"shot");
 assert.equal(hit.volley,true);
 assert.ok(hit.height>1&&hit.height<1.15);
});
