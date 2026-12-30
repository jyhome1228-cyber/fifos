import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {dribblePose,resetDribble} from '../game/dribble-pose.mjs';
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
const actions=['Idle','Walk','Jog','Sprint'].map(name=>{
 const clip=gait.clips[name];
 const tracks=clip.tracks.map(([bone,type,times,values])=>{
  const Track=type==='rotation'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
  return new Track(joint(bone).name+'.'+prop(type),times,values);
 });
 const a=mixer.clipAction(new T.AnimationClip(name,clip.duration,tracks));
 a.play();a.paused=true;return a;
});
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
function stride(p,speed){
 const jog=smooth(1.55,2.8,speed),sprint=smooth(3.2,5.25,speed);
 const w=[0,1-jog,jog*(1-sprint),sprint];
 for(let i=0;i<4;i++){
  actions[i].enabled=w[i]>.001;actions[i].setEffectiveWeight(w[i]);
  actions[i].time=p*actions[i].getClip().duration;
 }
 mixer.update(0);
}
const feet=[joint('foot.L'),joint('foot.R')];
// The lowest sole vertex on each fully skinned Player 03 boot.
const boots=feet.map(foot=>{
 const {skinIndex,skinWeight}=skin.geometry.attributes;
 const bone=skin.skeleton.bones.indexOf(foot);
 root.updateMatrixWorld(true);
 let low=Infinity,index;
 const v=new T.Vector3(),axis=new T.Vector3(1,0,0);
 for(let i=0;i<skinIndex.count;i++){
  if(skinIndex.getX(i)!==bone||skinWeight.getX(i)!==1)continue;
  skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld);
  foot.worldToLocal(v).applyAxisAngle(axis,2.24);
  if(v.y<low){low=v.y;index=i;}
 }
 assert.ok(low<-.16);
 return index;
});
const snapshot=()=>skin.skeleton.bones.flatMap(b=>b.quaternion.toArray());
function run({side,forward,yaw,hz=60,scale=1.16}){
 const dt=1/hz,speed=Math.hypot(side,forward);
 const strideLength=scale*(1.03+.32*smooth(.55,2.9,speed));
 const sign=Math.sign(side);
 const dir=new T.Vector3(side,0,forward).applyAxisAngle(new T.Vector3(0,1,0),yaw);
 const anchors=[],samples=[],parts=feet.flatMap(f=>[f,f.parent,f.parent.parent]);
 let drift=0,min=1,max=-1,height=0,width=10,step=0,turn=0,planted=0,lead=-1,back=1,last=[];
 avatar.scale.setScalar(scale);avatar.rotation.set(.065,0,-sign*.034);
 root.rotation.y=yaw;
 slot.runSpeed=speed;
 const brace={drop:.065,lateral:.014*sign,step:.069,jockey:{side,forward,weight:1}};
 for(let i=0;i<=hz;i++){
  const time=i*dt;
  slot.phase=(.02+time*speed/strideLength)%1;
  root.position.set(-4,.004,8).addScaledVector(dir,time);
  const base=root.position.clone();
  stride(slot.phase,speed);
  const original=snapshot();
  dribblePose(slot,{enabled:true,brace,dt,scale,fresh:i===0});
  root.updateMatrixWorld(true);
  for(const [j,foot] of feet.entries()){
   const p=(slot.phase+j*.5)%1;
   const stud=skin.getVertexPosition(boots[j],new T.Vector3()).applyMatrix4(skin.matrixWorld);
   height=Math.max(height,stud.y/scale);
   const local=root.worldToLocal(foot.getWorldPosition(new T.Vector3())).divideScalar(scale);
   width=Math.min(width,(j?-1:1)*local.x);
   const travel=(side*local.x+forward*local.z)/speed;
   if(p>.065&&p<.27){
    if(!anchors[j])anchors[j]=stud.clone();
    drift=Math.max(drift,anchors[j].distanceTo(stud));
    min=Math.min(min,stud.y);max=Math.max(max,stud.y);planted++;
   }else anchors[j]=null;
   if(samples[j]!=null)step=Math.max(step,samples[j].distanceTo(stud));
   samples[j]=stud;
   if(j===0){
    if(p<.12)lead=Math.max(lead,travel);
    if(p>.34&&p<.41)back=Math.min(back,travel);
   }
  }
  for(const [j,part]of parts.entries()){
   if(last[j])turn=Math.max(turn,part.quaternion.angleTo(last[j]));
   last[j]=part.quaternion.clone();
  }
  const pose=snapshot();
  resetDribble(slot);
  assert.deepEqual(root.position,base);assert.deepEqual(snapshot(),original);
  dribblePose(slot,{enabled:true,brace,dt:0,scale});
  assert.deepEqual(snapshot(),pose);
  resetDribble(slot);
 }
 dribblePose(slot,{enabled:false});
 return {side,forward,yaw,hz,scale,drift,min,max,height,width,step,turn,planted,lead,back};
}
for(const mode of ['retreat','shuffle'])test(mode+' on the skinned boots plants, gathers and releases on both sides',()=>{
 const moves=mode==='retreat'?[[0,-1.6],[.2,-3.2],[-1.9,-1.5]]:[[2.4,-1.3],[2.4,0],[-1.8,0]];
 for(const yaw of [-.8,1.32])for(const [side,forward] of moves)for(const [hz,scale] of [[30,1.06],[60,1.36]]){
  const r=run({side,forward,yaw,hz,scale});
  const info=JSON.stringify(r);
  assert.ok(r.planted>hz*.27&&r.drift<.02&&r.min>-.007&&r.max<.017,'stud contact '+info);
  assert.ok(r.width>.038&&r.height>.045&&r.height<.112,'feet stay low without crossing '+info);
  assert.ok(r.lead-r.back>.27,'step in direction of travel while facing the ball '+info);
  assert.ok(r.turn<.52&&r.step<.35,'no knee flip or foot teleport '+info);
 }
});

test('push-off turns the stance into a sprint and releases both old boot anchors',()=>{
 const dt=1/60,scale=1.16;
 avatar.scale.setScalar(scale);
 for(const sign of [-1,1]){
  slot.phase=.09;slot.runSpeed=0;
  root.position.set(2,.004,17);
  const parts=feet.flatMap(f=>[f,f.parent,f.parent.parent]),last=[];
  let peak=0;
  for(let i=0;i<=60;i++){
   const t=i*dt;
   const speed=1.6-1.6*smooth(.12,.32,t)+5.8*smooth(.31,.93,t);
   const yaw=sign*Math.PI*smooth(.18,.7,t);
   const weight=1-smooth(.31,.62,t);
   root.rotation.y=yaw;
   root.position.z-=speed*dt;
   avatar.rotation.set(.05,0,0);
   slot.phase=(slot.phase+speed*dt/(scale*(1.2+1.6*(1-weight))))%1;
   slot.runSpeed=speed;
   stride(slot.phase,speed);
   const brace={drop:.06*weight,lateral:sign*.02*weight,step:.06*weight,
    jockey:{forward:-speed*Math.cos(yaw),side:speed*Math.sin(yaw),weight}};
   dribblePose(slot,{enabled:weight>0,brace,dt,scale,fresh:i===0});
   root.updateMatrixWorld(true);
   for(const [j,part]of parts.entries()){
    if(last[j])peak=Math.max(peak,part.quaternion.angleTo(last[j]));
    last[j]=part.quaternion.clone();
   }
   resetDribble(slot);
  }
  assert.ok(peak<.72,'joint rotation '+peak);
  assert.ok(slot.dribbleRig.legs.every(leg=>!leg.shuffleSet&&!leg.pinned));
 }
});
