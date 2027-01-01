// Player 03's walk, jog and sprint land at different points in the gait.
// Lock the planted boot in pitch space, never the runner's root or the ball.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
import {plantStep} from './plant-step.mjs?v=1';

const V=()=>new T.Vector3(), Q=()=>new T.Quaternion();
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0);
const flat=Q().setFromAxisAngle(xAxis,2.24);
const upper=V(),lower=V(),aim=V(),pole=V(),bend=V(),joint=V();
const fold=V(),adjustment=V();
const braceOffset=V(),bodyShift=V();
const ankle=V(),offset=V(),desired=V();
const shufflePoint=V(),shuffleHeading=Q();
const frame=new T.Matrix4(),inverse=Q(),rotation=Q(),shin=Q(),boot=Q(),target=Q();

function bind(slot){
 const legs=[1,-1].map(sign=>{
  const foot=slot.avatar.getObjectByName(sign===1?'footL':'footR');
  const knee=foot.parent,hip=knee.parent;
  return {sign,hip,knee,foot,a:knee.position.length(),b:foot.position.length(),
   savedHip:Q(),savedKnee:Q(),savedFoot:Q(),pin:V(),heading:Q(),active:false,pinned:false,arrival:V(),landing:false,shuffleSet:false};
 });
 return slot.dribbleRig={legs,scale:0,pelvis:legs[0].hip.parent,savedPelvis:V(),shift:V(),shifted:false};
}

export function resetDribble(slot){
 if(!slot.dribbleRig)return;
 const rig=slot.dribbleRig;
 if(rig.shifted){
  rig.pelvis.position.copy(rig.savedPelvis);rig.shifted=false;
 }
 for(const leg of rig.legs){
  if(!leg.active)continue;
  leg.hip.quaternion.copy(leg.savedHip);
  leg.knee.quaternion.copy(leg.savedKnee);
  leg.foot.quaternion.copy(leg.savedFoot);
  leg.active=false;
 }
}

// Solve the ankle target in pelvis space. Carry the clip's knee bend plane
// with the new aim, limiting extension before the leg straightens or flips.
function saveLeg(leg){
 leg.active=true;
 leg.savedHip.copy(leg.hip.quaternion);
 leg.savedKnee.copy(leg.knee.quaternion);
 leg.savedFoot.copy(leg.foot.quaternion);
}
function solve(leg,scale){
 const {hip,knee,foot,a,b}=leg;
 saveLeg(leg);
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

// When the planted knee nears full extension during a cut, take the
// remaining load through the hips. Return over several frames on toe-off.
function leanIntoPlant(rig,leg,weight,scale,dt,brace){
 const {pelvis,shift}=rig;
 fold.set(0,0,0);
 if(weight>0){
  const m=leg.hip.matrixWorld.elements;
  fold.set(desired.x-m[12],desired.y-m[13],desired.z-m[14]);
  if(brace)fold.sub(braceOffset);
  const reach=fold.length();
  const extra=reach-(leg.a+leg.b-.005)*scale;
  if(extra<=0&&!shift.lengthSq()&&!brace)return;
  if(extra>0)fold.multiplyScalar(Math.min(extra,.095*scale)*weight/reach);
  else fold.set(0,0,0);
 }
 // Limit the shift in metres per second. A repeated render at dt=0
 // must reproduce the same stance instead of lowering the body twice.
 const step=(fold.lengthSq()>shift.lengthSq()?1.45:1.06)*scale*dt;
 shift.add(adjustment.subVectors(fold,shift).clampLength(0,step));
 if(shift.lengthSq()<1e-8){shift.set(0,0,0);if(!brace)return;}
 bodyShift.copy(shift);
 if(brace)bodyShift.add(braceOffset);
 rig.savedPelvis.copy(pelvis.position);
 rig.shifted=true;
 inverse.setFromRotationMatrix(frame.extractRotation(pelvis.parent.matrixWorld)).invert();
 pelvis.position.add(adjustment.copy(bodyShift).applyQuaternion(inverse).multiplyScalar(1/scale));
 leg.foot.updateWorldMatrix(true,false);
}

// In the open stance the chest faces the carrier, not the direction of
// travel. Move the boots along the defender's own velocity. The lead boot
// opens wide, then the trailing boot gathers without crossing the midline.
function shuffle(slot,leg,phase,cue,scale,sin,cos,reset){
 const {side,forward,weight}=cue,sign=leg.sign;
 const speed=Math.hypot(side,forward),moving=smooth(.09,.72,speed);
 const sideways=Math.abs(side)/Math.max(.1,speed);
 const lift=.43-.1*sideways;
 const swing=T.MathUtils.clamp((phase-lift)/(1-lift),0,1);
 const air=Math.sin(Math.PI*swing)**2*moving;
 // The ankle moves back relative to the hips throughout ground contact,
 // then swings forward with matching velocity at each end of the arc.
 const cycle=1.03+.32*smooth(.55,2.9,speed);
 const travel=(.5*lift-phase+smooth(0,1,swing))*cycle*moving/Math.max(.1,speed);
 const width=.172+.071*sideways*moving;
 const x=sign*T.MathUtils.clamp(width+sign*side*travel,.075,.412);
 const z=forward*travel-.025+.026*sign;
 const base=slot.root.position;
 shufflePoint.set(base.x+scale*(cos*x+sin*z),(.166+.09*air)*scale,base.z+scale*(cos*z-sin*x));
 shuffleHeading.setFromAxisAngle(yAxis,slot.root.rotation.y+sign*.12)
  .multiply(rotation.setFromAxisAngle(xAxis,2.24+.14*air));
 // Plant in pitch space. Let go early if playback seeks or the defender
 // pivots far enough that the support foot would cross under the other leg.
 const stance=moving*smooth(.01,.06,phase)*(1-smooth(lift-.05,lift,phase));
 if(reset||!stance)leg.shuffleSet=false;
 if(stance){
  if(!leg.shuffleSet){
   (leg.shufflePin??=V()).copy(shufflePoint);
   (leg.shuffleYaw??=Q()).copy(shuffleHeading);
   leg.shuffleSet=true;
  }
  const dx=leg.shufflePin.x-base.x,dz=leg.shufflePin.z-base.z;
  const separation=sign*(dx*cos-dz*sin)/scale;
  const hold=stance*smooth(.035,.075,separation)*(1-smooth(.399,.51,Math.hypot(dx,dz)/scale));
  shufflePoint.lerp(leg.shufflePin,hold);
  shuffleHeading.slerp(leg.shuffleYaw,hold);
 }
 desired.lerp(shufflePoint,weight);
 target.slerp(shuffleHeading,weight);
 return stance;
}

// Check the stride before the tackle, lift the threatened ankle as the
// boot passes, then absorb the landing and push forward off the far leg.
export function escapeStep(hit,weight=1,dir){
 if(!hit||hit.foul||hit.fall||!(hit.evade||hit.avoid>0)||hit.age<=-.20||hit.age>=.42||weight<=0)return null;
 // Recorded evade events store the exit in pitch Y. Legacy avoidance
 // cues already express the direction relative to the carrier.
 const exit=hit.evade&&dir?-dir*hit.escapeSide:hit.escapeSide;
 const age=hit.age,side=Math.sign(exit||Math.sin(hit.yaw-hit.victimYaw)||1);
 const strength=weight*Math.min(1,Math.max(hit.evade?.78:0,hit.avoid||0));
 const check=strength*smooth(-.20,-.052,age)*(1-smooth(.015,.18,age));
 const lift=strength*smooth(-.155,-.008,age)*(1-smooth(.046,.266,age));
 const land=strength*smooth(.058,.207,age)*(1-smooth(.215,.42,age));
 return {clearance:side*lift,plantSide:side,plant:lift,lateral:side*(.094*lift+.032*land),
  drop:.035*check+.043*land,forward:.039*land-.022*check,step:.023*land,
  lean:side*(.10*check+.044*lift-.041*land),turn:side*(.14*lift-.084*land)};
}

// The decoy or evasive step can fall on the opposite half of the gait.
// Seat the support studs first, then pivot and release them as the
// runner moves past. The regular swing resumes without crossing the hips.
function cutPlant(slot,leg,scale,sin,cos,amount,reset,pivot){
 const base=slot.root.position,side=leg.sign;
 const dx=(desired.x-base.x)/scale,dz=(desired.z-base.z)/scale;
 const x=side*T.MathUtils.clamp(side*(cos*dx-sin*dz),pivot?.245:.17,.34);
 const z=T.MathUtils.clamp(sin*dx+cos*dz,-.16,pivot?.285:.23);
 shufflePoint.set(base.x+scale*(cos*x+sin*z),.166*scale,base.z+scale*(cos*z-sin*x));
 if(reset||amount<.25)leg.cutSet=false;
 if(!leg.cutSet&&amount>=(pivot?.74:.25)){
  (leg.cutPin??=V()).copy(shufflePoint);
  leg.cutSet=true;
 }
 shuffleHeading.setFromAxisAngle(yAxis,slot.root.rotation.y+side*.12).multiply(flat);
 if(leg.cutSet){
  const px=(leg.cutPin.x-base.x)/scale,pz=(leg.cutPin.z-base.z)/scale;
  const reach=pivot?Math.abs(sin*px+cos*pz):Math.hypot(px,pz);
  const hold=smooth(.04,.14,side*(cos*px-sin*pz))*(1-smooth(pivot?.44:.29,pivot?.75:.52,reach));
  shufflePoint.lerp(leg.cutPin,hold);
  if(pivot){
   // Hand the very same stud to the ordinary stance. Otherwise the
   // plant slides forward to a second pin when the sprint clip lands.
   leg.pin.set(side*.015,.101,.128).applyQuaternion(shuffleHeading).multiplyScalar(scale).add(leg.cutPin);
   leg.heading.copy(shuffleHeading);
   leg.pinned=true;
  }
 }
 desired.lerp(shufflePoint,amount);
 target.slerp(shuffleHeading,amount);
}

// Player 03: toe, instep and heel relative to the ankle. Test the final
// rotated boot, including during a transfer across the front of the ball.
// Draw it back along the approach so the correction cannot flip sides as
// the boot crosses the centre. Weight-bearing studs stay in their pin.
const bootProfile=[[.188,-.009,.054],[.137,.046,.060],[.083,.082,.059]];
function clearBall(ball,radius,leg,scale,sin,cos,free){
 let retreat=0;
 for(const [y,z,r] of bootProfile){
  offset.set(.007*leg.sign,y,z).applyQuaternion(target).multiplyScalar(scale).add(desired).sub(ball);
  const side=cos*offset.x-sin*offset.z,along=sin*offset.x+cos*offset.z;
  const inside=(radius+r*scale)**2-offset.y**2-side**2;
  if(inside>along*along){
   const margin=Math.sqrt(inside);
   retreat=Math.max(retreat,(along+margin)*(1-smooth(0,margin,along)));
  }
 }
 const back=Math.min(.24*scale,retreat)*free;
 desired.x-=sin*back;desired.z-=cos*back;
}

// The runner may travel only a few centimetres during a half turn.
// Let the outside stud bear the load in world space while the inside
// knee clears the turf and opens towards the next touch.
function turnStep(slot,leg,scale,turn,ball,radius,sin,cos,touch){
 const {age,side,weight,mid}=turn,base=slot.root.position;
 const blend=weight*smooth(-.26,-.105,age)*(1-smooth(.075,.25,age));
 if(!blend)return 0;
 const yaw=slot.root.rotation.y;
 if(leg.sign===-side){
  const width=-side*.19*scale,depth=-.073*scale;
  shufflePoint.set(turn.x+Math.cos(mid)*width+Math.sin(mid)*depth,.166*scale,
   turn.z-Math.sin(mid)*width+Math.cos(mid)*depth);
  const dx=shufflePoint.x-base.x,dz=shufflePoint.z-base.z;
  // Release the anchor before the ankle crosses the hip or the leg
  // reaches full extension. The heel can swivel around the loaded stud.
  const hold=blend*smooth(-.065,.075,leg.sign*(dx*cos-dz*sin)/scale)*
   (1-smooth(.34,.54,Math.hypot(dx,dz)/scale));
  const peel=smooth(.05,.22,age);
  shuffleHeading.setFromAxisAngle(yAxis,yaw-side*.13)
   .multiply(rotation.setFromAxisAngle(xAxis,2.24+.24*peel));
  offset.set(leg.sign*.015,.122,.103).applyQuaternion(shuffleHeading).multiplyScalar(scale);
  shufflePoint.x-=offset.x;shufflePoint.z-=offset.z;
  shufflePoint.y+=.063*peel*scale;
  target.slerp(shuffleHeading,hold);
  desired.lerp(shufflePoint,hold);
  return hold;
 }
 const ahead=(ball.x-base.x)*sin+(ball.z-base.z)*cos;
 const across=side*((ball.x-base.x)*cos-(ball.z-base.z)*sin);
 const reach=smooth(.055,.26,ahead/scale)*smooth(-.16,.11,across/scale);
 const width=side*T.MathUtils.clamp(across/scale,.095,.29);
 const extension=T.MathUtils.clamp((ahead-radius)/scale-.192,-.12,.31);
 const sweep=smooth(-.17,.14,age);
 const x=scale*T.MathUtils.lerp(side*.183,width,reach);
 const z=scale*T.MathUtils.lerp(.145*sweep-.10,extension,reach);
 // If the ball is still under the turning hip, step over it before
 // presenting the instep. Do not push the ball away from its path.
 const cross=1-smooth(.12,.32,Math.hypot(x-across*side,z-ahead)/scale);
 shufflePoint.set(base.x+cos*x+sin*z,(.258+cross*.142-.044*reach)*scale,base.z-sin*x+cos*z);
 shuffleHeading.setFromAxisAngle(yAxis,yaw+side*(.35-.18*sweep))
  .multiply(rotation.setFromAxisAngle(xAxis,2.31));
 const lift=blend*(1-touch*reach);
 desired.lerp(shufflePoint,lift);
 target.slerp(shuffleHeading,lift);
 return 0;
}

// Seed the next step from the actual slide recovery, not from the
// upright run clip. Any non-turn frame or a seek drops these targets.
export function rememberSlideFeet(slot,scale){
 const rig=slot.dribbleRig||bind(slot);
 rig.scale=scale;
 for(const leg of rig.legs){
  leg.foot.getWorldPosition(leg.turnTarget??=V());
  leg.turning=true;
 }
}

export function dribblePose(slot,{enabled,dt,fresh,scale,ball,radius=.14,brace,carry=1}){
 if(!enabled||slot.runSpeed<.38&&!brace){
  const rig=slot.dribbleRig;
  if(rig){rig.shift.set(0,0,0);for(const leg of rig.legs)leg.landing=leg.pinned=leg.shuffleSet=leg.cutSet=leg.turning=false;}
  return false;
 }
 const rig=slot.dribbleRig||bind(slot);
 const reset=fresh||rig.scale!==scale||dt>.14;
 rig.scale=scale;
 if(reset)rig.shift.set(0,0,0);
 const jog=smooth(1.55,2.8,slot.runSpeed),sprint=smooth(3.2,5.25,slot.runSpeed);
 // Stance and toe-off in each clip, blended with the same weights as the mixer.
 const land=.083-.038*jog-.014*sprint,roll=.455-.195*jog-.070*sprint;
 const lift=.57-.22*jog-.075*sprint;
 const motion=carry*smooth(.38,.86,slot.runSpeed);
 const sin=Math.sin(slot.root.rotation.y),cos=Math.cos(slot.root.rotation.y);
 // A receipt can cross underneath the hips. Do not retract a foot
 // already beyond the ball to chase a backwards contact.
 const ahead=ball?(ball.x-slot.root.position.x)*sin+(ball.z-slot.root.position.z)*cos:0;
 const playable=ball?smooth(.058*scale,.247*scale,ahead):0;
 const jockey=brace?.jockey?.weight>0&&brace.jockey;
 // A checked stride drops the hips without dragging the studs. Solve both
 // ankles against the unshifted gait, even if the runner has just stopped.
 if(brace){
  const forward=brace.forward||0;
  braceOffset.set(cos*brace.lateral+sin*forward,-brace.drop,-sin*brace.lateral+cos*forward).multiplyScalar(scale);
 }
 // Always solve the support side first. Keep both original boot targets
 // in world space while the pelvis moves, including the striking foot.
 const pivot=ball&&brace?.pivot;
 const leftFirst=pivot?pivot.side<0:brace?.plantSide?brace.plantSide>0:slot.phase<.5;
 for(let j=0;j<2;j++){
  const leg=rig.legs[leftFirst?j:1-j];
  const plant=brace?.plantSide===leg.sign?brace.plant:0;
  if(!pivot||reset)leg.turning=false;
  if(!plant)leg.cutSet=false;
  if(!jockey)leg.shuffleSet=false;
  const phase=(slot.phase+(leg.sign===1?0:.5))%1;
  const stance=motion*smooth(0,land,phase)*(1-smooth(roll,lift,phase));
  const touch=ball?.touchFoot===leg.sign?(ball.touchWeight||0)*motion*playable*smooth(.592,.804,phase)*(1-smooth(.954,1,phase)):0;
  if(reset||!ball||phase>lift&&phase<.64)leg.landing=false;
  if(reset||phase>=lift||phase<land*.45)leg.pinned=false;
  // Preserve the ball's trajectory when a trailing boot brushes it.
  // Only a free swing yields. A bearing stud cannot slide sideways.
  const avoid=ball&&ball.y<radius+.018&&stance<1&&
   Math.hypot(ball.x-slot.root.position.x,ball.z-slot.root.position.z)<1.10*scale;
  if(!stance&&!touch&&!avoid&&!rig.shift.lengthSq()&&!brace)continue;
  leg.foot.updateWorldMatrix(true,false);
  const matrix=leg.foot.matrixWorld;
  ankle.setFromMatrixPosition(matrix);
  if(rig.shifted)ankle.sub(bodyShift);
  boot.setFromRotationMatrix(frame.extractRotation(matrix));
  // Don't drag a high stepover down onto the turf.
  const weight=stance*(1-smooth(.199,.27,ankle.y/scale));
  if(weight){
   if(!leg.pinned){
    // Pivot about the load-bearing stud. Anchoring the toe instead
    // would sweep the heel sideways when the body changes heading.
    leg.pin.set(leg.sign*.015,.101,.128).applyMatrix4(matrix);
    if(rig.shifted)leg.pin.sub(bodyShift);
    // Continue the adjusted swing into the new support point. The
    // uncorrected sprint clip can land beyond the ball after a cut.
    if(leg.landing){
     offset.subVectors(leg.arrival,leg.pin);offset.y=0;
     leg.pin.add(offset.clampLength(0,.28*scale));
    }
    if(brace){
     const width=brace.step*motion*leg.sign*scale;
     leg.pin.x+=cos*width;leg.pin.z-=sin*width;
    }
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
   // Only a turning stance needs the extra reach. Preserve the joint
   // extension limit in solve() even when the stud must leave the ground.
   const pivot=smooth(0,.42,1-turn);
   const reach=leg.landing||leg.cutSet?.35:.185+.132*pivot;
   desired.clampLength(0,reach*scale).multiplyScalar(weight).add(ankle);
   desired.y+=(.166*scale-ankle.y)*weight;
  }else if(touch&&ball.control){
   // Present the inside or outside edge to a ball coming across the body.
   // Use the same rounded toe as clearBall. Let the knee lead and keep
   // the ankle on its own side even when the ball runs across the hips.
   const across=((ball.x-slot.root.position.x)*cos-(ball.z-slot.root.position.z)*sin)/scale;
   const angle=T.MathUtils.clamp((across-leg.sign*.095)*1.64,-.61,.61);
   const yaw=slot.root.rotation.y+angle;
   target.setFromAxisAngle(yAxis,yaw).multiply(rotation.setFromAxisAngle(xAxis,2.36+.04*(ball.push||0)));
   target.copy(boot.slerp(target,touch));
   offset.set(.007*leg.sign,.188,-.009).applyQuaternion(target).multiplyScalar(scale);
   const gap=radius+.047*scale;
   // The inside edge can cushion a crossing ball at an angle beyond
   // the comfortable range of ankle rotation.
   const edge=angle-leg.sign*.62*smooth(.035,.27,-across*leg.sign);
   const strike=slot.root.rotation.y+edge;
   desired.set(ball.x-Math.sin(strike)*gap,ball.y*.85,ball.z-Math.cos(strike)*gap).sub(offset);
   const width=(desired.x-slot.root.position.x)*cos-(desired.z-slot.root.position.z)*sin;
   const uncross=leg.sign*Math.max(0,.012*scale-leg.sign*width);
   desired.x+=cos*uncross;desired.z-=sin*uncross;
   desired.y=Math.max(.19*scale,desired.y);
   desired.sub(ankle).clampLength(0,.31*scale).multiplyScalar(touch).add(ankle);
  }else if(touch){
   // Swing the instep through the back of the ball. There is no magnetic
   // pull on the recovery steps of a longer push into open space.
   const outside=ball.outside||0;
   const gap=radius+(.078-.03*outside)*scale;
   const side=.052*outside*scale*leg.sign;
   target.setFromAxisAngle(yAxis,slot.root.rotation.y+leg.sign*(.105+.19*outside))
    .multiply(rotation.setFromAxisAngle(xAxis,2.34+.065*(ball.push||0)));
   target.copy(boot.slerp(target,touch));
   offset.set(.007*leg.sign*outside,.19,.035-.044*outside).applyQuaternion(target).multiplyScalar(scale);
   desired.set(ball.x-sin*gap-cos*side,ball.y*(.67+.11*outside),ball.z-cos*gap+sin*side).sub(offset);
   desired.y=Math.max(.19*scale,desired.y);
   desired.sub(ankle).clampLength(0,.242*scale).multiplyScalar(touch).add(ankle);
  }else{
   leg.pinned=false;
   desired.copy(ankle);target.copy(boot);
   if(!avoid&&!rig.shift.lengthSq()&&!brace)continue;
  }
  if(brace&&!touch&&weight<1){
   // The swing crosses phase zero before the studs bear full weight.
   // Crossfade into the wider pin without snapping the boot inwards.
   // The last stud clears the grass as the foot leaves the pin.
   // Start lifting with the heel, before the ankle swings forward.
   if(brace===slot.runLoad||brace===slot.carryBalance){
    const peel=smooth(roll,lift-.015,phase)*(1-smooth(lift+.008,lift+.134,phase));
    desired.y+=.047*scale*motion*peel;
   }
   const swing=smooth(lift,.92,phase);
   const step=brace.step*motion*scale*(1-weight);
   const width=step*leg.sign*(swing+1-smooth(land,roll,phase));
   desired.x+=cos*width;desired.z-=sin*width;
   desired.y+=step*.32*swing*(1-smooth(.84,1,phase));
  }
  let load=weight;
  // A low hurdle, not a two-foot jump. Fold the threatened knee and
  // draw that ankle in while the opposite studs stay in their pin.
  if(plant){
   cutPlant(slot,leg,scale,sin,cos,plant,reset,brace.load>0);
   load+=(1-load)*plant;
  }else if(brace?.clearance*leg.sign<0){
   const clear=Math.abs(brace.clearance)*(1-.42*touch);
   const inward=-leg.sign*clear*scale;
   desired.x+=cos*.087*inward;
   desired.z-=sin*.087*inward;
   desired.y+=.205*scale*clear*(1-smooth(.27,.54,desired.y/scale));
   desired.z+=cos*.066*clear*scale;
   desired.x+=sin*.066*clear*scale;
   load*=1-clear;
  }
  if(jockey){
   const plant=shuffle(slot,leg,phase,jockey,scale,sin,cos,reset);
   load+=(plant-weight)*jockey.weight;
  }
  // Avoid sinking a rolling heel or toe into the pitch near toe-off.
  const {x,y,z,w}=target;
  const up=1-2*(x*x+z*z),back=2*(y*z-x*w),edge=.064*Math.abs(x*y+z*w);
  const sole=Math.min(.096*up+.132*back,.176*up+.061*back,.225*up+.012*back)-edge;
  desired.y=Math.max(desired.y,scale*(.002-sole));
  // End the reaching motion before touchdown, even when the next
  // recorded position of the ball is already outside the stride.
  if(avoid&&phase>.65&&!plant&&playable){
   const forward=sin*(desired.x-slot.root.position.x)+cos*(desired.z-slot.root.position.z);
   const close=smooth(.43,.78,Math.hypot(ball.x-slot.root.position.x,ball.z-slot.root.position.z));
   const limit=scale*(.11+.198*close-.083*smooth(.924,1,phase));
   const shorten=playable*Math.min(.20*scale,Math.max(0,forward-limit))*smooth(.66,.90,phase)*(1-touch*(1-smooth(.91,.958,phase)));
   desired.x-=sin*shorten;desired.z-=cos*shorten;
  }
  if(leg.landing&&phase<land&&!plant){
   offset.set(leg.sign*.015,.101,.128).applyQuaternion(target).multiplyScalar(scale);
   desired.x=leg.arrival.x-offset.x;
   desired.z=leg.arrival.z-offset.z;
  }
  if(pivot){
   const lock=turnStep(slot,leg,scale,pivot,ball,radius,sin,cos,touch);
   load+=(1-load)*lock;
  }
  if(avoid&&load<1&&playable)clearBall(ball,radius,leg,scale,sin,cos,motion*playable*(1-load));
  if(pivot){
   // When the stride wraps, the landing pin can be well behind the
   // last touch. Step back to it over time, clearing the turf en route.
   const previous=leg.turnTarget??=V();
   if(leg.turning){
    const limit=(3.2+1.1*slot.runSpeed)*dt*scale;
    const gap=previous.distanceTo(desired);
    if(gap>limit){
     desired.y=Math.max(desired.y,(.166+.054*smooth(.05,.18,(gap-limit)/scale))*scale);
     if(dt<=0)desired.copy(previous);
     else desired.lerp(previous,1-limit/previous.distanceTo(desired));
    }
   }
   previous.copy(desired);
   leg.turning=true;
  }
  if(phase>.76&&(dt>0||reset&&ball)){
   leg.landing=avoid&&!plant&&playable>.5;
   if(leg.landing)leg.arrival.set(leg.sign*.015,.101,.128).applyQuaternion(target).multiplyScalar(scale).add(desired);
  }
  if(j===0)leanIntoPlant(rig,leg,load,scale,dt,brace);
  if(rig.shifted)ankle.add(bodyShift);
  solve(leg,scale);
 }
 return true;
}

// Impact samples on the outside of Player 03's boot, in right-foot space:
// ankle pitch and opening, local contact point, lateral offset and height
// of that point on the ball. The left foot mirrors both X and the opening.
const drive=[2.55,-.06,-.004,.191,-.061,.006,.103];
const lace=[2.43,-.16,-.004,.191,-.061,-.005,.103];
const inside=[2.34,-.60,.016,.182,-.055,-.032,.101];
const square=[2.34,-1.45,.033,.158,-.035,.037,.106];
const wrap=[2.30,-.85,.025,.172,-.047,-.038,.108];
const outside=[2.38,.64,-.024,.183,-.052,.044,.104];
const scoop=[2.38,-.05,-.004,.191,-.061,.013,.081];

function strikeContact(leg,strike,scale,sign,radius,sx,sz,rest,step,land,cycle,runner){
 const t=strike.age;
 const pass=strike.kind==='pass';
 // Start the backswing on the preceding stride, before the kick clip
 // straightens the knee. Keep the toe clear as the support hip drops.
 const wind=cycle?smooth(-.266,-.159,t)*(1-smooth(-.127,-.038,t)):0;
 if(!wind&&(t<=-.112||t>=(cycle?.283:.218)&&!step))return;
 const blend=smooth(pass?(cycle?-.156:-.092):-.112,-.024,t)*(1-smooth(.024,pass?.094:.116,t));
 leg.foot.updateWorldMatrix(true,false);
 ankle.setFromMatrixPosition(leg.foot.matrixWorld);
 boot.setFromRotationMatrix(frame.extractRotation(leg.foot.matrixWorld));
 if(step){
  // Catch the body on the striking foot. Project the unlocked run to
  // mid-stance in pitch space, so a moving root travels over a fixed stud.
  // Reconstruct it on every seek, including a first draw after the shot.
  const dx=(rest.x-(strike.x-.5)*105)/scale,dz=(rest.z-(strike.y-.5)*68)/scale;
  const speed=T.MathUtils.clamp((dx*sx+dz*sz+.56)/t,-.65,6.4);
  const drift=T.MathUtils.clamp((dx*sz-dz*sx-sign*.12)/t,-2.5,2.5);
  const forward=(strike.chip?.247:.31)+speed*(land+.026-t),side=-sign*.12+drift*(land+.026-t);
  const push=smooth(land+.04,land+.125,t);
  target.setFromAxisAngle(yAxis,strike.yaw-sign*.075).multiply(rotation.setFromAxisAngle(xAxis,2.30+.28*push));
  offset.set(-sign*.015,.1894,.0479).applyQuaternion(target);
  desired.set(rest.x+scale*(sx*forward+sz*side-offset.x),
              scale*(.004+.046*push-offset.y),rest.z+scale*(sz*forward-sx*side-offset.z));
  // Project the uncorrected trajectory onto the recovery step, not
  // the pelvis offset that is still unwinding after the shot.
  if(cycle&&runner&&Number.isFinite(runner.worldX+runner.worldZ+runner.vx+runner.vy)){
   const dt=land+.026-t;
   desired.x=runner.worldX+105*runner.vx*dt+scale*(sx*.31-sz*sign*.12-offset.x);
   desired.z=runner.worldZ+68*runner.vy*dt+scale*(sz*.31+sx*sign*.12-offset.z);
  }
  desired.lerp(ankle,1-step);
  target.slerp(boot,1-step);
 }else if(blend){
  const powerful=strike.farDrive||strike.longRange||strike.shotSkill==='knuckle';
  const sideFoot=pass&&strike.runPass&&Math.cos(strike.yaw-strike.runPass.yaw)<.54;
  const profile=pass?(sideFoot?square:inside):strike.chip?scoop:strike.shotSkill==='outsideShot'?outside:
   strike.curl?wrap:powerful?drive:strike.placed?inside:lace;
  const [pitch,opening,x,y,z,side,height]=profile;
  const r=radius/scale,back=strike.halfVolley?r*.90:Math.sqrt(Math.max(0,r*r-side*side-(height-r)**2));
  target.setFromAxisAngle(yAxis,strike.yaw+sign*opening).multiply(rotation.setFromAxisAngle(xAxis,pitch));
  offset.set(x*sign,y,z).applyQuaternion(target);
  // Pass through the ball at a positive speed. The swing stays on a
  // shallow arc, with a shorter, earlier toe lift for a chipped finish.
  // A first-time wall pass briefly redirects the rolling ball. It has
  // a lower, shorter follow-through than driving a shot at goal.
  const travel=t*(pass?(strike.quick?4.1:cycle&&t<0?6.25:4.95):strike.chip?5.3:powerful?8.4:strike.placed?6.6:7.5);
  const rise=travel*travel*(cycle&&pass?.33:.54)+t*smooth(-.015,.015,t)*(strike.chip?1.8:.18);
  const lateral=sign*(side+(profile===wrap?-.65:profile===outside?.54:0)*t);
  desired.set((strike.x-.5)*105+scale*(sx*(travel-back)+sz*lateral),
              (strike.halfVolley?strike.height+radius-.035:scale*height)+scale*rise,(strike.y-.5)*68+scale*(sz*(travel-back)-sx*lateral));
  desired.addScaledVector(offset,-scale);
  desired.lerp(ankle,1-blend);
  target.slerp(boot,1-blend);
 }else{
  desired.copy(ankle);
  target.copy(boot);
 }
 // A hard run-up can lower the support hip while the shin is still
 // straight, particularly on a short knuckle-ball follow-through.
 if(t>.024||wind){
  const m=frame.makeRotationFromQuaternion(target).elements;
  const low=Math.min(.068*m[5]+.139*m[9],.1894*m[5]+.0479*m[9],.224*m[5]+.0124*m[9],.233*m[5]-.015*m[9]);
  // At jogging pace the next footfall comes later. Keep the toes
  // clear while the kicking foot still travels past the support leg.
  const delay=cycle&&pass&&strike.runPass?1-smooth(4.35,6,strike.runPass.speed):0;
  const lower=cycle&&pass?smooth(.171+.049*delay,.267+.016*delay,t):smooth(.143,.218,t);
  const lift=smooth(.024,.08,t)*(1-lower)*(1-step);
  const height=scale*(.003+.052*lift+(pass?.095:.049)*wind-low);
  if(!step&&!blend&&desired.y>=height)return;
  desired.y+=Math.max(0,height-desired.y)*Math.min(1,(lift+step+wind)*3+(cycle&&pass&&t>0?1-smooth(.215,.283,t):0));
 }
 solve(leg,scale);
}

// A strike uses the recorded ball position, not a previous render frame.
// This also works when seeking to the contact or changing replay speed.
export function resetStrikePlant(slot){
 const leg=slot.strikeSupport;
 if(!leg?.active)return;
 const swing=leg.swing;
 if(swing.active){
  swing.hip.quaternion.copy(swing.savedHip);
  swing.knee.quaternion.copy(swing.savedKnee);
  swing.foot.quaternion.copy(swing.savedFoot);
  swing.active=false;
 }
 leg.hip.quaternion.copy(leg.savedHip);
 leg.knee.quaternion.copy(leg.savedKnee);
 leg.foot.quaternion.copy(leg.savedFoot);
 slot.root.position.copy(leg.rest);
 leg.active=false;
}
export function strikePlant(slot,strike,scale,leftFoot,radius=.12*scale,runner=null){
 resetStrikePlant(slot);
 const t=strike.age;
 // Roll off the forefoot before that foot advances. The knee unwinds
 // with the hip while the planted stud stays at the same pitch point.
 const pass=strike.kind==='pass',short=pass||strike.placed&&!strike.farDrive;
 const run=pass&&strike.runPass,pace=run?smooth(1.45,5.8,run.speed):0;
 const moving=!strike.quick&&!strike.restart&&!strike.direct&&!strike.volley&&!strike.chip&&
  (run||slot.runSpeed>1);
 const cycle=moving?plantStep(t,pass,run?.speed??slot.runSpeed):null;
 const landing=cycle?.landing??(pass?smooth((strike.quick?-.173:-.228)+.033*pace,-.08+.039*pace,t):smooth(short?-.25:-.31,-.117,t));
 const exit=cycle?.exit??smooth((short?.087:.093)-.047*pace,(short?.225:.255)-.047*pace,t);
 const lift=cycle?.rise??(smooth(.073,short?.14:.16,t)*(1-smooth(short?.14:.16,short?.253:.315,t)));
 const weight=landing*(1-exit);
 const land=short?.207:.242;
 const step=pass?0:smooth(.116,land,t)*(1-smooth(land+.052,land+.17,t));
 if(!(weight||lift||step||cycle?.load||cycle?.approach)||!Number.isFinite(strike.x+strike.y+strike.yaw))return;
 const sign=leftFoot?-1:1;
 const leg=slot.strikeSupport??={savedHip:Q(),savedKnee:Q(),savedFoot:Q(),rest:V(),
  swing:{savedHip:Q(),savedKnee:Q(),savedFoot:Q()}};
 if(leg.sign!==sign){
  leg.sign=sign;
  const swing=leg.swing;
  swing.foot=slot.avatar.getObjectByName(leftFoot?'footL':'footR');
  swing.knee=swing.foot.parent;swing.hip=swing.knee.parent;
  swing.a=swing.knee.position.length();swing.b=swing.foot.position.length();
  leg.foot=slot.avatar.getObjectByName(leftFoot?'footR':'footL');
  leg.knee=leg.foot.parent;leg.hip=leg.knee.parent;
  leg.a=leg.knee.position.length();leg.b=leg.foot.position.length();
 }
 // Keep the support leg on the runner's own side of the ball. At right
 // angles a plant computed from the outgoing ray would cross the legs.
 const approach=run?run.yaw:strike.yaw,sx=Math.sin(approach),sz=Math.cos(approach);
 const angle=run?Math.atan2(Math.sin(strike.yaw-approach),Math.cos(strike.yaw-approach)):0;
 const x=run?(strike.x-run.x)*105:0,z=run?(strike.y-run.y)*68:0;
 const reach=x*sx+z*sz,across=x*sz-z*sx;
 const load=1-smooth(-.09,.08,t),roll=cycle?.roll??smooth(.027,.175,t);
 const root=slot.root.position;
 leg.rest.copy(root);
 // Settle over the support hip, then move forward over the forefoot.
 const side=sign*(.022+.024*load),advance=.043*(1-load);
 const balance=cycle?.load??weight;
 root.x+=(sz*side+sx*advance)*balance*scale;
 root.z+=(sz*advance-sx*side)*balance*scale;
 root.y-=(cycle?cycle.load*(.040+.011*pace):.031*load*weight)*scale;
 if(run){
  // Take the final half-step along the run, never along the pass.
  // Let the hips catch a long touch before opening the inside ankle.
  const stride=(.145*smooth(.40,.84,reach/scale)+.085*smooth(1.51,2.25,Math.abs(angle)))*scale;
  const lean=T.MathUtils.clamp(.60*across,-.16,.16)-sign*.035*scale;
  root.x+=(sx*stride+sz*lean)*balance;
  root.z+=(sz*stride-sx*lean)*balance;
 }
 // As the swinging leg lowers, carry the pelvis across to it. Let the
 // knee absorb the impact before straightening into the next stride.
 // Passes have no landing on the striking foot here. The shot's
 // compression would otherwise snap off at the end of pass recovery.
 const compression=pass?0:smooth(land-.063,land+.045,t)*(1-smooth(land+.045,land+.17,t));
 const transfer=sign*.048*step;
 root.x+=(sx*.035*step-sz*transfer)*scale;
 root.z+=(sz*.035*step+sx*transfer)*scale;
 root.y-=.057*compression*scale;
 leg.foot.updateWorldMatrix(true,false);
 ankle.setFromMatrixPosition(leg.foot.matrixWorld);
 boot.setFromRotationMatrix(frame.extractRotation(leg.foot.matrixWorld));
 target.setFromAxisAngle(yAxis,approach+.19*angle+sign*(.065+roll*(short?.06:.12))).multiply(flat);
 // Lock the actual forefoot stud on the skinned boot. Its load-bearing
 // pitch is steeper than the running clip, then the heel leaves first.
 target.multiply(rotation.setFromAxisAngle(xAxis,.06+.26*roll));
 offset.set(sign*.015,.1894,.0479).applyQuaternion(target).multiplyScalar(scale);
 const width=sign*(pass?.235:.274),back=pass?.237:strike.chip?.235:cycle?.275:.194;
 if(run){
  const advance=T.MathUtils.clamp(reach-.28*scale,.018*scale,.178*scale);
  const lateral=sign*.158*scale+T.MathUtils.clamp(across*.47,-.094,.094);
  desired.set((run.x-.5)*105+sx*advance+sz*lateral,.004*scale,
              (run.y-.5)*68+sz*advance-sx*lateral).sub(offset);
 }else desired.set((strike.x-.5)*105+(sz*width-sx*back)*scale,.004*scale,
                   (strike.y-.5)*68-(sx*width+sz*back)*scale).sub(offset);
 // Take excess reach through the hips instead of hyperextending a knee.
 fold.setFromMatrixPosition(leg.hip.matrixWorld).sub(desired);
 const distance=fold.length(),limit=(leg.a+leg.b-.026)*scale;
 if(distance>limit){
  // Reach the long final stride mostly horizontally. Limit the vertical
  // dip so the kicking boot can clear the turf as the ankle swings past.
  const dy=Math.min(.082*scale,Math.max(0,(distance-limit)*.45));
  const span=Math.hypot(fold.x,fold.z);
  const reach=Math.sqrt(Math.max(0,limit*limit-(fold.y-dy)**2));
  const ramp=cycle?weight*weight:weight;
  const room=(pass?.185:.26)*scale,need=Math.max(0,span-reach);
  const pull=-ramp*(cycle?room*Math.tanh(need/room):Math.min(room,need))/Math.max(.001,span);
  fold.set(fold.x*pull,-ramp*dy,fold.z*pull);
  root.add(fold);ankle.add(fold);
  leg.hip.updateWorldMatrix(true,false);
 }
 const stride=lift?Math.min(.42,Math.hypot(ankle.x-desired.x,ankle.z-desired.z)/scale):0;
 desired.lerp(ankle,1-weight);
 target.slerp(boot,1-weight);
 // Lift the stud on the last stride. Even when the base running clip is
 // fully extended, don't let the heel roll push the toe below the turf.
 // Sample the heel, forefoot and toe from the mesh in boot space.
 // As the ankle rolls, the lowest stud moves forward along the sole.
 const m=frame.makeRotationFromQuaternion(target).elements;
 const low=Math.min(.1011*m[5]+.1283*m[9],.1894*m[5]+.0479*m[9],.224*m[5]+.0124*m[9]);
 // A fast run-up needs room for the returning boot. Keep vertical
 // clearance independent of horizontal pinning, so a planted heel
 // cannot snap down through the grass when the clip takes over.
 const clearance=cycle?.approach||0;
 const height=(.002-low+(cycle?.085*clearance:weight*.26*(1-landing))+
  lift*((cycle?.085:short?.015:.024)+.061*stride)+.039*compression)*scale;
 if(weight||step||desired.y<height){
  desired.y+=Math.max(0,height-desired.y)*Math.min(1,(weight+lift+step+clearance)*4);
  solve(leg,scale);
 }else{
  // The swinging ankle can still need clearance while the support leg
  // is in free flight. Keep the snapshot available for the next reset.
  saveLeg(leg);
 }
 // Only the striking instep swings through the true outgoing line.
 strikeContact(leg.swing,strike,scale,sign,radius,run?Math.sin(strike.yaw):sx,run?Math.cos(strike.yaw):sz,leg.rest,step,land,cycle,runner);
}
