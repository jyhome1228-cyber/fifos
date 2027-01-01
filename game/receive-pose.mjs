import {THREE as T} from './3d-test/vendor/three-runtime.mjs';

// Read the flight in metres/second. No future decisions or target pass
// are consulted, so an intercepted pass still produces a natural check.
const limit=(x,n)=>Math.min(n,Math.max(-n,x));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function smooth(a,b,x){
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return t*t*(3-2*t);
}
export function readPass(p,players,b,heading,pace,previous=0,tracked=null,watch=0){
 const x=b.worldX-p.worldX,z=b.worldZ-p.worldZ,range=Math.hypot(x,z);
 const along=((p.vx||0)*105*x+(p.vy||0)*68*z)/Math.max(.1,range);
 const eta=Math.max(0,range-.5)/Math.max(5,pace+along);
 const run=smooth(1.2,5.8,p.speed);
 const incoming=delta(heading,Math.atan2(x,z));
 // Retain the receiving shoulder as a trailing ball crosses the
 // +/-pi seam. The legs continue along the original running line.
 const behind=Math.abs(incoming)>2.66&&previous*incoming<0&&Math.abs(previous)>.06;
 const ball=behind?-incoming:incoming;
 // Check where pressure is arriving, not just the nearest shirt now.
 // A small retention bias keeps a second marker from stealing the gaze
 // every frame when two defenders close from opposite shoulders.
 const lead=Math.min(.34,eta);
 let near=8,score=8,marker=0,index=-1;
 for(let i=0;i<players.length;i++){
  const q=players[i];
  if(p.side===q.side||!q.row)continue;
  const dx=q.worldX-p.worldX,dz=q.worldZ-p.worldZ;
  const futureX=dx+lead*105*((q.vx||0)-(p.vx||0)),futureZ=dz+lead*68*((q.vy||0)-(p.vy||0));
  const dist=.3*Math.hypot(dx,dz)+.7*Math.hypot(futureX,futureZ);
  const rank=dist-(tracked!=null&&q.id===tracked?.75:0);
  if(rank>=score||dist>=8)continue;
  index=i;score=rank;near=dist;
  marker=delta(heading,Math.atan2(dx,dz));
  if(Math.abs(marker)>2.68&&watch*marker<0&&Math.abs(watch)>.12)marker=-marker;
 }
 const pressure=1-smooth(2.2,8,near);
 // Open towards the attacking inside channel, protecting the side
 // where the defender is arriving. Sprinting limits the hip rotation.
 const inside=delta(heading,Math.atan2(p.dir,-p.worldZ/44));
 const lane=limit(inside,.98)*(1-.78*run)-.43*Math.sin(marker)*pressure;
 const prepare=1-smooth(.29,.98,eta);
 const set=prepare*(1-smooth(.22,.56,eta))*(1-.55*run);
 const open=limit(.62*ball+.38*lane,1.12-.76*run)*prepare;
 // Long passes leave a window to check pressure. The eyes must get
 // back to the ball before the final two strides, including short feeds.
 const glance=smooth(.4,.64,eta)*(1-smooth(.82,1.16,eta));
 const look=limit(inside,1.2)*(1-pressure)+limit(marker,1.38)*pressure;
 const track=limit(ball,2.3)*(1-smooth(1.2,2,eta))*smooth(.14,.68,range);
 const gaze=track+(look-track)*glance;
 const pitch=limit(Math.atan2(1.52-b.worldY,Math.max(1.6,range)),.32)*(1-glance);
 return {open,set,gaze,pitch,scan:glance,index};
}

// Weight the outside stud, guide the ball away with the instep and let
// the shoulders lead the hips out. The recorded exit is in pitch space.
export function turnTouch(cue,heading,speed){
 if(!cue?.exit||cue.spill||cue.age<-.15||cue.age>=.45)return null;
 const {dx,dy}=cue.exit,t=cue.age;
 if(!(Math.hypot(dx,dy)>.5))return null;
 const angle=delta(heading,Math.atan2(dx,dy)),pace=smooth(1.2,6,speed);
 const plant=smooth(-.15,.015,t)*(1-smooth(.035,.24,t));
 const push=smooth(-.015,.145,t)*(1-smooth(.19,.45,t));
 const bank=Math.sin(angle)*(.88*push-.4*plant);
 const open=limit(angle,.83-.54*pace)*push;
 return {open,plant,push,bank,gaze:limit(angle,1.25),
  drop:.055*plant+.018*push,step:.047*plant,lateral:.042*bank,
  sweep:.16*smooth(0,.12,t)};
}

export function followPass(old,target,dt){
 // A paused redraw changes neither the stance nor the planted foot.
 const t=Math.min(.15,Math.max(0,dt));
 return old+limit((target-old)*(1-Math.exp(-10*t)),3.6*t);
}

// Check the lane one stride before the plant, then look down at the ball
// and pick up the receiver again on the follow-through. The recorded
// approach stays fixed when the next AI target changes during release.
export function runningPass(cue,heading){
 const run=cue?.runPass;
 if(!run||cue.kind!=='pass'||cue.restart||cue.direct||cue.header||cue.loft||cue.cross)return null;
 const t=cue.age,angle=delta(run.yaw,cue.yaw),pace=smooth(1.45,5.8,run.speed);
 const examine=smooth(-.55,-.33,t)*(1-smooth(-.285,-.095,t));
 const load=smooth(cue.quick?-.22:-.31,-.03,t)*(1-smooth(.048,.305,t));
 const follow=smooth(.015,.145,t)*(1-smooth(.20,.50,t));
 const hips=run.yaw+limit(angle*(.48-.21*pace),.65);
 const facing=heading+delta(heading,hips)*load;
 const chest=limit(angle,.98)*(.16*examine+.22*load+.18*follow);
 const head=limit(angle,1.38)*(.78*examine+.12*load+.61*follow);
 const pitch=.23*smooth(-.245,-.043,t)*(1-smooth(.004,.15,t));
 // Limit the authored standing kick to the contact step. Preserve the
 // gait when moving into or away from the planted boot at sprint pace.
 return {facing,chest,head,pitch,weight:.84-.15*pace};
}

export function trapWeight(cue){
 const speed=Math.hypot((cue.rollX||0)*105,(cue.rollY||0)*68);
 const moving=smooth(1.35,5.2,speed);
 const recover=smooth(.025,.235,cue.age);
 return (.64+.28*cue.load)*(1-moving*(.10+.73*recover));
}

// The Trap clip reaches full extension at .20 s. Leave the first 30 ms
// for the supporting step and let the leg give after impact.
export function trapTime(age){
 return age<0?(age+.15)*(4/3):.20+age;
}

const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
const origin=V(),joint=V(),ankle=V(),target=V(),aim=V(),pole=V(),bend=V(),deltaLeg=V();
const inverse=Q(),rotation=Q(),boot=Q(),frame=new T.Matrix4();
function pointBone(bone,from,to){
 bone.parent.getWorldQuaternion(inverse).invert();
 from.applyQuaternion(inverse).normalize();
 to.applyQuaternion(inverse).normalize();
 bone.quaternion.premultiply(rotation.setFromUnitVectors(from,to));
}

// Fit the chosen leg to one recorded world-space impact. Do not follow
// the moving ball, alter the player's root or move the supporting foot.
export function meetInstep(foot,root,cue,scale,radius,weight,left,push=false){
 if(!(weight>0))return;
 const knee=foot.parent,hip=knee.parent,t=cue.age;
 foot.updateWorldMatrix(true,false);
 origin.setFromMatrixPosition(hip.matrixWorld);
 joint.setFromMatrixPosition(knee.matrixWorld);
 ankle.setFromMatrixPosition(foot.matrixWorld);
 boot.setFromRotationMatrix(frame.extractRotation(foot.matrixWorld));
 const x=(cue.x-.5)*105,z=(cue.y-.5)*68;
 const yaw=Number.isFinite(cue.yaw)?cue.yaw:Math.atan2(x-ankle.x,z-ankle.z);
 const nx=Math.sin(yaw),nz=Math.cos(yaw),m=foot.matrixWorld.elements;
 // A receiver running onto a pass can meet it on the heel or flank.
 // Project onto Player 03's boot axis instead of sweeping the same toe
 // through the ball regardless of which way the player is running.
 const heel=1-smooth(-.45,.45,(nx*m[4]+nz*m[6])/scale);
 const point=target.set(0,.19-.116*heel,.035+.026*heel).applyMatrix4(foot.matrixWorld);
 const distance=Math.hypot(x-point.x,z-point.z);
 weight*=1-smooth(.82,1.2,distance);
 if(!weight)return;
 const load=cue.load??0;
 const give=(.025+.067*load)*smooth(0,.095,t);
 const gap=radius+.052*scale+give;
 // The yaw points toward the sender. Cushion in the direction of travel
 // and open toward an available exit only once the ball has arrived.
 const sweep=cue.exit&&!cue.spill?.055*smooth(0,.115,t):0;
 // A running trap is not a stop. Release the boot along the measured
 // roll over the first few centimetres rather than dragging it back
 // toward the original contact point as the pelvis moves past it.
 const vx=(cue.rollX||0)*105,vz=(cue.rollY||0)*68,speed=Math.hypot(vx,vz);
 const age=Math.min(.135,Math.max(0,t));
 const guide=smooth(1.25,4.1,speed)*Math.min(.76*age*(1-.74*age),.44*scale/Math.max(.01,speed));
 const tx=x-nx*gap+(sweep?cue.exit.dx*sweep:0)+vx*guide;
 const tz=z-nz*gap+(sweep?cue.exit.dy*sweep:0)+vz*guide;
 const sx=Math.sin(root.rotation.y),sz=Math.cos(root.rotation.y),side=left?1:-1;
 const across=side*((tx-root.position.x)*sz-(tz-root.position.z)*sx);
 const clear=side*Math.max(0,.061*scale-across);
 target.set(tx+sz*clear-point.x,0,tz-sx*clear-point.z).clampLength(0,.46*scale);
 // Fit the rounded heel or inside edge when a short pass or a first
 // push lands across the stride. Limit the reach and keep the sole level.
 if(push||cue.ground&&!cue.spill){
  const bx=x+vx*guide,bz=z+vz*guide;
  // Start from the intended cushion, including the incoming angle.
  // A push starts at the existing ankle position instead.
  const startX=push?0:target.x,startZ=push?0:target.z;
  const dx=bx-ankle.x-startX,dz=bz-ankle.z-startZ;
  const ax=m[4]*.107-m[8]*.091,az=m[6]*.107-m[10]*.091;
  const hx=m[4]*.082+m[8]*.082+side*.007*m[0],hz=m[6]*.082+m[10]*.082+side*.007*m[2];
  const u=Math.min(1,Math.max(0,((dx-hx)*ax+(dz-hz)*az)/Math.max(.00001,ax*ax+az*az)));
  const px=dx-hx-u*ax,pz=dz-hz-u*az;
  const d=Math.hypot(px,pz),size=radius+(.058-u*.005)*scale;
  // At the boot axis the contact normal is ambiguous. Fade the
  // correction through it so a crossing ball cannot flip the ankle.
  const pull=1-size/Math.max(.095*scale,d);
  if(push){
   const floor=Math.min(.096*m[5]+.132*m[9],.176*m[5]+.061*m[9],.225*m[5]+.012*m[9])-.032*Math.abs(m[1]);
   target.y=Math.max(.166*scale,.002*scale-floor)-ankle.y;
  }
  const fit=push?1:1-smooth(.012,.095,Math.max(0,t));
  target.x+=(startX+px*pull-target.x)*fit;
  target.z+=(startZ+pz*pull-target.z)*fit;
  const width=side*((ankle.x+target.x-root.position.x)*sz-(ankle.z+target.z-root.position.z)*sx);
  const uncross=side*Math.max(0,.026*scale-width);
  target.x+=sz*uncross;target.z-=sx*uncross;
  target.clampLength(0,(push?.39:.46)*scale);
 }
 target.multiplyScalar(weight).add(ankle);
 // Retain the original sole angle. Shorten a stretched reach
 // horizontally so neither the studs nor the knee have to snap straight.
 const a=origin.distanceTo(joint),b=joint.distanceTo(ankle);
 const span=Math.max(origin.distanceTo(ankle),a+b-.004*scale);
 const available=Math.sqrt(Math.max(0,span*span-(target.y-origin.y)**2));
 const reach=Math.hypot(target.x-origin.x,target.z-origin.z);
 if(reach>available){
  target.x=origin.x+(target.x-origin.x)*available/reach;
  target.z=origin.z+(target.z-origin.z)*available/reach;
 }
 aim.subVectors(ankle,origin).normalize();
 pole.subVectors(joint,origin);
 pole.addScaledVector(aim,-pole.dot(aim)).normalize();
 const length=deltaLeg.subVectors(target,origin).length();
 deltaLeg.normalize();
 pole.applyQuaternion(rotation.setFromUnitVectors(aim,deltaLeg));
 const along=(a*a-b*b+length*length)/(2*length);
 bend.copy(deltaLeg).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
 pointBone(hip,joint.sub(origin),bend);
 foot.updateWorldMatrix(true,false);
 joint.setFromMatrixPosition(knee.matrixWorld);
 ankle.setFromMatrixPosition(foot.matrixWorld);
 pointBone(knee,ankle.sub(joint),target.sub(joint));
 knee.getWorldQuaternion(inverse).invert();
 foot.quaternion.multiplyQuaternions(inverse,boot);
}
