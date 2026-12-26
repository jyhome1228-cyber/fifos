import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';
import {freeKickFacing,freeKickWallPose,strikeHeading} from '../game/match-3d.mjs';

// Use the actual Player 03 rig and its stance without loading a GPU texture.
const asset=name=>readFileSync(new URL('../game/3d-test/assets/player-03'+name,import.meta.url));
const bytes=asset('.glb'),end=20+bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,end));
for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
bytes.fill(32,20,end).write(JSON.stringify(data),20);
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
const {constants,clips}=JSON.parse(asset('-gaits.json'));
for(const [name,prop,...rest] of [...constants,...clips.Idle.tracks]){
 const b=scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)),values=rest.at(-1);
 if(prop==='rotation')b.quaternion.fromArray(values).normalize();
 else b[prop==='translation'?'position':'scale'].fromArray(values);
}
function wallPlayer(scale){
 const root=new T.Group(),avatar=cloneSkeleton(scene);
 avatar.scale.setScalar(scale);root.add(avatar);
 return {root,avatar};
}
function reset(slot){
 for(const [j,q] of slot.groundPose||[])j.quaternion.copy(q);
 slot.groundPose=null;
 slot.root.position.set(0,.004,0);
}
function sample(slot,t){
 reset(slot);
 freeKickWallPose(slot,t);
 slot.root.updateMatrixWorld(true);
 const at=n=>slot.avatar.getObjectByName(n).getWorldPosition(new T.Vector3());
 const loc=n=>slot.avatar.worldToLocal(at(n));
 let skin;slot.avatar.traverse(b=>{if(b.isSkinnedMesh)skin=b});
 skin.skeleton.update();
 const pos=skin.geometry.getAttribute('position'),v=new T.Vector3();
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<pos.count;i++){
  skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld);
  lo=Math.min(lo,v.y);hi=Math.max(hi,v.y);
 }
 return {lo,hi,hands:[loc('handR'),loc('handL')]};
}

const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
test('direct kick facing survives a reverse approach, turn through ±π, and either goal',()=>{
 for(const yaw of [Math.PI/2,-Math.PI/2,Math.PI-.08,-Math.PI+.08]){
  const setup={kind:'freekick',direct:true,yaw,takerId:'k',wall:['a','b','c','d']};
  const kicker={heading:yaw+Math.PI,runSpeed:5,open:.7,action:{kind:1}};
  const defender={heading:yaw,runSpeed:4,open:.35};
  assert.equal(freeKickFacing(kicker,'k',setup),false);
  assert.equal(kicker.heading,yaw);
  assert.equal(kicker.open,0);
  assert.equal(kicker.runSpeed,0);
  assert.equal(kicker.action,null);
  assert.ok(freeKickFacing(defender,'c',setup));
  assert.ok(Math.cos(defender.heading-yaw)<-.999);
  assert.equal(defender.runSpeed,0);
  const other={heading:.6};
  assert.equal(freeKickFacing(other,'other',setup),false);
  assert.deepEqual(other,{heading:.6});
  kicker.runSpeed=2.8;kicker.heading=yaw+Math.PI;
  freeKickFacing(kicker,'k',{...setup,run:true});
  assert.equal(kicker.runSpeed,2.8);
  assert.equal(kicker.heading,yaw);
  const aim=delta(0,yaw+Math.sign(yaw)*.21);
  let previous=yaw;
  for(let n=-60;n<=30;n++){
   const shot={kind:'shot',restart:'freekick',playerId:'k',age:n/100,yaw:aim,wallYaw:yaw,wall:setup.wall};
   kicker.heading=yaw+Math.PI;
   freeKickFacing(kicker,'k',shot);
   const facing=strikeHeading(kicker.heading,shot);
   assert.ok(Math.abs(delta(previous,facing))<.011);
   if(n>=-12)assert.ok(Math.abs(delta(facing,aim))<1e-6);
   assert.ok(freeKickFacing(defender,'c',shot));
   assert.ok(Math.cos(defender.heading-yaw)<-.999);
   previous=facing;
  }
 }
});

test('the Player 03 wall braces, loads both knees, rises at ball arrival and lands on the turf',()=>{
 for(const scale of [1,1.16,1.36]){
  const slot=wallPlayer(scale);
  const standing=sample(slot,-1),load=sample(slot,-.04),peak=sample(slot,.28);
  for(const pose of [standing,load,peak]){
   assert.ok(pose.hands[0].x<0&&pose.hands[1].x>0);
   for(const hand of pose.hands)assert.ok(hand.z>.15&&Math.abs(hand.x)<.1&&hand.y>.8&&hand.y<1.05);
  }
  assert.ok(standing.hi-load.hi>.075);
  assert.ok(peak.lo>.23&&peak.lo<.27);
  if(scale===1)assert.ok(peak.hi>2&&peak.hi<2.08);
  assert.deepEqual(sample(slot,.28),peak,'paused redraw is stable');
  assert.ok(sample(slot,.16).hi<peak.hi&&sample(slot,.40).hi<peak.hi);
  for(const pose of [standing,load,sample(slot,.51),sample(slot,.56)])assert.ok(Math.abs(pose.lo)<.025);
  assert.equal(slot.groundPose,null,'release the stance for the next run');
 }
});

test('broadcast keeps both posts, keeper, wall and kicker in the shot on either flank',async()=>{
 const {matchCamera}=await import('../game/match-camera.mjs');
 for(const aspect of [352/210,873/520,16/9,1.3])for(const dir of [-1,1])for(const z of [-21,-9,0,9,21]){
  const camera=new T.PerspectiveCamera(35,aspect,.3,400);
  const update=matchCamera(camera);
  const x=dir*30,freeKick={x:x/105+.5,y:z/68+.5};
  const n=new T.Vector3(dir*52.5-x,0,-z).normalize();
  const spot=new T.Vector3(x,0,z);
  update({ball:{worldX:x,worldY:.12,worldZ:z},freeKick},'broadcast',0,true);
  for(const p of [spot.clone().addScaledVector(n,-3.2),spot.clone().addScaledVector(n,9.15),
    new T.Vector3(dir*52.5,2.44,-3.66),new T.Vector3(dir*52.5,2.44,3.66),new T.Vector3(dir*51,0,0)]){
   p.project(camera);
   assert.ok(Math.abs(p.x)<.95&&Math.abs(p.y)<.95,JSON.stringify({aspect,dir,z,p}));
  }
 }
});
