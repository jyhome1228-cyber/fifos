import {mirrorKickClip,strikeHeading,openReceivingArms} from '../game/match-3d.mjs';
import {sidePassPose,resetSidePass} from '../game/side-pass-pose.mjs';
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
const kick=JSON.parse(readFileSync(new URL('../game/3d-test/assets/player-03-actions.json',import.meta.url))).clips.Kick_R;
function clip(data,name){
 return new T.AnimationClip(name,data.duration,data.tracks.map(([bone,type,times,values])=>{
   const Track=type==='rotation'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
   return new Track(joint(bone).name+'.'+prop(type),times,values);
 })).optimize();
}
const right=clip(kick,'Kick_R'),left=mirrorKickClip(right);
const actions=[clip(gait.clips.Jog,'Jog'),clip(gait.clips.Sprint,'Sprint'),right,left].map(x=>{
 const a=mixer.clipAction(x);a.play();a.paused=true;return a;
});
function pose(t=0,phase=.3,s=1,speed=4){
 const weight=Math.min(.52,Math.max(0,(.45+t*1.56)/.16),Math.max(0,(.45-t*1.32)/.20));
 const sprint=T.MathUtils.smoothstep(speed,3.2,5.25);
 const w=[(1-weight)*(1-sprint),(1-weight)*sprint,s===1?weight:0,s===-1?weight:0];
 for(let i=0;i<4;i++){
  const a=actions[i];a.enabled=w[i]>.001;a.setEffectiveWeight(w[i]);
  a.time=i<2?phase*a.getClip().duration:.45+t*(t<0?1.56:1.32);
 }
 mixer.update(0);root.updateMatrixWorld(true);
}
function bootVertices(foot){
 const {skinIndex,skinWeight}=skin.geometry.attributes;
 const index=skin.skeleton.bones.indexOf(foot);
 const boot=[];
 for(let i=0;i<skinIndex.count;i++){
  if(skinIndex.getX(i)!==index||skinWeight.getX(i)!==1)continue;
  const vertex=skin.getVertexPosition(i,new T.Vector3()).applyMatrix4(skin.matrixWorld);
  boot.push(foot.worldToLocal(vertex));
 }
 return boot;
}
pose();
const rb=bootVertices(joint('footR')),lb=bootVertices(joint('footL'));

const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const snapshot=()=>[...root.position.toArray(),...skin.skeleton.bones.flatMap(b=>b.quaternion.toArray())];
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function sample(t,sign,angle,scale,radius,speed=4,phase=.25,reach=.72){
 resetSidePass(slot);
 const runYaw=3.13,release={kind:'pass',age:t,yaw:delta(0,runYaw+sign*angle),x:.5,y:.5,
  foot:sign>0?'R':'L',sidePass:{runYaw,speed}};
 const z=speed*t-reach;
 root.position.set(Math.sin(runYaw)*z,.004,Math.cos(runYaw)*z);
 root.rotation.y=strikeHeading(runYaw,release);
 const plant=smooth(-.24,-.07,t)*(1-smooth(.03,.26,t)),through=smooth(-.06,.14,t)*(1-smooth(.14,.43,t));
 avatar.scale.setScalar(scale);
 avatar.rotation.set(.065*plant+.035*through,sign*.09*(through-plant*.55),-sign*.085*plant);
 pose(t,phase,sign,speed);
 sidePassPose(slot,release,scale,radius);
 root.updateMatrixWorld(true);
 return release;
}
function clearance(foot,vertices,radius){
 const center=new T.Vector3(0,radius,0),p=new T.Vector3();
 let floor=Infinity,gap=Infinity,contact;
 for(const v of vertices){
  p.copy(v).applyMatrix4(foot.matrixWorld);
  floor=Math.min(floor,p.y);
  const d=p.distanceTo(center)-radius;
  if(d<gap){gap=d;contact=v;}
 }
 return {floor,gap,contact};
}

test('the gaze finds the lateral lane before the hips open, then returns toward contact',()=>{
 for(const sign of [-1,1]){
  const gaze=t=>{
   const {sidePass:{runYaw}}=sample(t,sign,Math.PI/2,1.16,.14);
   const forward=new T.Vector3(0,0,1).applyQuaternion(joint('head').getWorldQuaternion(new T.Quaternion()));
   return {head:sign*delta(runYaw,Math.atan2(forward.x,forward.z)),hips:sign*delta(runYaw,root.rotation.y)};
  };
  const scan=gaze(-.27),load=gaze(-.04),follow=gaze(.085);
  assert.ok(scan.head>1&&Math.abs(scan.hips)<.005);
  assert.ok(load.head<scan.head-.2&&load.hips>.28&&load.hips<.4);
  assert.ok(follow.head>load.head+.25);
 }
});

test('both inside boot surfaces meet the visible sphere while the opposite stud stays planted',()=>{
 for(const sign of [-1,1])for(const angle of [.71,1.25,1.57,1.95,2.17])
 for(const [scale,radius] of [[1.06,.12],[1.16,.14],[1.16,.172],[1.36,.18],[1.36,.208]])
 for(const [speed,phase,reach] of [[2,0,.52],[4,.25,.77],[6,.5,.86],[6,.75,1.02]]){
  const contact=joint(sign>0?'footR':'footL'),support=joint(sign>0?'footL':'footR');
  const pin=()=>new T.Vector3(sign*.015,.1894,.0479).applyMatrix4(support.matrixWorld);
  sample(0,sign,angle,scale,radius,speed,phase,reach);
  const strike=clearance(contact,sign>0?rb:lb,radius),plant=clearance(support,sign>0?lb:rb,radius);
  assert.ok(Math.abs(strike.gap)<.001&&strike.floor>.01);
  assert.ok(strike.contact.x*sign>.03&&strike.contact.y<.17);
  assert.ok(plant.floor>=0&&plant.floor<.009&&plant.gap>.15);
  const at=pin();
  for(const age of [-.04,.03]){
   sample(age,sign,angle,scale,radius,speed,phase+age,reach);
   assert.ok(pin().distanceTo(at)<.001);
  }
 }
});

test('paused redraws, seeks and resets restore the gait without steering the simulated pass',()=>{
 const cue=sample(0,-1,1.3,1.16,.14),impact=snapshot(),event=JSON.stringify(cue);
 sidePassPose(slot,cue,1.16,.14);assert.deepEqual(snapshot(),impact);
 resetSidePass(slot);const base=snapshot();
 assert.notDeepEqual(base,impact);
 for(const skip of [{age:.39},{age:-.5},{kind:'shot'},{restart:'corner'},{cross:true},{quick:true},{through:true},{sidePass:null}]){
  sidePassPose(slot,{...cue,...skip},1.16,.14);
  assert.deepEqual(snapshot(),base);
 }
 sample(.11,1,1.7,1.36,.208);
 sample(0,-1,1.3,1.16,.14);assert.deepEqual(snapshot(),impact);
 resetSidePass(slot);assert.deepEqual(snapshot(),base);
 assert.equal(JSON.stringify(cue),event);
});

test('the last stride clears the grass on entry and returns smoothly to the sprint',()=>{
 for(const sign of [-1,1])for(const phase of [.25,.75]){
  let last;
  for(let frame=-14;frame<=14;frame++){
   const t=frame/60;
   sample(t,sign,2.17,1.36,.208,6,(phase+t*1.6+1)%1,.90);
   const feet=['footL','footR'].map(joint);
   assert.ok(clearance(feet[0],lb,.208).floor>=0);
   assert.ok(clearance(feet[1],rb,.208).floor>=0);
   const knees=feet.map(foot=>foot.parent.getWorldPosition(new T.Vector3()));
   assert.ok(knees[0].distanceTo(knees[1])>.18);
   if(last)for(let i=0;i<2;i++)assert.ok(knees[i].distanceTo(last[i])<.32);
   last=knees;
  }
 }
});

test('both elbows and wrists open away from the ribs during chest control',()=>{
 const joints=['chest','head','upper_armR','forearmR','upper_armL','forearmL']
  .map(name=>[avatar.getObjectByName(name)]);
 const v=new T.Vector3();
 const clearance=()=>['forearmR','handR','forearmL','handL'].map((name,i)=>{
  avatar.getObjectByName(name).getWorldPosition(v);
  return joints[0][0].worldToLocal(v).x*(i<2?-1:1);
 });
 for(const phase of [.1,.35,.58,.84]){
  pose(-.4,phase,1,2.8);
  const before=clearance();
  openReceivingArms(joints,.36);
  const after=clearance();
  after.forEach((x,i)=>assert.ok(x>before[i]+.025&&x>.185,'outward clearance '+i+' '+x));
 }
});
