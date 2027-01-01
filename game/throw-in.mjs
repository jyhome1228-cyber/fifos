// Player 03's arm and leg chains extend along local +Y. Work in the avatar's
// metre space so both palms can follow the ball at every camera scale.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';

const rigs=new WeakMap(),smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
const start=V(),axis=V(),pole=V(),mid=V(),tip=V(),up=V(),across=V(),normal=V();
const target=V(),centre=V(),throwPoint=V(),frame=new T.Matrix4();
const upper=Q(),lower=Q(),parent=Q(),local=Q(),world=Q(),boot=Q();
const worldToAvatar=new T.Matrix4(),shoulderRotation=Q();

function bind(slot){
 const get=name=>slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
 const pelvis=get('pelvis'),spine=get('spine'),chest=get('chest'),head=get('head');
 const chain=(side,names)=>names.map(name=>get(name+'.'+side));
 const arms=['R','L'].map(side=>chain(side,['upper_arm','forearm','hand']));
 const legs=['R','L'].map(side=>chain(side,['thigh','shin','foot']));
 const bones=[spine,chest,head,...arms.flat(),...legs.flat()];
 const saved=bones.map(Q),base=V();
 const rig={pelvis,spine,chest,head,arms,legs,active:false,
  save(){
   base.copy(pelvis.position);
   bones.forEach((bone,i)=>saved[i].copy(bone.quaternion));
   rig.active=true;
  },
  restore(){
   if(!rig.active)return;
   pelvis.position.copy(base);
   bones.forEach((bone,i)=>bone.quaternion.copy(saved[i]));
   rig.active=false;
  }
 };
 rigs.set(slot,rig);
 return rig;
}

export function resetThrow(slot){rigs.get(slot)?.restore();}

function align(from,to,result){
 up.subVectors(to,from).normalize();
 normal.set(1,0,0).cross(up).normalize();
 across.crossVectors(up,normal);
 return result.setFromRotationMatrix(frame.makeBasis(across,up,normal));
}

// Solve the elbow/knee by intersecting the two link lengths. Lock the boots
// while bending down. For the hands the last link includes the palm centre.
function reach(avatar,chain,point,weight,side=0,palm=.055,paired=false){
 const [a,b,c]=chain;
 if(!side)c.getWorldQuaternion(boot);
 if(paired){
  a.updateWorldMatrix(false,false);
  start.setFromMatrixPosition(a.matrixWorld).applyMatrix4(worldToAvatar);
 }else avatar.worldToLocal(a.getWorldPosition(start));
 const first=b.position.length(),second=c.position.length()+(side?palm:0);
 axis.subVectors(point,start);
 const d=T.MathUtils.clamp(axis.length(),Math.abs(first-second)+.001,first+second-.0001);
 axis.normalize();
 const along=(first*first-second*second+d*d)/(2*d);
 pole.addScaledVector(axis,-pole.dot(axis)).normalize();
 mid.copy(start).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,first*first-along*along)));
 tip.copy(start).addScaledVector(axis,d);
 align(start,mid,upper);
 align(mid,tip,lower);
 parent.copy(world).multiply(paired?shoulderRotation:a.parent.getWorldQuaternion(local)).invert();
 a.quaternion.slerp(parent.multiply(upper),weight);
 b.quaternion.slerp(upper.invert().multiply(lower),weight);
 if(side){
  // Cup the ball, with the two palms facing inward.
  local.setFromAxisAngle(up.set(0,1,0),side*Math.PI/2);
 }else{
  local.copy(world).multiply(boot);
  lower.invert();
  local.premultiply(lower);
 }
 c.quaternion.slerp(local,weight);
}

// Keeper gloves sit slightly beyond the palms. Use the same two-link
// solver as a throw-in, but tuck the elbows down into the catch.
export function reachGloves(avatar,arms,point,gap,weight){
 world.copy(avatar.getWorldQuaternion(local)).invert();
 // Both upper arms attach to the same chest on Player 03. Solving the
 // first elbow cannot move that chest. Update its ancestors once per
 // grip and share the inverse avatar transform across the two palms.
 const chest=arms[0][0].parent,paired=chest===arms[1][0].parent;
 if(paired){
  chest.getWorldQuaternion(shoulderRotation);
  worldToAvatar.copy(avatar.matrixWorld).invert();
 }
 for(let i=0;i<2;i++){
  const side=i?1:-1;
  target.copy(point);target.x+=side*gap;
  pole.set(side*.76,-.72,-.26);
  reach(avatar,arms[i],target,weight,side,.074,paired);
 }
}

// A two-handed cradle becomes a one-handed underarm swing or a drop
// to the kicking foot. The physics ball is authoritative after release.
export function keeperOutletPose(slot,cue,release,ball,radius){
 const rig=rigs.get(slot)||bind(slot),{avatar}=slot;
 rig.restore();rig.save();
 const t=release?.age??-cue.left,side=release?.hand||-1;
 const toss=release?.keeperMethod==="throw",weight=cue?.ready??1;
 const load=toss?smooth(-.55,-.28,t)*(1-smooth(-.24,.19,t)):0;
 const follow=toss?smooth(-.14,.14,t)*(1-smooth(.14,.52,t)):0;
 const look=(cue?.look||0)*weight;
 rig.head.rotateY(look*.70);
 rig.chest.rotateY(look*.24+side*(load*.22-follow*.28));
 rig.spine.rotateX(load*.18+follow*.08);
 const gap=radius/avatar.scale.x+.032;
 world.copy(avatar.getWorldQuaternion(local)).invert();
 for(let i=0;i<2;i++){
  const sign=i?1:-1,lead=toss&&side===sign;
  const mix=(1-smooth(lead?.13:toss?-.56:-.45,lead?.50:toss?-.31:-.25,t));
  if(mix<=.001)continue;
  if(lead&&t>=0)target.set(.26*side,.96+follow*.67,.67);
  else{
   avatar.worldToLocal(target.copy(ball));
   target.x+=sign*gap*(lead?1-smooth(-.55,-.25,t):1);
  }
  pole.set(sign*.76,-.72,-.26);
  reach(avatar,rig.arms[i],target,mix,sign,.074);
 }
}

export function throwPose(slot,release,ball,radius){
 const t=release.age;
 if(t<=-1.6||t>=.56)return false;
 const rig=rigs.get(slot)||bind(slot),{avatar}=slot;
 rig.restore();
 rig.save();
 world.copy(avatar.getWorldQuaternion(local)).invert();
 const gather=smooth(-1.60,-1.28,t),rise=smooth(-1.28,-.88,t);
 const bend=gather*(1-rise),weight=gather*(1-smooth(.22,.56,t));
 if(bend>0){
  const feet=rig.legs.map(leg=>avatar.worldToLocal(leg[2].getWorldPosition(V())));
  rig.pelvis.position.y-=.29*bend;
  rig.pelvis.position.z-=.09*bend;
  rig.legs.forEach((leg,i)=>{
   pole.set(i?.13:-.13,0,1);
   reach(avatar,leg,feet[i],1);
  });
 }
 const draw=smooth(-.88,-.42,t),drive=smooth(-.28,.27,t);
 const lean=.40*drive-.20*draw,angle=1.96*draw-2.07*drive;
 rig.spine.rotateX(1.35*bend+lean*weight);
 rig.chest.rotateX(.22*bend);
 rig.head.rotateX(-.55*bend-lean*.70*weight);
 const scale=avatar.scale.x,reachLength=.545+.036*smooth(-.75,-.55,t)-.045*smooth(.06,.27,t);
 avatar.worldToLocal(rig.arms[0][0].getWorldPosition(centre));
 centre.lerp(avatar.worldToLocal(rig.arms[1][0].getWorldPosition(target)),.5);
 centre.y+=reachLength*Math.sin(angle);
 centre.z+=reachLength*Math.cos(angle);
 if(rise<1){
  centre.lerp(target.set(0,radius/scale,.48),1-rise);
  centre.y+=.09*Math.sin(Math.PI*rise)+.96*(1-gather);
 }
 for(let i=0;i<2;i++){
  const side=i?1:-1;
  target.copy(centre);
  target.x+=side*(radius/scale+.001+.1*smooth(0,.21,t));
  pole.set(side,-.62*Math.cos(angle),.62*Math.sin(angle));
  reach(avatar,rig.arms[i],target,weight,side);
 }
 if(t<=0){
  if(gather<1)centre.y=radius/scale;
  avatar.localToWorld(throwPoint.copy(centre));
  ball.lerp(throwPoint,gather);
  return true;
 }
 // Preserve forward motion on release; blend out only the camera's size
 // correction. The free ball immediately follows the engine's trajectory.
 if(t<.20){
  const blend=1-smooth(0,.20,t);
  ball.y+=(scale*1.87-2.05)*blend;
 }
 return false;
}
