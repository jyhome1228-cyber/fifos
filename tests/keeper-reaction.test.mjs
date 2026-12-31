import {settleKeeper,carryStride} from '../game/match-3d.mjs';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {refineGaits} from '../game/gait-pose.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {attemptPose,savePose} from '../game/keeper-save.mjs';
const require=createRequire(import.meta.url);
for(const mod of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view','match-display'])require('../game/'+mod+'.js');
const [home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
const detail=FIFOSTactics.normalize();
const options={homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced'};
function strike({side='home',width=1,reflexes=75,curl=0,vz=2.4,seed='read-0'}={}){
 const teams=[home,away].map(team=>({...team,players:team.players.map(player=>
  player.position==='GK'?{...player,stats:{...player.stats,reflexes}}:player)}));
 const initial=FIFOSSpatial.run(...teams,{...options,seed,endMinute:0}).world;
 initial.restart=null;
 for(const p of initial.players)Object.assign(p,{x:30+p.index*3,y:p.side==='home'?6:62,vx:0,vy:0,think:0});
 const k=initial.players.find(p=>!p.row&&p.side!==side),s=initial.players.find(p=>p.row&&p.side===side);
 const dir=s.dir,field=x=>dir>0?x:105-x;
 Object.assign(k,{x:field(103),y:34});
 const origin={x:field(91),y:34+width},point={x:field(105),y:origin.y};
 Object.assign(s,origin);
 Object.assign(initial.ball,{...origin,z:.2,vx:29*dir,vy:0,vz,owner:null,side,flight:{
   playerId:s.id,playerName:s.name,origin,point,age:0,kind:'shot',dir,side,xg:.3,keeperId:k.id,curl}});
 const report=FIFOSSpatial.run(...teams,{...options,seed,previous:initial,endMinute:1,captureFrames:true});
 return {rating:k.reflexes,event:report.timeline[0],session:{frames:report.frames,fixture:{report}},keeper:{dir:-dir,worldX:k.x-52.5,worldZ:0}};
}

test('wide and high shots never trigger a keeper interception',()=>{
 for(const side of ['home','away'])for(const sign of [-1,1]){
  for(const opt of [{width:3.94*sign,curl:-1.38*sign},{width:sign,vz:8.1}]){
   const {event,session}=strike({side,...opt});
   assert.equal(event.type,'miss');
   assert.ok(!event.contact&&!event.attempt);
   assert.equal(FIFOSMatchDisplay.keeperContact(session,1,event.at),null);
  }
 }
});

test('the push starts after the reflex delay and tracks the swept flight across both boxes',()=>{
 for(const side of ['home','away'])for(const sign of [-1,1]){
  for(const reflexes of [55,75,95]){
   // Curl takes this shot wider at the keeper than at the goal line.
   const {event:e,session,keeper,rating}=strike({side,width:3.48*sign,curl:1.9*sign,reflexes});
   assert.equal(e.type,'goal');
   assert.equal(e.attempt.side,sign);
   assert.ok(e.attempt.width>3.87&&e.attempt.height>0);
   const start=e.at-(e.attempt.elapsed+e.attempt.lead)/5;
   assert.ok(Math.abs(5*start-(.165-(rating-75)*.0015))<1e-7);
   const sample=t=>FIFOSMatchDisplay.keeperContact(session,1,t);
   assert.equal(sample(start-.001),null);
   const launch=attemptPose(sample(start+e.attempt.lead*.04),keeper,1.15);
   assert.ok(launch.drive>.18);
   const hit=sample(e.at-e.attempt.elapsed/5);
   const reach=attemptPose(hit,keeper,1.15);
   assert.ok(reach.offsetZ*sign>.1&&reach.offsetZ*sign<e.attempt.width);
   assert.ok(!reach.point&&reach.attempt);
   assert.deepEqual(attemptPose(hit,keeper,1.15),reach);
  }
 }
});

test('low and high efforts produce different extension and landing without dragging a missed ball',()=>{
 const p={dir:1,worldZ:0},scale=1.16;
 const frame=(height,width=3.2,t=0)=>attemptPose({seconds:t-.08,event:{
   type:'goal',attempt:{width,height,elapsed:.08,lead:.39,reach:1,side:1}}},p,scale);
 const low=frame(.28),high=frame(2.25),short=frame(.28,.83);
 assert.ok(low.roll>high.roll&&high.lift>low.lift);
 assert.ok(short.offsetZ<low.offsetZ*.4);
 assert.ok(frame(.28,3.2,.4).roll>low.roll);
 assert.equal(frame(.28,3.2,1.5).weight,0);
});

test('short blocks bend into the ball and use a neutral stance before the read',()=>{
 for(const side of ['home','away'])for(const width of [-1,1]){
  let play;
  for(let i=0;i<8;i++){
   play=strike({side,width,seed:'brace-'+i});
   if(play.event.type==='save')break;
  }
  const {event,keeper}=play,hit=event.contact;
  assert.ok(hit?.brace&&hit.gather);
  const ready=savePose({event,seconds:-hit.reaction},keeper,1.2);
  assert.equal(ready.weight,0);
  const pose=savePose({event,seconds:0},keeper,1.2);
  assert.equal(pose.roll,0);
  assert.ok(pose.crouch>0&&pose.offsetZ*width>0);
  assert.ok(pose.brace*width*keeper.dir<0);
 }
});

async function keeperRig(){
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
 const game=JSON.parse(readFileSync(new URL('../game/3d-test/assets/player-03-actions.json',import.meta.url)));
 const actions=['Idle','SaveLeft','SaveRight'].map((name,i)=>{
  const clip=(i===0?gait:game).clips[name];
  const tracks=clip.tracks.map(([bone,type,times,values])=>{
   const Track=type==='rotation'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
   return new Track(joint(bone).name+'.'+prop(type),times,values);
  });
  const a=mixer.clipAction(new T.AnimationClip(name,clip.duration,tracks));
  a.play();a.paused=true;return a;
 });
 slot.chest=joint('chest');
 return {slot,avatar,root,joint,actions,mixer,skin};
}

test('the elbow supports a landing, the palm pushes off and the mirrored dive releases both joints on a seek',async()=>{
 const {applyTechnique,resetTechnique}=await import('../game/keeper-technique.mjs');
 const {braceLanding,resetCatch}=await import('../game/keeper-save.mjs');
 const {slot,avatar,root,joint,actions,mixer,skin}=await keeperRig();
 const {position}=skin.geometry.attributes;
 const hand=new T.Vector3(),v=new T.Vector3();
 for(const scale of [1.06,1.36])for(const side of [-1,1])for(const goal of [false,true])for(const pk of [false,true]){
  avatar.scale.setScalar(scale);
  const k={dir:pk?-1:1,worldX:0,worldZ:0};
  const event={type:goal?'goal':'save',restart:pk?'penalty':null,pkSide:side,end:{x:.503,y:.5+side*.043,height:7.6},
   attempt:goal?{side,width:2.93,height:.64,lead:.33,elapsed:0,reach:1,rise:1.15}:null,
   contact:{x:.5,y:.5,height:.64,parry:true,rise:1.15,reaction:.39}};
  let prev;
  for(const seconds of [0,.45,.60,.96,1.79,.60]){
   const save={event,seconds},pose=(goal?attemptPose:savePose)(save,k,scale);
   actions.forEach((a,i)=>{
    a.setEffectiveWeight(i===0?1-pose.weight:i===pose.kind-1?pose.weight:0);
    a.time=i===0?0:pose.time;
   });
   mixer.update(0);
   root.position.set(pose.offsetX,.004+pose.lift,pose.offsetZ);
   root.rotation.y=pose.yaw;avatar.rotation.z=pose.roll;
   applyTechnique(slot,pose,save);
   settleKeeper(slot,pose,scale);
   const wrist=joint(pose.kind===2?'handR':'handL');
   const state=()=>[wrist,wrist.parent,wrist.parent.parent].flatMap(j=>j.quaternion.toArray());
   const initial=state();
   braceLanding(slot,{...pose,attempt:false,parry:false},scale);
   assert.deepEqual(state(),initial);
   braceLanding(slot,pose,scale);
   if(!seconds||seconds===1.79)assert.deepEqual(state(),initial);
   else{
    root.updateMatrixWorld(true);
    const m=wrist.matrixWorld.elements;
    // Ellipsoid used for the glove in the production renderer.
    wrist.localToWorld(hand.set(0,.074,0));
    const ground=hand.y-Math.hypot(.085*m[1],.13*m[5],.068*m[9]);
    assert.ok(ground>-.004&&ground<.048,'palm clearance '+[scale,side,goal,pk,seconds,ground]);
    assert.ok(wrist.parent.getWorldPosition(v).y>.07*scale);
    if(seconds===.60){
     if(prev)assert.ok(prev.distanceTo(hand)<1e-7);
     else prev=hand.clone();
     let low=Infinity;
     for(let i=0;i<position.count;i++)low=Math.min(low,skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld).y);
     assert.ok(low>-.018&&low<.03,'landing clearance '+[scale,side,goal,pk,low]);
    }
   }
   resetCatch(slot);assert.deepEqual(state(),initial);
   resetTechnique(slot);
  }
 }
});

test('both low catches stay grounded through recovery on the skinned match mesh',async()=>{
 const {slot,avatar,root,joint,actions,mixer,skin}=await keeperRig();
 const {supportCatch,resetCatch,reboundStance,applyReboundStance,blockFloor}=await import('../game/keeper-save.mjs');
 const palms=['hand.R','hand.L'].map(joint),rest=palms.map(p=>p.quaternion.clone());
 supportCatch(slot,new T.Vector3(0,1.23,.44),.14,null);
 palms.forEach((p,i)=>assert.ok(p.quaternion.angleTo(rest[i])>.05));
 resetCatch(slot);
 palms.forEach((p,i)=>assert.deepEqual(p.quaternion.toArray(),rest[i].toArray()));
 supportCatch(slot,new T.Vector3(0,.14,.5),.14,null);
 assert.ok(!slot.heldPalms);
 // A retreating keeper keeps an open pair of hands below the knees.
 // Reloading the sample must not stack the squat or change the ball.
 actions[0].setEffectiveWeight(1);actions[1].setEffectiveWeight(0);actions[2].setEffectiveWeight(0);
 mixer.update(0);
 for(const scale of [1.06,1.16,1.36])for(const side of [-1,1]){
  avatar.scale.setScalar(scale);
  const k={dir:side,worldX:0,worldZ:0,speed:1.4};
  const b={worldX:.74*side,worldY:.12,worldZ:.16*side};
  const at=(age,ball=b,pose=null)=>reboundStance(-side*Math.PI/2,{age,plant:.28},k,ball,pose,scale);
  assert.equal(at(.08).hands,0);
  assert.equal(at(.44,{...b,worldX:4*side}).load,0);
  assert.equal(at(.44,b,{roll:1.2,weight:.6,yaw:1}).hands,0);
  const stance=at(.44);
  assert.ok(stance.load>.98);
  root.rotation.y=stance.yaw;root.position.y=.004;
  const joints=skin.skeleton.bones;
  const state=()=>[root.position.y,...joints.flatMap(j=>j.quaternion.toArray())];
  const initial=state(),height=slot.chest.getWorldPosition(new T.Vector3()).y;
  applyReboundStance(slot,stance,scale,.11);
  const active=state();
  assert.ok(slot.chest.getWorldPosition(new T.Vector3()).y<height-.19*scale);
  assert.ok(Math.abs(blockFloor(joint('foot.R'),joint('foot.L'))-.004*scale)<1e-6);
  const hands=palms.map(hand=>hand.getWorldPosition(new T.Vector3()));
  assert.ok(hands.every(v=>v.y<.68*scale)&&hands[0].distanceTo(hands[1])>.35);
  resetCatch(slot);assert.deepEqual(state(),initial);
  applyReboundStance(slot,stance,scale,.11);assert.deepEqual(state(),active);
  resetCatch(slot);
 }
 root.rotation.y=0;
 for(const scale of [1.06,1.16,1.36])for(const side of [-1,1])for(const t of [.45,.65,.72,.85,.95,1.1,1.2]){
  avatar.scale.setScalar(scale);
  const p=savePose({event:{end:{x:.5,y:.5+side*.044},contact:{x:.5,y:.5,height:.315,parry:false,reaction:.39}},seconds:t},{dir:1,worldX:0,worldZ:0},scale)
  for(let i=0;i<3;i++){
   actions[i].setEffectiveWeight(i===0?1-p.weight:i===p.kind-1?p.weight:0);
   actions[i].time=i===0?0:p.time;
  }
  mixer.update(0);
  root.position.set(p.offsetX,.004+p.lift,p.offsetZ);
  avatar.rotation.z=p.roll;
  settleKeeper(slot,p,scale);
  root.updateMatrixWorld(true);
  const v=new T.Vector3();
  let low=Infinity;
  for(let i=0;i<skin.geometry.attributes.position.count;i++)low=Math.min(low,skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld).y);
  assert.ok(low>-.014&&low<.029,'keeper clearance '+JSON.stringify({scale,side,t,low}));
 }
});

test('a late effort continues after the ball has gone by, never gets a glove target and settles before running',()=>{
 for(const dir of [-1,1])for(const side of [-1,1]){
  const e={type:'goal',end:{y:.5},attempt:{width:2.15,height:.35,lead:.056,elapsed:.085,reach:.24,side,rise:1.28}};
  const pose=t=>attemptPose({event:e,seconds:0},{dir,worldZ:0},1.15,t);
  const hit=pose(0),land=pose(.43),rise=pose(1.08),rest=pose(1.84);
  assert.ok(Math.abs(hit.offsetZ)<Math.abs(land.offsetZ));
  assert.ok(land.offsetZ*side>0&&Math.abs(land.roll)>1.25&&!land.point);
  assert.ok(rise.push>0&&rise.weight>0);
  assert.equal(rest.weight,0);assert.equal(Math.abs(rest.offsetZ),0);
 }
});
test('ten shot techniques are distinct on both sides and restore the rig on a seek',async()=>{
 const {techniqueFor,applyTechnique,resetTechnique}=await import('../game/keeper-technique.mjs');
 const avatar=new T.Group(),slot={avatar};
 for(const name of ['spine','chest','head',...['L','R'].flatMap(s=>['thigh','shin','foot','upper_arm','forearm'].map(k=>k+s))]){
  const b=new T.Bone();b.name=name;avatar.add(b);
 }
 const snapshot=()=>avatar.children.flatMap(b=>b.quaternion.toArray());
 const rest=snapshot();
 const variations=[{rush:true,gather:true,parry:true},{rush:true,gather:true},{height:.3,gather:true},
  {gather:true,parry:true},{gather:true},{height:.42},{height:.47,wide:true},
  {height:2.1},{height:2.15,parry:true},{height:1.1}];
 for(const sign of [-1,1]){
  const keys=new Set(),poses=new Set();
  for(const c of variations){
   const save={event:{type:'save',end:{x:.5,y:.5+sign*(c.wide?.04:.016)},contact:{x:.5,y:.5,height:1,...c}}};
   keys.add(techniqueFor(save));
   const samples=[];
   for(const seconds of [-.17,.025,.32,.7]){
    const pose=savePose({...save,seconds},{dir:1,worldX:0,worldZ:0},1.17);
    applyTechnique(slot,pose,save);
    const q=snapshot();
    assert.ok(q.every(Number.isFinite));
    applyTechnique(slot,pose,save);assert.deepEqual(snapshot(),q);
    resetTechnique(slot);assert.deepEqual(snapshot(),rest);
    samples.push(q);
   }
   poses.add(JSON.stringify(samples));
  }
  assert.equal(keys.size,10);assert.equal(poses.size,10);
 }
});

test('a high failed dive follows through in the air, with a mirrored look back and no ball target',()=>{
 for(const dir of [-1,1])for(const side of [-1,1]){
  const at=(t,height)=>attemptPose({event:{type:'goal',end:{y:.5},attempt:{
   width:2.9,height,lead:.37,elapsed:.09,reach:1,side,rise:1.20
  }},seconds:t-.09},{dir,worldZ:0},1.1);
  const high=at(.15,2.3),low=at(.15,.27),landing=at(.49,2.3);
  assert.ok(high.lift>low.lift&&landing.offsetZ*side>high.offsetZ*side);
  assert.ok((landing.yaw-dir*Math.PI/2)*side*dir<0);
  assert.equal(high.point,undefined);assert.equal(landing.point,undefined);
  assert.equal(at(1.76,2.3).weight,0);
 }
});

test('a parry keeps the next read across minutes without anticipating the return shot',()=>{
 const first={keeperId:'k',minute:39,type:'save',at:.84,end:{x:.02,y:.53},
  contact:{parry:true,gather:false,reaction:.25,rise:1.02}};
 const second={...first,minute:40,at:.33,contact:{...first.contact,reaction:.18}};
 const session={fixture:{report:{timeline:[first,second]}}};
 const sample=t=>FIFOSMatchDisplay.keeperContact(session,40,39.33+t/5);
 assert.equal(sample(-.21),null);
 const before=sample(-.08);
 assert.equal(before.event,second);assert.equal(before.repeat,true);
 assert.equal(before.windup,.18);assert.equal(sample(.01).event,second);
 assert.equal(first.contact.recoverBy,undefined);
});

test('a return save keeps the same shoulder and knee rig on either side of contact, including seeks',async()=>{
 const {techniqueFor}=await import('../game/keeper-technique.mjs');
 const e={keeperId:'k',type:'save',minute:38,at:.98,end:{x:.02,y:.53},
  contact:{parry:true,reaction:.25,rise:1.02,x:.021,y:.50,height:.48}};
 const second={...e,minute:39,at:.17,contact:{...e.contact,reaction:.53}};
 const session={fixture:{report:{timeline:[e,second]}}};
 const sample=t=>FIFOSMatchDisplay.keeperContact(session,39,38.17+t/5);
 for(const t of [.61,-.002,0,.002,-.15]){
  const read=sample(t);
  assert.equal(read.event,second);
  assert.equal(techniqueFor(read),'secondReach');
  assert.ok(Math.abs(read.windup-.95*.45)<1e-8);
 }
 assert.equal(second.repeat,undefined);
 e.keeperId='opposite';
 assert.equal(techniqueFor(sample(.002)),'lowFlight');
 e.keeperId='k';e.at=.35;
 assert.equal(techniqueFor(sample(.002)),'lowFlight');
});

test('a shorter second-shot window smoothly retimes the landing without moving the glove at impact',()=>{
 for(const dir of [-1,1])for(const side of [-1,1]){
  const event={end:{x:.5+.005*dir,y:.5+.04*side},
   contact:{x:.5,y:.5,height:.52,parry:true,rise:.87,reaction:.26}};
  const pose=(seconds,recoverBy)=>savePose({event,seconds,recoverBy},{worldX:0,worldZ:0,dir},1.15);
  const at=pose(.4,.65),near=pose(.4,.649);
  assert.ok(Math.abs(at.seconds-near.seconds)<.003);
  for(const limit of [.65,.84,1.12,1.4]){
   assert.deepEqual(pose(0,limit),pose(0,1.4));
   let prev=pose(0,limit);
   for(let i=1;i<limit*60;i++){
    const p=pose(i/60,limit);
    assert.ok(p.seconds>prev.seconds&&p.seconds-prev.seconds<.054);
    assert.ok(Math.abs(p.roll-prev.roll)<.16);
    prev=p;
   }
   const rest=pose(limit,limit);
   assert.equal(rest.weight,0);assert.equal(Math.abs(rest.offsetZ),0);
  }
 }
});

test('penalty misses keep the committed side, land and recover without pulling the ball',()=>{
 for(const dir of [-1,1])for(const pkSide of [-1,1]){
  const pose=(height,seconds,y=.5+pkSide*.04)=>attemptPose({
   event:{restart:'penalty',pkSide,end:{y,height:height*4}},seconds
  },{dir,worldZ:0},1);
  const low=pose(.25,.05),high=pose(2,.05),wrong=pose(2,.05,.5-pkSide*.04);
  assert.ok(high.lift>low.lift&&wrong.lift<high.lift);
  for(const dive of [low,high,wrong]){
   assert.equal(Math.sign(dive.offsetZ),pkSide);
   assert.equal(dive.point,undefined);
  }
  assert.ok(pose(2,.75).push>0);
  assert.equal(pose(2,1.5).weight,0);
 }
});

test('compact dribbling opens into a longer stride between touches only at speed',()=>{
 const duel={knockDuration:.82,knockAge:.35};
 assert.ok(carryStride(6.5,null)<0&&carryStride(6.5,duel)>0);
 assert.equal(carryStride(6.5,{...duel,knockAge:.82}),carryStride(6.5,null));
 assert.equal(carryStride(2,duel),0);
 assert.equal(carryStride(6.5,duel,1),0);
 assert.equal(carryStride(6.5,{...duel,kind:'shield'}),0);
});

test('a forward catch hands the ball back to the standing carry after recovery',()=>{
 const event={end:{x:.08,y:.5},contact:{x:.072,y:.5,height:.14,reaction:.19,smother:1.34}};
 const pose=seconds=>savePose({event,seconds},{dir:1},1);
 assert.equal(pose(0).smother,true);
 for(const seconds of [-.2,0,.4,1.3])assert.equal(Math.hypot(pose(seconds).offsetX,pose(seconds).offsetZ),0);
 assert.equal(pose(.5).weight,1);
 assert.ok(pose(1.3).weight<.15);
 assert.equal(pose(1.34),null);
});

test('a keeper who guessed wrong checks back on landing without turning a miss into a catch',()=>{
 for(const dir of [-1,1]){
  const pkSide=-dir;
  const pose=(lane,t)=>attemptPose({event:{restart:'penalty',pkSide,end:{y:.5+lane*.036,height:7.6},attempt:{rise:1.38}},seconds:t},{dir,worldZ:0},1);
  const wrong=pose(dir,.38),right=pose(pkSide,.38);
  assert.ok(wrong.wrong&&!right.wrong);
  assert.ok(wrong.lift<right.lift);
  assert.ok(Math.abs(wrong.yaw-dir*Math.PI/2)>Math.abs(right.yaw-dir*Math.PI/2));
  assert.equal(wrong.point,undefined);
  assert.ok(pose(dir,1.43).weight>0); // still pushing up after the dive
  assert.equal(pose(dir,1.38+.53).weight,0);
 }
});

test('a contacted high catch turns upfield only after bracing the landing',()=>{
 const c={claim:true,height:2.4,x:.08,y:.48,yaw:0,hang:.31,impact:{strength:1,nx:1,ny:0}};
 const event={contact:c,end:{x:c.x,y:c.y}};
 const pose=seconds=>savePose({event,seconds},{dir:1,worldX:-44.1,worldZ:-1.36},1);
 assert.equal(pose(.45).yaw,0);
 assert.ok(pose(.68).yaw>0);
 assert.ok(pose(.39).bend>pose(.74).bend);
 assert.equal(pose(0).point.y,2.4);
});
