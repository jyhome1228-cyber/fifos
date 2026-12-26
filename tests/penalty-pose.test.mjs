import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';

// Use the actual Player 03 rig and its stance without loading a GPU texture.
const asset=name=>readFileSync(new URL('../game/3d-test/assets/player-03'+name,import.meta.url));
const bytes=asset('.glb'),end=20+bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,end));
for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
bytes.fill(32,20,end).write(JSON.stringify(data),20);
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
const {constants,clips}=JSON.parse(asset('-gaits.json'));
for(const [name,prop,...rest] of [...constants,...clips.Idle.tracks]){
 const b=scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)),values=rest.at(-1);
 if(prop==='rotation')b.quaternion.fromArray(values).normalize();
 else b[prop==='translation'?'position':'scale'].fromArray(values);
}
import {applyPenaltyPose,applyWhistlePose,resetPenaltyPose} from '../game/penalty-pose.mjs';

function taker(scale,yaw){
 const root=new T.Group(),avatar=cloneSkeleton(scene);
 root.position.set(41.5,.004,-3.1);root.rotation.y=yaw;
 avatar.scale.setScalar(scale);root.add(avatar);
 const palms=['R','L'].map(side=>{
  const palm=new T.Object3D();palm.position.y=.074;
  avatar.getObjectByName('hand'+side).add(palm);
  return palm;
 });
 return {root,avatar,palms};
}

test('PK pickup and placement keep both boots planted and both hands on the ball at each camera scale',()=>{
 for(const [scale,radius] of [[.89,.12],[1.06,.12],[1.16,.14],[1.36,.208],[1.63,.18]]){
  for(const yaw of [Math.PI/2,-2.4]){
   const slot=taker(scale,yaw),{root,avatar,palms}=slot;
   const at=n=>avatar.getObjectByName(n).getWorldPosition(new T.Vector3());
   const feet=[at('footR'),at('footL')],head=at('head');
   const bones=[];avatar.traverse(b=>{if(b.isBone)bones.push(b)});
   const snapshot=()=>bones.map(b=>[...b.position,...b.quaternion]);
   const base=snapshot();
   let last=0;
   for(let i=0;i<=40;i++){
    const hold=i/40,cue={hold,crouch:1-hold,grip:1};
    const start=root.localToWorld(new T.Vector3(0,Math.max(radius,1.03*hold)-.004,.54-.12*hold));
    const ball=start.clone();
    assert.equal(applyPenaltyPose(slot,cue,ball,radius),i>0);
    if(i===0){
     assert.deepEqual(ball,start);
     assert.ok(head.y-at('head').y>.6*scale);
    }
    assert.ok(ball.y>last);last=ball.y;
    const [a,b]=palms.map(hand=>hand.getWorldPosition(new T.Vector3()));
    assert.ok(a.distanceTo(ball)>radius&&b.distanceTo(ball)>radius);
    assert.ok(a.lerp(b,.5).distanceTo(ball)<.001,'ball stays centred between palms');
    assert.ok(feet[0].distanceTo(at('footR'))<.001&&feet[1].distanceTo(at('footL'))<.001);
    const pose=snapshot();
    applyPenaltyPose(slot,cue,start,radius);
    assert.deepEqual(snapshot(),pose,'a paused redraw must not accumulate the crouch');
    resetPenaltyPose(slot);
    assert.deepEqual(snapshot(),base,'release the rig before the next animation mix');
   }
  }
 }
});

test('carrying follows the walk cycle without flattening the gait or losing the ball',()=>{
 const slot=taker(1.16,-1.2),{avatar,palms}=slot;
 const tracks=clips.Walk.tracks;
 for(let frame=0;frame<tracks[0][2].length;frame++){
  for(const [name,prop,times,values] of tracks){
   const joint=avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
   const key=Math.min(frame,times.length-1);
   if(prop==='rotation')joint.quaternion.fromArray(values,4*key).normalize();
   else joint.position.fromArray(values,3*key);
  }
  const hip=avatar.getObjectByName('pelvis'),before=hip.position.clone();
  const ball=new T.Vector3();
  applyPenaltyPose(slot,{hold:1,crouch:0,grip:1},ball,.14);
  assert.deepEqual(hip.position,before);
  assert.ok(ball.y>1.1&&ball.y<1.35);
  for(const hand of palms)assert.ok(Math.abs(hand.getWorldPosition(new T.Vector3()).distanceTo(ball)-.149)<.001);
  resetPenaltyPose(slot);
 }
});

test('the whistle hand rises to the side of the mouth without touching the head or interrupting the signal',()=>{
 const slot=taker(1.36,-2.1),{avatar,root}=slot;
 const joint=name=>avatar.getObjectByName(name);
 const right=joint('upper_armR'),head=joint('head'),hand=joint('handL');
 const left=[joint('upper_armL'),joint('forearmL'),hand];
 const before=left.map(b=>b.quaternion.clone()),signal=right.quaternion.clone();
 let skin;avatar.traverse(b=>{if(b.isSkinnedMesh)skin=b});
 const index=skin.geometry.getAttribute('skinIndex');
 const points=bone=>{
  const result=[];
  for(let i=0;i<index.count;i++)if(skin.skeleton.bones[index.getX(i)]===bone){
   const v=skin.getVertexPosition(i,new T.Vector3()).applyMatrix4(skin.matrixWorld);
   result.push(head.worldToLocal(v));
  }
  return result;
 };
 root.updateMatrixWorld(true);skin.skeleton.update();
 const face=points(head);
 assert.ok(face.length);
 let last=-1;
 for(let i=0;i<=10;i++){
  applyWhistlePose(slot,i/10);
  root.updateMatrixWorld(true);skin.skeleton.update();
  assert.ok(right.quaternion.equals(signal));
  const palm=head.worldToLocal(hand.localToWorld(new T.Vector3(0,.074,0)));
  assert.ok(palm.y>last);last=palm.y;
  if(i===10)assert.ok(palm.distanceTo(new T.Vector3(.04,.1,.14))<.005);
  const fingers=points(hand);
  assert.ok(fingers.length&&fingers.every(p=>face.every(v=>v.distanceToSquared(p)>.01**2)));
 }
 right.rotateX(.2);
 const pointing=right.quaternion.clone();
 resetPenaltyPose(slot);
 assert.ok(right.quaternion.equals(pointing));
 assert.ok(left.every((b,i)=>b.quaternion.equals(before[i])));
});
