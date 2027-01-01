import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {approvedHeadData} from '../game/approved-head-data.mjs';
import {unpackApprovedHead,buildApprovedMeshData,attachApprovedGeometry,packApprovedMesh} from '../game/approved-head.mjs';

test('a fitted head transfers its final index without copying the body array to the UI',async t=>{
 // The real player rig, without the browser-only jersey decoder.
 const file=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
 const end=20+file.readUInt32LE(12),json=JSON.parse(file.toString('utf8',20,end));
 for(const mesh of json.meshes)for(const p of mesh.primitives)delete p.material;
 file.fill(32,20,end).write(JSON.stringify(json),20);
 const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
 let base;
 scene.traverse(node=>{if(node.isSkinnedMesh)base=node.geometry;});
 const face=unpackApprovedHead(approvedHeadData),raw=base.attributes.position.array,index=base.index.array;
 let received;
 const prior=globalThis.self;
 t.after(()=>{if(prior===undefined)delete globalThis.self;else globalThis.self=prior;});
 globalThis.self={postMessage(data,transfer){
  received=structuredClone(data,{transfer});
  assert.equal(transfer.length,4);
  assert.ok(transfer.every(buffer=>buffer.byteLength===0));
 }};
 await import('../game/head-fit-worker.mjs');
 self.onmessage({data:{raw,index}});
 // Two fits on the same worker exercise the retained collar topology.
 for(const scale of [1,1.04]){
  const fit=raw.map(value=>value*scale);
  const local=buildApprovedMeshData(face,raw,fit,index);
  received=null;
  self.onmessage({data:{face,fit}});
  assert.ok(received && !('body' in received) && !('tri' in received));
  const n=base.attributes.position.count,body=local.body.length;
  const expected=new Uint16Array(body+local.tri.length);
  expected.set(local.body);
  for(let i=0;i<local.tri.length;i++)expected[body+i]=n+local.tri[i];
  assert.deepEqual(received.indices,expected);
  const result=attachApprovedGeometry(T,base,received),fallback=attachApprovedGeometry(T,base,local);
  assert.equal(result.index.array,received.indices);
  assert.deepEqual(result.index.array,fallback.index.array);
  assert.deepEqual(result.groups,[{start:0,count:body,materialIndex:0},{start:body,count:local.tri.length,materialIndex:1}]);
  assert.deepEqual(result.userData,fallback.userData);
  for(const name in fallback.attributes)assert.deepEqual(result.attributes[name].array,fallback.attributes[name].array,name);
  result.dispose();fallback.dispose();
 }
});
test('combined face indices preserve large vertex offsets',()=>{
 const packed=packApprovedMesh({positions:new Float32Array(9),body:[0,1,2],tri:[0,1,2]},65534);
 assert.deepEqual(packed.indices,new Uint32Array([0,1,2,65534,65535,65536]));
});
