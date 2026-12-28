import assert from 'node:assert/strict';
import fs from 'node:fs';
import {unpackApprovedHead,buildApprovedMeshData,buildApprovedGeometry,isApprovedPilot} from '../game/approved-head.mjs';
import {buildFor,sculpt} from '../game/player-shape.mjs';
const path=process.argv[2]||new URL('../game/3d-test/assets/player-03.glb',import.meta.url);
const B=fs.readFileSync(path),n=B.readUInt32LE(12),g=JSON.parse(B.toString('utf8',20,20+n)),bin=28+n;
function accessor(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],size={5126:4,5123:2,5125:4,5121:1}[a.componentType],out=new (a.componentType===5126?Float32Array:Uint32Array)(a.count*N);
 for(let j=0;j<a.count;j++)for(let k=0;k<N;k++){const q=bin+(v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||size*N)+k*size;out[j*N+k]=a.componentType===5126?B.readFloatLE(q):a.componentType===5123?B.readUInt16LE(q):a.componentType===5125?B.readUInt32LE(q):B[q];}return out;}
const p=g.meshes[0].primitives[0],raw=accessor(p.attributes.POSITION),index=accessor(p.indices),joints=accessor(p.attributes.JOINTS_0),weights=accessor(p.attributes.WEIGHTS_0);
const attr=a=>({count:a.length/3,getX:i=>a[i*3],getY:i=>a[i*3+1],getZ:i=>a[i*3+2],setXYZ:(i,x,y,z)=>{a[i*3]=x;a[i*3+1]=y;a[i*3+2]=z;},array:a});
const fit=raw.slice();sculpt(attr(raw),attr(fit),buildFor({id:'ENG1-P-20',heightCm:187,weightKg:85}),{cut:0,bald:false});
import {catalog,unpackFace,selectFace} from '../game/face-library.mjs';
assert.equal(catalog.length,50);
for(const row of catalog){
 const buf=fs.readFileSync(new URL('../public/assets/faces50/'+row.id+'.bin',import.meta.url));
 const face=unpackFace(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length));
 const d=buildApprovedMeshData(face,raw,fit,index);
 assert.equal(d.seamCount,49);assert.equal(joints[d.headSeed*4],4);
 assert.ok(d.positions.every(Number.isFinite)&&d.normals.every(Number.isFinite)&&d.tri.every(i=>i>=0&&i<d.positions.length/3));
 assert.equal(selectFace({appearancePreset:row.id},{id:'test'}).id,row.id);
 assert.equal(Buffer.from(face.image).toString('ascii',8,12),'WEBP');
}
console.log('Verified 50 meshes, UV assets and rig collars');
