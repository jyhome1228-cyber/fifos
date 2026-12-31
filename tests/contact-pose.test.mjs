import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {contactPose,resetContact,uprightFoulReaction} from '../game/contact-pose.mjs';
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
function set(name,type,values){
 const key=type==='rotation'?'quaternion':type==='translation'?'position':'scale';
 joint(name)[key].fromArray(values);
}
for(const row of gait.constants)set(...row);
function stride(clip,step=0){
 for(const [name,type,times,values] of gait.clips[clip].tracks){
  set(name,type,values.slice(step%times.length*(type==='rotation'?4:3)));
  if(type==='rotation')joint(name).quaternion.normalize();
 }
}
const p=new T.Vector3();
function floorHeight(skip=1){
 let floor=Infinity;
 for(let i=0;i<skin.geometry.attributes.position.count;i+=skip){
  skin.getVertexPosition(i,p).applyMatrix4(skin.matrixWorld);
  floor=Math.min(floor,p.y);
 }
 return floor;
}
const snapshot=()=>[root.position.y,...skin.skeleton.bones.flatMap(b=>b.quaternion.toArray())];
const height=name=>joint(name).matrixWorld.elements[13]/avatar.scale.x;
for(const kind of ['fall','slide','keeper','trip']){
 test('Player 03 contact, recovery and replay: '+kind,()=>{
  const slide=kind==='slide',victim=kind==='fall';
  function sample(age,force=1){
   contactPose(slot,{kind,age,offenderFall:force,victimFall:force},slide,victim,avatar.scale.x);
   root.updateMatrixWorld(true);
  }
  root.position.set(17,.004,-23);root.rotation.y=-2.5;
  avatar.rotation.z=0;avatar.scale.setScalar(1.16);
  stride('Idle');
  const base=snapshot();
  sample(.48);const paused=snapshot();
  sample(.48);assert.deepEqual(snapshot(),paused);
  if(victim||kind==='keeper'){
   assert.ok(height('hand.R')<.16&&height('hand.L')<.16,'both hands brace the fall');
   assert.ok(height('head')<.61);
   sample(.75);assert.ok(height('shin.L')<.10,'trailing knee on the grass');
   sample(.88);assert.ok(height('foot.L')<.19&&height('shin.R')<.13,'boot plants before lifting the knee');
   sample(1.05);assert.ok(height('shin.R')>.27&&height('head')>1.08);
  }else if(slide){
   assert.ok(height('pelvis')<.22&&height('shin.R')+.16<height('shin.L'),'one leg leads the slide');
  }else{
   sample(.2);assert.ok(height('pelvis')>.6,'standing challenge stays up');
  }
  sample(kind==='trip'?.6:1.28);assert.deepEqual(snapshot(),base);
  // Check the skinned mesh, not only the ankle pivots. Sample an angled
  // running gait at another scale as well as the stopped replay.
  for(const [gait,scale,lean,force] of [['Idle',1.06,0,1],['Sprint',1.36,.09,.5]]){
   avatar.scale.setScalar(scale);avatar.rotation.z=lean;
   stride(gait,9);
   const initial=snapshot();
   let lastHead,previous;
   for(let i=0;i<=65;i++){
    const t=i/50;
    sample(t,force);
    const head=height('head'),rot=joint('pelvis').quaternion;
    if(previous){
     assert.ok(Math.abs(head-lastHead)<.155,'no vertical snap at '+t);
     assert.ok(rot.angleTo(previous)<.23,'no hip flip at '+t);
    }
    previous=rot.clone();lastHead=head;
    if(t>=.12&&t<=(kind==='trip'?.44:1.10)&&i%2===0){
     const floor=floorHeight()/scale;
     assert.ok(floor>-.012&&floor<.075,'mesh contact '+floor+' at '+t);
    }
    resetContact(slot);
    assert.deepEqual(snapshot(),initial,'all joints reset before resampling the gait');
   }
  }
 });
}

test('a lateral slide sweeps one boot while the far knee folds behind it',()=>{
 for(const scale of [1.06,1.36])for(const leadLeft of [false,true]){
  root.position.set(0,.004,0);root.rotation.y=0;
  avatar.scale.setScalar(scale);avatar.rotation.z=0;
  stride('Jog',4);
  const initial=snapshot(),side=leadLeft?1:-1;
  const sample=age=>{
   contactPose(slot,{kind:'tackle',age,closing:4,sweep:side,leadLeft},true,false,scale);
   root.updateMatrixWorld(true);
   const boot=l=>joint(l?'foot.L':'foot.R').getWorldPosition(new T.Vector3()).divideScalar(scale);
   const front=boot(leadLeft),rear=boot(!leadLeft);
   assert.ok(front.z-rear.z>.4,'the second boot stays behind the striking boot');
   assert.ok(floorHeight()/scale>-.012,'stud stays above the turf');
   return front.x*side;
  };
  const start=sample(0),finish=sample(.15);
  assert.ok(start-finish>.30,'the striking boot arcs inward across the passing lane');
  assert.equal(sample(.15),finish);
  resetContact(slot);assert.deepEqual(snapshot(),initial);
 }
});

test('aerial challengers cushion landing, restore their stride and redirect the ball only once',async()=>{
 const {aerialPose,resetAerial}=await import('../game/aerial-pose.mjs');
 for(const scale of [1.06,1.16,1.36]){
  avatar.scale.setScalar(scale);avatar.rotation.z=0;
  for(const rival of [false,true]){
   stride('Jog',3);root.position.set(0,.004,0);root.rotation.y=0;
   const before=snapshot(),ball=new T.Vector3(0,2,0);
   const pose=age=>{
    aerialPose(slot,{age,x:.5,y:.5,height:2,yaw:0,aerial:{yaw:0}},scale,ball,rival);
    root.updateMatrixWorld(true);
    return floorHeight(9);
   };
   assert.ok(pose(-.33)<.12);
   const peak=pose(0),paused=snapshot();
   assert.ok(peak>.13&&peak<.45);
   assert.equal(pose(0),peak);assert.deepEqual(snapshot(),paused);
   if(rival)assert.deepEqual(ball.toArray(),[0,2,0]);
   else assert.ok(Math.abs(ball.y-(height('head')+.135)*scale)<1e-5);
   for(const t of [.24,.29,.34,.41,.47]){
    const floor=pose(t);
    assert.ok(floor>-.025&&floor<.13,'landing at '+t+': '+floor);
   }
   resetAerial(slot);
   assert.deepEqual(snapshot(),before);
  }
 }
});

test('corner headers preserve incoming and outgoing speed through the visible forehead',async()=>{
 const {aerialPose,resetAerial}=await import('../game/aerial-pose.mjs');
 for(const scale of [1.06,1.16,1.36]){
  avatar.scale.setScalar(scale);avatar.rotation.z=0;
  root.position.set(-.32,.004,0);root.rotation.y=Math.PI/2;
  stride('Jog',3);
  const sample=(age,h=2.25)=>{
   // A cross from +Z redirected towards +X.
   const ball=new T.Vector3(Math.max(0,age)*19,h-Math.min(0,age)*6,-Math.min(0,age)*17);
   aerialPose(slot,{age,x:.5,y:.5,height:h,yaw:Math.PI/2,incomingYaw:0},scale,ball,false);
   root.updateMatrixWorld(true);
   return ball;
  };
  const into=sample(-.035),contact=sample(0);
  assert.ok(Math.abs(contact.y-(height('head')+.135)*scale)<1e-5);
  assert.ok(floorHeight(9)>.12);
  const out=sample(.035);
  assert.ok(into.z-contact.z>.45&&out.x-contact.x>.50);
  assert.deepEqual(sample(0).toArray(),contact.toArray());
  sample(0,1.5);
  assert.ok(floorHeight(9)<.07,'a dipping cross calls for a grounded nod');
  resetAerial(slot);
 }
});

import {strikePose,resetStrike} from '../game/strike-pose.mjs';

test('either boot can check a shot, drive, curl, split or lift a pass without replay drift',()=>{
 root.position.set(0,.004,0);root.rotation.y=0;
 avatar.rotation.set(0,0,0);avatar.scale.setScalar(1.16);
 stride('Idle');
 const before=snapshot(),origin=root.position.clone();
 for(const foot of ['L','R']){
  const poses=new Set();
  const support=joint(foot==='L'?'shin.R':'shin.L'),initial=support.quaternion.clone();
  for(const action of [{longRange:true},{curl:1},{kind:'pass',through:true,loft:false},{kind:'pass',through:true,loft:true},null]){
   const shot=action&&{kind:'shot',foot,age:0,x:.5,y:.5,yaw:0,...action};
   const fake=shot?null:{fakeFoot:foot,exit:-1,age:.245};
   strikePose(slot,shot,fake,1.16);
   root.updateMatrixWorld(true);
   const pose=snapshot(),position=root.position.clone();
   assert.ok(pose.every(Number.isFinite));
   assert.ok(support.quaternion.angleTo(initial)>.1,'support knee loads');
   // The swing is layered onto a neutral stance here. Only sample
   // vertices belonging to the planted boot.
   const ankle=joint(foot==='L'?'foot.R':'foot.L');
   const index=skin.skeleton.bones.indexOf(ankle);
   const {skinIndex}=skin.geometry.attributes;
   let floor=Infinity;
   for(let i=0;i<skinIndex.count;i++){
    if(skinIndex.getX(i)!==index)continue;
    skin.getVertexPosition(i,p).applyMatrix4(skin.matrixWorld);
    floor=Math.min(floor,p.y);
   }
   assert.ok(floor>-.012&&floor<.035,'planted boot at turf level '+floor);
   poses.add(JSON.stringify(pose));
   strikePose(slot,shot,fake,1.16);
   assert.deepEqual(root.position,position);
   assert.deepEqual(snapshot(),pose);
   resetStrike(slot);
   assert.deepEqual(root.position,origin);
   assert.deepEqual(snapshot(),before);
  }
  assert.equal(poses.size,5);
 }
});

test('diving header meets the cross, lands and recovers without carrying over displacement',()=>{
 root.position.set(0,.004,0);root.rotation.y=0;
 avatar.rotation.set(0,0,0);avatar.scale.setScalar(1.16);stride('Jog',4);
 const base=snapshot(),origin=root.position.clone();
 function dive(age){
  contactPose(slot,{flying:true,age,yaw:0,x:.5,y:.5,height:1.6},false,false,1.16);
  root.updateMatrixWorld(true);
 }
 dive(0);
 assert.ok(Math.abs((height('head')+.13)*1.16-1.6)<.01);
 assert.ok(floorHeight(5)>.25);
 const hit=snapshot();
 dive(.34);
 assert.ok(height('head')<.8&&floorHeight(5)<.07);
 dive(0);assert.deepEqual(snapshot(),hit);
 dive(.93);assert.deepEqual(snapshot(),base);assert.deepEqual(root.position,origin);
});

test('a body block rolls onto either flank before the recovery step',()=>{
 root.position.set(0,.004,0);root.rotation.y=0;
 avatar.rotation.set(0,0,0);avatar.scale.setScalar(1.16);stride('Jog',4);
 const lean=[];
 for(const leadLeft of [false,true]){
  contactPose(slot,{bodyBlock:true,age:.13,leadLeft},false,false,1.16);
  root.updateMatrixWorld(true);
  lean.push(joint('head').matrixWorld.elements[12]-joint('pelvis').matrixWorld.elements[12]);
  assert.ok(height('head')<1.2&&floorHeight(3)<.06);
  resetContact(slot);
 }
 assert.ok(lean[0]*lean[1]<-.05);
});

test('an imminent shot keeps the checked backswing and takes over before impact',()=>{
 stride('Jog',3);
 const cue={fakeFoot:'L',exit:1,age:.19};
 function sample(age,duel){
  strikePose(slot,{kind:'shot',foot:'L',age,x:.5,y:.5,yaw:0},duel,1.16);
  const result=snapshot();
  resetStrike(slot);
  return result;
 }
 assert.notDeepEqual(sample(-.37,cue),sample(-.37,null));
 for(const age of [-.20,-.15,0])assert.deepEqual(sample(age,cue),sample(age,null));
});

test('a passing call raises one hand, is replayable, and restores the running gait',async()=>{
 const {passCallPose,resetPassCall}=await import('../game/celebration-pose.mjs');
 for(const side of [-1,1]){
  root.position.set(0,.004,0);root.rotation.y=0;
  avatar.rotation.set(0,0,0);avatar.scale.setScalar(1.16);stride('Jog',4);
  const before=snapshot(),cue={side,weight:1,u:.5,kind:'corner'};
  const show=()=>{
   passCallPose(slot,cue,0,{worldX:1,worldZ:12},{worldX:0,worldZ:0});
   root.updateMatrixWorld(true);
  };
  show();
  const first=snapshot();
  assert.ok(height(side<0?'hand.R':'hand.L')>height('head')+.07);
  assert.ok(height(side<0?'hand.L':'hand.R')<height('head'));
  show();assert.deepEqual(snapshot(),first);
  resetPassCall(slot);assert.deepEqual(snapshot(),before);
 }
});

test('a stationary one-foot reach keeps the hips up on both sides',()=>{
 for(const leadLeft of [false,true])for(const phase of [1,4,7,9]){
  root.position.set(0,.004,0);avatar.rotation.set(0,0,0);avatar.scale.setScalar(1.16);
  stride('Jog',phase);
  const before=snapshot();
  for(const age of [0,.05,.13,.18,.26,.31]){
   contactPose(slot,{kind:'tackle',standing:true,age,leadLeft,closing:6,reach:1.5},false,false,1.16);
   root.updateMatrixWorld(true);
   assert.ok(height('pelvis')>.64,'standing hips at '+age);
   if(age===0)assert.ok(height(leadLeft?'foot.R':'foot.L')<.22);
   resetContact(slot);assert.deepEqual(snapshot(),before);
  }
 }
});
test('a driven shot takes longer to recover from and neither side leaves a residual roll',()=>{
 for(const leadLeft of [false,true]){
  root.position.set(0,.004,0);avatar.rotation.set(0,0,0);avatar.scale.setScalar(1.16);stride('Jog',4);
  const before=snapshot();
  const sample=(age,closing)=>{
   contactPose(slot,{bodyBlock:true,age,height:1.3,closing,leadLeft},false,false,1.16);
   root.updateMatrixWorld(true);
   const y=height('head');
   resetContact(slot);assert.deepEqual(snapshot(),before);
   return y;
  };
  assert.ok(sample(.45,29)+.15<sample(.45,16));
  assert.equal(sample(1.06,29),sample(1.06,16));
 }
});

test('a standing tackle plants one boot beneath the hips across running strides',()=>{
 for(const leadLeft of [false,true])for(const kind of ['tackle','missed-tackle']){
  for(const clip of ['Idle','Sprint'])for(const step of [0,4,8,12]){
   root.position.set(0,.004,0);root.rotation.y=0;
   avatar.scale.setScalar(1);avatar.rotation.z=0;
   stride(clip,step);
   const initial=snapshot();
   contactPose(slot,{kind,standing:true,age:0,closing:4,reach:1.4,sweep:.4,leadLeft},false,false,1);
   root.updateMatrixWorld(true);
   const z=name=>joint(name).matrixWorld.elements[14];
   const lead=leadLeft?'foot.L':'foot.R',support=leadLeft?'foot.R':'foot.L';
   assert.ok(Math.abs(z(support)-z('pelvis'))<.08,'support stays below hips');
   assert.ok(z(lead)-z(support)>.28,'only the lead boot reaches for the ball');
   assert.ok(height('pelvis')>.7&&height(support)<.19,'player stays upright on the ground');
   resetContact(slot);assert.deepEqual(snapshot(),initial);
  }
 }
});

test('shirt pull reaches and retracts one hand without displacing the running legs, then the victim falls',()=>{
 for(const leadLeft of [false,true]){
  root.position.set(0,.004,0);root.rotation.y=0;
  avatar.scale.setScalar(1.16);avatar.rotation.z=0;stride('Jog',4);
  const initial=snapshot(),near=leadLeft?'L':'R',far=leadLeft?'R':'L';
  const names=['pelvis','thigh.L','thigh.R','shin.L','shin.R','foot.L','foot.R','upper_arm.'+far,'forearm.'+far];
  const unaffected=()=>names.flatMap(n=>joint(n).quaternion.toArray());
  const before=unaffected();
  const sample=(age,victim=false)=>{
   const hit={kind:'tackle',foul:true,pull:true,standing:true,poke:false,leadLeft,age,yaw:0,fall:true,victimFall:.86};
   contactPose(slot,hit,false,victim,1.16,{worldX:0,worldZ:1});
   root.updateMatrixWorld(true);
   if(!victim)assert.deepEqual(unaffected(),before);
   return joint('hand.'+near).matrixWorld.elements[14]/1.16;
  };
  const grip=sample(.13),paused=snapshot();
  assert.ok(grip>.58&&height('hand.'+near)>1,'hand reaches shirt level');
  sample(.13);assert.deepEqual(snapshot(),paused);
  assert.ok(grip-sample(.31)>.14,'elbow draws the hand back');
  sample(.52);assert.deepEqual(snapshot(),initial);
  sample(.48,true);assert.ok(height('head')<.7,'only the victim goes down');
  resetContact(slot);assert.deepEqual(snapshot(),initial);
 }
});

test('a moving interception cuts the passing lane with one boot and recovers over the folded knee',()=>{
 for(const leadLeft of [true,false])for(const scale of [1.06,1.36]){
  root.position.set(0,.004,0);root.rotation.y=0;
  avatar.scale.setScalar(scale);avatar.rotation.z=0;stride('Jog',4);
  const initial=snapshot(),front=leadLeft?'L':'R',back=leadLeft?'R':'L';
  const sample=age=>{
   contactPose(slot,{kind:'tackle',age,closing:5,intercept:true,leadLeft,sweep:leadLeft?1:-1},true,false,scale);
   root.updateMatrixWorld(true);
  };
  for(const age of [0,.085,.17]){
   sample(age);
   const forward=side=>joint('foot.'+side).matrixWorld.elements[14]/scale;
   assert.ok(forward(front)-forward(back)>.47,'second leg stays clear of the pass');
   assert.ok(height('shin.'+front)+.15<height('shin.'+back));
   assert.ok(floorHeight()/scale>-.015,'sweeping boot stays clear of the turf');
  }
  sample(.35);assert.ok(height('pelvis')>.31&&height('head')>.83);
  sample(.55);assert.ok(height('pelvis')>.56);
  sample(.66);assert.deepEqual(snapshot(),initial);
 }
});

test('a long jab reaches further than a check, then folds back under the hips on a miss',()=>{
 for(const leadLeft of [true,false]){
  avatar.scale.setScalar(1);avatar.rotation.z=0;
  root.position.set(0,.004,0);root.rotation.y=0;stride('Jog',4);
  const boot=leadLeft?'foot.L':'foot.R';
  const sample=(age,kind,reach)=>{
   contactPose(slot,{kind,age,leadLeft,reach,standing:true,evade:true,closing:4},false,false,1);
   root.updateMatrixWorld(true);
   return joint(boot).matrixWorld.elements[14];
  };
  const check=sample(0,'checked-reach',.91),lunge=sample(0,'missed-tackle',1.53);
  assert.ok(lunge>check+.09);
  assert.ok(lunge-sample(.25,'missed-tackle',1.53)>.25);
  assert.ok(height('pelvis')>.70);
  resetContact(slot);
 }
});

test('a direct red for an arm strike has a distinct impact, no leg lunge and a delayed reaction',()=>{
 for(const leadLeft of [true,false]){
  root.position.set(0,.004,0);root.rotation.y=0;
  avatar.scale.setScalar(1.16);avatar.rotation.z=0;stride('Jog',4);
  const base=snapshot(),hand=leadLeft?'hand.L':'hand.R';
  const lower=()=>['thigh.L','thigh.R','shin.L','shin.R','foot.L','foot.R'].flatMap(n=>joint(n).quaternion.toArray());
  const legs=lower();
  const sample=(age,victim=false)=>{
   const hit={kind:'strike',violentConduct:true,age,yaw:0,leadLeft,foul:true,standing:true,fall:true,victimFall:.9};
   contactPose(slot,hit,false,victim,1.16,{worldX:0,worldZ:.78});
   root.updateMatrixWorld(true);
   if(!victim)assert.deepEqual(lower(),legs);
   return joint(hand).matrixWorld.elements[14]/1.16;
  };
  const start=sample(.09),impact=sample(.20),paused=snapshot();
  assert.ok(impact>.52&&height(hand)>1&&impact-start>.20,'one hand reaches chest level');
  sample(.20);assert.deepEqual(snapshot(),paused);
  assert.ok(impact-sample(.40)>.20);
  sample(.63);assert.deepEqual(snapshot(),base);
  sample(.19,true);assert.deepEqual(snapshot(),base);
  sample(.68,true);assert.ok(height('head')<.7);
  resetContact(slot);assert.deepEqual(snapshot(),base);
 }
});

test('a glancing foul checks the torso and arms but leaves the feet and root untouched',()=>{
 resetContact(slot);root.position.set(8,.004,17);root.rotation.y=1.2;avatar.scale.setScalar(1.16);avatar.rotation.z=0;
 stride('Idle');const before=snapshot(),location=root.position.toArray();
 const check={age:.13,victimCheck:.75,crossHit:.65};
 uprightFoulReaction(slot,check);const changed=snapshot();
 assert.notDeepEqual(changed,before);assert.deepEqual(root.position.toArray(),location);
 uprightFoulReaction(slot,check);assert.deepEqual(snapshot(),changed);
 uprightFoulReaction(slot,{...check,age:.48});assert.deepEqual(snapshot(),before);
 assert.deepEqual(root.position.toArray(),location);
});
