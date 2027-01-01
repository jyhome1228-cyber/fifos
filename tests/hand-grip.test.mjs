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

// Player 03 has six closed islands per hand. Measure in wrist-local mm,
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
function pose(t){
 celebratePose(slot,t,true,{celebrationStyle:'fists'});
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
function clearance(points,faces){
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(.97,.171,.21).normalize()),hit=new T.Vector3();
 let min=Infinity;
 for(const point of points){
  let d=Infinity,inside=false;
  ray.origin.copy(point);
  for(const face of faces){
   d=Math.min(d,face.closestPointToPoint(point,hit).distanceToSquared(point));
   if(ray.intersectTriangle(face.a,face.b,face.c,false,hit))inside=!inside;
  }
  min=Math.min(min,Math.sqrt(d)*(inside?-1:1));
 }
 return min;
}

test('a closed fist seats all four pads against the palm and rests the thumb across the fingers',()=>{
 pose(1);
 for(const {points,palm,digits,joint} of hands){
  for(const start of fingers){
   const gap=clearance(points.slice(start+36,start+48),palm);
   assert.ok(gap>-1.5&&gap<2,`hand ${joint}, finger ${start}, palm gap ${gap} mm`);
  }
  const gap=Math.min(...digits.map(faces=>clearance(points.slice(thumb+42),faces)));
  assert.ok(gap>-1.5&&gap<3,`hand ${joint}, thumb gap ${gap} mm`);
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
   assert.ok(gap>-1.5,`hand ${joint} at ${t}s, thumb clearance ${gap} mm`);
  }
 }
});

test('leaving a celebration restores both thumb pivots',()=>{
 pose(1);
 resetCelebration(slot);
 thumbBones.forEach((bone,i)=>assert.ok(bone.position.distanceTo(neutral[i])<1e-7,bone.name));
});

test('portrait fingers form closed, weighted surfaces and meet the thumb in a fist',t=>{
 const base=skin.geometry,source=base.clone().setAttribute('position',raw);
 base.computeVertexNormals();
 const g=buildApprovedGeometry(T,base,source,unpackApprovedHead(approvedHeadData));
 skin.geometry=g;
 t.after(()=>{skin.geometry=base;g.dispose();source.dispose();});
 const {position,skinWeight:w,skinIndex:j}=g.attributes,ids=g.index.array;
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
 // Four new rings for each of four fingers (12 vertices) and the thumb (14).
 const count=4*(4*12+14);
 assert.equal(position.count,first+2*count);
 pose(1);
 for(const {start,joint} of hands){
  const extra=first+(joint===7?0:count);
  const points=new Map(),edges=new Map(),surfaces=[[],[],[],[],[]];
  const at=i=>{
   if(!points.has(i)){
    const point=new T.Vector3().fromBufferAttribute(position,i);
    points.set(i,skin.applyBoneTransform(i,point).multiplyScalar(1000));
   }
   return points.get(i);
  };
  // The original web and tip caps remain in the body. The new rows
  // follow the approved head in the same order as the old digit strips.
  const finger=i=>{
   const offset=i>=extra&&i<extra+count?i-extra:i-start-100;
   return offset>=0&&offset<count?Math.min(4,Math.floor(offset/48)):-1;
  };
  for(let k=0;k<g.groups[0].count;k+=3){
   const a=ids[k],b=ids[k+1],c=ids[k+2];
   const d=finger(a);
   if(d<0)continue;
   assert.equal(d,finger(b));assert.equal(d,finger(c));
   const face=new T.Triangle(at(a),at(b),at(c));
   assert.ok(face.getArea()>.1,'collapsed portrait finger');
   surfaces[d].push(face);
   for(const [x,y] of [[a,b],[b,c],[c,a]]){
    const edge=x+','+y;
    assert.ok(!edges.has(edge),'duplicate directed edge');
    edges.set(edge,y+','+x);
   }
  }
  for(const reverse of edges.values())assert.ok(edges.has(reverse),'open finger edge');
  const firstJoint=joint===7?21:26;
  for(let i=extra;i<extra+count;i++){
   assert.ok(points.has(i),'unreferenced joint vertex');
   assert.ok(w.getX(i)>=0&&w.getY(i)>=0&&Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);
   assert.ok(w.getZ(i)===0&&w.getW(i)===0,'two influences per vertex');
   for(const id of [j.getX(i),j.getY(i)])assert.ok(id===joint||id>=firstJoint&&id<firstJoint+5);
  }
  const pad=Array.from({length:14},(_,k)=>at(start+thumb+42+k));
  const gap=Math.min(...surfaces.slice(0,4).map(faces=>clearance(pad,faces)));
  assert.ok(gap>-1.5&&gap<3,`portrait hand ${joint}, thumb gap ${gap} mm`);
 }
});
