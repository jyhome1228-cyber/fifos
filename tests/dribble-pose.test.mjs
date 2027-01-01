import {advanceRun,carryTouch,carryPlant,approachBeat,carryContact,gatherControl,carryTurn,carryBalance} from '../game/match-3d.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {dribblePose,resetDribble,rememberSlideFeet,escapeStep} from '../game/dribble-pose.mjs';
import {recoveryPose,resetDuel} from '../game/duel-pose.mjs';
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
const stud=(f,y=.19,z=.035)=>new T.Vector3(0,y,z).applyMatrix4(f.matrixWorld);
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
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
test('the runner clears a sideways challenge with the near boot and plants the other',()=>{
 for(const scale of [1.06,1.36])for(const clearance of [-1,1]){
  avatar.scale.setScalar(scale);root.position.set(0,.004,0);root.rotation.y=0;
  const phase=clearance>0?.15:.65;
  Object.assign(slot,{phase,runSpeed:2.8});stride(phase,slot.runSpeed);
  const initial=snapshot(),near=clearance>0?1:0;
  const sample=amount=>{
   const brace={step:0,lateral:.115*amount,drop:.035*Math.abs(amount),clearance:amount};
   dribblePose(slot,{enabled:true,dt:1/60,fresh:true,scale,brace});
   root.updateMatrixWorld(true);
   const pos=feet.map(f=>f.getWorldPosition(new T.Vector3()).divideScalar(scale));
   resetDribble(slot);assert.deepEqual(snapshot(),initial);
   return pos;
  };
  const base=sample(0),step=sample(clearance);
  assert.ok((step[near].x-base[near].x)*clearance>.05,'ankle tucks away from the tackler');
  assert.ok(step[near].y>base[near].y+.065,'threatened boot clears the challenge');
  assert.ok(step[1-near].y<.21,'support boot stays down');
  dribblePose(slot,{enabled:false});
 }
});
test('a feint and an evasive step load the intended foot even on the opposite gait half',()=>{
 const scale=1.16;
 for(const side of [-1,1])for(const speed of [1.2,2.9,5.8])for(let i=0;i<12;i++){
  const phase=i/12;
  avatar.scale.setScalar(scale);root.position.set(0,.004,0);root.rotation.y=0;
  Object.assign(slot,{phase,runSpeed:speed});stride(phase,speed);
  const original=snapshot(),support=side===1?0:1;
  const escape=escapeStep({age:0,evade:true,avoid:1,escapeSide:side});
  const dummy=carryPlant({kind:'feint',shoulder:true,exit:side,age:.165});
  for(const brace of [escape,dummy]){
   const draw=fresh=>{
    dribblePose(slot,{enabled:true,dt:fresh?1/60:0,fresh,scale,brace});
    root.updateMatrixWorld(true);
   };
   draw(true);
   const sole=skin.getVertexPosition(boots[support],new T.Vector3()).applyMatrix4(skin.matrixWorld).y/scale;
   assert.ok(Math.abs(sole)<.012,'outside studs stay on the grass');
   assert.ok(side*joint('pelvis').matrixWorld.elements[12]/scale>.052,'hips move over the plant');
   if(brace===escape)assert.ok(feet[1-support].matrixWorld.elements[13]/scale>.31,'near boot clears the challenge');
   const paused=snapshot();
   resetDribble(slot);draw(false);
   assert.deepEqual(snapshot(),paused);
   resetDribble(slot);assert.deepEqual(snapshot(),original);
  }
  dribblePose(slot,{enabled:false});
 }
 const hit={evade:true,age:0,escapeSide:1};
 assert.ok(escapeStep(hit).clearance>0);
 assert.equal(escapeStep(hit,1,1).clearance,-escapeStep(hit,1,-1).clearance);
 assert.ok(escapeStep(hit,1,1).clearance<0,'pitch side mirrors with attack direction');
 assert.equal(escapeStep({...hit,fall:true}),null);
 assert.equal(escapeStep({...hit,age:.42}),null);
 assert.equal(escapeStep(hit,0),null);
});

function run(scale,hz){
 const dt=1/hz;
 let x=0,z=0,heading=.75,travel=0,count=0,max=0,low=10,high=0,maxTurn=0;
 const last=[null,null],anchor=[null,null],joints=feet.flatMap(f=>[f,f.parent,f.parent.parent]);
 let prev;
 Object.assign(slot,{phase:0,runSpeed:1.2,heading,drive:0,cutLoad:0});
 avatar.scale.setScalar(scale);
 for(let i=0;i<=hz*5;i++){
  const t=i*dt,speed=1.2+5.4*smooth(.32,1.53,t)-4.8*smooth(2.19,2.95,t)+4.2*smooth(3.22,4.15,t);
  const yaw=.75-1.24*smooth(1.85,2.34,t)+1.1*smooth(2.58,3.02,t)+.75*smooth(3.9,4.65,t);
  const dx=Math.sin(yaw)*speed*dt,dz=Math.cos(yaw)*speed*dt;
  x+=dx;z+=dz;
  resetDribble(slot);
  advanceRun(slot,dx,dz,dt,scale,speed,yaw,false,0,true);
  const lean=T.MathUtils.clamp((slot.heading-heading)/dt*.065,-.105,.105)*smooth(1.1,4.2,speed);
  heading=slot.heading;
  root.position.set(x,.004,z);root.rotation.y=heading;
  avatar.rotation.set(.089*slot.drive,0,-lean);
  stride(slot.phase,slot.runSpeed);
  dribblePose(slot,{enabled:true,dt,scale,fresh:i===0});
  root.updateMatrixWorld(true);
  const jog=smooth(1.55,2.8,slot.runSpeed),sprint=smooth(3.2,5.25,slot.runSpeed);
  const start=.10-.045*jog-.01*sprint,end=.44-.19*jog-.06*sprint;
  for(let k=0;k<feet.length;k++){
   const p=(slot.phase+.5*k)%1;
   if(p<start||p>end){anchor[k]=last[k]=null;continue;}
   const current=skin.getVertexPosition(boots[k],new T.Vector3()).applyMatrix4(skin.matrixWorld);
   if(last[k]){
    travel+=dist(current,last[k]);count++;
    max=Math.max(max,dist(current,anchor[k]));
   }else anchor[k]=current;
   last[k]=current;
   const floor=current.y;
   low=Math.min(floor,low);high=Math.max(floor,high);
  }
  if(prev)for(let k=0;k<joints.length;k++)maxTurn=Math.max(maxTurn,prev[k].angleTo(joints[k].quaternion));
  prev=joints.map(b=>b.quaternion.clone());
 }
 resetDribble(slot);
 return {scale,hz,travel,count,mean:travel/count,max,low,high,maxTurn};
}
test('planted sole on the actual mesh during acceleration, three cuts and deceleration',()=>{
 let travel=0,count=0,worst=0;
 for(const scale of [1.06,1.16,1.36])for(const hz of [30,60,120]){
  const r=run(scale,hz);
  assert.ok(r.count>hz,'both feet bear weight at each sampling rate');
  assert.ok(r.max<.07&&r.travel<.12,'planted boot drift '+JSON.stringify(r));
  assert.ok(r.low>-.008&&r.high<.028,'stud height '+JSON.stringify(r));
  assert.ok(r.maxTurn<.88,'no knee or ankle flip');
  travel+=r.travel;count+=r.count;worst=Math.max(worst,r.max);
 }
 console.log('Planted sole',count,'frame pairs,',travel.toFixed(3),'m total,',worst.toFixed(3),'m maximum drift');
});

test('instep meets the back of the ball with either foot, and the original gait survives paused redraws',()=>{
 for(const [scale,radius] of [[1.06,.12],[1.16,.14],[1.36,.20]])for(const sign of [1,-1])for(const speed of [1.5,4.1,6.5]){
  slot.phase=sign===1?.90:.40;slot.runSpeed=speed;
  root.position.set(-26,.004,18);root.rotation.y=.81*sign;
  avatar.scale.setScalar(scale);avatar.rotation.set(0,0,0);
  stride(slot.phase,speed);
  // The right-foot tap is skipped when bursting into free space.
  // Test both feet by adding pressure on its side of the cycle.
  const heading=root.rotation.y,player={side:'home',worldX:root.position.x,worldZ:root.position.z};
  const marker={side:'away',worldX:player.worldX+Math.sin(heading),worldZ:player.worldZ+Math.cos(heading)};
  const touch=carryTouch(player,sign===1?[]:[marker],heading,slot.phase,speed,scale,radius);
  assert.equal(touch.touchFoot,sign);
  assert.ok(touch.touchWeight>.98);
  const ball=new T.Vector3(touch.side,radius,touch.forward).applyQuaternion(root.quaternion).add(root.position);
  Object.assign(ball,touch);
  const current=snapshot(),base=root.position.clone(),boot=feet[sign===1?0:1];
  const args={enabled:true,dt:1/60,scale,ball:Object.freeze(ball),radius};
  assert.ok(dribblePose(slot,{...args,fresh:true}));
  root.updateMatrixWorld(true);
  const pose=snapshot(),gap=stud(boot).distanceTo(ball);
  assert.ok(Math.abs(gap-radius-.078*scale)<.015,'contact distance '+gap);
  assert.deepEqual(root.position,base);
  resetDribble(slot);
  assert.deepEqual(snapshot(),current);
  dribblePose(slot,{...args,dt:0});
  assert.deepEqual(snapshot(),pose);
  resetDribble(slot);
  assert.equal(dribblePose(slot,{...args,enabled:false}),false);
  assert.deepEqual(snapshot(),current);
  assert.ok(slot.dribbleRig.legs.every(l=>!l.pinned),'no inherited foot plant after a turnover');
 }
});

test('a short tap gathers a free instep without reversing, sliding in place or advancing on pause',()=>{
 for(const hz of [24,30,60,120])for(const foot of [-1,1])for(const alternate of [false,true]){
  const dt=1/hz,n=Math.floor(.4*hz),step=1.78*dt;
  const offset=(foot===1)!==alternate?.5:0;
  let phase=.22+offset;
  for(let i=1;i<=n;i++){
   const next={foot,until:(n-i)*dt};
   const previous=phase;
   phase=gatherControl((phase+step)%1,phase,dt,next);
   const gain=(phase-previous+1)%1/step;
   assert.ok(gain>.65&&gain<1.4);
   assert.equal(gatherControl(phase,previous,0,next),phase);
   assert.equal(gatherControl(phase,phase,dt,next),phase);
   assert.equal(gatherControl(phase,previous,.2,next),phase);
  }
  assert.ok(Math.abs(phase-(.85-offset))<.025,'contact at '+hz+' Hz');
 }
});

test('short inside and outside touches keep the free ankle on its side, with a stable ball and root',()=>{
 for(const sign of [-1,1])for(const side of [-.09,.17])for(const scale of [1.06,1.25]){
  const radius=.123,phase=sign>0?.85:.35,speed=5.6;
  root.position.set(-16,.004,7);root.rotation.y=1.2*sign;
  avatar.scale.setScalar(scale);
  Object.assign(slot,{phase,runSpeed:speed});stride(phase,speed);
  const ball=new T.Vector3(side*scale*sign,radius,.505*scale).applyQuaternion(root.quaternion).add(root.position);
  Object.assign(ball,{control:true,touchFoot:sign,touchWeight:1,push:.75});
  const before=snapshot(),base=root.position.clone();
  const args={enabled:true,dt:1/60,scale,radius,ball:Object.freeze(ball)};
  dribblePose(slot,{...args,fresh:true});root.updateMatrixWorld(true);
  const foot=feet[sign===1?0:1],ankle=foot.getWorldPosition(new T.Vector3());
  assert.ok(root.worldToLocal(ankle).x*sign>0);
  const tip=new T.Vector3(.007*sign,.188,-.009).applyMatrix4(foot.matrixWorld);
  const gap=tip.distanceTo(ball)-radius-.054*scale;
  assert.ok(gap>-.01&&gap<.045,'rounded toe gap '+gap);
  const pose=snapshot();
  resetDribble(slot);assert.deepEqual(snapshot(),before);
  dribblePose(slot,{...args,dt:0});assert.deepEqual(snapshot(),pose);
  assert.deepEqual(root.position,base);
  resetDribble(slot);dribblePose(slot,{enabled:false});
 }
});

test('the outside boot bears the turn while the eyes lead the exit, even at a standstill',()=>{
 for(const sign of [-1,1])for(const hz of [30,60,120]){
  const scale=1.16,dt=1/hz,entry=sign*2.5,arc=sign*2.76;
  const x=-8,z=24,phase=sign>0?.26:.76;
  const s={avatar,root,runSpeed:0,heading:entry,drive:0,bank:0,phase};
  root.position.set(x,.004,z);avatar.scale.setScalar(scale);
  const original=root.position.clone();
  const ball=Object.freeze(new T.Vector3(x,.123,z+.75));
  let anchor,low=0;
  const sample=(age,tick,reset=false)=>{
   const cue={age,entry,arc,speed:0,x,z};
   const pivot=carryTurn(Object.freeze(cue));
   const brace=carryBalance(s,null,tick,reset,pivot);
   root.rotation.y=pivot.facing;
   stride(phase,1.2);
   const base=snapshot();
   dribblePose(s,{dt:tick,enabled:true,scale,radius:.123,ball,brace,fresh:reset});
   root.updateMatrixWorld(true);
   const foot=feet[sign>0?1:0];
   const stud=new T.Vector3(-sign*.015,.122,.103).applyMatrix4(foot.matrixWorld);
   const free=feet[sign>0?0:1].getWorldPosition(new T.Vector3());
   const pose=snapshot();
   resetDribble(s);assert.deepEqual(snapshot(),base);
   assert.deepEqual(root.position,original);
   return {stud,pose,free,pivot,drop:brace.drop};
  };
  const steps=Math.round(.30*hz);
  for(let i=-steps;i<=steps;i++){
   const age=i/hz,shot=sample(age,dt,i===-steps);
   if(age<-.1)assert.ok(shot.pivot.scan*sign>0);
   if(Math.abs(age)<.056){
    anchor??=shot.stud;
    assert.ok(dist(anchor,shot.stud)<.015,'support drift '+dist(anchor,shot.stud));
    assert.ok(shot.free.y>shot.stud.y+.08,'stepping boot clears the plant');
    assert.ok(shot.drop>.074);
    low=shot.drop;
   }
   if(i===0)assert.deepEqual(sample(age,0).pose,shot.pose);
   if(i===steps)assert.ok(shot.drop<low*.5);
  }
  dribblePose(s,{enabled:false});
 }
 assert.equal(carryTurn({age:0,arc:.14,speed:0}),null);
 assert.equal(carryTurn({age:0,arc:Math.PI,speed:4}),null);
 assert.equal(carryTurn({age:.42,arc:Math.PI,speed:0}),null);
});

test('an intercepted ball allows one continuous step out of the slide and no pin across a seek',()=>{
 const s={avatar,root,runSpeed:.6,phase:.65,drive:0,bank:0};
 const scale=1.1;
 root.position.set(4,0,8);root.rotation.y=0;avatar.scale.setScalar(scale);
 stride(.65,1.2);
 const ball=new T.Vector3(4,.13,8.6);
 const position=()=>feet.map(f=>f.getWorldPosition(new T.Vector3()));
 const before=position();
 rememberSlideFeet(s,scale);
 const next=(fresh)=>{
  const pivot=carryTurn({age:-.06,arc:2.5,speed:.2,entry:0,x:4,z:8});
  const brace=carryBalance(s,null,1/60,true,pivot);
  dribblePose(s,{enabled:true,dt:1/60,scale,ball,brace,fresh});
  const result=position();resetDribble(s);return result;
 };
 stride(.12,1.2);
 root.rotation.y=.21;
 const step=next(false);
 for(let i=0;i<2;i++)assert.ok(before[i].distanceTo(step[i])<.093,'recovery boot snaps');
 root.position.x=ball.x=14;
 const seek=next(true);
 for(const foot of seek)assert.ok(Math.abs(foot.x-14)<.55);
 dribblePose(s,{enabled:false});
});

test('inside cut keeps either plant grounded while the hips pivot over a bent knee',()=>{
 // The first step after a stop turns the hips ~82 degrees over 0.2s.
 const dt=1/60,scale=1.16;
 for(const side of [-1,1]){
  const k=side===1?1:0,foot=feet[k],knee=foot.parent,hip=knee.parent,pelvis=hip.parent;
  let pin,previous,previousPelvis;
  const start=.169+.5*k;
  avatar.scale.setScalar(scale);
  for(let i=0;i<=12;i++){
   const t=i/12,yaw=side*(.22+1.43*t);
   slot.phase=start+.16*t+.039*t*t;
   slot.runSpeed=.78+1.12*t;
   root.position.set(side*(.24*t+.094*t*t),.004,-.10*t);
   root.rotation.y=yaw;
   avatar.rotation.set(.06,0,-side*.03);
   stride(slot.phase,slot.runSpeed);
   const body=pelvis.position.clone(),origin=root.position.clone();
   dribblePose(slot,{enabled:true,dt,scale,fresh:i===0});
   root.updateMatrixWorld(true);
   const point=skin.getVertexPosition(boots[k],new T.Vector3()).applyMatrix4(skin.matrixWorld);
   if(!pin)pin=point;
   assert.ok(dist(pin,point)<.045,'side '+side+' frame '+i+' slip '+dist(pin,point));
   assert.ok(point.y>-.008&&point.y<.022);
   assert.ok(pelvis.position.distanceTo(body)<.097);
   if(previous){
    assert.ok(pelvis.position.distanceTo(previousPelvis)<.027);
    [foot,knee,hip].forEach((part,j)=>assert.ok(part.quaternion.angleTo(previous[j])<.69));
   }
   previous=[foot,knee,hip].map(part=>part.quaternion.clone());
   previousPelvis=pelvis.position.clone();
   const pose=snapshot();
   resetDribble(slot);
   assert.deepEqual(pelvis.position,body);
   assert.deepEqual(root.position,origin);
   dribblePose(slot,{enabled:true,dt:0,scale});
   assert.deepEqual(snapshot(),pose);
   assert.deepEqual(pelvis.position,previousPelvis);
   resetDribble(slot);
  }
  dribblePose(slot,{enabled:false});
 }
});

test('beaten marker checks the dummy, spots the exit and pushes back off a planted boot',()=>{
 const scale=1.16,speed=2.3,dt=1/60;
 const pelvis=joint('pelvis'),head=joint('head'),chest=joint('chest');
 avatar.scale.setScalar(scale);avatar.rotation.set(0,0,0);
 for(const dir of [-1,1])for(const exit of [-1,1]){
  const heading=-dir*Math.PI/2,side=dir*exit,k=side>0?1:0;
  const cue={kind:'stumble',pre:.16,duration:.8,vx:-3*dir,vy:-3*exit,load:.94,dir,exit};
  const react=age=>recoveryPose(slot,{...cue,age},heading);
  root.rotation.y=heading;slot.runSpeed=speed;
  assert.equal(react(-.16),undefined);
  assert.ok(react(-.08).lateral*side<0,'starts following the dummy before the cut');
  resetDuel(slot);
  let pin,last;
  for(let i=0;i<=21;i++){
   const age=.12+i*dt;
   slot.phase=(.95+.5*k+.95*i*dt)%1;
   root.position.set(3-speed*dir*i*dt,.004,5);
   stride(slot.phase,speed);
   const before=pelvis.getWorldPosition(new T.Vector3()),base=snapshot();
   const h=head.quaternion.clone(),c=chest.quaternion.clone(),knee=feet[k].parent;
   const bend=knee.quaternion.clone(),start=pelvis.position.clone();
   dribblePose(slot,{enabled:true,brace:react(age),dt,scale,fresh:i===0});
   root.updateMatrixWorld(true);
   const sole=skin.getVertexPosition(boots[k],new T.Vector3()).applyMatrix4(skin.matrixWorld);
   if(last)assert.ok(dist(last,sole)<.06,'no sideways snap at phase zero');
   last=sole;
   if(i===8){
    pin=sole;
    const shift=pelvis.getWorldPosition(new T.Vector3()).sub(before);
    assert.ok(shift.y<-.065&&shift.z*exit<-.045,'hips load the wrong side');
    assert.ok(bend.angleTo(knee.quaternion)>.17,'knee bends to absorb the stop');
    assert.ok(side*h.invert().multiply(head.quaternion).y>.15,'eyes pick up the exit');
    assert.ok(side*c.invert().multiply(chest.quaternion).y<0,'chest still follows the dummy');
   }
   if(pin)assert.ok(dist(pin,sole)<.02&&sole.y>-.008&&sole.y<.025,'stud bears weight');
   const pose=snapshot(),held=pelvis.position.clone();
   resetDribble(slot);resetDuel(slot);
   assert.deepEqual(pelvis.position,start);assert.deepEqual(snapshot(),base);
   dribblePose(slot,{enabled:true,brace:react(age),dt:0,scale});
   assert.deepEqual(pelvis.position,held);assert.deepEqual(snapshot(),pose);
   resetDribble(slot);resetDuel(slot);
  }
  assert.ok(react(.53).lateral*side>.02,'pursuit step crosses back to the real exit');
  assert.equal(react(.8),undefined);
  dribblePose(slot,{enabled:false});
 }
});

import {runLoad,runPose,resetRunPose} from '../game/run-balance.mjs';

test('opposite hip and shoulder swing on the running skeleton, no accumulation on redraw',()=>{
 const position=name=>joint(name).getWorldPosition(new T.Vector3());
 const angle=name=>{
  const line=position(name+'.L').sub(position(name+'.R'));
  return Math.atan2(-line.z,line.x);
 };
 root.rotation.y=0;root.position.set(0,.004,0);
 avatar.scale.setScalar(1.16);avatar.rotation.set(0,0,0);
 for(const speed of [3,6.5]){
  const runner={avatar,root,runSpeed:speed,heading:0,drive:0};
  const load=runLoad(runner,1/60,false,0,0,speed);
  let product=0,squares=0,shoulders=0;
  for(let i=0;i<60;i++){
   runner.phase=i/60;stride(runner.phase,speed);
   const base=snapshot(),boot=position('foot.L');
   runPose(runner,load,1,false);
   const hip=angle('thigh'),chest=angle('upper_arm');
   product+=hip*chest;squares+=hip*hip;shoulders+=chest*chest;
   assert.ok(position('foot.L').distanceTo(boot)<.024,'hip rotation cannot sweep a whole leg');
   const pose=snapshot();
   runPose(runner,load,1,false);
   assert.deepEqual(snapshot(),pose);
   resetRunPose(runner);
   assert.deepEqual(snapshot(),base);
  }
  assert.ok(Math.sqrt(squares/60)>.04);
  assert.ok(product/Math.sqrt(squares*shoulders)<-.85);
 }
});

test('both turns prepare the outside step, then unwind without overshooting or spinning on pause',()=>{
 for(const hz of [24,30,60,120])for(const side of [-1,1]){
  const dt=1/hz,speed=4,runner={phase:0},start=side*(Math.PI-.15);
  advanceRun(runner,0,0,dt,1,speed,start,true);
  let peak=0;
  for(let i=0;i<hz;i++){
   const yaw=start+side*Math.PI/2,vx=speed*Math.sin(yaw),vz=speed*Math.cos(yaw);
   const previous=runner.heading;
   advanceRun(runner,vx*dt,vz*dt,dt,1,speed,yaw,false);
   const omega=(runner.heading-previous)/dt;
   const load=runLoad(runner,dt,false,omega,vx,vz);
   peak=Math.max(peak,load.turn*side);
   assert.ok(Math.abs(omega)<11&&side*(runner.heading-yaw)<.06);
   const held={...load};
   runLoad(runner,0,false,0,0,0);
   assert.deepEqual(load,held);
  }
  assert.ok(peak>.6&&Math.abs(runner.heading-start-side*Math.PI/2)<.01);
  const state=runLoad(runner,dt,true,0,0,0);
  assert.equal(state.turn,0);assert.equal(state.drop,0);
 }
});

test('acceleration loads the front of the stride and braking lowers the hips into a stable stop',()=>{
 const runner={runSpeed:4,drive:.8,heading:0};
 const sample=()=>runLoad(runner,1/60,false,0,0,runner.runSpeed);
 for(let i=0;i<16;i++)sample();
 const push={...sample()};
 runner.drive=-.9;
 for(let i=0;i<16;i++)sample();
 const brake={...sample()};
 assert.ok(push.forward>.035&&brake.forward<-.04&&brake.drop>push.drop+.04);
 runner.runSpeed=runner.drive=0;
 assert.ok(sample().drop>.05);
 for(let i=0;i<60;i++)sample();
 assert.ok(sample().drop<.001);
});

test('a quick gather keeps forward cadence at low refresh and leaves the free roll alone',()=>{
 for(const foot of [-1,1])for(const cut of [false,true]){
  const beat={foot,cut,until:.45};
  for(const hz of [15,30,60,120])for(let i=0;i<16;i++){
   const dt=1/hz,prev=i/16,next=(prev+1.7*dt)%1;
   assert.equal(approachBeat(next,prev,0,beat),next);
   assert.equal(approachBeat(next,prev,.5,beat),next);
   const delta=(1+approachBeat(next,prev,dt,beat)-prev)%1;
   assert.ok(delta>dt&&delta<2.7*dt);
  }
  const contact=age=>{
   const ball={x:3,y:.13,z:-1,touchWeight:0};
   carryContact(ball,{age,cut,foot},.9);
   assert.deepEqual([ball.x,ball.y,ball.z],[3,.13,-1]);
   return ball;
  };
  const hit=contact(cut?.30:-.05);
  assert.equal(hit.touchFoot,foot);
  assert.equal(hit.touchWeight,.9);
  assert.equal(hit.outside,cut?1:0);
  assert.equal(contact(cut?.49:.12).touchWeight,0);
 }
});

test('only a sold body feint pins the marker on the dummy side before turning',()=>{
 for(const exit of [-1,1]){
  const cue={kind:'stumble',duration:.62,pre:.16,exit,load:.88,age:.075};
  const face=-Math.PI/2;
  assert.ok(!recoveryPose(slot,cue,face).plant);
  const commit=recoveryPose(slot,{...cue,decoy:'bodyFeint'},face);
  assert.equal(commit.plant,1);
  assert.equal(commit.plantSide,-exit);
  assert.equal(recoveryPose(slot,{...cue,decoy:'bodyFeint',age:.39},face).plant,0);
  resetDuel(slot);
 }
});
