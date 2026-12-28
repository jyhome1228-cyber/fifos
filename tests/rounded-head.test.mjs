import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pilotMeshData,headUV,roundHead,isHeadFace,PILOT_ID,HEAD_MAX} from '../game/rounded-head.mjs';
const path=process.argv[2]||new URL('../game/3d-test/assets/player-03.glb',import.meta.url);
const B=fs.readFileSync(path),n=B.readUInt32LE(12),g=JSON.parse(B.toString('utf8',20,20+n)),bin=28+n;
function accessor(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],size={5126:4,5123:2,5125:4,5121:1}[a.componentType],out=new (a.componentType===5126?Float32Array:Uint32Array)(a.count*N);
 for(let j=0;j<a.count;j++)for(let k=0;k<N;k++){const x=bin+(v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||size*N)+k*size;out[j*N+k]=a.componentType===5126?B.readFloatLE(x):a.componentType===5123?B.readUInt16LE(x):a.componentType===5125?B.readUInt32LE(x):B[x];}return out;}
const p=g.meshes[0].primitives[0],raw=accessor(p.attributes.POSITION),index=accessor(p.indices),joints=accessor(p.attributes.JOINTS_0),weights=accessor(p.attributes.WEIGHTS_0),body=[];
let originalHeads=0;
for(let i=0;i<index.length;i+=3){const [a,b,c]=[index[i],index[i+1],index[i+2]];
 if(isHeadFace(raw,a,b,c)){originalHeads++;for(const j of [a,b,c]){assert.equal(joints[j*4],4);assert.equal(weights[j*4],1);}}else body.push(a,b,c);}
const d=pilotMeshData(raw,raw,index);
assert.equal(PILOT_ID,'ENG1-P-20');assert.deepEqual(body,d.body);
assert.ok(d.triangles.length/3>3*originalHeads);
assert.ok(d.positions.every(Number.isFinite)&&d.normals.every(Number.isFinite)&&d.uv.every(Number.isFinite));
assert.ok(Math.max(...d.positions.filter((_,i)=>i%3===1))<HEAD_MAX-.015);
assert.ok(Math.max(...d.positions.filter((_,i)=>i%3===0))>.084);
assert.ok(Math.min(...d.positions.filter((_,i)=>i%3===0))<-.084);
for(let i=0;i<d.uv.length;i+=6){const a=[d.uv[i],d.uv[i+2],d.uv[i+4]];assert.ok(Math.max(...a)-Math.min(...a)<=.5+1e-6);}
assert.deepEqual(roundHead([0,1.4,.1],[.01,1.4,.1]),[.01,1.4,.1]);
assert.equal(headUV(0,1.67,.08)[0],.5);
console.log('Rounded head geometry PASS', {bodyTriangles:d.body.length/3,originalHeadTriangles:originalHeads,subdividedHeadTriangles:d.triangles.length/3});
