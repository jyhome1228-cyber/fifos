// Match coordinates in metres. Keep clear of the goal net, assistant
// referees, technical areas and the corner taker's diagonal approach.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
export const stations=[];
for(const side of [-1,1]){
 for(const x of [-48,-34,-19,0,19,34,48])stations.push({x,z:side*36.25,dx:0,dz:-side});
 for(const z of [-6.7,6.7])stations.push({x:side*54.45,z,dx:-side,dz:0});
}

// One active ball only. The spare rolls to the actual restart mark before
// the existing throw pickup, corner run-up or goalkeeper distribution.
export function delivery(r){
 if(!Number.isFinite(r?.supplyAge)||!['throw','goalkick','corner'].includes(r.kind))return null;
 const x=(r.x-.5)*105,z=(r.y-.5)*68;
 let index=-1,distance=Infinity;
 for(let i=0;i<stations.length;i++){
  const point=stations[i],d=Math.hypot(point.x-x,point.z-z);
  if(d<distance){index=i;distance=d;}
 }
 const p=stations[index],age=r.supplyAge;
 // Preserve the full outgoing miss, including any post deflection.
 const start=r.kind==='goalkick'?.88:.42;
 const duration=r.kind==='goalkick'?1.94:r.kind==='corner'?.91:.34+distance*.075;
 const t=Math.min(1,Math.max(0,(age-start)/duration));
 const u=t*(1.82-.82*t);
 return {index,age,start,t,x:p.x+(x-p.x)*u,z:p.z+(z-p.z)*u};
}

export function pitchSupply(scene,ball){
 // Reuse the match ball's panel texture and shadow. Three instanced draws
 // cover every station, all attendants and the outgoing ball together.
 const n=stations.length,parts=13;
 const balls=new T.InstancedMesh(ball.geometry,ball.material,n+1);
 const shade=ball.userData.shadow,shadows=new T.InstancedMesh(shade.geometry,shade.material.clone(),n*2+1);
 const crew=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),new T.MeshLambertMaterial(),n*parts);
 const pen=new T.Object3D(),color=new T.Color(),axis=new T.Vector3(0,1,0),v=new T.Vector3();
 for(const mesh of [balls,shadows,crew]){mesh.frustumCulled=false;scene.add(mesh);}
 shadows.material.opacity=.58;
 // Keep logical station IDs independent of the compact draw slots.
 // Each sphere encloses the reaching pose, the spare and both shadows.
 const bounds=stations.map(p=>new T.Sphere(new T.Vector3(p.x-.45*p.dx,.70,p.z-.45*p.dz),1.4));
 const slots=new Int8Array(n).fill(-1),outgoing=new T.Vector4();
 let visible=0,active=-1,returnAt=0,out=false,reach=0,released=false;
 // Several stations can enter at once on a camera cut. Merge the dirty
 // spans until Three consumes them, including redraws before a paint.
 function dirty(attr,first,count=1){
  const start=first*attr.itemSize,end=start+count*attr.itemSize,span=attr.updateRanges[0];
  if(span){
   const limit=Math.max(end,span.start+span.count);
   span.start=Math.min(span.start,start);span.count=limit-span.start;
  }else attr.addUpdateRange(start,end-start);
  attr.needsUpdate=true;
 }
 function place(i,x,y,z,r){
  if(i===n)outgoing.set(x,y,z,r);
  const j=i===n?visible:slots[i];
  if(j<0)return;
  pen.rotation.set(0,0,0);
  pen.position.set(x,y,z);pen.scale.setScalar(r/.11);pen.updateMatrix();balls.setMatrixAt(j,pen.matrix);
  pen.position.y=.025;pen.updateMatrix();shadows.setMatrixAt(2*j,pen.matrix);
  dirty(balls.instanceMatrix,j);dirty(shadows.instanceMatrix,2*j);
 }
 function spare(i,k){
  const p=stations[i];place(i,p.x,.118,p.z,.118*k);
 }
 // Kneeling pitch staff guide the spare along the grass. Local forward
 // points towards the field, with a short follow-through at release.
 function pose(i,reach,init=false){
  if(slots[i]<0)return;
  const {x,z,dx,dz}=stations[i],shirt=0x329fb7,navy=0x17243a,skin=[0x9b6246,0xe2b08b,0x73442c][i%3];
  let j=slots[i]*parts;
  function limb(l,h,f,a,b,c,w,d,tone){
   v.set((a-l)*dz+(c-f)*dx,b-h,(c-f)*dz-(a-l)*dx);
   pen.scale.set(w,v.length(),d);
   pen.quaternion.setFromUnitVectors(axis,v.normalize());
   pen.position.set(x+dz*(a+l)*.5+dx*(c+f)*.5,(h+b)*.5,z+dz*(c+f)*.5-dx*(a+l)*.5);
   pen.updateMatrix();crew.setMatrixAt(j,pen.matrix);
   if(init)crew.setColorAt(j,color.setHex(tone));
   j++;
  }
  const lean=.26*reach,shoulder=.96-.24*reach;
  limb(0,.39,-.64,0,1.13-lean,-.45+lean,.53,.36,shirt);
  limb(0,shoulder+.035,-.42+lean,0,shoulder+.37,-.40+lean,.25,.27,skin);
  limb(0,shoulder+.25,-.43+lean,0,shoulder+.416,-.42+lean,.27,.27,navy);
  for(const s of [-1,1]){
   const h=s<0?.11:.49,f=s<0?-.39:-.235;
   limb(.12*s,.51,-.70,.17*s,h,f,.22,.22,navy);
   limb(.17*s,h,f,.17*s,.09,s<0?-1.0:-.25,.17,.18,navy);
   limb(.17*s,.08,s<0?-1:-.38,.17*s,.08,s<0?-.69:-.08,.17,.15,0x353e4c);
   const q=s<0?reach:0;
   limb(.20*s,shoulder,-.49+lean,.25*s,.68-.28*q,-.34+.14*q,.17,.17,shirt);
   limb(.25*s,.71-.28*q,-.36+.14*q,.12*s,.45-.29*q,-.21+.26*q,.12,.12,skin);
  }
  dirty(crew.instanceMatrix,slots[i]*parts,parts);
  if(init)dirty(crew.instanceColor,slots[i]*parts,parts);
 }
 function cull(frustum){
  let count=0;
  for(let i=0;i<n;i++){
   const j=!frustum||frustum.intersectsSphere(bounds[i])?count++:-1;
   if(slots[i]===j)continue;
   slots[i]=j;
   if(j<0)continue;
   spare(i,i===active&&released?0:1);
   pose(i,i===active?reach:0,true);
   const {x,z,dx,dz}=stations[i];
   pen.rotation.set(0,0,0);pen.position.set(x-dx*.59,.026,z-dz*.59);
   pen.scale.setScalar(3.1);pen.updateMatrix();shadows.setMatrixAt(2*j+1,pen.matrix);
   dirty(shadows.instanceMatrix,2*j+1);
  }
  // The departing ball can be on the other side of the pitch. Give it
  // a dedicated final slot even when every supply station is off camera.
  if(visible!==count){
   visible=count;
   if(out)place(n,outgoing.x,outgoing.y,outgoing.z,outgoing.w);
  }
  crew.count=count*parts;balls.count=count+Number(out);shadows.count=2*count+Number(out);
  crew.visible=count>0;balls.visible=shadows.visible=balls.count>0;
 }
 cull(null);
 function reset(){
  if(active!==-1){spare(active,1);if(reach)pose(active,0);active=-1;reach=0;released=false;}
  out=false;
 }
 function update(model,clock,pos,radius){
  const r=model.restart,d=delivery(r);
  if(!d){
   if(active!==-1&&(clock>=returnAt||clock<returnAt-1.2||out||reach))reset();
   return;
  }
  const {age,index,start,t}=d;
  if(active!==index){reset();active=index;}
  returnAt=clock+1;
  const next=smooth(start-.36,start,age)*(1-smooth(start+.08,start+.52,age));
  if(next!==reach){reach=next;pose(index,reach);}
  const exit=r.exitBall;
  // The outgoing ball is a different mesh from the spare. Keep it
  // visible through its descent even after the attendant starts play.
  const fall=exit?(exit.vz+Math.sqrt(exit.vz**2+19.6*Math.max(0,exit.z-radius)))/9.8:0;
  const fade=Math.max(.22,fall);
  if(exit&&age<fade+.24){
   const f=(1-Math.exp(-age*6))/6,k=1-smooth(fade,fade+.24,age);
   place(n,T.MathUtils.clamp(exit.x-52.5+exit.vx*f,-55.6,55.6),Math.max(radius,exit.z+exit.vz*age-4.9*age*age),
    T.MathUtils.clamp(exit.y-34+exit.vy*f,-37.4,37.4),radius*k);out=true;
  }else out=false;
  if(age<start){
   if(released){spare(index,1);released=false;}
   return exit?0:undefined;
  }
  if(!released){spare(index,0);released=true;}
  if(t<1)pos.set(d.x,radius,d.z);
  return 1;
 }
 return {update,cull,dispose(){for(const mesh of [balls,shadows,crew])mesh.dispose();}};
}
