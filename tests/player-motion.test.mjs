import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {refineGaits} from '../game/gait-pose.mjs';
import {celebratePose,resetCelebration} from '../game/celebration-pose.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file=p=>readFileSync(new URL('../game/3d-test/assets/player-03'+p,import.meta.url));
const source=JSON.parse(file('-gaits.json')),stored=JSON.stringify(source),result=refineGaits(source);
assert.equal(JSON.stringify(source),stored);
assert.deepEqual(result.clips.Idle,source.clips.Idle);
for(const [key,clip] of Object.entries(result.clips)){
 let max=0,length=0;
 for(const [bone,prop,times,data] of clip.tracks){
  if(prop!=='rotation')continue;
  const rot=i=>new T.Quaternion().fromArray(data,4*i);
  for(let i=0;i<times.length;i++){
   length++;
   assert.ok(Math.abs(rot(i).length()-1)<.0001);
   if(i>0)max=Math.max(max,rot(i).normalize().angleTo(rot(i-1).normalize())*180/Math.PI);
  }
  assert.ok(rot(0).normalize().angleTo(rot(times.length-1).normalize())<.02);
 }
 assert.ok(max<46,'continuous rotation for '+key);
 console.log(key,length,'largest adjacent angle',max.toFixed(1));
}
const bytes=file('.glb'),spec=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
const bones=spec.nodes.map(n=>{const q=new T.Bone();q.name=T.PropertyBinding.sanitizeNodeName(n.name);if(n.rotation)q.quaternion.fromArray(n.rotation).normalize();if(n.translation)q.position.fromArray(n.translation);return q;});
spec.nodes.forEach((n,i)=>n.children?.forEach(j=>bones[i].add(bones[j])));
const slot={avatar:bones.at(-1),root:new T.Group()};slot.root.add(slot.avatar);
const backup=bones.map(b=>b.quaternion.clone());
for(const primary of [true,false])for(let i=0;i<3;i++){
 let max=0,spike=0;
 slot.cheerVariant=i;
 const last=bones.map(b=>b.quaternion.clone());
 for(let k=0;k<=180;k++){
  celebratePose(slot,k/60,primary);
  bones.forEach((b,j)=>{const q=b.quaternion.clone().normalize();assert.ok(!Number.isNaN(q.x));const diff=last[j].angleTo(q)*180/Math.PI;if(diff>max){max=diff;spike=[b.name,k/60]}last[j].copy(q);});
 }
 assert.ok(max<32,'no sudden jump in '+spike[0]);
 resetCelebration(slot);
 assert.ok(bones.every((b,k)=>b.quaternion.equals(backup[k])));
}

// Follow every goal style on the actual player skeleton and seek back
// across the take-off. Restoring a pose must also restore the root.
const signatures=new Set();
for(const style of ['badge','clap','ear','fists','jump','knees','punch','sky','wings','corner']){
 const last=backup.map(q=>q.clone());
 let peak=0,lowest=0,turn=0;
 for(let k=0;k<=210;k++){
  const t=k/60,pose={celebrationStyle:style,cheerVariant:0};
  if(style==='knees')pose.knees=T.MathUtils.smoothstep(t,.48,.86)*(1-T.MathUtils.smoothstep(t,1.54,2.17));
  celebratePose(slot,t,true,pose);
  peak=Math.max(peak,slot.root.position.y);lowest=Math.min(lowest,slot.root.position.y);
  bones.forEach((bone,i)=>{
   const q=bone.quaternion;
   assert.ok(Math.abs(q.lengthSq()-1)<1e-5,style+' finite joint rotation');
   turn=Math.max(turn,last[i].angleTo(q));
   last[i].copy(q);
  });
  if(k===90)signatures.add(bones.map(b=>b.quaternion.toArray().map(x=>x.toFixed(3))).join('|'));
 }
 assert.ok(turn<.55,style+' joint rotation remains continuous at 60 Hz');
 celebratePose(slot,1.5,true,{celebrationStyle:style,cheerVariant:0});
 if(style==='jump')assert.ok(Math.abs(slot.root.position.y-peak)<1e-6);
 if(style==='jump')assert.ok(peak>.31&&lowest<-.08);
 resetCelebration(slot);
 assert.equal(slot.root.position.y,0);
 assert.ok(bones.every((b,k)=>b.quaternion.equals(backup[k])));
}
assert.equal(signatures.size,10);

// The supporting shin pivot is one knee radius above the grass, while
// the heels trail behind. Check this before either foot starts to plant.
for(const t of [.86,1.03,1.24,1.32]){
 celebratePose(slot,t,true,{celebrationStyle:'knees',knees:1,cheerVariant:0});
 slot.root.updateMatrixWorld(true);
 for(const side of ['L','R']){
  const knee=slot.avatar.getObjectByName('shin'+side).matrixWorld.elements;
  const boot=slot.avatar.getObjectByName('foot'+side).matrixWorld.elements;
  assert.ok(knee[13]>.038&&knee[13]<.081,'grounded knee at '+t+': '+knee[13]);
  assert.ok(boot[14]<knee[14]-.28,'boot trails the planted knee');
  assert.ok(boot[13]+boot[5]*.225+boot[9]*.012>=0,'toe stays above turf');
 }
 resetCelebration(slot);
}
