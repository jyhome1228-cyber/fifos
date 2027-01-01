import {reachGloves} from './throw-in.mjs?v=pose7-outlet17-gloves19';

// The reach in Player 03's clips peaks one third of a second in.
// Drive the whole pose from the event clock, including paused / skipped frames.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u);};
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// A cross is timed to its real interception, independently of the shot
// clips. Let a low ball come to the keeper. Only jump for a high delivery.
function claimPose(save,p,scale){
 const {event:{contact:c,end},seconds:t}=save,punch=c.punch;
 const drop=(c.hold??1.4)-.34;
 if(t<-.55||t>=(punch?.68:drop+.12))return null;
 const height=c.height/scale,high=ease(1.5,1.92,height);
 // Keep take-off and landing on the same physics ticks in every camera.
 // Only the lift needed for the scaled gloves to meet the cross varies.
 const peak=clamp(Math.max(high*.19,c.height-1.835*scale,2.35*(c.hang||0)**2),0,.80);
 const flight=c.hang??Math.sqrt(2*peak/9.81);
 const up=flight?Math.max(0,1-(t/flight)**2):0;
 const impact=c.impact,force=impact?.strength||0;
 const lateral=impact?impact.nx*Math.cos(c.yaw)-impact.ny*Math.sin(c.yaw):0;
 const frontal=impact?impact.nx*Math.sin(c.yaw)+impact.ny*Math.cos(c.yaw):0;
 const recoil=force*ease(0,.13,t)*(1-ease(.15,flight+.24,t));
 // Compress the plant leg and land with flexed knees. The other knee
 // leads the jump and the trailing boot is first back on the ground.
 const preload=ease(-flight-.17,-flight-.06,t)*(1-ease(-flight-.06,-flight+.015,t));
 const landing=ease(flight-.02,flight+.075,t)*(1-ease(flight+.075,flight+.25+.046*force,t));
 const load=ease(0,.18,flight);
 const bend=load*(.31*preload+(.185+flight*.36+force*.078)*landing)+clamp(1.27-height,0,.34)*ease(-.25,-.04,t)*(1-ease(.04,.42,t));
 const release=punch?0:ease(drop-.11,drop+.05,t);
 const weight=ease(-.55,-.25,t)*(1-(punch?ease(Math.max(.35,flight+.09),.68,t):ease(drop-.02,drop+.12,t)));
 // Wait for the supporting foot to land before turning upfield.
 const planted=Math.max(.35,flight+.10+.10*force);
 const yaw=c.yaw+turn(c.yaw,p.dir*Math.PI/2)*ease(planted,Math.max(planted+.28,.9),t);
 const x=(end.x-.5)*105,z=(end.y-.5)*68;
 const pull=ease(-.37,0,t)*(1-ease(.02,.43,t));
 const reach=scale*(.445-.11*high);
 // Keep the shoulders inside the reach of both arms. Remove the small
 // sampling error only around impact so the landing follows the runner.
 const correction=1-ease(0,.16,Math.abs(t));
 const dx=x-Math.sin(c.yaw)*reach-((c.x-.5)*105*(1-correction)+p.worldX*correction);
 const dz=z-Math.cos(c.yaw)*reach-((c.y-.5)*68*(1-correction)+p.worldZ*correction);
 const shift=pull*Math.min(1,.58/Math.max(.001,Math.hypot(dx,dz)));
 return {claim:true,corner:c.corner,parry:punch,kind:2,gather:true,time:0,weight,roll:0,yaw,seconds:t,
  high,up:up*load,bend,release,offsetX:dx*shift,offsetZ:dz*shift,lift:peak*up,point:{x,y:c.height,z},
  lead:lateral>.25?0:1,sway:recoil*lateral,rock:recoil*frontal,
  step:load*ease(flight-.11,flight,t)*(1-ease(flight,flight+.11+.05*force,t))};
}

// The renderer restores these joints before the next gait sample, so
// scrubbing, pausing and changing camera cannot accumulate rotations.
function bindClaim(avatar){
 const joint=name=>avatar.getObjectByName(name);
 const arm=s=>['upper_arm','forearm','hand'].map(n=>joint(n+s));
 const leg=s=>['thigh','shin','foot'].map(n=>joint(n+s));
 const arms=[arm('R'),arm('L')],legs=[leg('R'),leg('L')];
 const spine=joint('spine'),head=joint('head');
 const joints=[spine,head,...arms.flat(),...legs.flat()].map(b=>[b,b.quaternion.clone()]);
 return {arms,legs,spine,head,joints,target:avatar.position.clone()};
}

// The short scoop clip ends before the keeper sets the ball down.
// Use the live carry height to release both palms, not the clip duration.
export function supportCatch(slot,ball,radius,pose){
 if(pose?.parry||pose?.claim||pose?.attempt)return;
 const carry=ease(.42,1.02,ball.y)*(pose?ease(.06,.35,pose.seconds):1);
 const weight=pose?.smother?pose.weight:pose?.secondBlock?Math.max(carry,1-ease(.16,.48,pose.seconds)):carry;
 if(!weight)return;
 const {avatar}=slot;
 const rig=slot.claimRig??=bindClaim(avatar);
 const rest=rig.palms??=rig.arms.flat().map(b=>[b,b.quaternion.clone()]);
 for(const [bone,q] of rest)q.copy(bone.quaternion);
 slot.heldPalms=rest;
 avatar.worldToLocal(rig.target.copy(ball));
 const gap=radius/avatar.scale.x+.032;
 reachGloves(avatar,rig.arms,rig.target,pose?.secondBlock?closeSpill(rig.target,gap,pose.seconds):gap,weight);
}
// A short reaction catch uses the near glove as a stop. Bring the
// far one across afterwards instead of dragging it through the ball.
function closeSpill(point,gap,seconds){
 const slack=.5*clamp(point.x,-.28,.28)*(1-ease(0,.12,seconds));
 point.x-=slack;
 return gap+Math.abs(slack);
}
export function resetCatch(slot){
 if(slot.spillPose){
  const {joints,y}=slot.spillPose;
  for(const [bone,q] of joints)bone.quaternion.copy(q);
  slot.root.position.y=y;
  slot.spillPose=null;
 }
 if(slot.bracedArm){
  for(const [joint,q] of slot.bracedArm)joint.quaternion.copy(q);
  slot.bracedArm=null;
 }
 if(!slot.heldPalms)return;
 for(const [bone,q] of slot.heldPalms)bone.quaternion.copy(q);
 slot.heldPalms=null;
}

// Keep facing the live spill while the feet shuffle back. The direction
// of travel can be almost opposite to the ball, especially on a backstep.
// Only a save in its actual reaction window may override this heading.
export function reboundStance(heading,chase,p,ball,pose,scale){
 const dx=ball.worldX-p.worldX,dz=ball.worldZ-p.worldZ,range=Math.hypot(dx,dz);
 const pitch=p.dir*Math.PI/2;
 const watch=pitch+clamp(turn(pitch,Math.atan2(dx,dz)),-.72,.72);
 const active=ease(-.16,0,chase.age-chase.plant)*(1-ease(2.3,2.85,chase.age))*(1-ease(6,13,range));
 const guide=heading+turn(heading,watch)*active;
 const reach=pose?.weight||0;
 const yaw=pose?guide+turn(guide,pose.yaw)*reach:guide;
 // A low loose ball at the keeper's feet calls for a wide, low pair
 // of hands. Do not stand upright between a body parry and the next
 // touch, or dive at a distant rebound while still getting up.
 const ready=active*(1-ease(.08,.37,Math.abs(pose?.roll||0)))*(1-ease(1.1,2.4,range))*(1-ease(.23,.89,ball.worldY))*
  (1-ease(1.7,4.8,p.speed||0))*ease(-.3,.25,dx*p.dir);
 const load=ready*(1-reach);
 const hands=pose?.secondBlock&&pose.seconds<0?Math.max(reach,ready):load;
 return {yaw,load,hands,x:ball.worldX,y:Math.max(ball.worldY,.18*scale),z:ball.worldZ};
}

// The toes rotate down when the knee folds. Ground the boot on its
// lowest stud instead of forcing the ankle to a fixed height.
function sole(foot){
 foot.updateWorldMatrix(true,false);
 const m=foot.matrixWorld.elements,a=m[5],b=m[9];
 return m[13]+Math.min(.225*a+.012*b,.189*a+.047*b,.104*a+.13*b,.068*a+.139*b);
}
export const blockFloor=(right,left)=>Math.min(sole(right),sole(left));

export function applyReboundStance(slot,guard,scale,radius){
 const {avatar,root}=slot,{load,hands}=guard;
 const rig=slot.spillRig??=bindClaim(avatar);
 const {legs,spine,head,joints,target,arms}=rig;
 for(const [bone,q] of joints)q.copy(bone.quaternion);
 rig.y=root.position.y;slot.spillPose=rig;
 const before=blockFloor(legs[0][2],legs[1][2]);
 const flex=.91*load;
 for(const [hip,knee,ankle] of legs){
  hip.rotateX(-.86*flex);knee.rotateX(1.47*flex);ankle.rotateX(-.61*flex);
 }
 spine.rotateX(.65*flex);head.rotateX(-.19*flex);
 const floor=blockFloor(legs[0][2],legs[1][2]);
 root.position.y+=before-floor+(.004*scale-before)*ease(0,.32,load);
 avatar.worldToLocal(target.set(guard.x,guard.y,guard.z));
 target.x=clamp(target.x,-.58,.58);
 target.z=clamp(target.z,.19,.72);
 target.z+=(.36-target.z)*.85*load;
 const gap=closeSpill(target,radius/scale+.032+.10*load,0);
 reachGloves(avatar,arms,target,gap,hands);
}

export function claimGloves(slot,pose,ball,radius,carrier){
 const {avatar,root}=slot,{seconds:t,weight:w,up,bend,parry}=pose;
 const {arms,legs,spine,head,joints,target}=slot.claimRig??=bindClaim(avatar);
 for(const [bone,base] of joints)base.copy(bone.quaternion);
 slot.groundPose=joints;
 const scale=avatar.scale.x;
 for(let i=0;i<2;i++){
  const [hip,knee,boot]=legs[i];
  // Keep the raised boot clear for one more fraction of a stride while
  // the trailing leg accepts the weight, then settle onto both feet.
  const lead=i===pose.lead;
  const drive=lead?.62*up+.20*pose.step:-.13*up;
  const fold=lead?.42*up+.24*pose.step:.54*up;
  hip.rotateX(-bend-drive);
  knee.rotateX(2*bend+fold);
  boot.rotateX(-bend+drive-fold+.32*up);
 }
 // Compensate knee flexion using Player 03's combined thigh/shin length.
 root.position.y+=.768*scale*(Math.cos(.27+bend)-Math.cos(.27));
 const snap=parry?ease(0,.09,t)*(1-ease(.09,.32,t)):0;
 // Wind up for the punch, then pull the elbows in around a catch.
 const wind=pose.corner&&parry?ease(-.29,-.14,t)*(1-ease(-.14,0,t)):0;
 const cradle=parry?0:ease(.015,.34,t)*(1-ease(.53,.94,t));
 const absorb=parry?0:ease(0,.085,t)*(1-ease(.10,.33,t));
 // Lead with the knee, give at the elbows, turn the free shoulder away
 // from pressure, then accept the landing over the trailing boot.
 if(!parry){
  const turn=pose.lead?1:-1;
  legs[pose.lead][0].rotateX(-.22*up);
  legs[pose.lead][1].rotateX(.27*up);
  spine.rotateY(turn*(.09*up+.13*cradle));
  // Let the elbows yield first, then fold the chest over the ball.
  const shield=cradle*ease(.12,.32,t);
  spine.rotateX(-.14*absorb+.13*pose.step+.09*shield);
  head.rotateX(-.06*shield);
  // Stabilise the head as the trailing leg absorbs the high catch.
  // Keep the two-hand target independent of the small counter-lean.
  const settle=pose.step*shield;
  spine.rotateZ(turn*.065*settle);
  head.rotateZ(-turn*.052*settle);
  head.rotateY(-.09*turn*cradle);
  head.rotateX(.11*shield-.07*settle);
 }
 spine.rotateX(-.12*wind+.085*cradle);
 head.rotateX(.07*wind-.04*cradle);
 spine.rotateX(.45*bend+.14*snap+.055*up-.23*pose.rock);
 spine.rotateZ(.24*pose.sway);
 head.rotateZ(-.12*pose.sway);
 head.rotateX(-.46*bend-.34*w*pose.high*(1-ease(.01,.32,t)));
 const point=pose.point;
 avatar.worldToLocal(target.set(point.x,point.y,point.z));
 const ready=1-ease(-.36,-.025,t),follow=ease(.015,parry?.29:.47,t);
 // Start with open hands at chest level. Punches continue through the
 // ball, catches draw it into the chest while the keeper comes down.
 const reset=ready+follow;
 target.x*=1-reset;
 target.y+=(1.27-target.y)*reset;
 target.z+=(.327-target.z)*reset;
 if(parry){
  target.y+=.14*snap;
  target.z+=.20*snap-.115-.075*wind;
  if(pose.corner)target.y+=.065*snap-.12*wind;
 }else if(cradle){
  target.z-=.068*cradle+.043*absorb;
  target.y+=.046*cradle-.085*absorb;
  target.x+=(pose.lead?1:-1)*.055*cradle;
 }
 if(!parry&&pose.release){
  avatar.localToWorld(target);
  avatar.worldToLocal(target.lerp(ball,pose.release));
 }
 const gap=(parry?.078:radius/scale+.035)+.115*ready+.07*pose.release;
 reachGloves(avatar,arms,target,gap,w);
 if(parry||t<0||!carrier)return false;
 // At impact the world-space match point is exact. Once secured the
 // ball follows the chest at any camera scale until the keeper releases.
 ball.lerp(avatar.localToWorld(target),w);
 return true;
}

// After a parry or a missed reach the lower arm is free. Let the elbow
// take the first load, then push through the palm until the shoulder
// rises out of reach. The retained-ball solver owns both hands on catches.
export function braceLanding(slot,pose,scale){
 const t=pose.seconds;
 if(!(pose.attempt||pose.parry)||pose.gather||pose.claim||t<=.046||t>=1.12)return;
 const side=pose.kind===2?1:-1;
 const load=ease(.046,.15,t)*(1-ease(.83,1.12,t))*ease(.24,.70,Math.abs(pose.roll));
 if(load<=0)return;
 const rig=slot.claimRig??=bindClaim(slot.avatar);
 const chain=rig.arms[pose.kind-2], [arm,elbow,wrist]=chain;
 const v=rig.target;
 const height=arm.getWorldPosition(v).y/scale;
 const rest=(rig.support??=[])[pose.kind-2]??=chain.map(j=>[j,j.quaternion.clone()]);
 for(const [bone,q] of rest)q.copy(bone.quaternion);
 slot.bracedArm=rest;
 const axis=rig.axis??=v.clone(),delta=rig.delta??=arm.quaternion.clone();
 const inv=rig.inv??=arm.quaternion.clone();
 const m=slot.root.matrixWorld.elements;
 // Both segments of this rig run along local +Y. Aim them in the plane
 // of the grass, in the keeper's actual heading even on a turning dive.
 function aim(joint,dy,lateral){
  dy=clamp(dy,-.96,.96);
  const forward=Math.sqrt((1-dy*dy)/(1+lateral*lateral));
  v.set(m[8]-side*lateral*m[0],0,m[10]-side*lateral*m[2]).multiplyScalar(forward);
  v.y=dy;
  v.applyQuaternion(joint.parent.getWorldQuaternion(inv).invert());
  axis.set(0,1,0).applyQuaternion(joint.quaternion);
  delta.setFromUnitVectors(axis,v).multiply(joint.quaternion);
  joint.quaternion.copy(delta);
 }
 const tuck=ease(.17,.46,t)*(1-.32*ease(.55,.78,t));
 const support=Math.max(.081+.40*Math.max(0,height-.22),height-.253);
 aim(arm,(support-height)/elbow.position.y,.78-1.13*tuck);
 const y=elbow.getWorldPosition(v).y/scale;
 aim(elbow,Math.max(-.74,(.09-y)/wrist.position.y),.88);
 aim(wrist,.01,.80);
 if(load<1)for(const [bone,q] of rest)bone.quaternion.slerp(q,1-load);
}

// A rounded hinge preserves the clock outside a short blend either side
// of a change in speed. The shoulder and planted knee ease into the load.
function hinge(delta){
 if(delta<=-.06)return 0;
 if(delta>=.06)return delta;
 return (delta+.06)**2/.24;
}

// Keep glove contact in real time. When a return shot leaves too little
// time for a full landing, share the compression across the remaining
// move instead of packing the entire push-off into a few frames.
function landingClock(seconds,rise,end,limit=Infinity){
 if(!rise||seconds<=0)return seconds;
 const duration=Math.max(.01,Math.min(limit,rise+.53));
 if(seconds>=duration)return end+(seconds-duration);
 const contact=Math.min(.15,.22*duration);
 if(seconds<=contact)return seconds;
 const u=(seconds-contact)/(duration-contact);
 const quick=seconds+(end-duration)*u*u*(2-u);
 if(duration<=.90)return quick;
 const plant=Math.min(duration*.72,rise-.10);
 if(plant<.55)return quick;
 const settle=.25/(plant-.42),stand=(end-.67)/(duration-plant);
 const full=seconds+(settle-1)*hinge(seconds-.42)+(stand-settle)*hinge(seconds-plant);
 return quick+(full-quick)*ease(.90,1.24,duration);
}

// Follow a failed dive into the goal scene. The ball remains independent.
export function attemptPose(save,p,scale,elapsed=0){
 const pk=save.event.restart==='penalty';
 const a=save.event.attempt;
 const side=(pk&&save.event.pkSide)||a?.side||(Math.sign(save.event.end.y-.5)||p.dir);
 const lead=pk?.34:a.lead,past=a?.elapsed||0;
 // Narrow misses call for a late hand or a knee, not a full dive
 // through the path of a ball that has already beaten the keeper.
 const width=pk?1:ease(.48,2.62,(a.width??2.62)/scale);
 const wrong=pk&&side*(save.event.end.y-.5)<0;
 const high=pk?ease(.30,1.98,(save.event.end.height??1.6)/4)*(wrong?.37:1):ease(.34,1.92,(a.height??.47)/scale);
 const reach=pk?1:a.reach*(a.late?.95:.32+.68*width);
 const timeAtPlane=save.seconds+past+elapsed;
 // Preserve the planted hand interval through the push-off. A low
 // or wrong-footed dive still touches down earlier via the land curve.
 const t=landingClock(timeAtPlane,a?.rise,1.42);
 // On a point-blank finish the ball may have crossed before the leg
 // pushes off. Let the effort continue into the goal reaction.
 const live=!!a?.rise&&!pk;
 const peak=pk?.021+.065*high:a?.late?.19:live?.045+.10*high:.075;
 // Load the outside leg, drive across the face of goal and let
 // the shoulder land before the body starts pushing back up.
 const start=pk?-lead:-lead+Math.min(.075,.19*lead);
 const launch=ease(start,peak,t),land=ease(Math.max(0,peak),pk?.385+.145*high:.48,t);
 const recover=ease(pk?.63:.54,1.42,t);
 const plant=Math.sin(Math.PI*ease(-lead,-lead*.28,t))*reach;
 // The shot's reaction time limits the reach *at* the ball. Momentum
 // continues after the miss, even when there was only time for one step.
 const effort=a?.rise?reach+(1-reach)*ease(.005,.26,t):reach;
 const power=launch*(1-recover)*effort;
 // PK frames already include lateral movement. Blend towards a landing
 // point relative to the middle of the goal, not another full stride.
 // Drive off the outside foot. A high save stays airborne longer,
 // a low one skids along the turf before the free knee folds underneath.
 const glide=live?ease(.03,.39,t)*(1-ease(.51,1.13,t)):0;
 const travel=pk?1.03+.23*high+.18*land+.20*ease(.23,.62,t)-side*(p.worldZ??0):
  .32+.54*width+.24*land+glide*width*(.21+.18*(1-high));
 const air=live?Math.sin(Math.PI*ease(-lead*.38,.35+.13*high,t)):0;
 const look=live||pk?ease(.13,.49,t)*(1-ease(.74,1.32,t)):0;
 const cushion=(a?.rise||pk)?(pk?.27:.31)*ease(.11,.43,t)*(1-ease(.62,1.04,t)):0;
 const roll=p.dir*side*power*((pk?1.08-.39*high*(1-land)-.08*land:.87-.52*high+(.09+.52*high)*land)+cushion);
 return {attempt:true,wrong,kind:side*p.dir>0?2:3,yaw:p.dir*Math.PI/2-p.dir*side*(wrong?.66:a?.turn?.66:.23)*look,roll,high,
  weight:ease(-lead,a?.late?.18:0,t)*(1-recover)*effort,
  drive:plant,side:-side*p.dir,push:ease(.54,.82,t)*(1-ease(.82,1.39,t)),
  lift:scale*(.46*Math.abs(Math.sin(roll))+(pk?.105+.44*high:.07+.28*high)*power*(1-land)+.23*high*air*effort-.045*plant),
  offsetX:p.dir*(pk?.14+.19*land:a.turn?-.38:a.late?.29:live?.16*glide:0)*power,offsetZ:side*power*travel,
  time:.333*launch+.179*land+.58*recover,seconds:t};
}

export function savePose(save,p,scale){
 const {event:e,seconds}=save,hit=e.contact||p;
 if(hit.claim)return claimPose(save,p,scale);
 if(hit.smother){
  if(seconds>=hit.smother)return null;
  const windup=save.windup||hit.reaction||.22;
  const weight=ease(-windup,-.012,seconds)*(1-ease(1.12,hit.smother,seconds));
  const pitch=p.dir*Math.PI/2;
  const yaw=Math.atan2((e.end.x-hit.x)*105,(e.end.y-hit.y)*68);
  // The forward dive is driven by contactPose, with no extra root shift.
  return {smother:true,gather:true,kind:2,roll:0,lift:0,offsetX:0,offsetZ:0,weight,time:0,age:seconds,seconds,windup,
   yaw:pitch+clamp(turn(pitch,yaw),-.64,.64)*weight*(1-ease(.22,.74,seconds)),
   point:{x:(e.end.x-.5)*105,y:hit.height,z:(e.end.y-.5)*68}};
 }
 // Compress the wind-up for breakaways without moving the glove contact.
 // A parry frees the hands earlier than a catch. The keeper can plant
 // and face the second shot before a full catch animation would finish.
 const dx=(e.end.x-hit.x)*105,dz=(e.end.y-hit.y)*68;
 const side=dz*p.dir>0?-1:1;
 // Recover onto the feet sooner after pushing a live ball away.
 // A full extension needs longer on the ground than a short lateral block.
 const distance=Math.hypot(dx,dz);
 const regain=hit.parry?.95+.36*ease(.8,3,distance):1.48;
 let t=seconds;
 if(t<0&&(save.windup||hit.reaction))t*=.76/(save.windup||hit.reaction);
 // On a quick return shot, load the supporting leg before reaching again.
 // Keep both end poses and the instant of glove contact unchanged.
 if(save.repeat&&t<0&&t>-.76)
  t-=.045*Math.sin(Math.PI*ease(-.76,0,t));
 else if(t>0&&hit.rise){
  t=landingClock(t,hit.rise,regain+.10,save.recoverBy);
 }else if(t>0&&hit.parry){
  const duration=hit.gather ? .64 : regain+.10;
  const end=clamp(save.recoverBy??hit.recoverBy??duration,.01,duration);
  t*=duration/end;
 }else if(t>0&&hit.scoop)t*=hit.lunge?1.58/1.12:1.23/.87;
 const windup=save.windup||hit.reaction||.76;
 const room=ease(.09,.38,windup);
 const penalty=e.restart==='penalty';
 const fallTime=penalty?.38+.145*ease(.4,1.95,hit.height??.42):.46;
 const reach=ease(-.72+.12*room,0,t),land=ease(.035,fallTime,t);
 // Tuck the trailing knee before pushing off the lower glove.
 const push=ease(.38,.68,t)*(1-ease(.68,regain,t));
 const recover=ease(.46,regain,t);
 const power=reach*(1-recover),weight=ease(-.76,-.38,t)*(1-ease(regain-.45,regain+.1,t));
 const height=clamp(hit.height??.42,.21,2.7);
 // Local X is lateral. Choose the reaching glove and turn the torso towards
 // the shot, including low blocks in front of the keeper.
 const pitch=p.dir*Math.PI/2;
 // Follow the loose ball only after the gloves have released it.
 const track=-p.dir*(hit.reboundAngle||0)*.27*ease(.04,.32,t)*(1-ease(.36,hit.gather?.64:regain,t));
 if(hit.gather){
  // Stay square for body-line shots. The two-glove catch has no lateral
  // dive or roll, and a parry releases the hands sooner than a catch.
  const held=1-ease(hit.parry?.16:.55,hit.parry?.64:1.12,t);
  const bend=ease(-.72,0,t)*held;
  const low=1-ease(.24,.78,height/scale);
  const yaw=pitch+track+clamp(turn(pitch,Math.atan2(dx,dz)),-.52,.52)*bend;
  // A close rebound may cross the last few centimetres in one frame.
  // Reach with the hands first and let the hips follow after impact.
  const secondBlock=!!(save.repeat||hit.scoop&&!hit.rush);
  const shift=secondBlock?bend*ease(-windup,Math.max(0,.17-windup),seconds):bend;
  return {gather:true,secondBlock,kind:side<0?2:3,roll:0,lift:0,yaw,weight:secondBlock?bend:weight*held,time:.333,
   crouch:bend*clamp(1.25-height/scale,.08,1),offsetX:clamp(dx-p.dir*.34*scale,-.55,.55)*low*shift,
   offsetZ:clamp(dz*(.34+.32*low),-.265,.265)*shift,low,brace:hit.brace?side*shift:0,
   point:{x:(e.end.x-.5)*105,y:height,z:(e.end.y-.5)*68},parry:hit.parry,seconds:t};
 }
 const aim=Math.atan2(dx,dz)-Math.atan2(side*1.72,.27);
 const yaw=pitch+track+turn(pitch,aim)*ease(-.68,-.04,t)*(1-recover);
 const fullStretch=penalty?.23*ease(.32,1.4,Math.abs(dz))*(1-ease(.6,1.84,height)):0;
 const angle=clamp(Math.acos(clamp(height/scale/1.42,-1,1))-.53+fullStretch,.05,1.0);
 // Settle on the side, not on a single straight leg. Keep the
 // collision roll untouched until the glove has taken the load.
 const cushion=(hit.rise||hit.lunge)?(hit.parry?.31:.43)*ease(.10,.43,t)*(1-ease(.59,1.02,t)):
  penalty&&hit.parry?.28*ease(.12,fallTime,t)*(1-ease(.52,.89,t)):0;
 const roll=-side*power*(angle+(.96-angle)*land+cushion+(hit.parry?.085:0)*ease(0,.12,t)*(1-ease(.12,.38,t)));
 // The legs compress slightly before takeoff. Zero at impact,
 // preserving both the glove target and the real ball trajectory.
 // A short second reaction leaves less time for a deep knee bend.
 const preload=save.repeat?1.15+.5*ease(.12,.42,save.windup??.42):1;
 const load=preload*(.28+.72*room)*Math.sin(Math.PI*ease(-.76,-.37,t));
 const clearance=.46*Math.abs(Math.sin(roll))-.025*load+.035*push;
 const jump=Math.max(0,height/scale-1.23*Math.cos(angle)+.72*Math.sin(angle));
 const arc=(.045+.115*ease(.36,1.95,height))*(.48+.52*room);
 const lift=scale*(clearance+jump*reach*(1-land)+arc*Math.sin(Math.PI*reach)-.055*ease(.23,.45,t)*(1-ease(.45,.68,t)));
 const time=t<=0?.333*ease(-.76,0,t):.333+.179*land+.58*ease(.41,regain+.1,t);
 // Let the shoulder travel through the contact, then brake on the turf.
 const slide=clamp(distance*(penalty?.17:.11),.04,penalty?.40:.28)*ease(0,.29,t)*(1-ease(.32,regain,t));
 // Move the body by the remainder beyond the outstretched arm. Keep the
 // glove aligned on the exact frame of impact even between coarse samples.
 const x=(e.end.x-.5)*105,z=(e.end.y-.5)*68;
 const extension=side*scale*(1.18*Math.cos(angle)+1.23*Math.sin(angle));
 const forward=.27*scale;
 const offsetX=x-p.worldX-extension*Math.cos(aim)-forward*Math.sin(aim);
 const offsetZ=z-p.worldZ+extension*Math.sin(aim)-forward*Math.cos(aim);
 const close=1-ease(.05,.36,t);
 const tx=offsetX*close+(dx-extension*Math.cos(aim)-forward*Math.sin(aim))*(1-close);
 const tz=offsetZ*close+(dz+extension*Math.sin(aim)-forward*Math.cos(aim))*(1-close);
 const travel=power*Math.min(1,3.8/Math.max(.001,Math.hypot(tx,tz)));
 return {kind:side<0?2:3,roll,lift,yaw,weight,time,offsetX:tx*travel,offsetZ:tz*travel+Math.sign(dz)*slide,
         push,side,drive:load,
         point:{x,y:height,z},parry:hit.parry,seconds:t};
}

export function gloveInfluence(pose,carrying){
 const t=pose.seconds;
 if(t<0)return ease(-.18,0,t);
 if(pose.parry||!carrying)return 1-ease(0,.15,t);
 return 1-ease(.68,1.23,t);
}
