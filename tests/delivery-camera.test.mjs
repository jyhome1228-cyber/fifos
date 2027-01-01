import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {matchCamera} from '../game/match-camera.mjs';
import {goalCameraFocus,strikeHeading,leftFootRelease} from '../game/match-3d.mjs';

test('the delivery lens holds the approach and both posts, then follows the live ball from either wing or deep',()=>{
 for(const d of [-1,1])for(const [depth,z] of [[6.5,0],[18,8],[33,22],[28,-28],[42,29],[50,-32],[13,30]]){
  for(const aspect of [1.3,1.67,16/9])for(const zoom of [.85,1,1.3]){
   const x=depth*d,camera=new T.PerspectiveCamera(35,aspect,.3,400),update=matchCamera(camera);
   const delivery={x:x/105+.5,y:z/68+.5},ball={worldX:x,worldY:.12,worldZ:z};
   update({delivery,ball},'broadcast',0,true,zoom);
   const span=Math.hypot(x-d*43,z);
   const frame=(x,y,z,limit)=>{
    const p=new T.Vector3(x,y,z).project(camera);
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<limit&&Math.abs(p.z)<1,
     JSON.stringify({delivery,aspect,zoom,point:[x,y,z],projection:p.toArray()}));
   };
   for(const y of [0,2]){
    frame(x+(x-d*43)*3/span,y,z+z*3/span,.97);
    frame(d*52.5,y,-3.66,.97);frame(d*52.5,y,3.66,.97);
   }
   for(let i=1;i<=30;i++){
    const u=i/30;
    ball.worldX=x+(d*44-x)*u;ball.worldY=.12+4*u*(1-u)*6+1.75*u;ball.worldZ=z*(1-u)+4*u;
    update({delivery,ball},'broadcast',1/30,false,zoom);
    frame(ball.worldX,ball.worldY,ball.worldZ,.78);
   }
  }
 }
});
test('the kicking foot and hips stay on the chosen free kick delivery through impact',()=>{
 for(const yaw of [-3.10,-1.5,.4,3.1])for(const age of [-.1,0,.12,.25]){
  const release={kind:'pass',restart:'freekick',cross:true,yaw,foot:'L',age};
  assert.equal(leftFootRelease(release),true);
  assert.equal(strikeHeading(yaw+Math.PI,release),yaw);
 }
});
test('the net gets a full rebound before any goal camera tracks the scorer',()=>{
 for(const at of [.02,.07,.24,.35])for(const duration of [1650,3200,7500]){
  assert.equal(goalCameraFocus(at+.46,{at},duration),0);
  let prev=0;
  for(let i=0;i<=100;i++){
   const v=goalCameraFocus(duration*i/100000,{at},duration);
   assert.ok(v>=prev&&v<=1);prev=v;
  }
  assert.equal(prev,1);
 }
});
