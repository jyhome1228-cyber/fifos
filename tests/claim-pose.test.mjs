import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';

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
import {claimGloves,savePose} from '../game/keeper-save.mjs';
import {aerialPose,resetAerial} from '../game/aerial-pose.mjs';

function rig(scale){
 const root=new T.Group(),avatar=cloneSkeleton(scene);
 avatar.scale.setScalar(scale);root.add(avatar);
 const gloves=['handR','handL'].map(name=>{
  const centre=new T.Object3D();centre.position.y=.074;
  avatar.getObjectByName(name).add(centre);
  return centre;
 });
 return {root,avatar,gloves};
}
function scenario(height,punch=false,gap=.42,yaw=-1.28){
 const contact={height,punch,yaw,claim:true,x:.92,y:.472,hold:punch?0:1.44};
 const end={x:contact.x+gap*Math.sin(yaw)/105,y:contact.y+gap*Math.cos(yaw)/68};
 return {keeperId:'keeper',contact,end};
}
function sample(slot,event,t,ball){
 const {root,avatar,gloves}=slot,c=event.contact,scale=avatar.scale.x;
 for(const [bone,base] of slot.groundPose||[])bone.quaternion.copy(base);
 slot.groundPose=null;
 const keeper={dir:c.x>.5?-1:1,worldX:(c.x-.5)*105,worldZ:(c.y-.5)*68};
 const pose=savePose({event,seconds:t},keeper,scale);
 root.position.set(keeper.worldX+(pose?.offsetX||0),.004+(pose?.lift||0),keeper.worldZ+(pose?.offsetZ||0));
 root.rotation.y=pose?.yaw??keeper.dir*Math.PI/2;
 ball??=new T.Vector3((event.end.x-.5)*105,c.height,(event.end.y-.5)*68);
 const grabbed=pose&&claimGloves(slot,pose,ball,.14,t>=0&&!c.punch);
 slot.root.updateMatrixWorld(true);
 const hands=gloves.map(g=>g.getWorldPosition(new T.Vector3()));
 const centre=hands[0].clone().lerp(hands[1],.5);
 const errors=hands.map(v=>v.distanceTo(ball));
 const at=n=>avatar.getObjectByName(n).getWorldPosition(new T.Vector3());
 const feet=[at('footR').y,at('footL').y],knees=[at('shinR').y,at('shinL').y];
 let skin;avatar.traverse(b=>{if(b.isSkinnedMesh)skin=b});
 skin.skeleton.update();
 const pos=skin.geometry.getAttribute('position'),v=new T.Vector3();
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<pos.count;i++){
  skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld);
  lo=Math.min(lo,v.y);hi=Math.max(hi,v.y);
 }
 return {ball,grabbed,errors,hands,feet,knees,lo,hi,gap:centre.distanceTo(ball),head:at('head').y};
}

test('two gloves meet the measured corner at three camera scales and keep the catch to the chest',()=>{
 for(const scale of [1,1.16,1.36]){
  const slot=rig(scale);
  for(const yaw of [-Math.PI+.12,1.1]){
   const event=scenario(2.45,false,.58,yaw);
   const before=new T.Vector3(45,3.4,-1.83),incoming=before.clone();
   assert.equal(sample(slot,event,-.08,incoming).grabbed,false);
   assert.deepEqual(incoming,before);
   const hit=sample(slot,event,0);
   assert.ok(hit.grabbed&&hit.gap<.001);
   assert.ok(Math.abs(hit.ball.y-event.contact.height)<1e-6);
   assert.ok(hit.errors.every(d=>Math.abs(d-(.14+.035*scale))<.001));
   assert.deepEqual(sample(slot,event,0),hit,'pause redraw returns the identical rig');
   const chest=sample(slot,event,.54);
   assert.ok(chest.grabbed&&chest.gap<.001);
   assert.ok(chest.ball.y<chest.head&&chest.ball.y>1.2*scale);
   assert.ok(!sample(slot,event,1.3).grabbed);
   assert.equal(slot.groundPose,null);
  }
 }
});

test('keeper loads, drives one knee, lands with bent legs and stays grounded for a low delivery',()=>{
 const slot=rig(1.16),event=scenario(2.55);
 const idle=sample(slot,event,-.6),load=sample(slot,event,-.35),peak=sample(slot,event,0);
 const landed=sample(slot,event,.36),recovered=sample(slot,event,.65);
 for(const frame of [idle,load,landed,recovered])assert.ok(Math.abs(frame.lo)<.025);
 assert.ok(load.head<idle.head-.08&&landed.head<idle.head-.07);
 assert.ok(peak.lo>.28&&peak.lo<.65);
 assert.ok(peak.knees[1]-peak.knees[0]>.08);
 assert.ok(sample(slot,event,-.18).lo<peak.lo&&sample(slot,event,.18).lo<peak.lo);
 const low=sample(slot,scenario(1.41),0);
 assert.ok(low.lo<.025&&low.gap<.001);
});

test('a two-fist punch strikes from behind and follows through without pulling the live ball back',()=>{
 const slot=rig(1.16),event=scenario(2.55,true,.73);
 const contact=sample(slot,event,0);
 assert.equal(contact.grabbed,false);
 const direction=new T.Vector3(Math.sin(event.contact.yaw),0,Math.cos(event.contact.yaw));
 for(const glove of contact.hands){
  const behind=contact.ball.clone().sub(glove).dot(direction);
  assert.ok(behind>.1&&behind<.16);
  assert.ok(Math.abs(contact.ball.y-glove.y)<.005&&glove.distanceTo(contact.ball)<.19);
 }
 const loose=new T.Vector3(43.6,2.71,-1.83),ball=loose.clone();
 const swing=sample(slot,event,.05,ball);
 assert.equal(swing.grabbed,false);
 assert.ok(swing.hands[0].y>contact.hands[0].y+.04);
 assert.ok(swing.hands[0].clone().sub(contact.hands[0]).dot(direction)>.045);
 assert.deepEqual(ball,loose);
 const idle=sample(slot,event,.71,ball);
 assert.ok(idle.hands.every(g=>g.y<1.1));
 assert.deepEqual(ball,loose);
});

test('a shoulder collision deflects both bodies, not the live ball, and each camera retains the landing clock',()=>{
 const hang=.33,yaw=-1.28;
 for(const scale of [1,1.16,1.36]){
  const keeper=rig(scale),runner=rig(scale);
  const event=scenario(2.51,true,.42,yaw),c=event.contact;
  const impact={nx:Math.cos(yaw),ny:-Math.sin(yaw),strength:.85};
  const lateral=slot=>{
   const p=slot.avatar.getObjectByName('head').getWorldPosition(new T.Vector3());
   return p.x*impact.nx+p.z*impact.ny;
  };
  c.hang=hang;
  sample(keeper,event,.15);
  const square=lateral(keeper);
  c.impact=impact;
  const hit=sample(keeper,event,0);
  const recoil=sample(keeper,event,.15);
  assert.ok(lateral(keeper)<square-.04);
  const before=sample(keeper,event,hang-.045),plant=sample(keeper,event,hang);
  const absorb=sample(keeper,event,hang+.08),rest=sample(keeper,event,.7);
  assert.ok(hit.lo>recoil.lo&&recoil.lo>before.lo&&before.lo>.04);
  assert.ok(Math.abs(plant.lo)<.02&&Math.abs(absorb.lo)<.02&&absorb.head<rest.head-.09);
  assert.ok(Math.abs(plant.feet[0]-plant.feet[1])>.02);
  assert.deepEqual(sample(keeper,event,.15),recoil,'skipped frames and scrubbing must not accumulate a jolt');
  const ball=new T.Vector3(34.6,2.71,-1.83),loose=ball.clone();
  runner.root.rotation.y=yaw;
  const release={age:.15,height:c.height,hang};
  aerialPose(runner,release,scale,ball,true);
  const upright=lateral(runner);
  aerialPose(runner,{...release,impact},scale,ball,true);
  assert.ok(lateral(runner)>upright+.04);
  assert.deepEqual(ball,loose);
  resetAerial(runner);
  assert.equal(runner.root.position.y,0);
 }
});
