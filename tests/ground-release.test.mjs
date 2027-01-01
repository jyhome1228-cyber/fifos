import {mirrorKickClip} from '../game/match-3d.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {refineGaits} from '../game/gait-pose.mjs';
import {skillShotPose,resetSkillShot} from '../game/skill-shots.mjs';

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
const tracks=clip=>clip.tracks.map(([bone,type,times,values])=>{
 const Track=type==='rotation'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
 return new Track(joint(bone).name+'.'+prop(type),times,values);
});
const right=new T.AnimationClip("Kick_R",clip.duration,tracks(clip));
const actions=[right,mirrorKickClip(right)].map(clip=>mixer.clipAction(clip));
import {strikePose,resetStrike} from '../game/strike-pose.mjs';
import {strikePlant,resetStrikePlant} from '../game/dribble-pose.mjs';
import {kickTime,receiveWeight,carryHandoff} from '../game/match-3d.mjs';
import {runningPass,meetInstep} from '../game/receive-pose.mjs';
test('the trap yields once into a pass and never overrides a direct strike',()=>{
 for(const kind of ['pass','shot'])for(const gap of [.1,.22,.38]){
  let last=1;
  for(let i=-30;i<=gap*1000;i++){
   const age=i*.001-gap;
   const release={kind,quick:true,age},cue={age:i*.001};
   assert.equal(receiveWeight(cue,{...release,direct:true}),0);
   const current=receiveWeight(cue,release);
   if(!i)assert.equal(current,1);
   assert.ok(current<=last&&last-current<.04);
   last=current;
  }
  assert.ok(last<.001);
  assert.equal(kickTime({kind,quick:true,direct:true,age:0}),0);
 }
});
test('a trap fades before its replay cue expires during the next backswing',()=>{
 for(const interval of [.582,.618]){
  let prior=1;
  for(let frame=0;frame<=21;frame++){
   const age=frame/60;
   const weight=receiveWeight({age},{kind:'shot',age:age-interval});
   assert.ok(weight<=prior&&prior-weight<.13);
   if(age<=.12)assert.equal(weight,1);
   if(age>=.32)assert.equal(weight,0);
   prior=weight;
  }
 }
});
test('a running first-time pass and finish have one boot contact, then clear the ball',()=>{
 const {skinIndex,skinWeight}=skin.geometry.attributes;
 const sprint=gait.clips.Sprint;
 const run=mixer.clipAction(new T.AnimationClip('Sprint',sprint.duration,tracks(sprint)));
 let maxGap=0,oldGap=0,count=0;
 const sample=new T.Vector3();
 for(const left of [false,true]){
  const foot=joint(left?'footL':'footR'),sign=left?-1:1;
  const id=skin.skeleton.bones.indexOf(foot),vertices=[];
  for(let i=0;i<skinIndex.count;i++)if(skinIndex.getX(i)===id&&skinWeight.getX(i)>.97)vertices.push(i);
  assert.ok(vertices.length>100);
  mixer.stopAllAction();
  const kick=actions[+left];
  run.play();kick.play();run.paused=kick.paused=true;
  for(const [scale,radius,yaw] of [[1.06,.11,-1.4],[1.16,.13,.53],[1.36,.15,2.18]])for(const kind of ['shot','pass'])for(const quick of [false,true]){
   const pass=kind==='pass';
   root.rotation.y=yaw;avatar.scale.setScalar(scale);
   const forward=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
   const cue={kind,quick,direct:quick,x:.5,y:.5,yaw,foot:left?'L':'R'};
   const distance=ball=>{
    root.updateMatrixWorld(true);
    let gap=Infinity;
    for(const i of vertices)gap=Math.min(gap,skin.getVertexPosition(i,sample).applyMatrix4(skin.matrixWorld).distanceTo(ball)-radius);
    return gap;
   };
   const at=t=>{
    cue.age=t;
    run.time=(.29+t)*sprint.duration;kick.time=.45+kickTime(cue);
    const w=pass&&quick?.72:.92;
    kick.setEffectiveWeight(w);run.setEffectiveWeight(1-w);mixer.update(0);
    avatar.rotation.set(.065,-.05*sign,-.085*sign);
    root.position.set(sign*.12,.004,-.56+2*t).multiplyScalar(scale).applyQuaternion(root.quaternion);
    const ball=new T.Vector3(0,radius,0);
    if(t<0)ball.x=t*13;else ball.addScaledVector(forward,t*(pass?12:22));
    const before=root.position.clone();
    if(t===0&&pass)oldGap=Math.max(oldGap,Math.abs(distance(ball)));
    strikePose(slot,cue,null,scale,true);
    strikePlant(slot,cue,scale,left,radius);
    const gap=distance(ball);
    resetStrikePlant(slot);resetStrike(slot);
    assert.deepEqual(root.position,before);
    return gap;
   };
   const hit=at(0);
   maxGap=Math.max(maxGap,Math.abs(hit));count++;
   assert.ok(at(.02)>.08);
   assert.equal(hit,at(0));
  }
 }
 console.log({maxGap,oldGap,count});
 assert.ok(maxGap<.025&&oldGap>maxGap);
});
test('both insteps play square without crossing the support leg or sliding the planted stud',()=>{
 const {skinIndex,skinWeight}=skin.geometry.attributes;
 const sprint=gait.clips.Sprint,run=mixer.clipAction(new T.AnimationClip('Sprint',sprint.duration,tracks(sprint)));
 const sample=new T.Vector3(),speed=5.35,scale=1.16,radius=.128;
 avatar.scale.setScalar(scale);
 for(const left of [false,true]){
  const sign=left?-1:1,foot=joint(left?'footL':'footR'),plant=joint(left?'footR':'footL');
  const id=skin.skeleton.bones.indexOf(foot),vertices=[];
  for(let i=0;i<skinIndex.count;i++)if(skinIndex.getX(i)===id&&skinWeight.getX(i)>.97)vertices.push(i);
  assert.ok(vertices.length>100);
  mixer.stopAllAction();
  const kick=actions[+left];
  run.play();kick.play();run.paused=kick.paused=true;
  for(const angle of [1.3,Math.PI/2,1.82])for(const lead of [.38,.52,.72]){
   const cue={kind:'pass',yaw:angle*sign,foot:left?'L':'R',x:.5+.035*sign/105,y:.5+lead/68,
    runPass:{yaw:0,speed,x:.5,y:.5}};
   const at=t=>{
    cue.age=t;
    const step=runningPass(cue,0);
    root.rotation.y=step.facing;
    root.position.set(0,.004,speed*t);
    run.time=(.29+t)*sprint.duration;kick.time=.45+kickTime(cue);
    kick.setEffectiveWeight(step.weight);run.setEffectiveWeight(1-step.weight);mixer.update(0);
    avatar.rotation.set(.065,-.05*sign,-.085*sign);
    const before=root.position.clone(),ball=new T.Vector3(.035*sign,radius,lead);
    if(t<0)ball.z+=speed*t;
    else ball.addScaledVector(new T.Vector3(Math.sin(cue.yaw),0,Math.cos(cue.yaw)),15*t);
    strikePlant(slot,cue,scale,left,radius);
    root.updateMatrixWorld(true);
    let gap=Infinity,low=Infinity;
    for(const i of vertices){
     skin.getVertexPosition(i,sample).applyMatrix4(skin.matrixWorld);
     gap=Math.min(gap,sample.distanceTo(ball)-radius);
     low=Math.min(low,sample.y);
    }
    const stud=plant.localToWorld(new T.Vector3(sign*.015,.1894,.0479));
    const instep=foot.localToWorld(new T.Vector3(sign*.033,.158,-.035));
    resetStrikePlant(slot);
    assert.deepEqual(root.position,before);
    return {gap,low,stud,instep};
   };
   const hit=at(0),before=at(-.036),after=at(.032);
   assert.ok(Math.abs(hit.gap)<.017&&hit.low>0,'ground contact '+hit.gap);
   assert.ok(before.gap>.02&&after.gap>.20);
   assert.ok(sign*(hit.stud.x-hit.instep.x)>.14);
   assert.ok(before.stud.distanceTo(hit.stud)<.012&&after.stud.distanceTo(hit.stud)<.012);
   assert.deepEqual(at(0),hit);
  }
 }
});
import {dribblePose,resetDribble} from '../game/dribble-pose.mjs';
test('the swinging boot makes room for an independent roll without nudging its position',()=>{
 mixer.stopAllAction();
 const jog=gait.clips.Jog;
 const action=mixer.clipAction(new T.AnimationClip('Jog',jog.duration,tracks(jog)));
 action.play();action.paused=true;
 const scale=1.16,radius=.125;
 avatar.rotation.set(0,0,0);avatar.scale.setScalar(scale);
 root.rotation.y=0;root.position.set(0,0,0);
 slot.runSpeed=3;
 let cleared=0;
 for(const left of [false,true])for(const phase of [.78,.84,.89,.93,.96]){
  slot.phase=(phase+(left?0:.5))%1;
  action.time=slot.phase*jog.duration;mixer.update(0);
  const foot=joint(left?'footL':'footR'),point=()=>foot.localToWorld(new T.Vector3(0,.19,.035));
  const toe=point();
  const ball=Object.freeze({x:toe.x,y:radius,z:toe.z+.095,touchWeight:0});
  const before=toe.distanceTo(ball);
  dribblePose(slot,{enabled:true,dt:1/60,fresh:true,scale,ball,radius});
  if(point().distanceTo(ball)>before+.01)cleared++;
  resetDribble(slot);
  assert.deepEqual(point(),toe);
 }
 assert.ok(cleared>=2,'the swing leg yields on both sides: '+cleared);
});

import {gatherStride,touchdown,plantStep} from '../game/plant-step.mjs';

test('the last strides never reverse, skip a step or drift on paused redraw',()=>{
 for(const pass of [true,false])for(const left of [true,false])for(const hz of [24,30,60,90,120]){
  const down=touchdown(pass,5.9),dt=1/hz;
  assert.ok(down>touchdown(pass,2.1));
  let changed=false;
  for(let phase=.01;phase<1;phase+=.025){
   const advance=1.9*dt,previous=(phase-advance+1)%1;
   const next=gatherStride(previous,phase,dt,-.36,left,down);
   const change=(next-previous+1)%1;
   assert.ok(change>=advance*.759&&change<=advance*1.241);
   if(Math.abs(change-advance)>.0001)changed=true;
   assert.equal(gatherStride(phase,next,0,-.36,left,down),next);
   assert.equal(gatherStride(previous,phase,.35,-.36,left,down),phase);
  }
  assert.ok(changed);
  const hit=plantStep(0,pass,5.9);
  assert.equal(hit.landing,1);assert.equal(hit.exit,0);
  assert.ok(hit.load>.95);
 }
});

test('a running pass takes weight on a fixed stud and lifts the heel before travelling',()=>{
 mixer.stopAllAction();
 const run=mixer.clipAction(new T.AnimationClip('Sprint',gait.clips.Sprint.duration,tracks(gait.clips.Sprint)));
 const scale=1.16,ball=.132;
 avatar.scale.setScalar(scale);
 for(const left of [false,true])for(const speed of [2.1,4.6,6.4]){
  const sign=left?-1:1,foot=joint(left?'footR':'footL'),kick=actions[+left];
  mixer.stopAllAction();run.play();kick.play();run.paused=kick.paused=true;
  const cue={kind:'pass',foot:left?'L':'R',yaw:.32*sign,x:.5,y:.5+.68/68,runPass:{speed,yaw:0,x:.5,y:.5}};
  const probe=t=>{
   cue.age=t;
   const step=runningPass(cue,0);
   root.rotation.y=step.facing;root.position.set(0,.004,speed*t);
   avatar.rotation.set(.065,-.05*sign,-.085*sign);
   run.time=(.68+1.67*t)*gait.clips.Sprint.duration;kick.time=.45+kickTime(cue);
   kick.setEffectiveWeight(step.weight);run.setEffectiveWeight(1-step.weight);mixer.update(0);
   const base=root.position.clone();
   strikePlant(slot,cue,scale,left,ball);
   const at=()=>foot.localToWorld(new T.Vector3(sign*.015,.1894,.0479));
   const stud=at(),heel=foot.localToWorld(new T.Vector3(0,.1011,.1283)),hip=joint('pelvis').getWorldPosition(new T.Vector3());
   strikePlant(slot,cue,scale,left,ball);
   assert.ok(stud.distanceTo(at())<1e-8);
   resetStrikePlant(slot);assert.deepEqual(root.position,base);
   return {stud,heel,hip};
  };
  const hit=probe(0),pin=hit.stud;
  let lowTravel=0,prior;
  for(let i=-6;i<=6;i++){
   const {stud}=probe(i/60);
   if(prior&&Math.max(stud.y,prior.y)<=.025)lowTravel+=Math.hypot(prior.x-stud.x,prior.z-stud.z);
   if(i>=-4&&i<=3)assert.ok(Math.hypot(stud.x-pin.x,stud.z-pin.z)<.005);
   prior=stud;
  }
  assert.ok(lowTravel<.02,'low travel in metres '+lowTravel);
  assert.ok(probe(.085).heel.y>hit.heel.y+.012);
  assert.ok(probe(.145).stud.y>.055);
  assert.ok(Math.abs(probe(.254).hip.y-probe(.252).hip.y)<.018);
 }
});

test('a measured ground push takes over smoothly without suppressing a new receipt or a spill',()=>{
 for(const interval of [.174,.28,.348,.40]){
  let last=0;
  for(let ms=-120;ms<=100;ms++){
   const tap={age:ms/1000,receipt:71},cue={time:71,age:interval+tap.age,ground:true};
   const weight=carryHandoff(cue.age<.35?cue:null,tap);
   assert.ok(weight>=last&&weight-last<.02);
   if(ms>=0)assert.equal(weight,1);
   assert.equal(carryHandoff({...cue,spill:true},tap),0);
   assert.equal(carryHandoff({...cue,time:72},tap),0);
   assert.equal(carryHandoff(cue,{foot:1,age:tap.age}),0);
   last=weight;
  }
 }
});

test('both short pushes close the boot gap without moving the ball, root or standing foot',()=>{
 mixer.stopAllAction();
 const jog=gait.clips.Jog;
 const action=mixer.clipAction(new T.AnimationClip('Reception jog',jog.duration,tracks(jog)));
 action.play();action.paused=true;
 root.position.set(0,0,0);root.rotation.set(0,0,0);
 avatar.rotation.set(0,0,0);avatar.scale.setScalar(1);
 const {skinIndex,skinWeight}=skin.geometry.attributes;
 for(const left of [true,false]){
  const boot=joint(left?'footL':'footR'),support=joint(left?'footR':'footL');
  action.time=(left?.87:.37)*jog.duration;mixer.update(0);
  root.updateMatrixWorld(true);
  const pin=support.getWorldPosition(new T.Vector3());
  const toe=boot.localToWorld(new T.Vector3(0,.188,-.009));
  const radius=.123,pt=new T.Vector3(toe.x+(left?.25:-.25),radius,toe.z);
  const tap=Object.freeze({x:.5+pt.x/105,y:.5+pt.z/68,age:0});
  const bone=skin.skeleton.bones.indexOf(boot);
  const gap=()=>{
   let nearest=Infinity;
   root.updateMatrixWorld(true);
   const v=new T.Vector3();
   for(let i=0;i<skinIndex.count;i++)if(skinIndex.getX(i)===bone&&skinWeight.getX(i)===1)
    nearest=Math.min(nearest,skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld).distanceTo(pt));
   return Math.abs(nearest-radius);
  };
  const start=gap();
  meetInstep(boot,root,tap,1,radius,1,left,true);
  const after=gap();
  assert.ok(after<.05&&after<start,'boot error '+start+' to '+after);
  assert.equal(root.position.length(),0);
  assert.ok(support.getWorldPosition(new T.Vector3()).distanceTo(pin)<1e-6);
 }
});
