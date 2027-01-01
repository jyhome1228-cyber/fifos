import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {releaseStaticSource,releaseStadiumSources} from '../game/match-3d.mjs';
import {catalog,unpackFace} from '../game/face-library.mjs';

test('each stadium owns its immutable sources until upload, including a wet turf replacement',()=>{
 for(const wet of [true,false]){
  const metrics={releasedSourcePixels:0};
  const dry={width:1610,height:1092},grass=wet?{...dry}:dry;
  const turf=new T.CanvasTexture(grass),home=new T.CanvasTexture({width:768,height:384});
  const jersey=new T.CanvasTexture({width:512,height:468});
  const stands={userData:{turf:{map:turf}},children:[{material:{map:home}},{material:{}}]};
  releaseStadiumSources(stands,dry,metrics);
  assert.equal(dry.width,wet?0:1610);
  assert.equal(turf.image.width,1610);
  assert.equal(home.image.width,768);
  assert.equal(jersey.onUpdate,null);
  const version=home.version;
  turf.onUpdate(turf);
  home.onUpdate(home);
  assert.equal(turf.image,null);
  assert.equal(grass.width,0);
  assert.equal(home.image,null);
  // The second crowd pose only changes the UV transform.
  home.offset.y=.5;
  home.updateMatrix();
  assert.equal(home.version,version);
  assert.equal(home.matrix.elements[7],.5);
  turf.dispose();home.dispose();
  assert.equal(metrics.releasedSourcePixels,1610*1092*(wet?2:1)+768*384);
  assert.equal(jersey.image.width,512);
  jersey.dispose();
 }
});

test('a shared face or cancelled prewarm releases its image once without forcing an upload',()=>{
 const metrics={releasedSourcePixels:0};
 for(const visible of [true,false]){
  const map=new T.Texture({width:512,height:512});
  releaseStaticSource(map,metrics);
  releaseStaticSource(map,metrics);
  if(visible)map.onUpdate(map);
  map.dispose();map.dispose();
  assert.equal(map.image,null);
  assert.equal(map.onUpdate,null);
 }
 assert.equal(metrics.releasedSourcePixels,2*512*512);
});

test('all 50 fitted face index buffers contain only the original triangles, not the WebP response',()=>{
 assert.equal(catalog.length,50);
 for(const {id} of catalog){
  const src=readFileSync(new URL('../public/assets/faces50/'+id+'.bin',import.meta.url));
  const buffer=src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength);
  const {index,image}=unpackFace(buffer);
  const start=12+src.readUInt32LE(0)*10;
  assert.equal(index.buffer.byteLength,index.byteLength);
  assert.deepEqual(index,new Uint16Array(buffer,start,src.readUInt32LE(4)));
  assert.deepEqual(Buffer.from(image),src.subarray(start+index.byteLength));
  const packet=structuredClone(index);
  assert.equal(packet.buffer.byteLength,index.byteLength);
 }
});
