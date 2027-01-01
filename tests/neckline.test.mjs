import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildFor,fitHeadUV,sculpt,smoothNeck,smoothKitSeams} from '../game/player-shape.mjs';
import {finishKit} from '../game/kit-finish.mjs';

import {fittedHeadMaterial} from '../game/match-3d.mjs';
import {catalog,unpackFace} from '../game/face-library.mjs';
import {buildApprovedMeshData,attachApprovedGeometry} from '../game/approved-head.mjs';

async function playerGeometry(){
 // Use the game mesh without asking Node to decode the embedded image.
 const glb=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
 const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
 for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 glb.fill(32,20,end).write(JSON.stringify(data),20);
 const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
 let geometry;
 scene.traverse(o=>{if(o.isSkinnedMesh)geometry=o.geometry;});
 return geometry;
}

test('the flared neck stays inside the skin on both Player 03 islands',async()=>{
 const geometry=await playerGeometry();
 const {position,uv}=geometry.attributes,original=uv.clone();
 fitHeadUV(geometry);
 const sides=new Set();
 for(let i=0;i<position.count;i++){
  const h=position.getY(i),x=uv.getX(i)*1312,y=uv.getY(i)*1199;
  if(h<1.52)assert.ok(uv.getX(i)===original.getX(i)&&uv.getY(i)===original.getY(i));
  if(h<1.52||h>1.55||Math.abs(h-1.528)<.001)continue;
  const back=x>656,d=Math.abs(x-(back?983:327));
  assert.equal(back,original.getX(i)>.5);
  assert.ok(d<36&&y>158&&y<(back?171:194),'sample skin clear of the key and the neckline');
  sides.add(back);
 }
 assert.equal(sides.size,2);
});

test('the collar and sleeve keep the team colours without tinting skin',()=>{
 // Actual mixed, shadow and skin samples from the Player 03 atlas.
 const width=1312,height=1199,data=new Uint8ClampedArray(width*height*4);
 const pixel=(x,y)=>data.subarray((y*width+x)*4,(y*width+x)*4+3);
 pixel(326,210).set([102,78,96]);
 pixel(219,313).set([7,4,6]);
 pixel(326,209).set([201,152,129]);
 finishKit({width,height,data},'#10805b','#142e48');
 assert.ok(pixel(326,210).every(v=>v>180),'the mixed edge joins the ivory trim');
 const [r,g,b]=pixel(219,313);
 assert.ok(g>70&&g>b&&b>r,'deep sleeve folds remain green');
 assert.deepEqual([...pixel(326,209)],[201,152,129]);
});

test('match heads taper into the exact jersey boundary on both sides',async()=>{
 const source=await playerGeometry(),base=source.clone(),fit=base.attributes.position;
 for(const {id} of catalog){
  const bytes=readFileSync(new URL('../public/assets/faces50/'+id+'.bin',import.meta.url));
  const data=unpackFace(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  // The fragment blend must never reach a beard, hair or ear island.
  for(let i=data.ring+data.segments+1;i<data.uv.length/2;i++){
   const v=data.uv[i*2+1];
   assert.ok(v<.676||v>=.744,id+' neck strip isolated');
  }
  sculpt(source.attributes.position,fit,buildFor({id}));
  base.computeVertexNormals();smoothNeck(base);
  const d=buildApprovedMeshData(data,source.attributes.position.array,fit.array,source.index.array);
  const g=attachApprovedGeometry(T,base,d);
  const {position,normal}=g.attributes;
  const peak=fit.count+d.seamStart;
  for(const [j,i] of d.seamIndices.entries()){
   for(const a of [position,normal])for(let k=0;k<3;k++)
    assert.equal(a.array[3*(peak+j)+k],a.array[3*i+k],id+' duplicated neck edge');
  }
  // The original lower nape jutted 16 mm out past the body before
  // snapping back in a single row. Check the front and both rear UVs.
  for(const j of [0,24,48]){
   const depth=position.getZ(fit.count+data.ring+j);
   assert.ok(Math.abs(depth-position.getZ(peak+j))<.004,id+' neck lip');
  }
  g.dispose();
 }
});

test('close-ups share the face map but not the collar tone',()=>{
 const map=new T.Texture(),kit=new T.MeshLambertMaterial();
 const colours=[[106,70,56],[209,170,141]].map(skin=>{
  const m=fittedHeadMaterial(kit,map,skin);
  assert.equal(m.map,map);
  const shader={uniforms:{},fragmentShader:T.ShaderLib.lambert.fragmentShader};
  m.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/diffuseColor.rgb=mix/);
  m.dispose();
  return shader.uniforms.feNeckTone.value;
 });
 assert.ok(colours[0].r<colours[1].r);
 assert.equal(kit.map,null);
 kit.dispose();map.dispose();
});

test('the upper chest stays rounded and lighting crosses the sleeve seams',async()=>{
 const raw=await playerGeometry(),shirt=raw.clone();
 const {position,normal}=shirt.attributes,uv=shirt.attributes.uv.array.slice();
 for(const weightKg of [59,74,96]){
  sculpt(raw.attributes.position,position,buildFor({id:'shirt',heightCm:179,weightKg}));
  shirt.computeVertexNormals();smoothKitSeams(shirt);
  // Check the two sides of the chest against the centre of the sternum.
  const depth=i=>position.getZ(i);
  for(const i of [1098+30,1098+34]){
   const relief=depth(i)-depth(1098+32);
   assert.ok(relief>.004&&relief<.025,'chest relief '+relief);
  }
  for(const start of [2094,2599])for(let i=start;i<start+26*7;i+=13){
   const left=new T.Vector3().fromBufferAttribute(normal,i);
   assert.ok(Math.abs(left.length()-1)<1e-5);
   assert.ok(left.equals(new T.Vector3().fromBufferAttribute(normal,i+1)));
  }
  assert.deepEqual(shirt.attributes.uv.array,uv);
 }
});
