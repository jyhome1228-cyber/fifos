import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';
import {mixGait} from '../game/match-3d.mjs';
import {celebratePose,resetCelebration,contactLaneWeight} from '../game/celebration-pose.mjs';

// Exercise the real hierarchy and idle clip without decoding the kit.
const asset=name=>readFileSync(new URL('../game/3d-test/assets/player-03'+name,import.meta.url));
const glb=asset('.glb'),end=20+glb.readUInt32LE(12);
const data=JSON.parse(glb.toString('utf8',20,end));
for(const m of data.meshes)for(const p of m.primitives)delete p.material;
glb.fill(32,20,end).write(JSON.stringify(data),20);
const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
const idle=JSON.parse(asset('-gaits.json')).clips.Idle;
const clip=new T.AnimationClip('Idle',idle.duration,idle.tracks.map(([bone,property,times,values])=>{
 const path=T.PropertyBinding.sanitizeNodeName(bone);
 return property==='rotation'?new T.QuaternionKeyframeTrack(path+'.quaternion',times,values):
  new T.VectorKeyframeTrack(path+'.position',times,values);
})).optimize();
function create(){
 const avatar=cloneSkeleton(scene),root=new T.Group(),bones=[];
 root.add(avatar);
 avatar.traverse(b=>{if(b.isBone)bones.push(b)});
 const mixer=new T.AnimationMixer(avatar),action=mixer.clipAction(clip);
 action.play();action.paused=true;
 return {root,avatar,mixer,action,weights:new Float32Array([1,0,0,0]),
  state:()=>[root.position.toArray(),...bones.map(b=>[...b.position.toArray(),...b.quaternion.toArray()])]};
}

test('holding a scoring sample reuses idle without freezing arms, gaze or changing the next stride',()=>{
 const direct=create(),cached=create();
 let calls=0,prior;
 const update=cached.mixer.update.bind(cached.mixer);
 cached.mixer.update=dt=>{calls++;return update(dt)};
 for(let i=0;i<64;i++){
  const clock=i<40?.32:.41;
  const partner={x:.79,z:.24,id:'mate',height:178,weight:.85};
  const cue={celebrationStyle:'wings',huddle:[partner],gaze:partner,join:i>35?1:.35};
  for(const s of [direct,cached]){
   resetCelebration(s);
   s.action.time=(clock*5)%clip.duration;
   if(s===direct)s.mixer.update(0);
   else mixGait(s,clock,null,i===0);
   celebratePose(s,(i+1)*.05,true,cue,1);
  }
  const pose=cached.state();
  assert.deepEqual(pose,direct.state());
  if(i===10)assert.notDeepEqual(pose,prior);
  prior=pose;
 }
 assert.equal(calls,2);
 resetCelebration(cached);resetCelebration(direct);
 assert.deepEqual(cached.state(),direct.state());
 // An active skill, a return from a skill, a new player, and movement
 // at the same timestamp must all reevaluate their pose.
 mixGait(cached,.41,{kind:1},false);
 mixGait(cached,.41,null,false);
 mixGait(cached,.41,null,true);
 cached.weights.set([.99,.01,0,0]);
 mixGait(cached,.41,null,false);
 mixGait(cached,.41,null,false);
 assert.equal(calls,7);
});

test('shoulder approach excludes distant obstacles while retaining the edge of a shirt',()=>{
 const partner={id:'mate',x:.85,z:0};
 const lane=(...obstacles)=>contactLaneWeight(0,0,.85,0,obstacles,partner);
 const far={x:1.4,z:.1,width:1.2},edge={x:.4,z:.33,width:1};
 assert.equal(lane(partner,far),1);
 assert.equal(lane(far,edge),lane(edge));
 assert.ok(lane(edge)>0&&lane(edge)<1);
 assert.equal(lane(partner,far,{x:.2,z:.16}),0);
});
