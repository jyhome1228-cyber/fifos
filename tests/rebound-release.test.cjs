'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../game/spatial-engine.js');
require('../game/match-view.js');

// ENG3 A vs B, motion-2, minute 73. Preserve the two original snapshots
// so changes to earlier plays cannot remove this rebound from the test.
const id='ENG3-B-07';
function scene(age=0){
 const players=[{id,side:'away',x:.9,y:.63,vx:0,vy:0}];
 const start={x:.8963698724652907,y:.6326233200047817,height:0};
 const end={x:.8986988361169759,y:.6143771467158429,height:.48};
 const a={step:0,players,ball:{...start,carrierId:id},trail:null,
  secondBall:{...start,id,age:0,lead:.38,kind:'parry',clear:false}};
 const b={step:2,players,ball:{...end,carrierId:null},trail:{shot:true},
  release:{x:end.x,y:end.y,height:.12,age,playerId:id,kind:'shot',secondEffort:true}};
 const state={frames:[[a,b]],fixture:{report:{timeline:[]}}};
 return q=>FIFOSPitch.spatialFrame(state,1,q);
}
function distance(a,b){
 return Math.hypot((a.x-b.x)*105,(a.y-b.y)*68,(a.height-b.height)/4);
}
test('a rebound shot at the next sample does not detach the ball midway',()=>{
 const frame=scene();
 const left=frame(.5-1e-6),right=frame(.5+1e-6),last=frame(.999);
 assert.ok(distance(left.ball,right.ball)<.0001,'position must be continuous across the sample midpoint');
 for(const sample of [left,right,last]){
  assert.equal(sample.ball.carrierId,id);
  assert.equal(sample.secondBall.id,id);
  assert.equal(sample.trail,null);
 }
 const kick=frame(1);
 assert.equal(kick.ball.carrierId,null);
 assert.equal(kick.trail.shot,true);
 assert.equal(kick.release.age,0);
 assert.ok(distance(kick.ball,{...kick.release,height:kick.release.height*4})<1e-8);
 assert.ok(distance(last.ball,kick.ball)<.002);
});
test('a kick between the two samples still releases on its own timestamp',()=>{
 const frame=scene(.1);
 assert.equal(frame(.499).ball.carrierId,id);
 assert.equal(frame(.5).ball.carrierId,null);
 assert.equal(frame(.501).trail.shot,true);
});
