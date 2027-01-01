import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {prepareShoulders} from '../game/shoulder-rig.mjs';
import {sculpt,buildFor,smoothKitSeams} from '../game/player-shape.mjs';

async function player(){
 const glb=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
 const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
 for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 glb.fill(32,20,end).write(JSON.stringify(data),20);
 const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
 let skin;
 scene.traverse(o=>{if(o.isSkinnedMesh)skin=o;});
 return skin;
}

test('both cuffs follow the upper arm without flaring on lighter builds',async()=>{
 const skin=await player();
 prepareShoulders(skin);
 const raw=skin.geometry.attributes.position,fit=raw.clone();
 const at=i=>new T.Vector3().fromBufferAttribute(fit,i);
 const diameter=i=>at(i).distanceTo(at(i+13));
 const centre=i=>at(i).lerp(at(i+13),.5);
 for(const start of [2094,2599]){
  const cuff=start+6*26,arm=cuff+26;
  let previous=0;
  for(const weightKg of [50,74,110]){
   sculpt(raw,fit,buildFor({id:'fit',heightCm:179,weightKg}));
   // Check actual end-to-end diameters, independent of arm tilt.
   const width=diameter(cuff);
   assert.ok(width>previous,'a wider build should never narrow the cuff');
   previous=width;
   assert.ok(width>diameter(arm)&&width<diameter(arm)*1.12,'a small fabric allowance');
   const axis=centre(arm).sub(centre(cuff)).normalize();
   assert.ok(Math.abs(axis.dot(at(cuff).sub(at(cuff+13)).normalize()))<.08,'cuff perpendicular to arm');
   for(let row=start;row<=cuff;row+=26){
    for(const edge of [row,row+13])assert.ok(at(edge).equals(at(edge+1)),'joined UV cuts');
    if(row>=start+3*26)assert.ok(diameter(row)<diameter(row-26),'taper below deltoid');
   }
  }
 }
});

test('skin remains continuous from each upper arm into the heel of the hand',async()=>{
 const skin=await player();
 prepareShoulders(skin);
 const geo=skin.geometry;
 const {position:raw,skinIndex:j,skinWeight:w}=geo.attributes;
 const p=raw.clone();
 sculpt(raw,p,buildFor({id:'wrist',heightCm:179,weightKg:74}));
 geo.setAttribute('position',p);
 geo.computeVertexNormals();
 smoothKitSeams(geo);
 const normal=geo.attributes.normal;
 for(const [start,upper,hinge,palm] of [[2094,5,19,5339],[2599,8,20,5687]]){
  for(let i=start+5*26;i<start+8*26;i++){
   assert.equal(j.getX(i),upper);assert.equal(j.getY(i),hinge);
   assert.equal(w.getX(i),1,'read flexion without translating the cuff');
  }
  const vNormal=i=>new T.Vector3().fromBufferAttribute(normal,i);
  for(let i=start+7*26;i<start+18*26;i+=13){
   for(const attr of [p,normal]){
    const v=k=>new T.Vector3().fromBufferAttribute(attr,k);
    assert.ok(v(i).distanceTo(v(i+1))<1e-6,'split UVs share position and lighting');
   }
   assert.ok(Math.abs(vNormal(i).length()-1)<1e-5);
  }
  const hand=upper+2,wrist=start+16*26;
  for(const [first,n] of [[wrist,52],[palm,40]])for(let i=first;i<first+n;i++){
   assert.equal(j.getX(i),hand);assert.equal(j.getY(i),hand-1);
   assert.ok(w.getX(i)>0&&w.getX(i)<1,'smooth the palm rotation over the wrist');
   assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);
  }
  for(const [a,b] of [[palm,wrist],[wrist,palm+20],[palm+20,wrist+26]]){
   assert.ok(w.getX(a)<w.getX(b),'increase hand influence toward the knuckles');
  }
 }
 geo.dispose();
});
