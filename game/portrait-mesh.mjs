import {faceRelief} from './face-structure.mjs?v=anatomy73-identity3';
// Shared portrait topology. Player 03's facial vertices are rigidly
// weighted to the head. Keep the bind positions and UVs of the body intact.
// Original atlas units. Leave a gutter around the face for bilinear sampling.
export const crop={left:247,width:160,height:192};
export function portraitMesh(T,base){
 const {position:p,skinIndex:j,skinWeight:w}=base.attributes;
 const edges=new Map(),faces=[],rings=new Map(),boundary=new Set();
 const selected=new Uint8Array(p.count);
 for(let i=0;i<p.count;i++){
  selected[i]=p.getY(i)>1.56&&p.getY(i)<1.735&&p.getZ(i)>-.016&&w.getX(i)===1&&j.getX(i)===4;
 }
 function edge(a,b,c){
  if(!selected[a]||!selected[b])return -1;
  const key=Math.min(a,b)*p.count+Math.max(a,b);
  const prev=edges.get(key);
  if(prev){prev.d=c;return prev.id;}
  const id=p.count+edges.size;
  edges.set(key,{id,a,b,c,d:-1});
  return id;
 }
 const index=base.index.array;
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2];
  const x=edge(a,b,c),y=edge(b,c,a),z=edge(c,a,b);
  if(x>=0&&y>=0)faces.push(a,x,z,x,b,y,z,y,c,x,y,z);
  else if(x>=0)faces.push(a,x,c,x,b,c);
  else if(y>=0)faces.push(b,y,a,y,c,a);
  else if(z>=0)faces.push(c,z,b,z,a,b);
  else faces.push(a,b,c);
 }
 const mesh=new T.BufferGeometry();

 for(const [key,src] of Object.entries(base.attributes)){
  const size=src.itemSize,data=new src.array.constructor((p.count+edges.size)*size);
  data.set(src.array);
  for(const {id,a,b} of edges.values())for(let k=0;k<size;k++)
   data[id*size+k]=(src.array[a*size+k]+src.array[b*size+k])*.5;
  mesh.setAttribute(key,new T.BufferAttribute(data,size,src.normalized));
 }
 // Only triangles wholly inside the front head island sample the
 // expression texture. Both groups share the same rig, positions and UVs.
 const uv=mesh.attributes.uv,body=[],head=[];
 function inside(i){
  const x=uv.getX(i)*1312,y=uv.getY(i)*1199;
  return x>crop.left+3&&x<crop.left+crop.width-3&&y>=0&&y<crop.height-3;
 }
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i],b=faces[i+1],c=faces[i+2];
  (inside(a)&&inside(b)&&inside(c)?head:body).push(a,b,c);
 }
 mesh.setIndex(body.concat(head));
 mesh.addGroup(0,body.length,0);
 mesh.addGroup(body.length,head.length,1);
 // Keep open UV seams linear on both islands. Interior edges use the
 // opposite corners of the two original triangles for Loop subdivision.
 for(const {a,b,c,d} of edges.values()){
  if(d<0||!selected[c]||!selected[d]){boundary.add(a);boundary.add(b);}
  if(!rings.has(a))rings.set(a,[]);
  if(!rings.has(b))rings.set(b,[]);
  rings.get(a).push(b);rings.get(b).push(a);
 }
 // Teammates share topology, UVs and skinning. Only their fitted positions
 // and normals differ. Allocate these buffers once per visible group member.
 function fork(){
  const copy=new T.BufferGeometry();
  copy.setIndex(mesh.index);
  for(const [key,a] of Object.entries(mesh.attributes))
   copy.setAttribute(key,key==='position'||key==='normal'?a.clone():a);
  for(const g of mesh.groups)copy.addGroup(g.start,g.count,g.materialIndex);
  return instance(copy);
 }
 // Cache the UV coordinates and select only the rigid front-face vertices
 // once, including the new subdivided points. Leave the original neck,
 // scalp, body vertices and every body UV/skin weight untouched.
 const reliefVertices=[];
 for(let i=0;i<mesh.attributes.position.count;i++){
  if(i<p.count&&(!selected[i]||boundary.has(i)))continue;
  const u=uv.getX(i)*1312-327,row=uv.getY(i)*1199;
  if(Math.abs(u)<39&&row>57&&row<158)reliefVertices.push({i,u,row});
 }
 function instance(geometry){
  return {mesh:geometry,fork,fit:(source,shape)=>fit(source,geometry,shape)};
 }
 function fit(source,geometry,shape){
  const position=geometry.attributes.position;
  const input=source.array,out=position.array;
  out.set(input);
  for(const [a,neighbors] of rings){
   if(boundary.has(a))continue;
   // Preserve more definition along the bridge and around the eyes.
   const amount=p.getY(a)<1.636?.23:.13;
   for(let k=0;k<3;k++){
    let total=0;
    for(const b of neighbors)total+=input[3*b+k];
    out[3*a+k]+=amount*(total/neighbors.length-input[3*a+k]);
   }
  }
  for(const {id,a,b,c,d} of edges.values()){
   const beta=d<0||!selected[c]||!selected[d]?0:p.getY(a)+p.getY(b)<3.272?.09:.045;
   for(let k=0;k<3;k++){
    const ends=input[3*a+k]+input[3*b+k];
    out[3*id+k]=ends*.5+(beta?beta*(input[3*c+k]+input[3*d+k]-ends):0);
   }
  }
  // Sculpt anatomical relief after subdivision, not every frame. Bind
  // coordinates keep it aligned to the face patch during every head pose.
  for(const {i,u,row} of reliefVertices)out[i*3+2]+=faceRelief(u,row,shape);
  position.needsUpdate=true;
  geometry.computeVertexNormals();
  geometry.boundingSphere=null;
  return geometry;
 }
 return instance(mesh);
}
