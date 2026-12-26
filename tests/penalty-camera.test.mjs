import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {matchCamera} from '../game/match-camera.mjs';

test('penalty broadcast frames the pickup, placement, referee signal and strike at either end',()=>{
 for(const aspect of [1,1.3,352/210,16/9])for(const zoom of [.85,1,1.15,1.3]){
  for(const dir of [-1,1])for(const side of [-1,1]){
   const camera=new T.PerspectiveCamera(35,aspect,.3,400),update=matchCamera(camera);
   const sx=dir*41.5;
   const check=(phase,phaseT,tx,tz,bx,bz,by=.11)=>{
    const penalty={phase,phaseT,dir,x:.5+dir*tx/105,y:.5+tz/68,spotX:.5+sx/105,spotY:.5,refX:.5+dir*32.5/105,refY:.5+side*8/68};
    const ball={worldX:dir*bx,worldZ:bz,worldY:by};
    update({ball,penalty},'broadcast',0,true,zoom);
    assert.ok(camera.position.x*dir<52.5);
    function visible(x,y,z){
     const p=new T.Vector3(x*dir,y,z).project(camera);
     assert.ok(Math.abs(p.x)<.97&&Math.abs(p.y)<.95&&Math.abs(p.z)<1,JSON.stringify({phase,phaseT,aspect,zoom,dir,side,x,y,z,p}));
     return p.y;
    }
    visible(bx,by,bz);
    const height=visible(tx,2.1,tz)-visible(tx,0,tz);
    if(phase==='place'||phase==='pickup')assert.ok(height>.5);
    if(phase==='signal'||phase==='wait'){
     visible(32.5,0,side*8);visible(32.5,2.45,side*8);
    }
    if(['wait','signal','run','shot'].includes(phase)){
     for(const z of [-3.66,3.66]){visible(52.5,0,z);visible(52.5,2.44,z);}
    }
   };
   check('approach',0,31,1,47,side*15);
   check('pickup',.5,46.6,side*15,47,side*15);
   check('carry',.5,44,side*7,43.6,side*6.7,1);
   check('place',.5,41,.2,41.5,0);
   for(const phase of ['retreat','wait','signal','run','shot']){
    for(let i=0;i<=20;i++){
     const t=i/20,back=phase==='retreat'?t:phase==='run'?1-t:phase==='shot'?0:1;
     const shot=phase==='shot'?t:0;
     check(phase,t,41-3.6*back,dir*1.1*back,41.5+11*shot,side*3.66*shot,.11+2.3*shot);
    }
   }
  }
 }
});

test('the broadcast eases into the pickup and through the run without a cut',()=>{
 const camera=new T.PerspectiveCamera(35,352/210,.3,400),update=matchCamera(camera);
 const ball={worldX:41.5,worldZ:0,worldY:.11};
 const penalty={dir:1,x:93.5/105,y:.5,spotX:94/105,spotY:.5,refY:26/68};
 update({ball},'broadcast',0,true);
 for(const phase of ['approach','pickup','carry','place','retreat','wait','signal','run','shot']){
  for(let i=1;i<=30;i++){
   const t=i/30,eye=camera.position.clone(),rotation=camera.quaternion.clone();
   update({ball,penalty:{...penalty,phase,phaseT:t}},'broadcast',1/60,false);
   assert.ok(eye.distanceTo(camera.position)<3.5,phase);
   assert.ok(rotation.angleTo(camera.quaternion)<.1,phase);
   const p=new T.Vector3(41.5,.11,0).project(camera);
   assert.ok(Math.abs(p.x)<.78&&Math.abs(p.y)<.78,phase);
  }
 }
});

test('a long approach opens up from the ball and matches into the final seven metres',()=>{
 for(const aspect of [1.3,352/210,16/9])for(const zoom of [.85,1.3])for(const dir of [-1,1]){
  const camera=new T.PerspectiveCamera(35,aspect,.3,400),update=matchCamera(camera);
  const ball={worldX:dir*45.5,worldY:.11,worldZ:0};
  update({ball},'broadcast',0,true,zoom);
  for(let i=0;i<=60;i++){
   const x=i<20?.4+.15*i:38.5+(i-20)*.16;
   const penalty={phase:'approach',dir,x:.5+dir*x/105,y:.5,spotX:.5+dir*41.5/105,spotY:.5};
   update({ball,penalty},'broadcast',1/60,i===20,zoom);
   for(const [px,y] of [[45.5,.11],[x,0],[x,2.1]]){
    // The ball stays on screen while the distant taker enters the frame.
    if(px===x&&i<12)continue;
    const p=new T.Vector3(px*dir,y,0).project(camera);
    assert.ok(Math.abs(p.x)<.97&&Math.abs(p.y)<.95&&Math.abs(p.z)<1);
   }
  }
 }
});

test('the ball clears the silhouette of the waiting taker from both ends',()=>{
 for(const dir of [-1,1]){
  const camera=new T.PerspectiveCamera(32,352/210,.3,400),update=matchCamera(camera);
  const ball={worldX:41.5*dir,worldY:.15,worldZ:0};
  const penalty={dir,phase:'signal',phaseT:.6,spotX:.5+dir*41.5/105,spotY:.5,refY:.5-5.6/68};
  update({ball,penalty},'broadcast',0,true);
  const foot=new T.Vector3(37.95*dir,0,.8*dir).project(camera);
  const spot=new T.Vector3(ball.worldX,.15,0).project(camera);
  assert.ok(Math.abs(foot.x-spot.x)*176>10);
 }
});

test('a chipped finish stays in view over the keeper all the way to the bar',()=>{
 for(const dir of [-1,1])for(const aspect of [352/210,16/9])for(const zoom of [.85,1,1.3]){
  const camera=new T.PerspectiveCamera(32,aspect,.3,400),update=matchCamera(camera);
  const chip={x:.5+dir*38.25/105,y:.5};
  for(let i=0;i<=30;i++){
   const t=i/30;
   const ball={worldX:dir*(38.25+t*14.25),worldY:1.62*t+9.6*t*(1-t),worldZ:t*1.6};
   update({ball,chip},'broadcast',1/60,i===0,zoom);
   for(const v of [new T.Vector3(ball.worldX,ball.worldY,ball.worldZ),new T.Vector3(dir*45,2,0),
                   new T.Vector3(dir*52.5,2.44,3.66),new T.Vector3(dir*52.5,2.44,-3.66)]){
    v.project(camera);
    assert.ok(Math.abs(v.x)<.99&&Math.abs(v.y)<.97&&Math.abs(v.z)<1,JSON.stringify(v));
   }
  }
 }
});
