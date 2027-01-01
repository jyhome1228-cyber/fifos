import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {ballRadius,visibleBallY,ballRotation,coverBallPixel,carryFootPhase,carryTouch,cushionBoot,leftFootRelease,turfCompression} from '../game/match-3d.mjs';

test('broadcast and wide keep a smaller footprint, including distant views and low hops',()=>{
 for(const [mode,near,far] of [['broadcast',.123,.145],['wide',.15,.166],['follow',.11,.116],['goal',.11,.116]]){
  assert.equal(ballRadius(mode,32),near);
  assert.ok(Math.abs(ballRadius(mode,2)-far)<1e-8);
  for(let density=2;density<32;density++){
   const r=ballRadius(mode,density);
   assert.ok(ballRadius(mode,density+1)<=r);
   assert.equal(visibleBallY(.11,r),r);
   assert.ok(Math.abs(visibleBallY(.132,r,1)-r-.022)<1e-8);
  }
 }
});

test('a distant wide-camera ball always covers a pixel without moving the recorded centre or changing scale',()=>{
 const camera=new T.PerspectiveCamera(48,390/232,.25,400);
 camera.position.set(0,78,50);camera.lookAt(0,0,0);camera.updateMatrixWorld();
 const mesh=new T.Object3D(),point=new T.Vector3(),radius=.166;
 mesh.scale.setScalar(radius/.11);
 for(let i=-150;i<=150;i++){
  const x=i/11;
  mesh.position.set(x,radius,-30);
  mesh.updateMatrixWorld(true);
  const before=mesh.position.clone().project(camera);
  coverBallPixel(mesh.matrixWorld,point,camera,390,232,radius);
  const p=point.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
  const density=-116*camera.projectionMatrix.elements[5]/p.z;
  p.applyMatrix4(camera.projectionMatrix);
  const px=p.x*195,py=p.y*116;
  assert.ok(Math.hypot(Math.floor(px)+.5-px,Math.floor(py)+.5-py)<radius*density);
  assert.ok(Math.hypot(px-before.x*195,py-before.y*116)<.4);
  assert.deepEqual(mesh.position.toArray(),[x,radius,-30]);
  assert.equal(mesh.matrixWorld.elements[0],radius/.11);
 }
});

test('ground roll follows the actual distance, with no spin on a pause or a cut',()=>{
 const axis=new T.Vector3(),r=.123;
 for(const [dx,dz] of [[.05,0],[0,-.09],[-.08,.06]]){
  const angle=ballRotation(axis,dx,dz,r,0,1/60);
  const offset=axis.clone().multiplyScalar(angle).cross(new T.Vector3(0,-r,0));
  assert.ok(offset.distanceTo(new T.Vector3(-dx,0,-dz))<1e-9);
 }
 for(const [dx,dt] of [[.1,0],[22,.08],[0,.2]])assert.equal(ballRotation(axis,dx,0,r,0,dt),0);
 assert.ok(ballRotation(axis,1.8,0,r,0,.1)<Math.PI);
});

test('a turf strike compresses along the pitch normal regardless of panel rotation',()=>{
 const r=.123,draw=new T.Matrix4().makeRotationFromEuler(new T.Euler(.3,.72,1.92));
 draw.setPosition(12,r,-23);
 const before=draw.clone();
 turfCompression(draw,r,{age:.002,down:9});
 const e=draw.elements,height=Math.hypot(e[1],e[5],e[9]);
 assert.ok(height<1&&height>.93);
 assert.ok(Math.abs(draw.determinant()-1)<1e-8);
 assert.ok(Math.abs(e[13]-r*height)<1e-8);
 for(const age of [-.01,.04,.1]){
  const m=before.clone();
  turfCompression(m,r,{age,down:9});
  assert.ok(m.equals(before));
 }
});

test('forward spin holds through the arc and settles into a roll on the last hop',()=>{
 const axis=new T.Vector3();
 const turn=(air,count,age)=>ballRotation(axis,.085,0,.123,air,1/90,null,{count,age,speed:2.9});
 assert.equal(turn(.15,1,.06),turn(.43,1,.28));
 assert.ok(turn(.3,1,.2)<turn(.1,2,.1)&&turn(.1,2,.1)<turn(.01,3,.03));
 assert.equal(turn(0,3,2.9/4.9),.085/.123);
});

test('curled shots bank in both directions and knuckles turn less than a quarter revolution per second',()=>{
 const axis=new T.Vector3();
 for(const dir of [-1,1])for(const bend of [-3,3])for(const hz of [20,30,60]){
  const shot={shot:true,bend,x:.5,goalX:dir>0?1:0};
  const angle=ballRotation(axis,dir*24/hz,0,.123,1.2,1/hz,shot);
  assert.ok(Math.abs(axis.length()-1)<1e-9);
  assert.ok(axis.y*Math.sign(bend)*dir>.90&&axis.z*dir<0);
  assert.ok(Math.abs(angle*axis.y*hz-19.6*Math.sign(bend)*dir)<1e-8);
  for(const pace of [18,32]){
   const turn=ballRotation(axis,dir*pace/hz,0,.123,.9,1/hz,{shot:true,knuckle:true});
   assert.ok(turn*hz<Math.PI/2&&turn*hz>1);
  }
 }
});

test('the recorded tap uses the correct boot and releases after impact without reversing a stride',()=>{
 for(const foot of [1,-1]){
  const phase=foot===1?.40:.90;
  const tap={age:0,foot};
  assert.equal(carryFootPhase(phase-.01,phase-.06,0,tap),phase-.01);
  assert.ok(Math.abs(carryFootPhase(phase-.01,phase-.06,.03,tap)-phase)<1e-8);
  for(let i=0;i<100;i++){
   const step=(carryFootPhase((i/100+.05)%1,i/100,.03,tap)-i/100+1)%1;
   assert.ok(step>.03&&step<.07);
  }
  const touch=age=>carryTouch({},[],0,phase,6,1.16,.123,{foot,age});
  assert.equal(touch(0).touchFoot,-foot);
  assert.equal(touch(0).touchWeight,1);
  assert.equal(touch(.09).touchWeight,0);
  assert.equal(leftFootRelease({kind:'pass',foot:foot===1?'R':'L'}),foot===-1);
 }
});

test('on the match rig either instep cushions a low dropping pass without lifting the other boot',async()=>{
 const asset=name=>readFileSync(new URL('../game/3d-test/assets/player-03'+name,import.meta.url));
 const glb=asset('.glb'),end=20+glb.readUInt32LE(12),json=JSON.parse(glb.toString('utf8',20,end));
 for(const mesh of json.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 glb.fill(32,20,end).write(JSON.stringify(json),20);
 const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
 const clip=JSON.parse(asset('-actions.json')).clips.Trap;
 const tracks=clip.tracks.map(([bone,type,times,values])=>{
  const Track=type==='rotation'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
  const prop=type==='rotation'?'quaternion':type==='translation'?'position':'scale';
  return new Track(T.PropertyBinding.sanitizeNodeName(bone)+'.'+prop,times,values);
 });
 const mixer=new T.AnimationMixer(scene),action=mixer.clipAction(new T.AnimationClip('Trap',clip.duration,tracks));
 action.play();action.paused=true;action.time=.15;mixer.update(0);
 const at=foot=>foot.localToWorld(new T.Vector3(0,.19,.035));
 for(const side of ['L','R']){
  const toe=scene.getObjectByName('foot'+side),plant=scene.getObjectByName(side==='L'?'footR':'footL');
  const saved=[toe,toe.parent,toe.parent.parent].map(j=>[j,j.quaternion.clone()]);
  for(const scale of [1.06,1.16,1.36])for(const height of [.25,.35,.50]){
   scene.scale.setScalar(scale);
   const support=at(plant),initial=at(toe);
   cushionBoot(toe,height,initial.y,scale,1);
   const raised=at(toe);
   assert.ok(raised.y>initial.y&&height-raised.y<.15&&height>raised.y);
   assert.deepEqual(support,at(plant));
   for(const [joint,q] of saved)joint.quaternion.copy(q);
  }
 }
});
