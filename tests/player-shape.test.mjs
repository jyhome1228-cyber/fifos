import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildFor,sculpt,smoothNeck} from '../game/player-shape.mjs';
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

// Card-derived head traits stay localized to facial vertices; the
// same player retains the identical body, neck, scale and skin weights.
const {getPalette}=await import('../game/portrait-palette.mjs');
const england=JSON.parse(readFileSync(new URL('../data/england-division-3.json',import.meta.url))).teams[0].players;
const recognized=england.map(p=>({p,look:getPalette(p)})).filter(x=>x.look.identity);
assert.ok(recognized.length>=5);
for(const {p,look} of recognized.slice(0,10)){
 const old=buildFor(p),next=buildFor(p,look.identity);
 assert.equal(next.scale,old.scale);assert.equal(next.width,old.width);
 const a=base.clone(),b=base.clone();
 sculpt(base,a,old,look);sculpt(base,b,next,look);
 let changed=0;
 for(let i=0;i<base.count;i++){
  if(base.getY(i)<=1.555)for(let k=0;k<3;k++)assert.equal(a.array[3*i+k],b.array[3*i+k],"card identity cannot change body/neck");
  else if(Math.abs(a.getX(i)-b.getX(i))+Math.abs(a.getY(i)-b.getY(i))+Math.abs(a.getZ(i)-b.getZ(i))>1e-6)changed++;
 }
 assert.ok(changed>10&&b.array.every(Number.isFinite));
 checkProfile(b);
}
assert.equal(buildFor({id:'card-alias'},recognized[0].look.identity).outline,buildFor({id:'PACK-card-alias'},recognized[0].look.identity).outline);
console.log('PASS: photo-informed head traits with bit-identical body/neck coordinates');


// Surface pass: decode the original RGB atlas in Node, no browser or new
// asset dependency. Run the actual close-up painter on its native crop.
import {inflateSync} from 'node:zlib';
import {faceDetail,hairlineAt} from '../game/player-look.mjs';
import {celebratePose,resetCelebration} from '../game/celebration-pose.mjs';
const imageView=data.bufferViews[data.images[0].bufferView];
const pngStart=end+8+(imageView.byteOffset||0),png=glb.subarray(pngStart,pngStart+imageView.byteLength);
assert.equal(png.subarray(1,4).toString(),'PNG');
const iw=png.readUInt32BE(16),ih=png.readUInt32BE(20);
assert.equal(iw,1312);assert.equal(ih,1199);
assert.equal(png[24],8);assert.equal(png[25],2);
const idat=[];
for(let k=8;k<png.length;){
 const n=png.readUInt32BE(k),name=png.toString('ascii',k+4,k+8);
 if(name==='IDAT')idat.push(png.subarray(k+8,k+8+n));
 k+=12+n;
}
const packed=inflateSync(Buffer.concat(idat)),stride=iw*3,pixels=new Uint8Array(stride*ih);
function paeth(a,b,c){
 const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);
 return da<=db&&da<=dc?a:db<=dc?b:c;
}
for(let y=0;y<ih;y++){
 const off=y*(stride+1),filter=packed[off];
 for(let x=0;x<stride;x++){
  const k=y*stride+x,a=x>=3?pixels[k-3]:0,b=y?pixels[k-stride]:0,c=y&&x>=3?pixels[k-stride-3]:0;
  pixels[k]=packed[off+1+x]+[0,a,b,(a+b)>>1,paeth(a,b,c)][filter];
 }
}
const raw=new Uint8ClampedArray(88*156*4);
for(let y=0;y<156;y++)for(let x=0;x<88;x++){
 const i=((y+8)*iw+283+x)*3,k=(y*88+x)*4;
 raw.set([pixels[i],pixels[i+1],pixels[i+2],255],k);
}
function paint(look,mood){
 // Match the native crop layout and let the painter modify only that crop.
 const rgba=raw.slice();
 for(let i=0;i<rgba.length;i+=4){
  if(raw[i]>raw[i+1]+75&&raw[i+2]>raw[i+1]+75)continue;
  for(let c=0;c<3;c++)rgba[i+c]=raw[i+c]*look.skin[c]/[205,152,117][c];
 }
 const before=rgba.slice();
 const ctx={getImageData:(x,y,w,h)=>{assert.deepEqual([x,y,w,h],[283,8,88,156]);return {data:rgba};},
  putImageData:(p,x,y)=>{assert.deepEqual([x,y],[283,8]);assert.equal(p.data,rgba);}};
 faceDetail(ctx,raw,look,mood);
 for(let y=0;y<156;y++)for(let x=0;x<88;x++){
  const i=(y*88+x)*4;
  assert.equal(rgba[i+3],255);
  if(y<7||y>=146||x<4||x>84)assert.deepEqual(rgba.slice(i,i+4),before.slice(i,i+4),'outer crop untouched');
 }
 return rgba;
}
const light={id:'skin-qa',skin:[225,177,140],hair:[40,29,22],cut:2};
const dark={...light,skin:[104,71,52]},bald={...dark,bald:true};
const a=paint(light,0),b=paint(dark,0),c=paint(bald,0);
assert.deepEqual(a,paint(light,0),'face surface is deterministic');
const samples=(im,x,y)=>im[( (y-8)*88+x+44)*4];
assert.ok(samples(a,0,103)>samples(b,0,103)+35,'preserves light/dark complexion');
assert.ok(samples(c,0,35)>samples(b,0,35)+20,'no artificial fringe on bald head');
assert.notDeepEqual(a,paint(light,.875),'expression continues to repaint native features');
for(let cut=0;cut<20;cut++)for(const x of [-35,0,35])assert.ok(Number.isFinite(hairlineAt(x,cut,1234)));
assert.ok(hairlineAt(-20,2,1234)!==hairlineAt(20,2,1234),'part is directional');
assert.ok(slot.ears.geometry.attributes.color.array.every(n=>n>=.45&&n<=1.1),'bounded ear shading');
for(const g of geometries)assert.ok(g.attributes.color.array.every(n=>n>=.29&&n<=1.31),'bounded hair glints');

// Exercise the real arm rig in each celebration, keeping bone lengths
// and position invariants. Verify quaternion continuity and pose reset.
const posed=cloneSkeleton(avatar),root=new T.Group();root.add(posed);
const armSlot={avatar:posed,root,number:9};
const arms=['upper_armR','forearmR','handR','upper_armL','forearmL','handL'].map(n=>posed.getObjectByName(n));
assert.ok(arms.every(Boolean));
const positions=arms.map(n=>n.position.clone()),rest=arms.map(n=>n.quaternion.clone());
for(const primary of [true,false])for(let variant=0;variant<3;variant++){
 let prev=rest.map(q=>q.clone());
 for(let j=0;j<110;j++){
  const t=j/30,join=t<1.4?0:Math.min(1,(t-1.4)/.6);
  celebratePose(armSlot,t,primary,{cheerVariant:variant,join,leftHug:join,rightHug:join});
  for(let i=0;i<arms.length;i++){
   assert.ok(Math.abs(arms[i].quaternion.length()-1)<1e-5,'normalised arm quaternion');
   assert.ok(arms[i].quaternion.toArray().every(Number.isFinite));
   assert.ok(arms[i].position.equals(positions[i]),'unchanged limb length');
   assert.ok(arms[i].quaternion.angleTo(prev[i])<1.35,'no one-frame extreme arm roll');
   prev[i].copy(arms[i].quaternion);
  }
 }
 resetCelebration(armSlot);
 for(let i=0;i<arms.length;i++)assert.ok(arms[i].quaternion.equals(rest[i]),'pose reset restores exact bind quaternion');
}
console.log('PASS: native atlas complexion, hairline and bald scalp, bounded ear/hair colour, continuous celebration arm rig with unchanged bone lengths');

// Contact follows an actual nearby partner through camera-independent
// yaw and mirrored shoulders. Measure the palm on the real loaded GLB.
for(const primary of [true,false])for(const side of [-1,1])for(const yaw of [0,1.2,3.14]){
 const model=cloneSkeleton(avatar),stage=new T.Group();stage.add(model);
 const scale=1.16;model.scale.setScalar(scale);stage.rotation.y=yaw;
 const point=new T.Vector3(primary?side*.87:side*.10,0,primary?.02:.87).applyAxisAngle(new T.Vector3(0,1,0),yaw);
 const partner={x:point.x,z:point.z,height:179,weight:1};
 const slot={avatar:model,root:stage,number:9};
 const pose={cheerVariant:1,cheerSlot:side===1?2:1,join:1,huddle:[partner],gaze:partner};
 const names=side===1?['upper_armL','forearmL','handL']:['upper_armR','forearmR','handR'];
 const joints=names.map(n=>model.getObjectByName(n));
 const bind=joints.map(j=>j.position.clone());
 celebratePose(slot,2.4,primary,pose,scale);
 assert.equal(slot.celebrationContacts,1,'actual shoulder target selects the near arm');
 assert.ok(slot.celebrationGaze,'head turns towards actual teammate');
 stage.updateMatrixWorld(true);
 const palm=joints[2].localToWorld(new T.Vector3(0,.052,0));
 const gap=Math.hypot(palm.x-point.x,palm.z-point.z);
 assert.ok(gap>.20&&gap<.36,'palm approaches outer shirt, not torso centre: '+gap);
 assert.ok(palm.y>1.38&&palm.y<1.78,'contact remains around shoulder/chest');
 const a=joints[0].getWorldPosition(new T.Vector3()),b=joints[1].getWorldPosition(new T.Vector3()),c=joints[2].getWorldPosition(new T.Vector3());
 const flex=b.clone().sub(a).angleTo(c.clone().sub(b));
 assert.ok(flex>.18&&flex<2.65,'bounded elbow bend');
 joints.forEach((j,i)=>assert.ok(j.position.equals(bind[i]),'original arm length preserved'));
 resetCelebration(slot);
 celebratePose(slot,2.4,primary,{...pose,huddle:[{...partner,x:point.x*4,z:point.z*4}]},scale);
 assert.equal(slot.celebrationContacts,0,'distant partner cannot stretch the arm');
 resetCelebration(slot);
}
console.log('PASS: 12 mirrored/rotated real shoulder contacts, safe palm distance, elbow bend, partner gaze, no distant stretching');
const {contactLaneWeight}=await import('../game/celebration-pose.mjs');
const shoulderTarget={id:'partner',x:.90,z:0,height:179,width:1,weight:1};
assert.equal(contactLaneWeight(.18,0,.68,0,[shoulderTarget],shoulderTarget),1,'intended shoulder is not an obstacle');
assert.equal(contactLaneWeight(.18,0,.68,0,[{id:'third',x:.44,z:0,width:1}],shoulderTarget),0,'third torso blocks palm path');
assert.equal(contactLaneWeight(.18,0,.68,0,[{id:'third',x:.44,z:.8,width:1}],shoulderTarget),1,'clear path still allows contact');
const tightModel=cloneSkeleton(avatar),tightRoot=new T.Group();tightRoot.add(tightModel);
const tightSlot={avatar:tightModel,root:tightRoot,number:9};
const tightPose={cheerVariant:1,join:1,huddle:[shoulderTarget],gaze:shoulderTarget,cheerSlot:0};
celebratePose(tightSlot,2.4,true,tightPose,1);
assert.ok(tightSlot.celebrationContacts>0,'near shoulder pat remains');
resetCelebration(tightSlot);
celebratePose(tightSlot,2.4,true,{...tightPose,huddleObstacles:[{id:'third',x:.42,z:0,width:1}]},1);
assert.equal(tightSlot.celebrationContacts,0,'blocked third body suppresses pat on the real rig');
resetCelebration(tightSlot);
console.log('PASS: the real rig relaxes rather than reaching through a third torso');


// Inspect the actual run clips. Only wrist orientation changes here;
// the production run/strike contact times, limbs and translated bones remain.
const {refineGaits}=await import('../game/gait-pose.mjs');
const gaitRaw=JSON.parse(readFileSync(new URL('../game/3d-test/assets/player-03-gaits.json',import.meta.url)));
const gait=refineGaits(gaitRaw);
for(const name of ['Walk','Jog','Sprint']){
 const clip=gait.clips[name],before=gaitRaw.clips[name];
 assert.equal(clip.duration,before.duration);
 for(const n of ['hand.R','hand.L']){
  const raw=before.tracks.find(t=>t[0]===n),out=clip.tracks.find(t=>t[0]===n);
  assert.deepEqual(raw[2],out[2],'same frame timing');
  for(let j=0;j<out[3].length;j+=4){
   const q=new T.Quaternion().fromArray(out[3],j);
   assert.ok(Math.abs(q.length()-1)<1e-5);
   assert.ok(q.angleTo(new T.Quaternion())<.50,'relaxed wrist');
   if(j)assert.ok(q.angleTo(new T.Quaternion().fromArray(out[3],j-4))<.10,'smooth hand swing');
  }
 }
}
console.log('PASS: real walk/jog/sprint wrist motion, original clip timing');

// Registering the same card must not generate a different face or body.
const native={id:'ENG4-A-08',heightCm:184,weightKg:79},registered={...native,id:'PACK-'+native.id};
assert.deepEqual(buildFor(registered),buildFor(native));
assert.deepEqual(paint({...light,id:native.id},.625),paint({...light,id:registered.id},.625));

// Verify the new balance layer against actual action/locomotion tracks,
// including ordinary pass, placed and powerful shots, receiving and turns.
const {fieldBalancePose,resetFieldBalance}=await import('../game/celebration-pose.mjs');
const actData=JSON.parse(readFileSync(new URL('../game/3d-test/assets/player-03-actions.json',import.meta.url)));
const fieldModel=cloneSkeleton(avatar),fieldRoot=new T.Group();fieldRoot.add(fieldModel);
const fieldSlot={avatar:fieldModel,root:fieldRoot},fieldBones=arms.map(a=>fieldModel.getObjectByName(a.name));
const allField=[];fieldModel.traverse(n=>{if(n.isBone)allField.push(n);});
function sampleClip(clip,t){
 for(const [name,prop,times,values] of clip.tracks){
  const bone=fieldModel.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
  if(!bone)continue;
  const n=prop==='rotation'?4:3,index=times.findIndex(x=>x>=t),b=index<0?times.length-1:index,a=Math.max(0,b-1);
  const w=a===b?0:T.MathUtils.clamp((t-times[a])/(times[b]-times[a]),0,1);
  if(prop==='rotation')bone.quaternion.fromArray(values,a*n).slerp(new T.Quaternion().fromArray(values,b*n),w).normalize();
  else bone[prop==='translation'?'position':'scale'].fromArray(values,a*n).lerp(new T.Vector3().fromArray(values,b*n),w);
 }
}
let fieldFrames=0;
for(const [mode,opts] of [['shot',{}],['shot',{placed:true}],['pass',{quick:true}],['pass',{}],['receive',{}],['dribble',{cut:.1,bank:0}],['dribble',{cut:.9,bank:.15}],['dribble',{cut:.9,bank:-.15}]]){
 const clip=mode==='dribble'?gait.clips.Jog:actData.clips[mode==='receive'?'Trap':'Kick_R'];
 let last=null;
 for(let i=0;i<=90;i++){
  resetFieldBalance(fieldSlot);
  const t=clip.duration*i/90;
  sampleClip(clip,t);
  const original=allField.map(b=>[b.position.clone(),b.quaternion.clone(),b.scale.clone()]);
  const age=mode==='receive'?t:t-.45;
  const applied=fieldBalancePose(fieldSlot,mode,{...opts,age,phase:i/90,speed:4.3,drive:.42});
  if(applied){
   fieldFrames++;
   fieldRoot.updateMatrixWorld(true);
   for(let j=0;j<6;j+=3){
    const [a,b,c]=fieldBones.slice(j,j+3).map(n=>n.getWorldPosition(new T.Vector3()));
    const flex=b.clone().sub(a).angleTo(c.clone().sub(b));
    assert.ok(flex<2.95&&Number.isFinite(flex),'no overfolded arm '+mode+' '+flex);
    assert.ok(fieldBones[j+2].quaternion.angleTo(new T.Quaternion())<2.8,'bounded wrist: '+mode);
    assert.ok(c.distanceTo(a)<.67,'unchanged reach');
   }
  }
  const current=fieldBones.map(b=>b.quaternion.clone());
  current.forEach((q,k)=>{
   assert.ok(Math.abs(q.length()-1)<1e-5);
   if(last)assert.ok(q.angleTo(last[k])<.55,'continuous '+mode+' '+i+' '+k+' '+q.angleTo(last[k]));
  });
  last=current;
  allField.forEach((bone,k)=>{
   const [pos,q,scale]=original[k];
   assert.ok(bone.position.equals(pos)&&bone.scale.equals(scale),'no skeletal length or scale changes');
   if(!fieldBones.includes(bone))assert.ok(bone.quaternion.equals(q),'all non-arm joints stay untouched');
  });
  resetFieldBalance(fieldSlot);
  allField.forEach((bone,k)=>assert.ok(bone.quaternion.equals(original[k][1]),'reset on paused redraw or action change'));
 }
}
assert.ok(fieldFrames>300);
console.log('PASS: '+fieldFrames+' real-clip active balance frames; shot/pass/receive/dribble turn, normalised joints, no geometry or foot/ball timing changes');

// Exercise real action changes and return to the normal gait at 60Hz.
let prevArm;
for(let i=0;i<64;i++){
 resetFieldBalance(fieldSlot);
 sampleClip(gait.clips.Jog,.25);
 const mode=i<20?'dribble':i<35?'shot':null;
 fieldBalancePose(fieldSlot,mode,{dt:1/60,age:0,speed:4.3,drive:.42});
 const current=fieldBones.map(b=>b.quaternion.clone());
 if(prevArm)current.forEach((q,k)=>assert.ok(q.angleTo(prevArm[k])<=.185,'bounded arm transition '+i+' '+k));
 prevArm=current;
}
resetFieldBalance(fieldSlot);
const baseArms=fieldBones.map(b=>b.quaternion.clone());
assert.ok(baseArms.every((q,k)=>q.angleTo(prevArm[k])<.02),'returns to normal gait');
console.log('PASS: 64 streamed action-change and fade-out frames at 60Hz');

// A cached face buffer must render exactly the same as a fresh readback.
// Reuse it repeatedly without accumulating any expression or changing the
// player identity. This verifies the optimisation without relying on FPS.
const prepared={data:new Uint8ClampedArray(raw.length)};
const cachedNeutral=raw.slice();
let reads=0;
const ctx={getImageData(){reads++;return {data:cachedNeutral.slice()};},putImageData(p){this.painted=p.data.slice();}};
for(const mood of [0,.25,.625,.875,.125,0,-.5,0]){
 const look={...light,id:'ENG3-A-04'};
 faceDetail(ctx,raw,look,mood);
 const expected=ctx.painted;
 prepared.data.set(cachedNeutral);
 faceDetail(ctx,raw,look,mood,283,prepared);
 assert.deepEqual(ctx.painted,expected);
}
assert.equal(reads,8,'cached path does not read canvas');
const expressionIds=new Set();
for(let i=0;i<20;i++){
 const id='identity-qa-'+i,series=Array.from({length:355},(_,t)=>celebrationSmile(t*10,3550,1,9,false,id));
 assert.deepEqual(series,Array.from({length:355},(_,t)=>celebrationSmile(t*10,3550,1,9,false,'PACK-'+id)));
 expressionIds.add(series.join(','));
}
assert.ok(expressionIds.size>5,'player-specific reaction timing');
console.log('PASS: repeated cached face paint bit-equivalent, no extra pixel reads, stable individual celebration expressions');

// Phase 6 reference digest generated from the unoptimised faceDetail.
// Test 96 deterministic identities, skin tones, hairlines and expressions.
const {prepareFaceMath,paintExpression}=await import('../game/player-look.mjs');
const referenceRaw=new Uint8ClampedArray(88*156*4);
for(let i=0;i<referenceRaw.length;i+=4){referenceRaw[i]=80+(i*13)%160;referenceRaw[i+1]=45+(i*19)%140;referenceRaw[i+2]=20+(i*7)%120;referenceRaw[i+3]=255;}
assert.strictEqual(prepareFaceMath(),prepareFaceMath(),'share immutable mask buffer');
const hash=createHash('sha256'),refCtx={putImageData(){}};
for(let n=0;n<12;n++)for(const mood of [0,.2,.4,.5,.625,.8,1,-.5]){
 const look={id:'ENG3-A-'+n,skin:[105+n*10,72+n*8,56+n*6],hair:[33+n*2,28,16],cut:n%7,bald:n%4===0,identity:{confidence:.7,beard:.4}};
 const p={data:referenceRaw.slice()};faceDetail(refCtx,referenceRaw,look,mood,283,p);hash.update(p.data);
}
assert.equal(hash.digest('hex'),'b00b8ed39beb1cd5a38d29e4328373cc245085b7aa0933b0ad6f744a106e1da8','phase 6 face pixels unchanged');
const expressionCache=new Map(),basePatch={data:referenceRaw.slice()},workPatch={data:referenceRaw.slice()};
for(const mood of [0,.25,.625,.875,.25,0,-.5,0]){
 const previous=expressionCache.has(mood),look={...light,id:'cache-qa'};
 assert.equal(paintExpression(ctx,referenceRaw,look,mood,283,basePatch,workPatch,expressionCache),previous);
 const expected={data:referenceRaw.slice()};faceDetail(refCtx,referenceRaw,look,mood,283,expected);
 assert.deepEqual(expected.data,workPatch.data,'cached expression pixels');
}
expressionCache.clear(); // switching identity invalidates the four-slot cache
for(let i=0;i<=20;i++)paintExpression(refCtx,referenceRaw,light,i/20,283,basePatch,workPatch,expressionCache);
assert.ok(expressionCache.size<=10,'bounded per-face expression memory');
console.log('PASS: 96 exact phase-6 pixel outputs, repeated expression cache and bounded memory');

// Exercise the regular jersey/face atlas as well as the close-up patch.
// The first live shader upload calls applyLook at both compact and full size.
const {applyLook,prepareLook}=await import('../game/player-look.mjs');
const atlasHash=createHash('sha256'),unchanged=createHash('sha256');
for(const width of [256,512]){
 const height=Math.round(1199*width/1312),data=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<data.length;i+=4){data[i]=100+(i*13)%140;data[i+1]=65+(i*19)%110;data[i+2]=35+(i*7)%100;data[i+3]=255;}
 const ctx={canvas:{width,height},putImageData(){}},regions=prepareLook(ctx,{width,height,data});
 for(let n=0;n<5;n++){
  const look={id:'atlas-'+n,skin:[115+n*25,80+n*20,55+n*15],hair:[33,28,16],cut:n,bald:n===4};
  const image={width,height,data:data.slice()};
  applyLook(ctx,look,image,regions);
  atlasHash.update(image.data);
  // Only the projected forearms can change. The rest of the atlas,
  // including the wrists and upper arms, must match the stage 6 build.
  for(let j=0;j<height;j++){
   const y=(j+.5)*1199/height;
   if(y<=386||y>=538)continue;
   for(let i=0;i<width;i++){
    const x=(i+.5)*1312/width,d=Math.abs(x-(x>656?983:327));
    if(d>140&&Math.abs(d-155-(y-360)*.48)<40){
     const k=(j*width+i)*4;
     image.data.fill(0,k,k+3);
    }
   }
  }
  unchanged.update(image.data);
 }
}
assert.equal(unchanged.digest('hex'),'c99fdfee7c4b3c3bb82bd9d60151686e5d9fa5006bfe519e1b08146e63e20931','unchanged pixels outside forearm strips');
assert.equal(atlasHash.digest('hex'),'5b8bc99100b5e2ba1694a61d16394ee60241b555ef94c627e0ab5fb908346699','regular 256/512 atlas with forearm relief');
console.log('PASS: 10 normal jersey/face atlas renders, compact/full sizes and localized forearm relief');

// The group camera may substitute the existing medium body only where
// it is a disconnected island. Exercise all three real head paths.
{
 const {huddleLayout}=await import('../game/match-3d.mjs');
 const {buildApprovedGeometry,unpackApprovedHead}=await import('../game/approved-head.mjs');
 const {approvedHeadData}=await import('../game/approved-head-data.mjs');
 const raw=skinOf(avatar).geometry,medium=raw.clone();
 const meta=JSON.parse(readFileSync(new URL('../game/3d-test/assets/player-03-lod.json',import.meta.url)));
 const bytes=readFileSync(new URL('../game/3d-test/assets/player-03-lod.bin',import.meta.url)),level=meta.levels.medium;
 medium.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,bytes.byteOffset+level.offset,level.count),1));
 const layout=huddleLayout(medium),approved=buildApprovedGeometry(T,raw,raw,unpackApprovedHead(approvedHeadData));
 function rigid(g,i){return g.attributes.skinIndex.getX(i)===4&&g.attributes.skinWeight.getX(i)===1;}
 function island(g,head){
  const out=[],ids=g.index.array;
  for(let k=0;k<(g.groups[0]?.count??ids.length);k+=3){
   const h=rigid(g,ids[k]);
   assert.equal(rigid(g,ids[k+1]),h);assert.equal(rigid(g,ids[k+2]),h);
   if(h===head)out.push(ids[k],ids[k+1],ids[k+2]);
  }
  return out;
 }
 const body=island(medium,false);
 for(const source of [raw,portrait.mesh,approved]){
  const original=source.index.array.slice(),compact=layout(source);
  assert.equal(layout(source),compact);
  assert.deepEqual(original,source.index.array);
  assert.deepEqual(island(compact,false),body);
  assert.deepEqual(island(compact,true),island(source,true));
  assert.equal(compact.groups.length,source.groups.length);
  for(const [key,attr] of Object.entries(source.attributes))assert.equal(compact.attributes[key],attr);
  assert.ok(compact.index.count<source.index.count-19000);
  if(source.groups.length){
   const ids=compact.index.array.slice(compact.groups[1].start);
   assert.equal(ids.length,compact.groups[1].count);
   assert.equal(compact.groups[1].materialIndex,1);
   if(source===portrait.mesh)assert.deepEqual(ids,original.slice(source.groups[1].start));
   else assert.deepEqual(ids.slice(-300),original.slice(-300),'exact fitted collar');
  }
 }
 let released=0;
 layout(approved).addEventListener('dispose',()=>released++);
 approved.dispose();medium.dispose();assert.equal(released,1);
}

// Exercise both sleeve and elbow supports on the real shirt topology.
// Sample a ring around each sleeve in 3D, independent of camera angle.
{
 const {prepareShoulders,poseShoulders}=await import('../game/shoulder-rig.mjs');
 const {twoJointRig}=await import('../game/match-3d.mjs');
 const template=cloneSkeleton(avatar),source=skinOf(template);
 source.geometry=source.geometry.clone();
 const {position,skinIndex:j,skinWeight:w}=source.geometry.attributes;
 const rings=[5,8].map(arm=>{
  const ids=[];
  for(let i=0;i<position.count;i++){
   if(Math.abs(position.getY(i)-1.44715)<.0001&&j.getX(i)===arm)ids.push(i);
  }
  assert.equal(ids.length,26);
  return ids;
 });
 const sections=[5,8].map(arm=>[1.18756,1.14870,1.10984,1.07876,1.04767,1.01658,.98549,.9544].map(y=>{
  const ids=[];
  for(let i=0;i<position.count;i++){
   if(Math.abs(position.getY(i)-y)<.0001&&(j.getX(i)===arm+1||j.getY(i)===arm+1))ids.push(i);
  }
  assert.equal(ids.length,26,'full arm section at '+y);
  return ids;
 }));
 const original=position.array.slice();
 prepareShoulders(source);
 const fitted=position.array.slice();
 prepareShoulders(source);
 assert.deepEqual(position.array,fitted);
 assert.equal(source.skeleton.bones.length,33);
 assert.ok(twoJointRig(w));
 for(let i=0;i<position.count;i++){
  assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);
  assert.ok(j.getX(i)<33&&j.getY(i)<33);
  const seam=(i>=2536&&i<2562)||(i>=3041&&i<3067);
  if(!seam&&i<5339&&(original[i*3+1]<1.30||original[i*3+1]>1.54))
   for(let a=0;a<3;a++)assert.equal(position.array[i*3+a],original[i*3+a]);
 }
 const model=cloneSkeleton(template),root=new T.Group(),skin=skinOf(model);
 root.add(model);
 const slot={avatar:model,root,skin};
 const xyz=position.clone();
 sculpt(position,xyz,buildFor({id:'sleeve-test'}));
 skin.geometry=skin.geometry.clone().setAttribute('position',xyz);
 const point=new T.Vector3();
 // Opposite points on a cross-section must stay separated even when
 // the outer seam and the top of the chest are facing the camera.
 const diameters=ids=>{
  const result=[];
  for(const i of ids){
   const a=new T.Vector3().fromBufferAttribute(xyz,i);
   let diameter=0,other;
   for(const k of ids){
    const d=point.fromBufferAttribute(xyz,k).distanceTo(a);
    if(d>diameter){diameter=d;other=k;}
   }
   result.push([i,other,diameter]);
  }
  return result;
 };
 const edges=rings.map(diameters);
 const elbows=sections.flatMap(side=>side.slice(0,2).map(diameters));
 for(const side of sections){
  const widths=side.slice(2).map(ids=>Math.max(...diameters(ids).map(d=>d[2])));
  for(let i=1;i<widths.length;i++){
   const ratio=widths[i]/widths[i-1];
   assert.ok(ratio>.84&&ratio<1,'gradual forearm taper to the hand: '+ratio);
  }
  assert.ok(widths.at(-1)>.047&&widths.at(-1)<.054,'wrist proportions');
 }
 const at=i=>skin.applyBoneTransform(i,new T.Vector3().fromBufferAttribute(xyz,i));
 // The last neck row and the top shirt row blend in the same ratio,
 // in opposite joint order so the group camera retains both islands.
 for(let i=729;i<888;i++){
  assert.equal(j.getX(i),i<846?4:3);
  if(i<779)assert.equal(w.getX(i),1,'shared head seam');
  else{
   assert.equal(j.getY(i),i<846?3:4);
   assert.ok(Math.abs((i<846?w.getX(i):w.getY(i))-.28)<1e-6);
  }
 }
 skin.geometry.computeVertexNormals();
 smoothNeck(skin.geometry);
 const normal=skin.geometry.attributes.normal;
 for(let i=729;i<930;i++){
  point.fromBufferAttribute(normal,i);
  assert.ok(Math.abs(point.length()-1)<1e-5&&point.y>0,'no downward spikes from the neck cap');
 }
 const seams=[];
 const index=skin.geometry.index.array;
 for(let k=0;k<index.length;k+=3){
  for(let d=0;d<3;d++){
   const a=index[k+d],b=index[k+(d+1)%3];
   for(const start of [2057,2562]){
    if(a>=start&&a<start+37&&b>=start+37&&b<start+63){
     seams.push([a,b,point.fromBufferAttribute(xyz,a).distanceTo(new T.Vector3().fromBufferAttribute(xyz,b))]);
    }
   }
  }
 }
 assert.ok(seams.length>=48,'both complete sleeve seams');
 const cap=skin.skeleton.bones[17];
 assert.notEqual(cap,source.skeleton.bones[17]);
 poseShoulders(slot);
 const rest=cap.position.clone();
 const hinges=skin.skeleton.bones.slice(19,21);
 const neutral=hinges.map(b=>b.quaternion.clone());
 assert.deepEqual(hinges.map(b=>b.name),['elbowR','elbowL']);
 assert.notEqual(hinges[0],source.skeleton.bones[19]);
 let min=1,minElbow=1,maxStrain=1;
 for(const style of ['wings','fists','sky','jump','badge','clap','ear','corner','knees','punch']){
  for(let i=1;i<350;i+=2){
   celebratePose(slot,i/100,true,{celebrationStyle:style});
   poseShoulders(slot);
   root.updateMatrixWorld(true);
   if(style==='sky'&&i===121)assert.ok(cap.position.y>rest.y+.03);
   for(const [a,b,width] of seams)maxStrain=Math.max(maxStrain,at(a).distanceTo(at(b))/width);
   for(const ring of edges)for(const [a,b,width] of ring)min=Math.min(min,at(a).distanceTo(at(b))/width);
   for(const ring of elbows)for(const [a,b,width] of ring)minElbow=Math.min(minElbow,at(a).distanceTo(at(b))/width);
   for(const i of [6,9]){
    const q=skin.skeleton.bones[i].quaternion;
    // +Y follows the bone axis. Forearm roll must not count as flexion.
    assert.ok(1-2*(q.x*q.x+q.z*q.z)>Math.cos(2.32),style+' elbow overfold');
   }
  }
 }
 assert.ok(min>.85,'collapsed sleeve '+min);
 assert.ok(maxStrain<1.35,'stretched sleeve seam '+maxStrain);
 assert.ok(minElbow>.80,'collapsed elbow '+minElbow);
 resetCelebration(slot);poseShoulders(slot);
 assert.ok(cap.position.equals(rest),'seek back to neutral');
 hinges.forEach((b,i)=>assert.ok(b.quaternion.angleTo(neutral[i])<.001,'reset elbow'));
 assert.ok(source.skeleton.bones[17].position.equals(source.skeleton.bones[5].position));
 for(const side of [-1,1]){
  const behind={x:side*.62,z:-.53,height:179,weight:1};
  celebratePose(slot,2.8,true,{cheerVariant:0,join:1,huddle:[behind]});
  assert.equal(slot.celebrationContacts,0,'no shoulder tap behind the player');
  resetCelebration(slot);
 }
 // Use the actual skinned pads, not only the rotation controls. The
 // last ring on each digit is the fingertip in the Player 03 atlas.
 const palmFrame=new T.Matrix4();
 const digits=skin.skeleton.bones.slice(21,31);
 const sample=(style,t=1.18,primary=true)=>{
  celebratePose(slot,t,primary,{celebrationStyle:style,cheerVariant:1});
  poseShoulders(slot);root.updateMatrixWorld(true);
 };
 const tips=hand=>{
  palmFrame.copy(skin.skeleton.bones[hand].matrixWorld).invert();
  const first=hand===7?5439:5787;
  return [0,1,2,3].map(k=>{
   const centre=new T.Vector3();
   for(let v=0;v<12;v++)centre.add(at(first+k*48+36+v));
   return centre.multiplyScalar(1/12).applyMatrix4(palmFrame).y;
  });
 };
 // Compare the actual skinned central pad and edges in wrist space.
 // A rigid translation or a changed elbow pose cannot pass both tests.
 const padShape=hand=>{
  palmFrame.copy(skin.skeleton.bones[hand].matrixWorld).invert();
  const sign=hand===7?1:-1,base=hand===7?5339:5687;
  const local=k=>at(base+k).clone().applyMatrix4(palmFrame);
  return {
   depth:1000*local(55).dot(new T.Vector3(sign*.360994,0,.932568)),
   width:1000*local(51).distanceTo(local(59))
  };
 };
 for(const hand of [7,10]){
  for(const [style,time,primary] of [['fists',1,true],['clap',1+Math.PI/11.1,true],['clap',.39+3*Math.PI/10.8,false]]){
   sample(style,time,primary);
   const compressed=padShape(hand);
   const helper=skin.skeleton.bones[hand===7?31:32];
   assert.ok(helper.scale.z<1&&helper.scale.x>1);
   helper.scale.set(1,1,1);
   root.updateMatrixWorld(true);
   const rest=padShape(hand);
   assert.ok(rest.depth-compressed.depth>.65&&rest.depth-compressed.depth<1.6,'soft pad pressure');
   assert.ok(compressed.width-rest.width>1&&compressed.width-rest.width<4.5,'soft pad widening');
   sample(style,time,primary);
   assert.deepEqual(padShape(hand),compressed,'repeatable pressure after rewind');
   sample('clap',1.12);
   assert.ok(helper.scale.equals(new T.Vector3(1,1,1)),'pressure released when palms separate');
  }
  sample('fists');const fist=tips(hand);
  assert.ok(fist.every(y=>y>.032&&y<.057),'fold the four pads into the palm');
  sample('sky');const sky=tips(hand);
  assert.ok(sky[3]>.12&&sky.slice(0,3).every(y=>y<.063),'only the index points up');
  sample('clap',1+Math.PI/11.1);
  assert.ok(tips(hand).every(y=>y>.12),'unfold fingers at the clap');
  sample('fists');assert.deepEqual(tips(hand),fist,'rewind reaches the same hand pose');
 }
 for(const primary of [true,false]){
  const t=primary?1+Math.PI/11.1:.39+3*Math.PI/10.8;
  sample('clap',t,primary);
  const chest=skin.skeleton.bones[3];
  palmFrame.copy(chest.matrixWorld).invert();
  for(const [start,side] of [[5339,-1],[5687,1]]){
   let near=Infinity;
   for(let k=0;k<348;k++){
    const x=side*at(start+k).applyMatrix4(palmFrame).x;
    assert.ok(x>-.001,'hands stay on their own sides during a clap');
    if(k<100)near=Math.min(near,x);
   }
   assert.ok(near<.005,'palm reaches the clap plane');
  }
 }
 // The overhead clap is interrupted well before the final beat when
 // teammates arrive. Check both actors *during* this blend, including
 // partial crowd weights, with the actual hands in moving chest space.
 for(const primary of [true,false])for(const join of [0,.05,.24,.52,.83,1]){
  for(let f=70;f<=151;f++){
   const t=f/60;
   celebratePose(slot,t,primary,{celebrationStyle:'clap',cheerVariant:1,
     huddle:[],join:join*T.MathUtils.smoothstep(t,1.53,2.06),crowd:join*.92});
   poseShoulders(slot);root.updateMatrixWorld(true);
   palmFrame.copy(skin.skeleton.bones[3].matrixWorld).invert();
   for(const [start,side] of [[5339,-1],[5687,1]]){
    for(let k=40;k<348;k+=3){
     assert.ok(side*at(start+k).applyMatrix4(palmFrame).x>-.001,'crossed clap on release');
    }
   }
  }
 }
 resetCelebration(slot);
 assert.ok(digits.every(b=>b.quaternion.equals(new T.Quaternion())),'no residual curl on resume');
 assert.ok(source.skeleton.bones.slice(21,31).every(b=>b.quaternion.w===1),'independent hand rig per avatar');
 for(const i of [31,32]){
  const pad=skin.skeleton.bones[i],original=source.skeleton.bones[i];
  assert.notEqual(pad,original);
  assert.ok(pad.quaternion.equals(original.quaternion),'palm axes preserved on resume');
  for(const b of [pad,original])assert.ok(b.scale.equals(new T.Vector3(1,1,1)),'no residual palm pressure');
 }
 console.log('PASS: actual finger pad positions, mirrored claps, replay and reset');
 console.log('PASS: ten celebrations, both sleeves, tapered forearms, elbow thickness and rear reach limit');
}
