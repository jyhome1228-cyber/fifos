// Open-play push pass across a running stride. All samples use the recorded
// run and release, so replay cuts need no previous animated foot positions.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
import {plantStep} from './plant-step.mjs?v=1';

const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const pulse=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const {clamp}=T.MathUtils;
export function sidePassHeading(heading,release){
 const {age:t,yaw,sidePass}=release;
 if(!sidePass)return heading;
 const run=sidePass.runYaw;
 // Hold the direction of travel while the head checks the lane. The
 // pelvis opens only part way, then follows the next running stride.
 return heading+delta(heading,run)*pulse(-.46,-.20,.055,.38,t)
  +clamp(delta(run,yaw)*.22,-.38,.38)*pulse(-.245,-.02,.035,.32,t);
}

const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
const xAxis=V().set(1,0,0),yAxis=V().set(0,1,0),frame=new T.Matrix4();
const position=V(),aim=V(),pole=V(),across=V(),upper=V(),lower=V(),normal=V();
const rotation=Q(),parent=Q(),thigh=Q(),shin=Q(),boot=Q(),offset=V(),step=V();
function bind(slot){
 const joints=['thighR','shinR','footR','thighL','shinL','footL','spine','chest','head','upper_armR','upper_armL']
  .map(n=>slot.avatar.getObjectByName(n));
 return slot.sidePassRig={joints,rest:joints.map(j=>j.quaternion.clone()),origin:V()};
}
export function resetSidePass(slot){
 const rig=slot.sidePassRig;
 if(!rig?.active)return;
 for(let i=0;i<rig.joints.length;i++)rig.joints[i].quaternion.copy(rig.rest[i]);
 slot.root.position.copy(rig.origin);
 rig.active=false;
}

// Player 03 has Y-aligned leg bones. Solve both segments in a common
// plane, turning the knee out with the instep rather than twisting the ankle.
function leg(j,i,scale,weight,kneeYaw,clearance,rise=0){
 const hip=j[i],knee=j[i+1],foot=j[i+2];
 foot.updateWorldMatrix(true,false);
 // Blend the boot path before solving. Blending the bones independently
 // cuts through the grass between two otherwise valid foot positions.
 if(weight<1||rise){
  step.lerp(position.setFromMatrixPosition(foot.matrixWorld),1-weight);
  boot.slerp(rotation.setFromRotationMatrix(frame.extractRotation(foot.matrixWorld)),1-weight);
  const m=frame.makeRotationFromQuaternion(boot).elements;
  const sole=Math.min(.0685*m[5]+.1393*m[9],.096*m[5]+.132*m[9],.1324*m[5]+.1012*m[9],
   .2017*m[5]+.0359*m[9],.224*m[5]+.0124*m[9],.2336*m[5]-.015*m[9])-.032*Math.abs(m[1]);
  const lift=(.004+rise-sole)*scale-step.y;
  if(!weight&&lift<=0)return;
  step.y+=Math.max(0,lift)*clearance;
 }
 position.setFromMatrixPosition(hip.matrixWorld);
 aim.subVectors(step,position).multiplyScalar(1/scale);
 const a=knee.position.y,b=foot.position.y;
 const length=clamp(aim.length(),.34,a+b-.006);
 aim.normalize();
 pole.set(Math.sin(kneeYaw),0,Math.cos(kneeYaw));
 across.crossVectors(pole,aim).normalize();
 if(weight<1){
  across.lerp(normal.setFromMatrixColumn(hip.matrixWorld,0).normalize(),1-weight);
  across.addScaledVector(aim,-aim.dot(across)).normalize();
 }
 pole.crossVectors(aim,across);
 const along=(a*a-b*b+length*length)/(2*length);
 upper.copy(aim).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
 lower.copy(aim).multiplyScalar(length).sub(upper).normalize();
 upper.normalize();
 thigh.setFromRotationMatrix(frame.makeBasis(across,upper,normal.crossVectors(across,upper)));
 shin.setFromRotationMatrix(frame.makeBasis(across,lower,normal.crossVectors(across,lower)));
 parent.setFromRotationMatrix(frame.extractRotation(hip.parent.matrixWorld));
 hip.quaternion.copy(parent.invert().multiply(thigh));
 knee.quaternion.copy(thigh.invert().multiply(shin));
 foot.quaternion.copy(shin.invert().multiply(boot));
}

export function sidePassPose(slot,release,scale,radius){
 resetSidePass(slot);
 if(!release?.sidePass||release.kind!=='pass'||release.restart||release.header||release.cross||
    release.volley||release.loft||release.through||release.quick)return;
 const {age:t,yaw,sidePass:{runYaw:run,speed}}=release;
 if(!(t>-.48&&t<.38)||!Number.isFinite(run+speed+yaw+release.x+release.y))return;
 const rig=slot.sidePassRig??bind(slot),j=rig.joints,root=slot.root.position;
 rig.active=true;rig.origin.copy(root);
 for(let i=0;i<j.length;i++)rig.rest[i].copy(j[i].quaternion);
 const sign=release.foot==='L'?-1:1,k=sign===1?0:3;
 const turn=delta(run,yaw);
 const scan=pulse(-.48,-.275,-.205,-.03,t);
 const set=pulse(-.25,-.045,.03,.22,t);
 const follow=pulse(-.045,.095,.12,.38,t);
 // Eyes first, shoulders second. Drop the gaze to the emerging ball,
 // then look up along its path as the support heel lifts.
 j[6].rotateZ(-sign*.047*set);
 j[7].rotateY(clamp(turn,-1.7,1.7)*(.105*scan+.125*set+.115*follow));
 j[8].rotateY(clamp(turn,-1.45,1.45)*(.69*scan+.14*set+.34*follow));
 j[8].rotateX(.18*set-.085*scan-.065*follow);
 j[sign===1?10:9].rotateZ(-sign*(.19*set+.09*follow));
 const clearance=pulse(-.36,-.285,.295,.375,t);
 if(!clearance)return;
 const cycle=plantStep(t,true,speed);
 const plant=cycle.landing*(1-cycle.exit);
 const swing=pulse(-.203,-.047,.04,.204,t);
 const x=(release.x-.5)*105,z=(release.y-.5)*68;
 const sx=Math.sin(run),sz=Math.cos(run),dx=Math.sin(yaw),dz=Math.cos(yaw);
 // Carry momentum over a stationary support stud, lowering the pelvis
 // enough to keep the striking knee flexed even on the long last stride.
 const reach=.444-.084*smooth(1.35,2.1,Math.abs(turn));
 const advance=clamp(speed,1.5,6.7)*t*.79-reach*scale;
 const side=.026*sign*scale;
 offset.set(x+sx*advance+sz*side-root.x,0,z+sz*advance-sx*side-root.z);
 root.addScaledVector(offset.clampLength(0,.57*scale),set);
 root.y-=.064*scale*cycle.load;
 const roll=cycle.roll;
 const support=run+clamp(turn*.19,-.32,.32);
 boot.setFromAxisAngle(yAxis,support).multiply(rotation.setFromAxisAngle(xAxis,2.30+.25*roll));
 offset.set(.015*sign,.1894,.0479).applyQuaternion(boot);
 const width=sign*.167,back=.326;
 step.set(x+(sz*width-sx*back)*scale,.006*scale,z-(sx*width+sz*back)*scale);
 step.addScaledVector(offset,-scale);
 leg(j,3-k,scale,plant,support,clearance,.082*cycle.approach+.116*cycle.rise);
 // Point the toes across the pass and meet the ball with the inside
 // panel of the boot. Contact is on the sphere, not at its centre.
 const open=yaw-sign*1.405;
 boot.setFromAxisAngle(yAxis,open).multiply(rotation.setFromAxisAngle(xAxis,2.30));
 offset.set(sign===1?.0391:-.04124,.14256,-.02093).applyQuaternion(boot);
 const time=clamp(t,-.104,.092);
 const push=time*(time<0?3.15:2.7)*scale-radius;
 const stride=time*(time<0?4.15:3.35)*scale;
 step.set(x+dx*push+sx*stride,radius+time*time*8*scale,z+dz*push+sz*stride);
 step.addScaledVector(offset,-scale);
 leg(j,k,scale,swing,open-.11*sign,clearance,.062*pulse(-.265,-.18,-.14,-.064,t));
}
