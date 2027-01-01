import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';
import {applyPenaltyPose,resetPenaltyPose} from '../game/penalty-pose.mjs';
import {celebratePose,resetCelebration} from '../game/celebration-pose.mjs';
import {goalRun} from '../game/match-3d.mjs';

// Load the production hierarchy without decoding the embedded kit image.
const bytes=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
const end=20+bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,end));
for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
bytes.fill(32,20,end).write(JSON.stringify(data),20);
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
function player(){
 const avatar=cloneSkeleton(scene),root=new T.Group(),bones=[];
 avatar.traverse(j=>{if(j.isBone)bones.push(j);});
 root.add(avatar);
 return {root,avatar,pose:()=>bones.map(j=>[...j.position.toArray(),...j.quaternion.toArray()])};
}

test('a two-hand penalty grip shares chest work and follows a moving torso',()=>{
 const paired=player(),independent=player();
 // Make each shoulder use its own transform while keeping the same joint locations.
 for(const side of ['L','R']){
  const joint=independent.avatar.getObjectByName('upper_arm'+side);
  const mount=new T.Group();
  joint.parent.add(mount);mount.add(joint);
 }
 const chest=paired.avatar.getObjectByName('chest'),update=chest.getWorldQuaternion;
 let reads=0;
 chest.getWorldQuaternion=function(q){reads++;return update.call(this,q);};
 for(const yaw of [-.88,0,1.71]){
  const cue={phase:'carry',phaseT:.65,dir:1,hold:.65,crouch:.35,grip:.91};
  const frames=[paired,independent].map(slot=>{
   slot.root.position.set(-.18,.02,.25);
   slot.root.rotation.y=yaw;slot.avatar.scale.setScalar(1.16+.03*yaw);
   const initial=slot.pose(),ball=new T.Vector3(0,.81,.5);
   assert.equal(applyPenaltyPose(slot,cue,ball,.17),true);
   const pose=slot.pose();
   assert.notDeepEqual(pose,initial);
   resetPenaltyPose(slot);
   assert.deepEqual(slot.pose(),initial);
   return {pose,ball};
  });
  assert.deepEqual(frames[0],frames[1]);
 }
 assert.equal(reads,3);
});

test('a shoulder pat and gaze use the same chest transform, then restore the rig',()=>{
 const slot=player(),initial=slot.pose();
 const partner={id:'mate',x:.90,y:0,z:0,height:179,width:1,weight:1};
 const chest=slot.avatar.getObjectByName('chest'),update=chest.updateWorldMatrix;
 let reads=0;
 chest.updateWorldMatrix=function(...args){reads++;return update.apply(this,args);};
 celebratePose(slot,2.4,true,{cheerVariant:1,join:1,gaze:partner,huddle:[partner]});
 assert.equal(slot.celebrationContacts,1);
 assert.equal(slot.celebrationGaze,true);
 assert.equal(reads,1);
 resetCelebration(slot);
 assert.deepEqual(slot.pose(),initial);
});

test('the nearest three keep their lineup order for equal distances',()=>{
 const players=[0,.1,4,3,-3,1,2,-2].map((worldX,id)=>({
  id,worldX,worldZ:0,vx:0,vy:0,speed:0,row:id===1?0:2,position:id===1?'GK':'CM',side:'away'
 }));
 const event={side:'away',playerId:0,end:{x:0,y:.5,height:1}};
 goalRun({players,ball:{}},{event,style:'knees',elapsedMs:1100});
 const selected=players.filter(p=>p.cheer).sort((a,b)=>a.cheerSlot-b.cheerSlot);
 assert.deepEqual(selected.map(p=>p.id),[0,5,6,7]);
});
