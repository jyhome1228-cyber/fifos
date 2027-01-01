import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildFor,sculpt} from '../game/player-shape.mjs';
import {prepareShoulders,poseShoulders} from '../game/shoulder-rig.mjs';
import {celebratePose,resetCelebration} from '../game/celebration-pose.mjs';
import {buildApprovedGeometry,unpackApprovedHead} from '../game/approved-head.mjs';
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

// Signed vertex distances alone miss a crossing between two long
// triangle edges. Check both directions along the complete thumb.
function crosses(a,b){
 const ray=new T.Ray(),hit=new T.Vector3(),box=new T.Box3();
 const bounds=b.map(f=>new T.Box3().setFromPoints([f.a,f.b,f.c]));
 const overall=new T.Box3();
 for(const extent of bounds)overall.union(extent);
 for(const f of a)for(const [p,q] of [[f.a,f.b],[f.b,f.c],[f.c,f.a]]){
  box.setFromPoints([p,q]);
  if(!overall.intersectsBox(box))continue;
  ray.origin.copy(p);
  ray.direction.subVectors(q,p);
  const length=ray.direction.length();
  ray.direction.normalize();
  for(let i=0;i<b.length;i++){
   if(!bounds[i].intersectsBox(box))continue;
   const other=b[i];
   if(ray.intersectTriangle(other.a,other.b,other.c,false,hit)&&p.distanceTo(hit)<length)return true;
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

test('portrait nails sit on closed, weighted fingertips that clear the moving thumb',t=>{
 const base=skin.geometry,source=base.clone().setAttribute('position',raw);
 base.computeVertexNormals();
 const g=buildApprovedGeometry(T,base,source,unpackApprovedHead(approvedHeadData));
 skin.geometry=g;
 t.after(()=>{skin.geometry=base;g.dispose();source.dispose();});
 const {position,normal,nailCoord,skinWeight:w,skinIndex:j}=g.attributes,ids=g.index.array;
 const first=fit.count+g.userData.approvedHead.vertices;
 // Four 12-wide fingers and a 14-wide thumb, each with eight
 // additional sections and a single pole beyond the terminal ring.
 const widths=[12,12,12,12,14],count=widths.reduce((n,width)=>n+8*width+1,0);
 assert.equal(position.count,first+2*count);
 const portraits=hands.map(({start,joint,palm})=>{
  const extra=first+(joint===7?0:count);
  const points=new Map(),edges=new Map(),surfaces=widths.map(()=>[]),pads=widths.map(()=>[]);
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
   const a=ids[k],b=ids[k+1],c=ids[k+2],d=digit(a);
   if(d<0)continue;
   assert.equal(d,digit(b));assert.equal(d,digit(c));
   surfaces[d].push(new T.Triangle(at(a),at(b),at(c)));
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
  return {joint,palm,points,surfaces,pads};
 });
 // Include the short window just before opposition ends and its
 // left-handed offset, where the corner of the thumbnail passes the middle finger.
 for(const time of [.5,.58,.6,.625,.649,.694,1,1.98,2.12,'clap']){
  if(time==='clap')pose(1+Math.PI/11.1,'clap');
  else pose(time);
  for(const {joint,palm,points,surfaces,pads} of portraits){
   const inv=skin.skeleton.bones[joint].matrixWorld.clone().invert().multiply(skin.matrixWorld);
   for(const [i,p] of points){
    skin.applyBoneTransform(i,p.fromBufferAttribute(position,i)).applyMatrix4(inv).multiplyScalar(1000);
    if(joint===10)p.x=-p.x;
   }
   for(const faces of surfaces)for(const face of faces)assert.ok(face.getArea()>.1,'collapsed portrait finger');
   let nearest=Infinity;
   for(let d=0;d<4;d++){
    assert.ok(!crosses(surfaces[d],surfaces[4])&&!crosses(surfaces[4],surfaces[d]),
     `portrait hand ${joint}, digit ${d}, thumb crossing at ${time}`);
    nearest=Math.min(nearest,clearance(pads[4],surfaces[d]));
    if(time===1){
     const gap=clearance(pads[d],palm);
     assert.ok(gap>=0&&gap<2,`portrait hand ${joint}, digit ${d}, palm gap ${gap} mm`);
    }
   }
   assert.ok(nearest>=0&&(time!==1||nearest<3),`portrait hand ${joint}, thumb gap ${nearest} mm`);
  }
 }
});
