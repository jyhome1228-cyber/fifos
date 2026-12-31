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

test('running finishes pivot before toe-off and return without a heel snap through the turf',()=>{
 const scale=1.24,ball=new T.Vector3(12,0,-6);
 const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
 const {skinIndex,skinWeight,position}=skin.geometry.attributes;
 for(const left of [false,true])for(const placed of [false,true]){
  mixer.stopAllAction();
  const a=actions[+left],sign=left?-1:1,yaw=sign*1.73;
  a.play();a.paused=true;
  root.rotation.y=yaw;avatar.scale.setScalar(scale);
  const foot=joint(left?'footR':'footL'),head=joint('head');
  const id=skin.skeleton.bones.indexOf(foot),vertices=[],point=new T.Vector3();
  for(let i=0;i<position.count;i++){
   if(skinIndex.getX(i)===id&&skinWeight.getX(i)>.97)vertices.push(i);
  }
  const inverse=root.quaternion.clone().invert();
  const local=v=>v.sub(ball).applyQuaternion(inverse).divideScalar(scale);
  const sample=(t,speed)=>{
   // Match the rendered clip timing, forward tilt, plant and unlock
   // curves. An upright rig alone hides heel penetration after toe-off.
   a.time=.45+t*(placed?(t<0?1.55:1.28):1);mixer.update(0);
   const plant=smooth(placed?-.24:-.34,-.07,t)*(1-smooth(.03,placed?.26:.38,t));
   const through=smooth(-.06,.14,t)*(1-smooth(.14,.43,t));
   const swing=(placed?.52:1)*smooth(.012,.13,t)*(1-smooth(.13,.42,t));
   avatar.rotation.set(.065*plant+.068*swing+(placed?.035:.09)*through,
     sign*(placed?.09:.16)*(through-.55*plant),sign*(.052*swing-.085*plant));
   const lock=plant*(1-smooth(.01,placed?.13:.19,t))*Math.min(1,.38/Math.max(.001,Math.abs(speed*t)));
   root.position.set(sign*.12,.004,-.56+speed*t*(1-lock)).multiplyScalar(scale).applyQuaternion(root.quaternion).add(ball);
   const cue={kind:'shot',foot:left?'L':'R',age:t,placed,farDrive:!placed,yaw,x:.5+12/105,y:.5-6/68};
   const original=snapshot();
   strikePose(slot,cue,null,scale,true);strikePlant(slot,cue,scale,left);
   root.updateMatrixWorld(true);
   const toe=local(new T.Vector3(sign*.015,.1894,.0479).applyMatrix4(foot.matrixWorld));
   const heel=local(new T.Vector3(0,.1011,.1283).applyMatrix4(foot.matrixWorld));
   const balance=local(head.getWorldPosition(new T.Vector3())).x;
   let low=Infinity;
   for(const i of vertices)low=Math.min(low,skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld).y/scale);
   resetStrikePlant(slot);resetStrike(slot);
   assert.deepEqual(snapshot(),original);
   return {toe,heel,balance,low};
  };
  const hit=sample(0,4),pivot=sample(.08,4);
  assert.ok(Math.abs(hit.balance-hit.toe.x)<.055,'torso balances over the loaded boot');
  assert.ok(Math.hypot(pivot.toe.x-hit.toe.x,pivot.toe.z-hit.toe.z)<.002);
  assert.ok(sign*(hit.heel.x-pivot.heel.x)>.001,'heel turns with the knee');
  assert.ok(pivot.heel.y-pivot.toe.y>.006,'heel lifts before the stud leaves');
  assert.ok(sample(.16,4).low>sample(.16,1.25).low+.006,'a faster stride lifts the returning foot');
  for(const speed of [1.25,4]){
   let prev=hit.low;
   for(let ms=5;ms<=(placed?260:315);ms+=5){
    const {low}=sample(ms/1000,speed);
    assert.ok(low>=0&&low<.09,'toe-off clearance at '+ms+' ms, '+low);
    assert.ok(Math.abs(low-prev)<.008,'no heel snap at '+ms+' ms');
    prev=low;
   }
  }
  assert.deepEqual(sample(0,4),hit);
 }
});

test('both striking boots meet the ball once and take the next step on a flexed knee',()=>{
 const profiles=[
  {},{shotSkill:'distance',farDrive:true},{shotSkill:'knuckle',longRange:true},
  {shotSkill:'finish',placed:true},{shotSkill:'rebound',placed:true},{shotSkill:'tight',placed:true},
  {shotSkill:'chip',placed:true,chip:true},{shotSkill:'curl',curl:1.22,placed:true},
  {shotSkill:'outsideShot',curl:-1.22},{shotSkill:'freeKick',curl:1.5,restart:'freekick'},
  {shotSkill:'penalty',placed:true,restart:'penalty'}
 ];
 const {skinIndex,skinWeight,position}=skin.geometry.attributes;
 const gaitClip=gait.clips.Sprint;
 const run=mixer.clipAction(new T.AnimationClip('Sprint',gaitClip.duration,tracks(gaitClip)));
 const origin=new T.Vector3(17,0,-9),point=new T.Vector3();
 for(const left of [false,true]){
  const foot=joint(left?'footL':'footR'),sign=left?-1:1;
  const id=skin.skeleton.bones.indexOf(foot),vertices=[];
  for(let i=0;i<position.count;i++)if(skinIndex.getX(i)===id&&skinWeight.getX(i)>.97)vertices.push(i);
  assert.ok(vertices.length>100);
  mixer.stopAllAction();
  const kick=actions[+left];
  run.play().setEffectiveWeight(.08);kick.play().setEffectiveWeight(.92);
  run.paused=kick.paused=true;
  for(const [scale,radius,yaw,speed] of [[1.06,.12,-1.31,1.25],[1.16,.14,.14,4],[1.36,.208,1.83,6]]){
   root.rotation.y=yaw;avatar.scale.setScalar(scale);
   const forward=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
   for(const profile of profiles){
    const sample=t=>{
     const cue={kind:'shot',age:t,x:.5+17/105,y:.5-9/68,yaw,foot:left?'L':'R',...profile};
     run.time=(.27+t)*gaitClip.duration;
     kick.time=.45+t*(cue.placed?(t<0?1.55:1.28):1);
     const weight=T.MathUtils.clamp((clip.duration-kick.time)/.20,0,.92);
     kick.setEffectiveWeight(weight);run.setEffectiveWeight(1-weight);
     mixer.update(0);
     const wrap=cue.curl?-Math.sign(cue.curl)*sign:0;
     avatar.rotation.set(cue.chip?-.074:.08,-.05*sign-.19*wrap,-.085*sign+.115*wrap);
     const advance=speed*t*T.MathUtils.smoothstep(t,.01,cue.placed?.13:.19);
     root.position.set(sign*.12,.004,-.56+advance).multiplyScalar(scale).applyQuaternion(root.quaternion).add(origin);
     const ball=origin.clone().setY(radius).addScaledVector(forward,Math.max(0,t)*21);
     const original=snapshot();
     strikePose(slot,cue,null,scale,true);
     if(cue.shotSkill)skillShotPose(slot,cue,{},scale,ball);
     strikePlant(slot,cue,scale,left,radius);
     root.updateMatrixWorld(true);
     let gap=Infinity,clearance=Infinity;
     for(const i of vertices){
      const v=skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld);
      gap=Math.min(gap,v.distanceTo(ball)-radius);
      clearance=Math.min(clearance,v.y);
     }
     const hip=foot.parent.parent.getWorldPosition(new T.Vector3());
     const span=foot.getWorldPosition(point).distanceTo(hip)/scale;
     const reach=point.sub(origin).dot(forward)/scale;
     const stud=new T.Vector3(-sign*.015,.1894,.0479).applyMatrix4(foot.matrixWorld);
     resetStrikePlant(slot);resetSkillShot(slot);resetStrike(slot);
     assert.deepEqual(snapshot(),original);
     assert.ok(clearance>=0,'toe through the pitch '+[left,scale,cue.shotSkill,t,clearance]);
     return {gap,reach,stud,clearance,span,hip:hip.y/scale};
    };
    const approach=sample(-.01),hit=sample(0),exit=sample(.01);
    assert.ok(approach.gap>.03&&exit.gap>.05,'clearance before and after impact');
    assert.ok(Math.abs(hit.gap)<.004,'surface error '+[left,scale,profile.shotSkill,hit.gap]);
    assert.ok(hit.reach-approach.reach>.035&&exit.reach-hit.reach>.035,'foot never pauses or reverses at contact');
    for(const t of [.04,.08,.12,.16])assert.ok(sample(t).gap>.2);
    // The kicking leg becomes the next support. Check the actual skin
    // as well as the stud, including a seek back from the release.
    const land=profile.placed?.207:.242;
    const first=sample(land),loaded=sample(land+.04);
    for(const pose of [first,sample(land+.02),loaded]){
     assert.ok(pose.clearance<.005,'boot must reach the pitch');
     assert.ok(pose.stud.distanceTo(first.stud)<.001,'receiving foot slides under load');
    }
    assert.ok(loaded.hip<first.hip-.02&&loaded.span<first.span-.02,'weight must flex the receiving knee');
    assert.ok(sample(land+.08).clearance>.012,'heel must release into the stride');
    assert.deepEqual(sample(land),first);
    assert.deepEqual(sample(0),hit,'a paused seek is independent of the last stride');
   }
  }
 }
});

test('half-volley plants the opposite boot while the striking boot meets the actual raised ball',()=>{
 const {skinIndex,skinWeight,position}=skin.geometry.attributes,origin=new T.Vector3(17,0,-9),point=new T.Vector3();
 for(const left of [false,true]){
  mixer.stopAllAction();
  const a=actions[+left];a.play();a.paused=true;
  const foot=joint(left?'footL':'footR'),support=joint(left?'footR':'footL'),sign=left?-1:1;
  const ids=[foot,support].map(b=>skin.skeleton.bones.indexOf(b)),vertices=ids.map(id=>[]);
  for(let i=0;i<position.count;i++)for(let j=0;j<2;j++)if(skinIndex.getX(i)===ids[j]&&skinWeight.getX(i)>.97)vertices[j].push(i);
  for(const [scale,height,radius,yaw] of [[1.12,.24,.14,.4],[1.29,.33,.172,-1.4],[1.36,.44,.208,1.7]]){
   root.rotation.y=yaw;avatar.scale.setScalar(scale);
   a.time=.45;mixer.update(0);
   root.position.set(sign*.12,.004,-.56).multiplyScalar(scale).applyQuaternion(root.quaternion).add(origin);
   const cue={kind:'shot',volley:true,halfVolley:true,age:0,height,yaw,foot:left?'L':'R',x:.5+17/105,y:.5-9/68,shotSkill:'volley'};
   const ball=origin.clone().setY(height+radius),original=snapshot();
   strikePlant(slot,cue,scale,left,radius);
   root.updateMatrixWorld(true);
   let gap=Infinity,ground=Infinity;
   for(const i of vertices[0])gap=Math.min(gap,skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld).distanceTo(ball)-radius);
   for(const i of vertices[1])ground=Math.min(ground,skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld).y);
   assert.ok(Math.abs(gap)<.025,'boot meets the raised ball '+[left,height,gap]);
   assert.ok(ground>=0&&ground<.008,'support remains planted '+ground);
   resetStrikePlant(slot);assert.deepEqual(snapshot(),original);
  }
 }
});
