import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';
import {duelPose,resetDuel,recoveryPose} from '../game/duel-pose.mjs';
import {advanceRun} from "../game/match-3d.mjs";
import {refineGaits} from '../game/gait-pose.mjs';

// Load the production skeleton and mesh without a browser image decoder.
const asset=name=>readFileSync(new URL('../game/3d-test/assets/player-03'+name,import.meta.url));
const glb=asset('.glb'),end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
glb.fill(32,20,end).write(JSON.stringify(data),20);
const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
const {constants,clips}=refineGaits(JSON.parse(asset('-gaits.json')));
const players=[{id:'a',worldX:0,worldZ:0},{id:'b',worldX:1.12,worldZ:0}];
const hit=Object.freeze({id:'a',otherId:'b',yaw:Math.PI/2,otherYaw:-Math.PI/2,strength:.8,otherStrength:.35,age:.17});
const slots=players.map(()=>({avatar:cloneSkeleton(scene)}));
function gait(avatar,clip,frame){
 function apply(name,key,values,i){
  const b=avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
  if(key==='rotation')b.quaternion.fromArray(values,i*4).normalize();
  else b[key==='translation'?'position':'scale'].fromArray(values,i*3);
 }
 for(const [n,k,v] of constants)apply(n,k,v,0);
 // Constant rotations have only the two identical endpoint keys.
 for(const [n,k,t,v] of clips[clip].tracks)apply(n,k,v,t.length===2?0:frame);
}
function sleeve(avatar,side){
 avatar.updateMatrixWorld(true);
 let skin;avatar.traverse(b=>{if(b.isSkinnedMesh)skin=b;});
 skin.skeleton.update();
 const pos=skin.geometry.getAttribute('position'),v=new T.Vector3();
 let outer=-Infinity;
 for(let i=0;i<pos.count;i++){
  if(pos.getY(i)<1.25||pos.getY(i)>1.48)continue;
  skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld);
  outer=Math.max(outer,side*v.x);
 }
 return outer;
}
function rotations(avatar){
 const values=[];avatar.traverse(b=>values.push(...b.quaternion.toArray()));return values;
}
for(const scale of [1.06,1.16,1.36]){
 let reach=0;
 for(const [i,slot] of slots.entries()){
  const {avatar}=slot,side=i?-1:1,p=players[i];
  gait(avatar,'Jog',0);avatar.scale.setScalar(scale);avatar.rotation.z=-side*.087;
  const at=n=>avatar.getObjectByName(n).getWorldPosition(new T.Vector3());
  const base=rotations(avatar),feet=[at('footL'),at('footR')];
  duelPose(slot,hit,p,players,0);
  const peak=rotations(avatar),chest=at('chest');
  assert(peak.every(Number.isFinite));
  assert(side*chest.x>.14,'both players shift into contact');
  assert(side*(at(i?'forearmL':'forearmR').x-chest.x)/scale<-.29,'free arm balances');
  assert(side*(at(i?'forearmR':'forearmL').x-chest.x)/scale<.21,'contact elbow stays tucked');
  assert(feet[0].distanceTo(at('footL'))<.04&&feet[1].distanceTo(at('footR'))<.04,'stride preserved');
  reach+=sleeve(avatar,side);
  duelPose(slot,hit,p,players,0);
  assert.deepEqual(rotations(avatar),peak,'paused frames cannot accumulate rotation');
  resetDuel(slot);
  assert.deepEqual(rotations(avatar),base,'restore existing gait and bank');
  for(const age of [-.01,0,.4,.8]){
   duelPose(slot,{...hit,age},p,players,0);
   assert.deepEqual(rotations(avatar),base);
  }
  duelPose(slot,hit,p,[p],0);
  assert.deepEqual(rotations(avatar),base,'no opponent');
 }
 assert(Math.abs(1.12-reach)<.05,'sleeves should meet at scale '+scale+' with gap '+(1.12-reach));
}
const slot=slots[0],p=players[0];
gait(slot.avatar,'Sprint',4);
const base=rotations(slot.avatar);assert.ok(base.every(Number.isFinite));
duelPose(slot,hit,p,players,Math.PI);
const yielding=slot.avatar.rotation.z;
assert(yielding>0,'reversing the run switches the loaded shoulder');
duelPose(slot,{...hit,strength:.35,otherStrength:.8},p,players,Math.PI);
assert(slot.avatar.rotation.z>yielding,'player receiving less impulse holds the line');
duelPose(slot,hit,p,[p,{...players[1],worldX:2}],Math.PI);
assert.deepEqual(rotations(slot.avatar),base,'players moving apart resume the sprint');

// Separation can move the whole body further than a stride on one axis.
// Keep the supporting foot in phase and turn the head before the torso.
const run={phase:.1,heading:0,runSpeed:2};
advanceRun(run,.54,.1,.05,1,2,0,false,.8);
assert.equal(run.heading,0);
assert.ok(run.runSpeed<2.2&&run.phase<.19);
const planted={...run};
advanceRun(run,-.7,.1,0,1,3,Math.PI/2,false,.8);
assert.deepEqual(run,planted,"a paused camera change must not turn the runner");
advanceRun(run,0,.1,.05,1,2,Math.PI/2,false,.8);
assert.ok(run.heading>0&&run.heading<.36,"limit the turn while bearing a load");
const split=[p,{...players[1],worldX:2.1}];
const bone=name=>slot.avatar.getObjectByName(name);
const oldHead=bone("head").quaternion.clone(),oldChest=bone("chest").quaternion.clone();
const foot=bone("footL").getWorldPosition(new T.Vector3());
duelPose(slot,{...hit,age:.25},p,split,0,.9);
assert.ok(bone("head").quaternion.angleTo(oldHead)>.2);
assert.ok(bone("chest").quaternion.angleTo(oldChest)>.12);
assert.ok(foot.distanceTo(bone("footL").getWorldPosition(new T.Vector3()))<1e-5);
const exit=rotations(slot.avatar);
duelPose(slot,{...hit,age:.25},p,split,0,.9);
assert.deepEqual(rotations(slot.avatar),exit);
resetDuel(slot);
assert.deepEqual(rotations(slot.avatar),base);
console.log('PASS: GLB shoulder contact, turn recovery, stride and replay restoration at three camera scales');

// The reaction is layered over a stride. It must not drag either leg,
// repeat the twist on pause or leave a roll on the first recovery frame.
for(const heading of [Math.PI/2,-Math.PI/2])for(const side of [-1,1]){
 const q={age:.15,kind:'stumble',load:.95,exit:side};
 const left=bone('footL').getWorldPosition(new T.Vector3()),right=bone('footR').getWorldPosition(new T.Vector3());
 recoveryPose(slot,q,heading);
 const roll=rotations(slot.avatar);
 assert(roll.every(Number.isFinite));
 assert(bone('head').quaternion.angleTo(oldHead)>.18);
 assert(left.distanceTo(bone('footL').getWorldPosition(new T.Vector3()))<1e-6);
 assert(right.distanceTo(bone('footR').getWorldPosition(new T.Vector3()))<1e-6);
 recoveryPose(slot,q,heading);
 assert.deepEqual(rotations(slot.avatar),roll);
 recoveryPose(slot,{...q,age:.62},heading);
 assert.deepEqual(rotations(slot.avatar),base);
}
