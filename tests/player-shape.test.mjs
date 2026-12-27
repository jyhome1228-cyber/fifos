import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildFor,sculpt} from '../game/player-shape.mjs';
import {buildShadows} from '../game/pitch-details.mjs';

// Keep the production geometry and skeleton. Skip image decoding in Node.
const glb=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
const json=JSON.stringify(data);
assert.ok(Buffer.byteLength(json)<=end-20);
glb.fill(32,20,end).write(json,20);
const {scene:avatar}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
function skinOf(root){let skin;root.traverse(node=>{if(node.isSkinnedMesh)skin=node;});return skin;}
const base=skinOf(avatar).geometry.attributes.position;
const builds=[[158,51],[179,74],[191,94],[203,87]].map(([heightCm,weightKg],i)=>{
 const shape=buildFor({id:'player'+i,heightCm,weightKg}),out=base.clone();
 sculpt(base,out,shape,{bald:i===2});
 assert.ok(out.array.every(Number.isFinite));
 const bounds=new T.Box3().setFromBufferAttribute(out);
 assert.ok(Math.abs(bounds.max.y*shape.scale-heightCm/100)<.055);
 assert.ok(Math.abs(bounds.min.y)<.03,'boots near pitch');
 const width=(low,high,limit=1)=>{
  const xs=[];
  for(let j=0;j<base.count;j++)if(base.getY(j)>=low&&base.getY(j)<=high&&Math.abs(base.getX(j))<limit)xs.push(out.getX(j));
  return Math.max(...xs)-Math.min(...xs);
 };
 const skull=width(1.63,1.78),shoulders=width(1.37,1.44),waist=width(1.02,1.14,.22),shorts=width(.68,.81);
 assert.ok(skull>.135&&skull<.21&&shoulders>.40&&shoulders<.60);
 assert.ok(waist>.25&&waist<shoulders&&shorts>.30&&shorts<shoulders,'athletic silhouette');
 return shape;
});

const scene=new T.Scene(),shadows=buildShadows(scene),geo=scene.children[0].geometry;
const squad=Array.from({length:22},(_,i)=>{
 const root=cloneSkeleton(avatar),scale=builds[i%builds.length].scale;
 root.scale.setScalar(scale);root.position.x=(i-11)*3;
 return {root,skin:skinOf(root),scale};
});
function draw(slots){
 for(const slot of slots)shadows.add(slot,slot.scale);
 shadows.finish();
 const {start,count}=geo.drawRange;
 assert.equal(start,0);
 assert.ok(count<=geo.index.count&&count%3===0);
 const last=Math.max(-1,...geo.index.array.subarray(0,count));
 for(const attr of Object.values(geo.attributes)){
  assert.ok(last<attr.count);
  assert.ok(attr.array.subarray(0,(last+1)*attr.itemSize).every(Number.isFinite));
 }
 return geo.attributes.position.array.slice(0,(last+1)*3);
}
const standing=draw(squad);
assert.ok(standing.length>0);
assert.equal(squad.reduce((sum,slot)=>sum+draw([slot]).length,0),standing.length,'all players fit into the batch');
assert.equal(draw([]).length,0,'a vacant frame clears the previous draw range');
const foot=squad[0].skin.skeleton.bones.find(b=>b.name==='footL');
foot.rotation.x+=.32;
assert.notDeepEqual(draw(squad),standing,'the footprint follows the animated foot');
console.log('PASS: real GLB build proportions, 22 animated shadow casters and batch reset');

// Reuse one actual GLB player slot for every possible incoming card.
const {hairFitter,styles}=await import('../game/hair-models.mjs');
const fit=hairFitter(asset=>asset),slot={skin:skinOf(avatar)},geometries=new Set();
assert.equal(styles.length,20);
for(let cut=0;cut<20;cut++){
 const look={cut,hair:[54,41,33]},out=base.clone();
 sculpt(base,out,buildFor({id:'p'+cut}),look);
 assert.ok(out.array.every(Number.isFinite));
 fit(slot,look);
 if(cut<7)continue;
 const mesh=slot.hair,g=mesh.geometry;
 assert.equal(mesh.parent.name,'head');
 assert.ok(mesh.visible&&g.attributes.position.array.every(Number.isFinite));
 g.computeBoundingBox();
 assert.ok(g.boundingBox.max.y>1.77&&g.boundingBox.max.y<1.91);
 assert.ok(g.boundingBox.min.y>1.49&&g.boundingBox.min.z>-.22);
 geometries.add(g);
}
assert.equal(geometries.size,13);
fit(slot,{cut:1});assert.equal(slot.hair.visible,false);
fit(slot,{cut:14});assert.ok(geometries.has(slot.hair.geometry));
fit(slot,{cut:14,bald:true});assert.equal(slot.hair.visible,false);
