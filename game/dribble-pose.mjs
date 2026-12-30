// Player 03's walk, jog and sprint land at different points in the gait.
// Lock the planted boot in pitch space, never the runner's root or the ball.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';

const V=()=>new T.Vector3(), Q=()=>new T.Quaternion();
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0);
const flat=Q().setFromAxisAngle(xAxis,2.24);
const upper=V(),lower=V(),aim=V(),pole=V(),bend=V(),joint=V();
const ankle=V(),offset=V(),desired=V();
const frame=new T.Matrix4(),inverse=Q(),rotation=Q(),shin=Q(),boot=Q(),target=Q();

function bind(slot){
 const legs=[1,-1].map(sign=>{
  const foot=slot.avatar.getObjectByName(sign===1?'footL':'footR');
  const knee=foot.parent,hip=knee.parent;
  return {sign,hip,knee,foot,a:knee.position.length(),b:foot.position.length(),
   savedHip:Q(),savedKnee:Q(),savedFoot:Q(),pin:V(),heading:Q(),active:false,pinned:false};
 });
 return slot.dribbleRig={legs,scale:0};
}

export function resetDribble(slot){
 if(!slot.dribbleRig)return;
 for(const leg of slot.dribbleRig.legs){
  if(!leg.active)continue;
  leg.hip.quaternion.copy(leg.savedHip);
  leg.knee.quaternion.copy(leg.savedKnee);
  leg.foot.quaternion.copy(leg.savedFoot);
  leg.active=false;
 }
}

// Solve the ankle target in pelvis space. Carry the clip's knee bend plane
// with the new aim, limiting extension before the leg straightens or flips.
function solve(leg,scale){
 const {hip,knee,foot,a,b}=leg;
 leg.active=true;
 leg.savedHip.copy(hip.quaternion);
 leg.savedKnee.copy(knee.quaternion);
 leg.savedFoot.copy(foot.quaternion);
 inverse.setFromRotationMatrix(frame.extractRotation(hip.parent.matrixWorld)).invert();
 shin.multiplyQuaternions(hip.quaternion,knee.quaternion);
 upper.copy(knee.position).applyQuaternion(hip.quaternion);
 lower.copy(foot.position).applyQuaternion(shin);
 aim.addVectors(upper,lower);
 // If turning carries the hip past the leg's reach, roll the boot
 // inward along the grass and let the heel lift slightly for toe-off.
 const m=hip.matrixWorld.elements,dx=desired.x-m[12],dy=desired.y-m[13],dz=desired.z-m[14];
 const horizontal=dx*dx+dz*dz,available=((a+b-.004)*scale)**2-dy*dy;
 if(horizontal>available&&horizontal>1e-8){
  const pull=.66*(1-Math.sqrt(Math.max(0,available)/horizontal));
  desired.x-=dx*pull;desired.z-=dz*pull;
 }
 desired.sub(ankle).applyQuaternion(inverse).multiplyScalar(1/scale).add(aim);
 const length=T.MathUtils.clamp(desired.length(),.31,a+b-.004);
 desired.normalize();
 aim.normalize();
 pole.copy(upper).addScaledVector(aim,-upper.dot(aim)).normalize();
 pole.applyQuaternion(rotation.setFromUnitVectors(aim,desired));
 const along=(a*a-b*b+length*length)/(2*length);
 bend.copy(desired).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
 joint.copy(desired).multiplyScalar(length).sub(bend).normalize();
 hip.quaternion.premultiply(rotation.setFromUnitVectors(upper.normalize(),bend.normalize()));
 shin.premultiply(rotation.setFromUnitVectors(lower.normalize(),joint));
 knee.quaternion.copy(hip.quaternion).invert().multiply(shin);
 foot.quaternion.copy(shin).invert().multiply(inverse).multiply(target);
}

export function dribblePose(slot,{enabled,dt,fresh,scale,ball,radius=.14}){
 if(!enabled||slot.runSpeed<.38){
  const rig=slot.dribbleRig;
  if(rig)for(const leg of rig.legs)leg.pinned=false;
  return false;
 }
 const rig=slot.dribbleRig||bind(slot);
 const reset=fresh||rig.scale!==scale||dt>.14;
 rig.scale=scale;
 const jog=smooth(1.55,2.8,slot.runSpeed),sprint=smooth(3.2,5.25,slot.runSpeed);
 // Stance and toe-off in each clip, blended with the same weights as the mixer.
 const land=.083-.038*jog-.014*sprint,roll=.455-.195*jog-.070*sprint;
 const lift=.57-.22*jog-.075*sprint;
 const motion=smooth(.38,.86,slot.runSpeed);
 const sin=Math.sin(slot.root.rotation.y),cos=Math.cos(slot.root.rotation.y);
 for(const leg of rig.legs){
  const phase=(slot.phase+(leg.sign===1?0:.5))%1;
  const stance=motion*smooth(0,land,phase)*(1-smooth(roll,lift,phase));
  const touch=ball?.touchFoot===leg.sign?(ball.touchWeight||0)*motion*smooth(.68,.84,phase)*(1-smooth(.95,1,phase)):0;
  if(reset||phase>=lift||phase<land*.45)leg.pinned=false;
  if(!stance&&!touch)continue;
  leg.foot.updateWorldMatrix(true,false);
  const matrix=leg.foot.matrixWorld;
  ankle.setFromMatrixPosition(matrix);
  boot.setFromRotationMatrix(frame.extractRotation(matrix));
  if(stance){
   // Don't drag a high stepover down onto the turf.
   const weight=stance*(1-smooth(.199,.27,ankle.y/scale));
   if(!weight){leg.pinned=false;continue;}
   if(!leg.pinned){
    // Pivot about the load-bearing stud. Anchoring the toe instead
    // would sweep the heel sideways when the body changes heading.
    leg.pin.set(leg.sign*.015,.101,.128).applyMatrix4(matrix);
    const m=matrix.elements;
    leg.heading.setFromAxisAngle(yAxis,Math.atan2(m[4],m[6])).multiply(flat);
    leg.pinned=weight>.35;
   }
   // Let the studs pivot under a very sharp turn, protecting ankle range.
   const turn=Math.abs(boot.dot(leg.heading))<.96?.56/boot.angleTo(leg.heading):1;
   target.copy(boot).slerp(leg.heading,Math.min(weight,turn));
   offset.set(leg.sign*.015,.101,.128).applyQuaternion(target).multiplyScalar(scale);
   desired.subVectors(leg.pin,offset).sub(ankle);
   desired.y=0;
   // Yield on a hard cut instead of stretching a boot across the other leg.
   desired.clampLength(0,.185*scale).multiplyScalar(weight).add(ankle);
   desired.y+=(.166*scale-ankle.y)*weight;
  }else{
   // Swing the instep through the back of the ball. There is no magnetic
   // pull on the recovery steps of a longer push into open space.
   const gap=radius+.078*scale;
   target.setFromAxisAngle(yAxis,slot.root.rotation.y+leg.sign*.105)
    .multiply(rotation.setFromAxisAngle(xAxis,2.34+.065*(ball.push||0)));
   target.copy(boot.slerp(target,touch));
   offset.set(0,.19,.035).applyQuaternion(target).multiplyScalar(scale);
   desired.set(ball.x-sin*gap,ball.y*.67,ball.z-cos*gap).sub(offset);
   desired.y=Math.max(.19*scale,desired.y);
   desired.sub(ankle).clampLength(0,.16*scale).multiplyScalar(touch).add(ankle);
  }
  // Avoid sinking a rolling heel or toe into the pitch near toe-off.
  const {x,y,z,w}=target;
  const up=1-2*(x*x+z*z),back=2*(y*z-x*w),edge=.064*Math.abs(x*y+z*w);
  const sole=Math.min(.096*up+.132*back,.176*up+.061*back,.225*up+.012*back)-edge;
  desired.y=Math.max(desired.y,scale*(.002-sole));
  solve(leg,scale);
 }
 return true;
}
