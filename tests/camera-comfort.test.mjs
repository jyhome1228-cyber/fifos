import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {matchCamera} from '../game/match-camera.mjs';

test('broadcast enters and leaves set pieces without a cut, whip pan or crash zoom',()=>{
 for(const aspect of [.7,352/210,16/9])for(const fps of [24,60])for(const zoom of [.85,1.3]){
  for(const dir of [-1,1])for(const [kind,x,z] of [
   ['corner',51.8,33.35],['corner',51.8,-33.35],['freeKick',30,-21],['freeKick',30,21],['chip',38.25,0]
  ]){
   const camera=new T.PerspectiveCamera(32,aspect,.25,300),update=matchCamera(camera);
   const spot=new T.Vector3(dir*x,.11,z),ball={worldX:spot.x,worldZ:z,worldY:spot.y};
   const angle={x:.5+spot.x/105,y:.5+z/68};
   update({ball},'broadcast',0,true,zoom);
   const start=camera.quaternion.clone();
   for(let i=0;i<fps*4;i++){
    const before=camera.quaternion.clone(),distance=camera.position.distanceTo(spot);
    update({ball,[kind]:i<fps*2?angle:null},'broadcast',1/fps,false,zoom);
    const p=spot.clone().project(camera);
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.77,kind);
    assert.ok(camera.quaternion.angleTo(before)*fps<1.65,kind);
    assert.ok(Math.abs(camera.position.distanceTo(spot)/distance-1)*fps<2.7,kind);
    if(i===fps*2-1)assert.ok(camera.quaternion.angleTo(start)>.1,kind);
   }
   assert.ok(camera.quaternion.angleTo(start)<.015,'the selected view returns');
  }
 }
});

test('short touches and paused redraws stay still, aerial passes keep a stable horizon',()=>{
 const camera=new T.PerspectiveCamera(32,16/9,.25,300),update=matchCamera(camera);
 const ball={worldX:0,worldY:.11,worldZ:0};
 update({ball},'broadcast',0,true);
 const start=camera.position.clone(),rotation=camera.quaternion.clone();
 for(let i=0;i<60;i++){
  ball.worldX=Math.sin(i);ball.worldZ=Math.cos(i);
  update({ball},'broadcast',1/60,false);
  assert.ok(camera.position.distanceTo(start)<1e-9);
 }
 for(let i=1;i<=120;i++){
  ball.worldY=.11+7*Math.sin(Math.PI*i/120);
  update({ball},'broadcast',1/60,false);
  assert.ok(Math.abs(camera.position.y-start.y)<2.5);
  assert.ok(camera.quaternion.angleTo(rotation)<.025);
  const before=camera.matrixWorld.clone();
  update({ball},'broadcast',0,false);
  assert.deepEqual(camera.matrixWorld,before);
 }
});

test('hard discontinuities clear the previous motion, including queued turns',()=>{
 const camera=new T.PerspectiveCamera(32,1.4,.25,300),update=matchCamera(camera);
 const ball={worldX:30,worldY:.11,worldZ:-19};
 update({ball},'broadcast',0,true);
 for(let i=0;i<15;i++)update({ball,freeKick:{x:.5+30/105,y:.5-19/68}},'broadcast',1/30,false);
 ball.worldX=-32;
 update({ball},'broadcast',1/30,false);
 const reset=camera.position.clone(),orientation=camera.quaternion.clone();
 for(let i=0;i<30;i++)update({ball},'broadcast',1/30,false);
 assert.ok(camera.position.distanceTo(reset)<1e-8);
 assert.ok(camera.quaternion.angleTo(orientation)<1e-6);
});
