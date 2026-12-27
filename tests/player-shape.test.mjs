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
// Locate the centre of each facial ring in bind space, independent of
// vertex ordering. Distances on Player 03 are expressed in metres.
const profile=[1.662,1.646,1.631,1.612,1.589,1.568].map(y=>{
 let centre=-1;
 for(let j=0;j<base.count;j++){
  if(Math.abs(base.getY(j)-y)>.0015||Math.abs(base.getX(j))>.002||base.getZ(j)<.02)continue;
  if(centre<0||base.getZ(j)>base.getZ(centre))centre=j;
 }
 assert.ok(centre>=0,'missing facial ring at '+y);
 return centre;
});
function checkProfile(out){
 const [nose,baseOfNose,upper,lower,chin,neck]=profile.map(i=>out.getZ(i));
 assert.ok(nose-upper>.010&&nose-upper<.026,'lip stays behind the nose tip');
 assert.ok(Math.abs(upper-baseOfNose)<.005,'no forward step below the nose');
 assert.ok(upper>lower&&upper-lower<.011,'relaxed mouth');
 assert.ok(lower>chin&&lower-chin<.012&&chin-neck>.04,'supported chin above throat');
 for(let j=1;j<profile.length;j++)assert.ok(out.getY(profile[j-1])>out.getY(profile[j]),'facial rings stay ordered');
}
for(const bridge of [-1,1])for(const chinLength of [-1,1]){
 const out=base.clone();
 sculpt(base,out,{...buildFor({id:'profile'}),bridge,chinLength});
 checkProfile(out);
}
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
 checkProfile(out);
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

// The close camera reuses one buffer across scorers, injuries and subs.
import {portraitMesh} from '../game/portrait-mesh.mjs';
const portrait=portraitMesh(T,skinOf(avatar).geometry);
for(const id of ['scorer','substitute','scorer']){
 const fitted=base.clone();
 sculpt(base,fitted,buildFor({id}));
 const mesh=portrait.fit(fitted),attrs=mesh.attributes;
 assert.ok(attrs.position.count>base.count+300);
 assert.ok(attrs.position.array.every(Number.isFinite));
 assert.ok(mesh.index.array.every(i=>i<attrs.position.count));
 for(let i=0;i<attrs.position.count;i++){
  if(i>=base.count){
   assert.equal(attrs.skinWeight.getX(i),1);
   assert.equal(attrs.skinIndex.getX(i),4);
   assert.ok(attrs.position.getY(i)>1.53);
  }else if(base.getY(i)<=1.56){
   for(let k=0;k<3;k++)assert.equal(attrs.position.array[i*3+k],fitted.array[i*3+k]);
  }
 }
}

// Both lobes turn inward towards the jaw and the helix stays above them.
assert.equal(slot.ears.parent.name,'head');
const earPoints=slot.ears.geometry.attributes.position;
for(const side of [-1,1]){
 let lobe=0,rim=0,root=Infinity;
 for(let i=0;i<earPoints.count;i++){
  const x=side*earPoints.getX(i),y=earPoints.getY(i);
  if(x<=0)continue;
  if(y<1.64)lobe=Math.max(lobe,x);
  if(y>1.665)rim=Math.max(rim,x);
  root=Math.min(root,x);
 }
 assert.ok(root<.052&&lobe>.06&&lobe<rim-.003&&rim<.085);
}

// Reuse the same rig for a broad and a narrow face, as on a substitution.
slot.positions=base.clone();
const widths=[];
for(const id of ['ENG4-A-08','ENG4-Q-17','ENG4-A-08']){
 sculpt(base,slot.positions,buildFor({id}));
 const before=slot.positions.array.slice();
 fit(slot,{cut:1});
 assert.deepEqual(slot.positions.array,before);
 widths.push(new T.Vector3().setFromMatrixScale(slot.ears.matrix).x);
}
assert.ok(widths[1]>widths[0]);
assert.equal(widths[0],widths[2]);

const {crop}=await import('../game/portrait-mesh.mjs');
const {expressionLevel}=await import('../game/player-look.mjs');
const [bodyGroup,faceGroup]=portrait.mesh.groups;
assert.equal(bodyGroup.count,faceGroup.start);
assert.equal(faceGroup.start+faceGroup.count,portrait.mesh.index.count);
assert.ok(faceGroup.count>300);
assert.ok(crop.width*crop.height<1312*1199*.02);
for(let k=faceGroup.start;k<portrait.mesh.index.count;k++){
 const v=portrait.mesh.index.getX(k),uv=portrait.mesh.attributes.uv;
 const x=uv.getX(v)*1312-crop.left,y=uv.getY(v)*1199;
 assert.ok(x>0&&x<crop.width&&y>=0&&y<crop.height);
 assert.ok(portrait.mesh.attributes.position.getY(v)>1.50);
}
for(const duration of [1650,3067,3550]){
 const levels=Array.from({length:duration},(_,i)=>expressionLevel(i,duration));
 assert.equal(levels[0],0);
 assert.ok(Math.max(...levels)>.8);
 assert.ok(levels.at(-1)<.55);
 assert.ok(new Set(levels).size<=9);
 assert.ok(levels.every((x,i)=>!i||Math.abs(x-levels[i-1])<=.125));
}
assert.ok(expressionLevel(720,0,true)<expressionLevel(3000,0,true));
assert.equal(expressionLevel(590,3550,false,true),expressionLevel(2300,3550,false,true));

// Four simultaneous faces share the topology but never the mutable shape.
const group=[portrait,...Array.from({length:3},()=>portrait.fork())];
const {celebrationSmile}=await import('../game/player-look.mjs');
const poses=[];
for(const [i,head] of group.entries()){
 const fitted=base.clone();
 sculpt(base,fitted,buildFor({id:'goal-group-'+i}));
 const fittedMesh=head.fit(fitted);
 assert.equal(fittedMesh.index,portrait.mesh.index);
 assert.equal(fittedMesh.attributes.uv,portrait.mesh.attributes.uv);
 assert.deepEqual(fittedMesh.groups,portrait.mesh.groups);
 poses.push(fittedMesh.attributes.position.array.slice());
 const series=Array.from({length:355},(_,t)=>celebrationSmile(t*10,3550,i,9+i));
 assert.equal(series[0],0);
 assert.ok(series[210]>.5&&series[210]>series.at(-1));
 assert.ok(series.every(n=>n>=0&&n<=1));
 assert.ok(new Set(series).size<=(i?6:9));
 assert.equal(celebrationSmile(600,3550,i,7,true),celebrationSmile(2400,3550,i,7,true));
}
assert.equal(new Set(group.map(h=>h.mesh.attributes.normal)).size,4);
for(const [i,head] of group.entries())assert.deepEqual(head.mesh.attributes.position.array,poses[i]);
assert.ok(celebrationSmile(950,3550,0,9)>celebrationSmile(950,3550,2,10));
for(let slot=0;slot<=3;slot++){
 const short=Array.from({length:165},(_,i)=>celebrationSmile(i*10,1650,slot,4));
 assert.ok(short.every((n,i)=>!i||Math.abs(n-short[i-1])<.21));
}

// Anatomy pass: distinct eyelid/orbit, nostril/wing, two lips and
// chin in the atlas-aligned relief. Millimetre-scale deformation only.
const {faceRelief}=await import('../game/face-structure.mjs');
assert.ok(faceRelief(19,87)<faceRelief(19,84),'eye sits inside upper eyelid');
assert.ok(faceRelief(19,87)<faceRelief(19,92),'lower eyelid remains supported');
assert.ok(faceRelief(6,111.5)>faceRelief(0,108),'round the pointed nose into its wings');
assert.ok(faceRelief(4,127)>faceRelief(0,129.5),'upper lip has volume');
assert.ok(faceRelief(0,133)>faceRelief(0,129.5),'lower lip has volume');
assert.ok(faceRelief(0,144.5)>faceRelief(0,137.5),'chin rises below the lip fold');
for(const u of [-42,42])for(const row of [68,87,108,130,150])assert.equal(faceRelief(u,row),0);
for(const row of [0,50,159,180])assert.equal(faceRelief(0,row),0);
const identity=new Set(Array.from({length:256},(_,i)=>buildFor({id:'outline-'+i}).outline));
assert.equal(identity.size,12,'twelve deterministic head silhouettes');
const neutral=buildFor({id:'body-invariant',heightCm:184,weightKg:80}),reference=base.clone();
sculpt(base,reference,neutral,{cut:3});
for(let outline=0;outline<12;outline++){
 const fitted=base.clone();sculpt(base,fitted,{...neutral,outline},{cut:3});
 for(let i=0;i<base.count;i++)if(base.getY(i)<=1.555)for(let k=0;k<3;k++)
  assert.equal(fitted.array[3*i+k],reference.array[3*i+k],'outline does not change body or neck');
 const geom=portrait.fit(fitted,{...neutral,outline});
 for(let i=0;i<base.count;i++)if(base.getY(i)<=1.56)for(let k=0;k<3;k++)
  assert.equal(geom.attributes.position.array[3*i+k],fitted.array[3*i+k],'portrait detail does not change body');
 assert.ok(geom.attributes.normal.array.every(Number.isFinite));
 assert.ok(geom.attributes.position.array.every(Number.isFinite));
}
console.log('PASS: 12 head profiles, atlas-aligned orbital/nasal/lip/chin relief, matching body and rig, same four shared portrait buffers');
