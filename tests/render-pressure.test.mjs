import {test} from 'node:test';
import assert from 'node:assert/strict';
import {frameBudget,kitPalette} from '../game/match-3d.mjs';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';

test('two-joint kits retain the stock bind, world and normal transforms for both material paths',()=>{
 for(const template of [T.ShaderLib.basic,T.ShaderLib.lambert]){
  for(const slim of [false,true]){
   const material={},rig={bones:Array(33),boneMatrices:new Float32Array(33*16),boneTexture:{},computeBoneTexture(){}};
   assert.ok(kitPalette(material,rig,256,slim));
   const shader={uniforms:{},vertexShader:template.vertexShader,fragmentShader:template.fragmentShader};
   material.onBeforeCompile(shader);
   assert.match(shader.vertexShader,/uniform mat4 bindMatrix;/);
   assert.match(shader.vertexShader,/uniform mat4 bindMatrixInverse;/);
   assert.match(shader.vertexShader,/#include <project_vertex>/);
   for(const key of ['skinning_vertex','skinnormal_vertex']){
    if(!slim){assert.ok(shader.vertexShader.includes('#include <'+key+'>'));continue;}
    const expected=T.ShaderChunk[key].split('\n').filter(row=>!row.includes('boneMatZ')&&!row.includes('boneMatW'));
    for(const row of expected)assert.ok(shader.vertexShader.includes(row.trim()),row);
   }
   if(slim){
    assert.doesNotMatch(shader.vertexShader,/skinWeight\.[zw]/);
    assert.equal((shader.vertexShader.match(/skinned \+=/g)||[]).length,2);
    assert.equal((shader.vertexShader.match(/skinMatrix \+=/g)||[]).length,2);
   }
  }
 }
});

function driver(software=true){
 const result={failed:0,lost:false,complete:0,issued:0,released:[],polls:[]};
 const gl={
  TIMEOUT_EXPIRED:1,WAIT_FAILED:2,
  fenceSync:()=>++result.issued,
  deleteSync:id=>result.released.push(id),
  isContextLost:()=>result.lost,
  clientWaitSync(id,flags,timeout){
   assert.equal(flags,0);assert.equal(timeout,0);
   result.polls.push(id);
   return result.waitFailed?2:id<=result.complete?3:1;
  }
 };
 result.gate=frameBudget(gl,software?2400:750,()=>result.failed++,!software,software,240);
 result.gate.mark(0);
 return result;
}

test('a 9.8s browser scheduling gap does not discard a live pitch on a single expired poll',async()=>{
 const s=driver();
 assert.equal(s.gate.busy(17),true);
 assert.equal(s.gate.busy(9817),true);
 assert.equal(s.gate.busy(9818),true);
 await Promise.resolve();
 assert.equal(s.failed,0);
 assert.deepEqual(s.released,[]);
 s.complete=1;
 assert.equal(s.gate.busy(9834),false);
 assert.deepEqual(s.polls,[1,1,1]);
 assert.deepEqual(s.released,[1]);
 s.gate.mark(9835);
 s.complete=2;
 assert.equal(s.gate.busy(9852),false);
 assert.deepEqual(s.released,[1,2]);
});

test('continuous stalls still hit the normal timeout and a delayed confirmation cannot renew itself',async()=>{
 const s=driver();
 for(let time=100;time<=7200;time+=100)assert.equal(s.gate.busy(time),true);
 await Promise.resolve();assert.equal(s.failed,1);
 const r=driver();
 for(const time of [9800,9900,10050,20000])assert.equal(r.gate.busy(time),true);
 await Promise.resolve();
 assert.equal(r.failed,1);assert.deepEqual(r.released,[1]);assert.equal(r.issued,1);
});

test('context loss and a failed driver request bypass the confirmation period',async()=>{
 for(const mode of ['lost','waitFailed']){
  const s=driver();s[mode]=true;
  assert.equal(s.gate.busy(9800),true);
  await Promise.resolve();assert.equal(s.failed,1);
  s.gate.release();assert.deepEqual(s.released,[1]);
 }
});

test('a resumed pipelined renderer drains the second fence before resize',()=>{
 const s=driver(false);
 assert.equal(s.gate.busy(16),false);
 s.gate.mark(16);
 assert.equal(s.gate.busy(9816,true),true);
 s.complete=1;
 assert.equal(s.gate.busy(9833,true),true);
 assert.deepEqual(s.released,[1]);
 s.complete=2;
 assert.equal(s.gate.busy(9850,true),false);
 assert.deepEqual(s.released,[1,2]);
});
