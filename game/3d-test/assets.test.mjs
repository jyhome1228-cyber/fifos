import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const read=name=>fs.readFileSync(new URL('./assets/'+name,import.meta.url));
const glb=read('player-03.glb'),meta=JSON.parse(read('player-03-lod.json')),index=read('player-03-lod.bin'),gaits=JSON.parse(read('player-03-gaits.json'));
assert.equal(crypto.createHash('sha256').update(glb).digest('hex'),meta.sourceSha256);
const gltf=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12))),prim=gltf.meshes[0].primitives[0];
assert.equal(gltf.accessors[prim.indices].count/3,meta.baseTriangles);
assert.equal(gltf.accessors[prim.attributes.POSITION].count,meta.vertexCount);
assert.ok(meta.levels.low.triangles<meta.levels.medium.triangles&&meta.levels.medium.triangles<meta.baseTriangles);
for(const lod of Object.values(meta.levels)){
 assert.equal(lod.count,lod.triangles*3);assert.ok(lod.offset+lod.count*2<=index.length);
 for(let i=0;i<lod.count;i++)assert.ok(index.readUInt16LE(lod.offset+2*i)<meta.vertexCount);
}
const nodes=new Set(gltf.skins[0].joints.map(i=>gltf.nodes[i].name));
const constantKeys=new Set(gaits.constants.map(([bone,prop])=>bone+':'+prop));
assert.equal(gaits.constants.length,35);
for(const [bone,prop,values] of gaits.constants){assert.ok(nodes.has(bone));assert.equal(values.length,prop==='rotation'?4:3);}
for(const name of ['Idle','Walk','Jog','Sprint']){
 const clip=gaits.clips[name];assert.ok(clip.duration>0);assert.equal(clip.tracks.length,16);const keys=new Set(constantKeys);
 for(const [bone,prop,times,values] of clip.tracks){
   assert.ok(nodes.has(bone));assert.ok(!keys.has(bone+':'+prop));keys.add(bone+':'+prop);
   assert.equal(times[0],0);assert.ok(Math.abs(times.at(-1)-clip.duration)<.00001);
   assert.ok(times.every((t,i)=>i===0||t>times[i-1]));assert.equal(values.length,times.length*(prop==='rotation'?4:3));assert.ok(values.every(Number.isFinite));
   const width=prop==='rotation'?4:3,first=values.slice(0,width),last=values.slice(-width);
   const sign=prop==='rotation'&&first.reduce((sum,x,i)=>sum+x*last[i],0)<0?-1:1;
   assert.ok(first.every((x,i)=>Math.abs(x-last[i]*sign)<.0001),'Non-looping channel: '+name+'/'+bone+'/'+prop);
   if(prop==='rotation')for(let i=0;i<values.length;i+=4)assert.ok(Math.abs(Math.hypot(...values.slice(i,i+4))-1)<.00001);
 }
 assert.equal(keys.size,51);
}
console.log('PASS: original GLB checksum; 3 LODs; indices; four looped gait clips; 17-bone animation bindings');
const interactions=JSON.parse(read('player-03-actions.json'));
assert.equal(interactions.version,1);
for(const [name,duration] of [['Kick_R',.9],['Trap',.6],['SaveLeft',1.1],['SaveRight',1.1]]){
  const clip=interactions.clips[name];assert.equal(clip.duration,duration);assert.equal(clip.tracks.length,51);
  const keys=new Set();
  for(const [bone,prop,times,values] of clip.tracks){
    assert.ok(nodes.has(bone));keys.add(bone+':'+prop);assert.equal(times[0],0);assert.ok(Math.abs(times.at(-1)-duration)<.00001);
    assert.ok(times.every((t,i)=>i===0||t>times[i-1]));assert.equal(values.length,times.length*(prop==='rotation'?4:3));assert.ok(values.every(Number.isFinite));
    if(prop==='rotation')for(let i=0;i<values.length;i+=4)assert.ok(Math.abs(Math.hypot(...values.slice(i,i+4))-1)<.00001);
  }
  assert.equal(keys.size,51);
}
console.log('PASS: kick/trap/keeper-save channels validate against the original Player 03 rig');
