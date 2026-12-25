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
