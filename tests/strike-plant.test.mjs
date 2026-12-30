import {mirrorKickClip} from '../game/match-3d.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {refineGaits} from '../game/gait-pose.mjs';

// Keep the production geometry and skeleton. Skip image decoding in Node.
const glb=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
const json=JSON.stringify(data);
assert.ok(Buffer.byteLength(json)<=end-20);
glb.fill(32,20,end).write(json,20);
const {scene:avatar}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
function skinOf(root){let skin;root.traverse(node=>{if(node.isSkinnedMesh)skin=node;});return skin;}
const skin=skinOf(avatar),root=new T.Group(),slot={avatar,root};root.add(avatar);
const gait=refineGaits(JSON.parse(readFileSync(new URL('../game/3d-test/assets/player-03-gaits.json',import.meta.url))));
const joint=n=>avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(n));
const prop=type=>type==='rotation'?'quaternion':type==='translation'?'position':'scale';
for(const [name,type,values] of gait.constants)joint(name)[prop(type)].fromArray(values);
const mixer=new T.AnimationMixer(avatar);
const clip=JSON.parse(readFileSync(new URL('../game/3d-test/assets/player-03-actions.json',import.meta.url))).clips.Kick_R;
const tracks=clip.tracks.map(([bone,type,times,values])=>{
 const Track=type==='rotation'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
 return new Track(joint(bone).name+'.'+prop(type),times,values);
});
const right=new T.AnimationClip("Kick_R",clip.duration,tracks);
const actions=[right,mirrorKickClip(right)].map(clip=>mixer.clipAction(clip));
import {strikePose,resetStrike} from '../game/strike-pose.mjs';
import {strikePlant,resetStrikePlant} from '../game/dribble-pose.mjs';
const snapshot=()=>skin.skeleton.bones.flatMap(j=>j.quaternion.toArray()).concat(root.position.toArray());
test('both support boots take weight beside the ball and release heel first, including replay seeks',()=>{
 for(const drive of [false,true])for(const left of [false,true])for(const scale of [1.06,1.36])for(const yaw of [-1.83,.41]){
  mixer.stopAllAction();
  const a=actions[+left];a.play();a.paused=true;
  const foot=joint(left?'footR':'footL'),sign=left?-1:1;
  // Check the rendered boot, independently of the IK anchor. A fixed
  // marker can stay on the surface while the actual studs sink below it.
  const {skinIndex,skinWeight,position}=skin.geometry.attributes;
  const id=skin.skeleton.bones.indexOf(foot),vertices=[],point=new T.Vector3();
  for(let i=0;i<position.count;i++){
   if(skinIndex.getX(i)===id&&skinWeight.getX(i)>.97)vertices.push(i);
  }
  assert.ok(vertices.length>100);
  avatar.scale.setScalar(scale);root.rotation.y=yaw;
  const ball=new T.Vector3(12,0,-6);
  const sample=age=>{
   a.time=age+.45;mixer.update(0);
   root.position.set(sign*.12,.004,-.56+1.25*age).multiplyScalar(scale).applyQuaternion(root.quaternion).add(ball);
   const original=snapshot();
   const strike={kind:'shot',age,yaw,x:.5+12/105,y:.5-6/68,foot:left?'L':'R',farDrive:drive};
   if(drive)strikePose(slot,strike,null,scale,true);
   const base=snapshot();
   if(drive){
    assert.deepEqual(base.slice(-3),original.slice(-3),'the support solver owns the root');
    if(age===0)assert.notDeepEqual(base,original);
   }
   strikePlant(slot,strike,scale,left);
   root.updateMatrixWorld(true);
   const toe=new T.Vector3(sign*.015,.1894,.0479).applyMatrix4(foot.matrixWorld);
   const heel=new T.Vector3(0,.039,.157).applyMatrix4(foot.matrixWorld);
   const flat=toe.clone().sub(ball).applyQuaternion(root.quaternion.clone().invert()).divideScalar(scale);
   const y=joint(left?'thighR':'thighL').getWorldPosition(new T.Vector3()).y;
   let low=Infinity;
   for(const i of vertices)low=Math.min(low,skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld).y/scale);
   assert.ok(low>=0,'supporting sole went below the turf at '+age);
   if(age>=-.117&&age<=.065)assert.ok(low<.006,'supporting foot floated at '+age);
   const posed=snapshot();
   strikePlant(slot,strike,scale,left);assert.deepEqual(snapshot(),posed);
   resetStrikePlant(slot);assert.deepEqual(snapshot(),base);
   resetStrike(slot);assert.deepEqual(snapshot(),original);
   return {toe,heel,flat,y};
  };
  const contact=sample(0);
  for(const age of [-.116,-.105,-.07,-.03,.02,.055]){
   const p=sample(age);
   assert.ok(p.toe.distanceTo(contact.toe)<.002);
   assert.ok(Math.abs(p.flat.x-sign*.274)<.002&&Math.abs(p.flat.z+.194)<.002);
   assert.ok(p.flat.y>=0&&p.flat.y<.009);
  }
  assert.ok(sample(-.08).y<contact.y-.018);
  assert.ok(sample(.13).heel.y>contact.heel.y+.019);
  assert.deepEqual(sample(0),contact);
 }
});
