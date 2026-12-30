import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {isLeftCross,mirrorKickClip,strikeHeading,crossContact} from '../game/match-3d.mjs';

const bytes=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
const end=20+bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,end));
// Keep the actual skeleton, skipping texture decoding under Node.
for(const mesh of data.meshes)for(const part of mesh.primitives)delete part.material;
bytes.fill(32,20,end).write(JSON.stringify(data),20);
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
const {clips:{Kick_R:source}}=JSON.parse(readFileSync(new URL('../game/3d-test/assets/player-03-actions.json',import.meta.url)));
const tracks=source.tracks.map(([name,prop,t,v])=>{
 const node=T.PropertyBinding.sanitizeNodeName(name);
 return prop==='rotation'?new T.QuaternionKeyframeTrack(node+'.quaternion',t,v):
  new T.VectorKeyframeTrack(node+(prop==='translation'?'.position':'.scale'),t,v);
});
const right=new T.AnimationClip('Kick_R',source.duration,tracks).optimize();
const left=mirrorKickClip(right);
const mixer=new T.AnimationMixer(scene);
const r=mixer.clipAction(right),l=mixer.clipAction(left);
r.play();l.play();r.paused=l.paused=true;
const sample=(action,t)=>{
 r.enabled=action===r;l.enabled=action===l;
 action.time=t;action.setEffectiveWeight(1);mixer.update(0);
 scene.updateMatrixWorld(true);
 const foot=scene.getObjectByName(action===r?'footR':'footL');
 return new T.Vector3(0,.19,.035).applyMatrix4(foot.matrixWorld);
};

const cross={kind:'pass',cross:true,foot:'L',x:.7,y:.25,yaw:1.24,age:0};
test('only an open-play left-foot delivery selects the mirrored action',()=>{
 assert.ok(isLeftCross(cross));
 for(const change of [{foot:'R'},{foot:undefined},{cross:false},{kind:'shot'},{restart:'corner'},{header:true}]){
  assert.ok(!isLeftCross({...cross,...change}));
 }
});
test('both boots, support knee and opposite arm mirror through the full Player 03 cross',()=>{
 assert.equal(left.duration,right.duration);
 const joints=['foot','shin','thigh','upper_arm','forearm','hand'];
 const points=side=>joints.map(n=>scene.getObjectByName(n+side).getWorldPosition(new T.Vector3()));
 for(let i=0;i<=26;i++){
  const t=i/30;
  const boot=sample(r,t),strike=points('R'),plant=points('L');
  const other=sample(l,t);
  assert.ok(boot.setX(-boot.x).distanceTo(other)<1e-5);
  for(const [a,b] of [[strike,points('L')],[plant,points('R')]]){
   for(let j=0;j<a.length;j++)assert.ok(a[j].setX(-a[j].x).distanceTo(b[j])<1e-5);
  }
  scene.traverse(o=>assert.ok(o.scale.x>0&&o.scale.y>0&&o.scale.z>0));
 }
 assert.ok(sample(l,.30).z<0);
 const impact=sample(l,.45);
 assert.ok(Math.abs(impact.x-.122)<.003&&Math.abs(impact.z-.526)<.003);
 assert.ok(sample(l,.55).z>impact.z);
 assert.ok(sample(r,.45).x<0);
});
test('either flank keeps the recorded exit direction and releases the contact correction',()=>{
 for(const yaw of [-3.05,-.05,.08,2.98])for(const [scale,radius] of [[1.06,.12],[1.16,.14],[1.36,.18]]){
  const release=Object.freeze({...cross,yaw});
  assert.ok(Math.abs(Math.sin(strikeHeading(.81,release)-yaw))<1e-6);
  const sx=Math.sin(yaw),sz=Math.cos(yaw),reach=.571*scale+radius;
  for(const [clip,sign] of [[l,1],[r,-1]]){
   const instep=sample(clip,.45).multiplyScalar(scale).applyAxisAngle(new T.Vector3(0,1,0),yaw);
   const point=new T.Vector3((release.x-.5)*105,radius,(release.y-.5)*68);
   instep.x+=point.x-reach*sx-sign*.12*scale*sz+.12;
   instep.z+=point.z-reach*sz+sign*.12*scale*sx-.09;
   const display=point.clone();
   crossContact(display,instep,release,scale,radius);
   const gap=radius+.045*scale;
   assert.ok(Math.abs(display.x-instep.x-sx*gap)<1e-6);
   assert.ok(Math.abs(display.z-instep.z-sz*gap)<1e-6);
   const moved=point.clone();
   crossContact(moved,instep,{...release,age:.16},scale,radius);
   assert.deepEqual(moved,point);
  }
 }
});
