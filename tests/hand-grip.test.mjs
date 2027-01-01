import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildFor,sculpt} from '../game/player-shape.mjs';
import {prepareShoulders,poseShoulders} from '../game/shoulder-rig.mjs';
import {celebratePose,resetCelebration} from '../game/celebration-pose.mjs';
import {buildApprovedGeometry,unpackApprovedHead,buildApprovedMeshData,packApprovedMesh,attachApprovedGeometry} from '../game/approved-head.mjs';
import {approvedHeadData} from '../game/approved-head-data.mjs';

// Use the match skeleton and geometry. Skip only image decoding in Node.
const glb=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
glb.fill(32,20,end).write(JSON.stringify(data),20);
const {scene:avatar}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
const root=new T.Group(),slot={root,avatar};
root.add(avatar);
avatar.traverse(node=>{if(node.isSkinnedMesh)slot.skin=node;});
const {skin}=slot;
prepareShoulders(skin);
const raw=skin.geometry.attributes.position,fit=raw.clone(),index=skin.geometry.index.array;
sculpt(raw,fit,buildFor({id:'grip',heightCm:179,weightKg:74}));
skin.geometry.setAttribute('position',fit);

// The field mesh has six closed islands per hand. Measure in wrist-local mm,
// reflecting the left hand so both sides can use the same contact checks.
const fingers=[100,148,196,244],thumb=292;
const thumbBones=['thumbR','thumbL'].map(name=>avatar.getObjectByName(name));
const neutral=thumbBones.map(bone=>bone.position.clone());
const hands=[[5339,7],[5687,10]].map(([start,joint])=>{
 const points=Array.from({length:348},()=>new T.Vector3());
 const surface=(from,to)=>{
  const faces=[];
  for(let i=0;i<index.length;i+=3){
   const a=index[i]-start;
   if(a>=from&&a<to)faces.push(new T.Triangle(points[a],points[index[i+1]-start],points[index[i+2]-start]));
  }
  return faces;
 };
 return {points,start,joint,palm:surface(0,100),digits:fingers.map(i=>surface(i,i+48)),thumb:surface(thumb,348)};
});
function pose(t,celebrationStyle='fists'){
 celebratePose(slot,t,true,{celebrationStyle});
 poseShoulders(slot);
 root.updateMatrixWorld(true);
 for(const {points,start,joint} of hands){
  const inv=skin.skeleton.bones[joint].matrixWorld.clone().invert().multiply(skin.matrixWorld);
  points.forEach((p,i)=>{
   skin.applyBoneTransform(start+i,p.fromBufferAttribute(fit,start+i)).applyMatrix4(inv).multiplyScalar(1000);
   if(joint===10)p.x=-p.x;
  });
 }
}

// An odd crossing count puts the vertex inside the other closed surface.
// Signed distance distinguishes light contact from a pad buried in a finger.
function clearance(points,faces,closed=true){
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(.97,.171,.21).normalize()),hit=new T.Vector3();
 let min=Infinity;
 for(const point of points){
  let d=Infinity,inside=false;
  ray.origin.copy(point);
  for(const face of faces){
   d=Math.min(d,face.closestPointToPoint(point,hit).distanceToSquared(point));
   if(closed&&ray.intersectTriangle(face.a,face.b,face.c,false,hit))inside=!inside;
  }
  min=Math.min(min,Math.sqrt(d)*(inside?-1:1));
 }
 return min;
}

// Signed vertex distances alone miss a crossing between two long
// triangle edges. The web and palm legitimately share edge endpoints.
function crosses(a,b){
 const ray=new T.Ray(),hit=new T.Vector3();
 function pierces(p,q,f){
  if(f.a===p||f.b===p||f.c===p||f.a===q||f.b===q||f.c===q)return false;
  ray.origin.copy(p);
  const length=ray.direction.subVectors(q,p).length();
  ray.direction.normalize();
  return ray.intersectTriangle(f.a,f.b,f.c,false,hit)&&p.distanceTo(hit)<length;
 }
 const cuts=(f,g)=>pierces(f.a,f.b,g)||pierces(f.b,f.c,g)||pierces(f.c,f.a,g);
 // Sort by the first possible point of contact, so the dense whole-hand
 // sweep only visits nearby faces and tests each pair once.
 function sorted(faces){
  return faces.map(f=>({f,box:new T.Box3().setFromPoints([f.a,f.b,f.c])}))
    .sort((x,y)=>x.box.min.x-y.box.min.x);
 }
 const left=sorted(a),right=a===b?left:sorted(b);
 for(let i=0;i<left.length;i++){
  const {f,box}=left[i];
  for(let k=a===b?i+1:0;k<right.length;k++){
   const other=right[k];
   if(other.box.min.x>box.max.x)break;
   if(!box.intersectsBox(other.box))continue;
   if(cuts(f,other.f)||a===b&&cuts(other.f,f))return true;
  }
 }
 return false;
}

// The shader interpolates across the nail plate. Check both sides of
// each ring, including the thumbnail that wraps through angle zero.
function checkNail(coord,start,width){
 let center=false,under=false;
 for(let i=start;i<start+width;i++){
  if(coord.getX(i)<.2)center=true;
  if(coord.getX(i)>.9)under=true;
 }
 assert.ok(center&&under,'missing nail center or pad on ring '+start);
}

test('both field hands have a nail bed on each distal segment',()=>{
 const {nailCoord}=skin.geometry.attributes;
 for(const {start} of hands)for(const offset of [...fingers,thumb]){
  const width=offset===thumb?14:12,tip=start+offset+3*width;
  checkNail(nailCoord,tip,width);
  for(let i=tip;i<tip+width;i++){
   assert.ok(nailCoord.getY(i-width)<.3&&nailCoord.getY(i)>.9,'incomplete nail span');
  }
 }
});

test('palm coordinates mirror across wrists and stay off the back of the hand',()=>{
 const {nailCoord:detail,skinIndex:j}=skin.geometry.attributes;
 assert.ok(detail.array instanceof Uint8Array&&detail.normalized&&detail.itemSize===2);
 for(let r=0;r<5;r++){
  for(let k=0;k<=10;k++){
   const right=5339+20*r+(10+k)%20,left=5687+20*r+(20-k)%20;
   assert.equal(j.getX(right),7);
   assert.equal(j.getX(left),10);
   assert.equal(detail.getX(right),detail.getX(left));
   assert.equal(detail.getY(right),detail.getY(left));
   if(r>0)assert.ok(detail.getY(right)>detail.getY(right-20));
   if(k>0)assert.ok(detail.getX(right)>detail.getX(5339+20*r+9+k));
  }
  for(const {start} of hands)for(let k=1;k<10;k++)assert.equal(detail.getY(start+20*r+k),0);
 }
});

test('a closed fist seats all four pads against the palm and rests the thumb across the fingers',()=>{
 pose(1);
 for(const {points,palm,digits,joint} of hands){
  for(const start of fingers){
   const gap=clearance(points.slice(start+36,start+48),palm);
   assert.ok(gap>=0&&gap<2,`hand ${joint}, finger ${start}, palm gap ${gap} mm`);
  }
  const gap=Math.min(...digits.map(faces=>clearance(points.slice(thumb+42),faces)));
  assert.ok(gap>=0&&gap<3,`hand ${joint}, thumb gap ${gap} mm`);
 }
 for(const start of [...fingers,thumb]){
  const n=start===thumb?14:12;
  const [right,left]=hands.map(({points})=>{
   const ring=points.slice(start+3*n,start+4*n);
   return ring.reduce((p,v)=>p.add(v),new T.Vector3()).divideScalar(n);
  });
  assert.ok(right.distanceTo(left)<1,'mirrored fingertip '+start);
 }
});

test('both thumbs clear the moving fingers while closing and releasing',()=>{
 for(const start of [.25,1.88])for(let frame=0;frame<=15;frame++){
  const t=start+frame/30;
  pose(t);
  for(const {points,digits,thumb:surface,joint} of hands){
   const pad=points.slice(thumb+14);
   const gap=Math.min(clearance(points.slice(100,thumb),surface),...digits.map(faces=>clearance(pad,faces)));
   assert.ok(gap>=0,`hand ${joint} at ${t}s, thumb clearance ${gap} mm`);
   for(const finger of digits){
    assert.ok(!crosses(surface,finger)&&!crosses(finger,surface),`hand ${joint} at ${t}s, crossing thumb`);
   }
  }
 }
});

test('leaving a celebration restores both thumb pivots',()=>{
 pose(1);
 resetCelebration(slot);
 thumbBones.forEach((bone,i)=>assert.ok(bone.position.distanceTo(neutral[i])<1e-7,bone.name));
});

// Each triangle edge must have exactly one opposite. Also walk the mesh:
// individual capped fingers would pass the edge test despite a visible seam.
function checkWeb(links,start,faceCount){
 for(const [a,neighbors] of links)for(const b of neighbors){
  assert.ok(links.get(b)?.has(a),`open hand edge ${a} to ${b}`);
 }
 const palm=new Set([start]);
 for(const i of palm)for(const n of links.get(i))palm.add(n);
 for(const f of [...fingers,thumb]){
  const width=f===thumb?14:12;
  assert.ok(palm.has(start+f+3*width),'detached fingertip '+f);
  for(let k=0;k<width;k++)assert.ok(!links.has(start+f+k),'field root under the web');
 }
 const unused=Array.from({length:100},(_,i)=>start+i).filter(i=>!links.has(i));
 assert.equal(unused.length,4,'unexpected number of palm samples under the thumb');
 assert.equal(palm.size,links.size,'stray hand island');
 // One closed, genus-zero surface has V-E+F = 2 and 2E = 3F.
 assert.equal(faceCount,2*links.size-4,'unexpected hole through the web');
}

test('all five portrait fingers share a closed palm without crossing',t=>{
 const base=skin.geometry,source=base.clone().setAttribute('position',raw);
 base.computeVertexNormals();
 const g=buildApprovedGeometry(T,base,source,unpackApprovedHead(approvedHeadData));
 skin.geometry=g;
 t.after(()=>{skin.geometry=base;g.dispose();source.dispose();});
 const {position,normal,uv,color,nailCoord,skinWeight:w,skinIndex:j}=g.attributes,ids=g.index.array;
 const first=fit.count+g.userData.approvedHead.vertices;
 // Test the actual worker payload on a fully prepared, coloured rig too.
 // A raw bind-pose test would skip the extra finger rings entirely.
 const data=buildApprovedMeshData(unpackApprovedHead(approvedHeadData),raw.array,fit.array,base.index.array);
 const packed=packApprovedMesh(data,fit.count);
 const live=attachApprovedGeometry(T,base,packed);
 t.after(()=>live.dispose());
 assert.deepEqual(live.index.array,g.index.array);
 assert.deepEqual(live.groups,g.groups);
 assert.deepEqual(live.index.array.subarray(live.groups[1].start),packed.indices.subarray(packed.bodyCount));
 for(const key of Object.keys(g.attributes))assert.deepEqual(live.attributes[key].array,g.attributes[key].array,key);
 // Four 12-wide fingers and a 14-wide thumb, each with eight
 // additional sections and a single pole beyond the terminal ring.
 const widths=[12,12,12,12,14],count=widths.reduce((n,width)=>n+8*width+1,0);
 const webCount=39;
 assert.equal(position.count,first+2*(count+webCount));
 const portraits=hands.map(({start,joint},side)=>{
  const extra=first+side*count,bridge=first+2*count+side*webCount;
  const points=new Map(),links=new Map(),pads=widths.map(()=>[]);
  const hand=[],digits=[],palm=[];
  const inside=i=>i>=start&&i<start+348||i>=extra&&i<extra+count||i>=bridge&&i<bridge+webCount;
  const digit=i=>{
   if(i>=start+100&&i<start+348)return Math.min(4,Math.floor((i-start-100)/48));
   if(i>=extra&&i<extra+count)return Math.min(4,Math.floor((i-extra)/(8*12+1)));
   return -1;
  };
  const at=i=>{
   if(!points.has(i))points.set(i,new T.Vector3());
   return points.get(i);
  };
  for(let k=0;k<g.groups[0].count;k+=3){
   const a=ids[k],b=ids[k+1],c=ids[k+2];
   if(!inside(a)&&!inside(b)&&!inside(c))continue;
   assert.ok(inside(a)&&inside(b)&&inside(c),'hand joined to an unrelated surface');
   const face=new T.Triangle(at(a),at(b),at(c));
   hand.push(face);
   const names=[digit(a),digit(b),digit(c)];
   if(names.every(d=>d<0))palm.push(face);
   if(names.some(d=>d>=0&&d<4)&&!names.includes(4))digits.push(face);
   for(const [x,y] of [[a,b],[b,c],[c,a]]){
    if(!links.has(x))links.set(x,new Set());
    assert.ok(!links.get(x).has(y),'duplicate directed hand edge');
    links.get(x).add(y);
   }
  }
  checkWeb(links,start,hand.length);
  // The two hands sample separate portions of the kit. A missing UV or
  // tint on even one shared vertex produces a contrasting triangle.
  const patch=new T.Box2(),sample=new T.Vector2();
  for(let i=start;i<start+thumb;i++)patch.expandByPoint(sample.fromBufferAttribute(uv,i));
  for(let i=bridge;i<bridge+webCount;i++){
   assert.ok(patch.containsPoint(sample.fromBufferAttribute(uv,i)),'web outside its skin patch');
   const tint=[color.getX(i),color.getY(i),color.getZ(i)];
   assert.ok(Math.min(...tint)>.5&&Math.max(...tint)-Math.min(...tint)<.05,'discoloured web');
   assert.equal(nailCoord.getY(i),0,'nail on the web');
  }
  const firstJoint=joint===7?21:26,pressure=31+side;
  for(const [offset,n] of [[extra,count],[bridge,webCount]])for(let i=offset;i<offset+n;i++){
   assert.ok(points.has(i),'unreferenced joint vertex');
   assert.ok(w.getX(i)>=0&&w.getY(i)>=0&&Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);
   assert.ok(w.getZ(i)===0&&w.getW(i)===0,'two influences per vertex');
   for(const id of [j.getX(i),j.getY(i)])assert.ok(id===joint||id===pressure||id>=firstJoint&&id<firstJoint+5);
   assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5);
  }
  let cursor=extra;
  for(const [d,width] of widths.entries()){
   const tip=start+(d===4?thumb:fingers[d])+3*width;
   for(const row of [6,7]){
    const ring=cursor+row*width;
    checkNail(nailCoord,ring,width);
    assert.ok(nailCoord.getY(ring)>.4&&nailCoord.getY(ring)<.8);
   }
   for(let i=cursor+5*width;i<cursor+8*width;i++)pads[d].push(at(i));
   for(let i=tip;i<tip+width;i++)pads[d].push(at(i));
   pads[d].push(at(cursor+8*width));
   cursor+=8*width+1;
  }
  return {joint,palm,points,hand,digits,pads};
 });
 // Include the short window just before opposition ends and its
 // left-handed offset, where the corner of the thumbnail passes the middle finger.
 const poses=[.5,.58,.6,.625,.649,.694,1,1.98,2.12].map(t=>['fists',t]);
 // Include full clap pressure and the extended index beside a curled middle finger.
 poses.push(['clap',1+Math.PI/11.1],['sky',1.45],['jump',1.45],['punch',1.45]);
 for(const [style,time] of poses){
  pose(time,style);
  const closed=style==='fists'&&time===1;
  for(const {joint,palm,points,hand,digits,pads} of portraits){
   const inv=skin.skeleton.bones[joint].matrixWorld.clone().invert().multiply(skin.matrixWorld);
   for(const [i,p] of points){
    skin.applyBoneTransform(i,p.fromBufferAttribute(position,i)).applyMatrix4(inv).multiplyScalar(1000);
    if(joint===10)p.x=-p.x;
   }
   for(const face of hand)assert.ok(face.getArea()>.1,'collapsed portrait hand');
   // The palm and digits form one skin. Test all nonincident edge/face pairs
   // before measuring contact against individual, open regions of that skin.
   assert.ok(!crosses(hand,hand),`portrait hand ${joint}, self-intersection in ${style} at ${time}`);
   const nearest=clearance(pads[4],digits,false);
   if(closed)for(let d=0;d<4;d++){
    const gap=clearance(pads[d],palm,false);
    assert.ok(gap>=0&&gap<2,`portrait hand ${joint}, digit ${d}, palm gap ${gap} mm`);
   }
   assert.ok(nearest>=0&&(!closed||nearest<3),`portrait hand ${joint}, thumb gap ${nearest} mm`);
  }
 }
});
