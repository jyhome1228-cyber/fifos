import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {mirrorKickClip} from '../game/match-3d.mjs';
import {meetInstep,trapTime} from '../game/receive-pose.mjs';

// Load the actual boots and joints, skipping texture decoding in Node.
const asset=ext=>readFileSync(new URL('../game/3d-test/assets/player-03'+ext,import.meta.url));
const bytes=asset('.glb'),end=20+bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,end));
for(const mesh of data.meshes)for(const part of mesh.primitives)delete part.material;
bytes.fill(32,20,end).write(JSON.stringify(data),20);
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
const clip=JSON.parse(asset('-actions.json')).clips.Trap;
const tracks=clip.tracks.map(([bone,type,times,values])=>{
 const Track=type==='rotation'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
 const prop=type==='rotation'?'quaternion':type==='translation'?'position':'scale';
 return new Track(T.PropertyBinding.sanitizeNodeName(bone)+'.'+prop,times,values);
});
const right=new T.AnimationClip('Trap',clip.duration,tracks),left=mirrorKickClip(right,'Trap_L');
const root=new T.Group(),mixer=new T.AnimationMixer(scene);
root.add(scene);
let skin;
scene.traverse(o=>{if(o.isSkinnedMesh)skin=o;});
const foot=side=>scene.getObjectByName('foot'+side);

test('both trap clips extend to the recorded impact and withdraw after the ball leaves',()=>{
 assert.ok(trapTime(-.18)<0);
 for(const [track,side] of [[left,'L'],[right,'R']]){
  mixer.stopAllAction();
  const action=mixer.clipAction(track);
  action.play();action.paused=true;
  const at=t=>{
   action.time=trapTime(t);mixer.update(0);
   return foot(side).localToWorld(new T.Vector3(0,.19,.035));
  };
  const point=at(0);
  assert.ok(point.x*(side==='L'?1:-1)>.1);
  assert.ok(at(-.05).z<point.z-.08&&at(.05).z<point.z-.07);
 }
});

test('front, angled, side and rear receptions use the boot surface without moving the support foot or the ball',()=>{
 const {skinIndex,skinWeight}=skin.geometry.attributes;
 for(const [track,side,sign] of [[left,'L',1],[right,'R',-1]]){
  const toe=foot(side),plant=foot(sign===1?'R':'L'),bone=skin.skeleton.bones.indexOf(toe);
  const vertices=[];
  for(let i=0;i<skinIndex.count;i++)if(skinIndex.getX(i)===bone&&skinWeight.getX(i)>.97)vertices.push(i);
  assert.ok(vertices.length>100);
  mixer.stopAllAction();
  const act=mixer.clipAction(track);
  act.play();act.paused=true;act.time=trapTime(0);mixer.update(0);
  const saved=[toe,toe.parent,toe.parent.parent].map(j=>[j,j.quaternion.clone()]);
  for(const [scale,yaw] of [[1.06,-2.8],[1.16,.47],[1.36,2.1]])for(const angle of [0,.6,1.4,1.57,1.9,2.5,3.1]){
   scene.scale.setScalar(scale);
   root.position.set(-17,.004,4);root.rotation.y=yaw;
   const radius=.11*scale,point=new T.Vector3();
   const ball=root.localToWorld(new T.Vector3(sign*(.155+.162*Math.sin(angle)),0,.28+.162*Math.cos(angle)).multiplyScalar(scale)).setY(radius);
   const cue=Object.freeze({foot:side,yaw:yaw+sign*angle,load:.6,x:.5+ball.x/105,y:.5+ball.z/68,age:0,duration:.38});
   const support=plant.getWorldPosition(new T.Vector3()),base=root.position.clone();
   meetInstep(toe,root,cue,scale,radius,1,side==='L');
   root.updateMatrixWorld(true);
   let low=Infinity,gap=Infinity;
   for(const i of vertices){
    skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld);
    low=Math.min(low,point.y);
    gap=Math.min(gap,point.distanceTo(ball)-radius);
   }
   assert.ok(Math.abs(gap)<.014&&low>0,'gap '+gap+' lower stud '+low);
   assert.deepEqual(root.position,base);
   assert.deepEqual(plant.getWorldPosition(point),support);
   assert.ok(sign*root.worldToLocal(toe.getWorldPosition(point)).x>0);
   for(const [j,q] of saved)j.quaternion.copy(q);
  }
 }
});
