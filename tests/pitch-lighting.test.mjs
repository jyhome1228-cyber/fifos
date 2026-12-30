import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildShadows,lightTurf} from '../game/pitch-details.mjs';

test('turf retains the weather shader and uses a linear mipmapped detail tile',()=>{
 const settings=[];
 for(const [kind,compact] of [['clear',false],['rain',true],['snow',true]]){
  const material=new T.MeshBasicMaterial();
  material.onBeforeCompile=s=>{s.fragmentShader+='/weather/';};
  const tile=lightTurf(material,{kind,period:'day'},compact);
  const shader={uniforms:{},fragmentShader:'#include <map_fragment>'};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.turfTile.value,tile);
  assert.ok(shader.fragmentShader.includes('/weather/'));
  assert.equal(tile.image.width,compact?64:128);
  assert.equal(tile.wrapS,T.RepeatWrapping);
  assert.equal(tile.wrapT,T.RepeatWrapping);
  assert.ok(tile.generateMipmaps);
  assert.equal(tile.colorSpace,T.NoColorSpace);
  settings.push(shader.uniforms.turfDetail.value);
  tile.dispose();material.dispose();
 }
 const [clear,rain,snow]=settings;
 assert.ok(rain.x<clear.x&&snow.y<clear.y);
});

test('goal and flag shadows survive empty frames and stay out of animated uploads',()=>{
 const pole={a:new T.Vector3(1,0,0),b:new T.Vector3(1,2.44,0),r:.06};
 for(const period of ['day','dusk','night']){
  const scene=new T.Scene(),batch=buildShadows(scene,{period},[pole]);
  const geometry=scene.children[0].geometry,position=geometry.attributes.position;
  const fixed=period==='night'?2:1;
  batch.finish();
  assert.equal(geometry.drawRange.count,fixed*6);
  const initial=position.array.slice(0,12*fixed);
  const root=new T.Group(),bones=Array.from({length:17},()=>new T.Bone());
  root.add(...bones);
  const slot={root,skin:{skeleton:{bones}}};
  for(let i=0;i<25;i++)batch.add(slot,1);
  batch.finish();
  assert.equal(scene.children.length,1);
  assert.ok(geometry.drawRange.count<=geometry.index.count);
  assert.equal(position.updateRanges[0].start,12*fixed);
  assert.deepEqual(position.array.slice(0,12*fixed),initial);
  batch.finish();
  assert.equal(geometry.drawRange.count,fixed*6);
 }
});
