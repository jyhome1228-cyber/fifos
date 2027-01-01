import {handDetailSize,roundHandJoints} from './hand-detail.mjs?v=nails8-pad9-flex10';
// Approved original head, joined in bind space to the game's existing rig.
// Preserve the body indices, jersey atlas and exact original collar boundary.
export const PILOT_ID='ENG1-P-20';
export const HEAD_ASSET_VERSION='approved-head1';
const MIN=1.548-.00003,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const gauss=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
export function isApprovedPilot(id){return String(id||'').replace(/^PACK-/,'')===PILOT_ID;}
function decode(s,signed=false){
 const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0)),v=new DataView(b.buffer),a=signed?new Int16Array(b.length/2):new Uint16Array(b.length/2);
 for(let i=0;i<a.length;i++)a[i]=signed?v.getInt16(2*i,true):v.getUint16(2*i,true);
 return a;
}
export function unpackApprovedHead(data){
 const p=decode(data.positions,true),u=decode(data.uv),idx=decode(data.index);
 if(p.length!==data.vertices*3||u.length!==data.vertices*2||idx.length%3)throw Error('Invalid approved face data');
 const positions=new Float32Array(p.length),uv=Float32Array.from(u,x=>x/65535);
 for(let i=0;i<p.length;i+=3){
  let x=p[i]/100000,y=p[i+1]/100000+1.65,z=p[i+2]/100000;
  // Last nape correction: reduce the residual rear bulge by up to 4 mm.
  // Widen the short lower neck naturally towards the collar, not the face.
  const back=smooth(.012,.061,-z),neck=smooth(1.548,1.556,y)*(1-smooth(1.581,1.610,y));
  z+=.0040*back*gauss(y,1.600,.023);
  x*=1+.090*neck;
  z+=.0020*neck*smooth(.005,.040,z);
  positions.set([x,y,z],i);
 }
 return {positions,uv,index:idx,ring:data.ring,segments:data.segments};
}
const xyz=(a,i)=>Array.from(a.subarray(i*3,i*3+3));
function seamAngle(raw,i){
 let a=Math.atan2(raw[i*3]/.06917,(raw[i*3+2]+.012)/.0451);
 if(Math.abs(Math.abs(a)-Math.PI)<.0001)a=-Math.PI;
 return (a+Math.PI)/(2*Math.PI);
}
// Body indices and collar order depend only on the source GLB. All
// players share those arrays, while every fitted collar stays individual.
const bodies=new WeakMap();
function collarTopology(raw,indices){
 const previous=bodies.get(indices);
 if(previous?.raw===raw)return previous;
 const body=[],headSet=new Set(),bodySet=new Set();
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2],tri=[a,b,c],head=tri.every(v=>raw[v*3+1]>=MIN);
  if(head)tri.forEach(v=>headSet.add(v));else{body.push(...tri);tri.forEach(v=>bodySet.add(v));}
 }
 const ordered=[...headSet].filter(i=>bodySet.has(i)).sort((a,b)=>seamAngle(raw,a)-seamAngle(raw,b));
 const seam=[];
 for(const i of ordered){const u=seamAngle(raw,i);if(!seam.length||Math.abs(u-seam.at(-1).u)>1e-5)seam.push({i,u});}
 if(seam.length<24||seam[0].u>.001)throw Error('Unsupported player collar topology');
 const topology={raw,body,seam};
 bodies.set(indices,topology);
 return topology;
}
export function buildApprovedMeshData(data,raw,fit,indices){
 const {body,seam}=collarTopology(raw,indices);
 const ps=Array.from(data.positions),uv=Array.from(data.uv),tri=Array.from(data.index),seamStart=ps.length/3;
 // Construct the exact boundary with existing vertex positions and angle UV.
 // Both sides use the same head joint, so no separation during celebrations.
 const rimV=data.uv[(data.ring)*2+1]+(767/1024-data.uv[(data.ring)*2+1])*.72;
 for(const s of [...seam,{...seam[0],u:1}]){
  ps.push(...xyz(fit,s.i));uv.push(s.u,rimV);
 }
 // The 48-segment match heads flare at the nape by 16 mm over
 // the last 6 mm. Refit only their five lowest rings between the
 // actual jersey seam and the first stable cross-section. Interpolate
 // in angle, not index: the body and head have different UV splits.
 if(data.segments===48){
  const stride=data.segments+1,rows=5;
  let left=0;
  for(let j=0;j<stride;j++){
   const u=j/data.segments;
   while(left+1<seam.length&&seam[left+1].u<u)left++;
   const end=left+1===seam.length?1:seam[left+1].u;
   const f=clamp((u-seam[left].u)/(end-seam[left].u));
   const a=3*(seamStart+left),b=a+3,top=3*(data.ring+j-rows*stride);
   const y=ps[a+1]+f*(ps[b+1]-ps[a+1]);
   for(let k=0;k<rows;k++){
    const r=3*(data.ring+j-k*stride);
    const t=clamp((ps[r+1]-y)/(ps[top+1]-y));
    for(const axis of [0,2]){
     const base=ps[a+axis]+f*(ps[b+axis]-ps[a+axis]);
     ps[r+axis]=base+t*(ps[top+axis]-base);
    }
   }
  }
 }
 // Zipper the existing collar and the head ring. A coincident
 // angular sample is shared across the two triangles instead of a T-junction.
 let a=0,b=0;
 while(a<data.segments||b<seam.length){
  const un=a<data.segments?(a+1)/data.segments:Infinity;
  const vn=b<seam.length?(b===seam.length-1?1:seam[b+1].u):Infinity;
  const A=data.ring+a,B=seamStart+b;
  if(un<vn-1e-7){tri.push(A,B,A+1);a++;}
  else if(vn<un-1e-7){tri.push(A,B,B+1);b++;}
  else{tri.push(A,B,A+1,A+1,B,B+1);a++;b++;}
 }
 // Smooth normals across duplicated UV seam vertices, preserving the
 // original body normals at the join. All head triangles remain indexed.
 // Weld duplicated UV vertices once per vertex, not for every triangle
 // corner. Keep the original summation order and double precision.
 const normals=new Float32Array(ps.length),groups=new Map();
 const offsets=new Uint32Array(ps.length/3),sum=new Float64Array(ps.length);
 for(let i=0;i<ps.length;i+=3){
  const key=Math.round(ps[i]*1e5)+','+Math.round(ps[i+1]*1e5)+','+Math.round(ps[i+2]*1e5);
  let k=groups.get(key);
  if(k===undefined){groups.set(key,i);k=i;}
  offsets[i/3]=k;
 }
 for(let k=0;k<tri.length;k+=3){
  const i=tri[k]*3,j=tri[k+1]*3,l=tri[k+2]*3;
  const ax=ps[j]-ps[i],ay=ps[j+1]-ps[i+1],az=ps[j+2]-ps[i+2],bx=ps[l]-ps[i],by=ps[l+1]-ps[i+1],bz=ps[l+2]-ps[i+2];
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
  for(let a=k;a<k+3;a++){
   const o=offsets[tri[a]];
   sum[o]+=x;sum[o+1]+=y;sum[o+2]+=z;
  }
 }
 for(let i=0;i<offsets.length;i++){
  const o=offsets[i],length=Math.hypot(sum[o],sum[o+1],sum[o+2])||1;
  normals[3*i]=sum[o]/length;normals[3*i+1]=sum[o+1]/length;normals[3*i+2]=sum[o+2]/length;
 }
 // Only the 48-segment match library was reprofiled above. The original
 // 72-segment pilot keeps its own exported collar normals on both paths.
 const seamIndices=data.segments===48?seam.map(s=>s.i):null;
 return {body,positions:Float32Array.from(ps),uv:Float32Array.from(uv),normals,tri,headSeed:seam[0].i,seamStart,seamCount:seam.length+1,seamIndices};
}
export function buildApprovedGeometry(T,base,source,data){
 const d=buildApprovedMeshData(data,source.attributes.position.array,base.attributes.position.array,base.index.array);
 return attachApprovedGeometry(T,base,d);
}
// Build a single transfer-ready index. The source body belongs to the
// cached collar topology, so it must never be detached by postMessage.
export function packApprovedMesh(d,n){
 const Index=n+d.positions.length/3>=65535?Uint32Array:Uint16Array;
 const bodyCount=d.body.length,indices=new Index(bodyCount+d.tri.length);
 indices.set(d.body);
 for(let i=0;i<d.tri.length;i++)indices[bodyCount+i]=n+d.tri[i];
 const {positions,uv,normals,headSeed,seamCount}=d;
 return {positions,uv,normals,headSeed,seamCount,bodyCount,indices};
}
// The worker has no renderer. Only the final BufferGeometry belongs to Three.
export function attachApprovedGeometry(T,base,d){
 const n=base.attributes.position.count,extra=d.positions.length/3,g=new T.BufferGeometry();
 const hands=handDetailSize(base);
 for(const [name,a] of Object.entries(base.attributes)){
  const size=a.itemSize,arr=new a.array.constructor((n+extra+hands)*size);arr.set(a.array);
  const data=name==='position'?d.positions:name==='normal'?d.normals:name==='uv'?d.uv:null;
  if(data)arr.set(data,n*size);
  else{
   // Every added vertex uses the same head joint and weights.
   const start=n*size;
   arr.copyWithin(start,d.headSeed*size,(d.headSeed+1)*size);
   for(let block=size;block<extra*size;block*=2)
    arr.copyWithin(start+block,start,start+Math.min(block,extra*size-block));
  }
  if(name==='normal'&&d.seamIndices){
   // Exact seam duplicates share a normal as well as a position.
   const ids=d.seamIndices;
   for(let j=0;j<d.seamCount;j++){
    const at=3*ids[j%ids.length];
    arr.copyWithin(3*(n+d.seamStart+j),at,at+3);
   }
  }
  g.setAttribute(name,new T.BufferAttribute(arr,size,a.normalized));
 }
 let {indices,bodyCount}=d.indices?d:packApprovedMesh(d,n);
 const headCount=indices.length-bodyCount;
 if(hands){
  // Fitted indices arrive as [body | absolute head]. Only the body
  // gains new joints. Preserve the worker's head offsets and groups.
  const body=roundHandJoints(g,n+extra,indices.subarray(0,bodyCount));
  const Index=n+extra+hands>=65535?Uint32Array:Uint16Array;
  const joined=new Index(body.length+headCount);
  joined.set(body);
  joined.set(indices.subarray(bodyCount),body.length);
  indices=joined;bodyCount=body.length;
 }
 g.setIndex(new T.BufferAttribute(indices,1));
 g.addGroup(0,bodyCount,0);g.addGroup(bodyCount,headCount,1);
 g.boundingSphere=base.boundingSphere?.clone()||null;
 g.userData.approvedHead={vertices:extra,triangles:headCount/3,collarPoints:d.seamCount};
 return g;
}
