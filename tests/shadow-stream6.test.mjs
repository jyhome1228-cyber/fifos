import test from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildShadows} from '../game/pitch-details.mjs';

test('night shadows share a single changed span and preserve the two fixed pole projections',()=>{
 const scene=new T.Scene();
 const shadows=buildShadows(scene,{period:'night'},[{a:new T.Vector3(4,0,4),b:new T.Vector3(4,3,4),r:.05}]);
 const geometry=scene.children[0].geometry;
 const {position,shape}=geometry.attributes;
 assert.equal(position.data,shape.data);
 const stream=position.data, prefix=stream.array.slice(0,56);
 const root=new T.Group(),bones=Array.from({length:17},()=>new T.Bone());
 root.add(...bones);
 const slot={root,skin:{skeleton:{bones}}};
 let version=stream.version;
 for(let n=1;n<=2;n++){
  for(let i=0;i<n;i++){
   root.position.x=i;
   shadows.add(slot,1,true);
  }
  shadows.finish();
  const vertices=(geometry.drawRange.count/6-2)*4;
  assert.equal(vertices,40*n);
  assert.deepEqual(stream.updateRanges,[{start:56,count:vertices*7}]);
  assert.equal(stream.version,++version);
  assert.deepEqual(stream.array.slice(0,56),prefix);
  assert.equal(shape.getX(8),-1);
  assert.equal(shape.getY(8),-1);
  assert.equal(shape.getY(10),1);
  assert.ok(Math.abs(position.getY(8)-.012)<1e-6);
 }
 shadows.finish();
 assert.equal(geometry.drawRange.count,12);
 assert.equal(stream.version,version);
});
