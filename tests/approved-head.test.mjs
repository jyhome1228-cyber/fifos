import assert from 'node:assert/strict';
import fs from 'node:fs';
import {approvedHeadData} from '../game/approved-head-data.mjs';
import {unpackApprovedHead,buildApprovedMeshData,buildApprovedGeometry,isApprovedPilot} from '../game/approved-head.mjs';
import {HEAD_PRESETS,HAIR_TYPES,appearancePreset,applyAppearancePreset,applyAppearanceHair} from '../game/head-presets.mjs';
import {buildFor,sculpt} from '../game/player-shape.mjs';
const path=process.argv[2]||new URL('../game/3d-test/assets/player-03.glb',import.meta.url);
const B=fs.readFileSync(path),n=B.readUInt32LE(12),g=JSON.parse(B.toString('utf8',20,20+n)),bin=28+n;
function accessor(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],size={5126:4,5123:2,5125:4,5121:1}[a.componentType],out=new (a.componentType===5126?Float32Array:Uint32Array)(a.count*N);
 for(let j=0;j<a.count;j++)for(let k=0;k<N;k++){const q=bin+(v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||size*N)+k*size;out[j*N+k]=a.componentType===5126?B.readFloatLE(q):a.componentType===5123?B.readUInt16LE(q):a.componentType===5125?B.readUInt32LE(q):B[q];}return out;}
const p=g.meshes[0].primitives[0],raw=accessor(p.attributes.POSITION),index=accessor(p.indices),joints=accessor(p.attributes.JOINTS_0),weights=accessor(p.attributes.WEIGHTS_0);
const attr=a=>({count:a.length/3,getX:i=>a[i*3],getY:i=>a[i*3+1],getZ:i=>a[i*3+2],setXYZ:(i,x,y,z)=>{a[i*3]=x;a[i*3+1]=y;a[i*3+2]=z;},array:a});
const fit=raw.slice();sculpt(attr(raw),attr(fit),buildFor({id:'ENG1-P-20',heightCm:187,weightKg:85}),{cut:0,bald:false});
const data=unpackApprovedHead(approvedHeadData),d=buildApprovedMeshData(data,raw,fit,index);
assert.equal(data.positions.length/3,5342);
assert.equal(d.seamCount,49);
assert.equal(joints[d.headSeed*4],4);assert.equal(weights[d.headSeed*4],1);
const valid=arr=>arr.every(Number.isFinite);
assert(valid(d.positions)&&valid(d.normals)&&valid(d.uv));
assert.ok(d.tri.every(i=>i>=0&&i<d.positions.length/3));
assert(d.tri.length>25000);
const key=(a,i)=>[...a.subarray(i*3,i*3+3)].join(',');
const bodyKeys=new Set(d.body.map(i=>key(fit,i)));
for(let i=d.seamStart;i<d.seamStart+d.seamCount;i++)assert(bodyKeys.has(key(d.positions,i)),'No gap at exact body collar');
let oldBody=[];
for(let i=0;i<index.length;i+=3){const t=[index[i],index[i+1],index[i+2]];if(t.some(j=>raw[j*3+1]<1.548-.00003))oldBody.push(...t);}
assert.deepEqual(d.body,oldBody,'Unchanged original body triangles');
// Collar triangles must face outward. Check radial cross products.
let outward=0,inward=0;
for(let k=data.index.length;k<d.tri.length;k+=3){
 const [i,j,l]=d.tri.slice(k,k+3).map(v=>v*3),p=d.positions;
 const a=[p[j]-p[i],p[j+1]-p[i+1],p[j+2]-p[i+2]],b=[p[l]-p[i],p[l+1]-p[i+1],p[l+2]-p[i+2]];
 const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const rx=(p[i]+p[j]+p[l])/3,rz=(p[i+2]+p[j+2]+p[l+2])/3+.012;
 if(n[0]*rx+n[2]*rz>1e-10)outward++;else inward++;
}
assert(outward>100&&inward<5,JSON.stringify({outward,inward}));
assert.equal(Object.keys(HEAD_PRESETS).length,50);
assert.deepEqual(['W','B','A'].map(f=>Object.values(HEAD_PRESETS).filter(p=>p.family===f).length),[20,20,10]);
assert.equal(HAIR_TYPES.length,20);
assert.equal(appearancePreset({id:'ENG1-P-20'}).id,'B01');
assert(isApprovedPilot('PACK-ENG1-P-20'));
assert.equal(appearancePreset({id:'new',nationality:'Netherlands'}),null);
assert.equal(applyAppearanceHair({appearancePreset:'A01',hairStyle:10},{cut:0}).cut,10);
const original={outline:2,scale:1.03};assert.equal(applyAppearancePreset({id:'unassigned'},original),original);
console.log('APPROVED_HEAD_PASS',JSON.stringify({vertices:d.positions.length/3,triangles:d.tri.length/3,collar:d.seamCount,outward,inward,presets:Object.keys(HEAD_PRESETS).length}));

// Exercise the worker with the real bind pose, including a second fit
// after the first set of transferable arrays has been detached.
const {THREE:T}=await import('../game/3d-test/vendor/three-runtime.mjs');
const {attachApprovedGeometry}=await import('../game/approved-head.mjs');
let packet;
globalThis.self={postMessage:(value,transfer)=>{packet=structuredClone(value,{transfer});}};
try{
 await import('../game/head-fit-worker.mjs');
 self.onmessage({data:{raw,index}});
 const base=new T.BufferGeometry();
 base.setAttribute('position',new T.BufferAttribute(fit,3));
 base.setAttribute('normal',new T.BufferAttribute(accessor(p.attributes.NORMAL),3));
 base.setAttribute('uv',new T.BufferAttribute(accessor(p.attributes.TEXCOORD_0),2));
 base.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
 base.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
 base.setIndex(new T.BufferAttribute(index,1));
 for(let i=0;i<2;i++){
  self.onmessage({data:{fit,face:data}});
  const mesh=attachApprovedGeometry(T,base,packet);
  assert.deepEqual(mesh.attributes.position.array.slice(fit.length),d.positions);
  assert.deepEqual(mesh.attributes.normal.array.slice(fit.length),d.normals);
  assert.deepEqual(mesh.attributes.uv.array.slice(fit.length/3*2),d.uv);
  assert.deepEqual(mesh.index.array.slice(0,d.body.length),new mesh.index.array.constructor(d.body));
  for(let j=0;j<d.tri.length;j++)assert.equal(mesh.index.array[d.body.length+j],d.tri[j]+fit.length/3);
  for(const attr of [mesh.attributes.skinIndex,mesh.attributes.skinWeight]){
   const values=attr.array;
   for(let j=fit.length/3*4;j<values.length;j++)assert.equal(values[j],values[d.headSeed*4+j%4]);
  }
  mesh.dispose();
 }
 base.dispose();
}finally{delete globalThis.self;}
