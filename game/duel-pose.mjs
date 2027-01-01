// Shoulder-to-shoulder contact is a layer over the current running stride.
// The packet's age drives both players, including when seeking a replay.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';

const axis=new T.Vector3(),target=new T.Vector3(),swing=new T.Quaternion();
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
function bind(avatar){
 const bones=[avatar,...['spine','chest','head','upper_armL','forearmL','upper_armR','forearmR'].map(n=>avatar.getObjectByName(n))];
 return {bones,base:bones.map(()=>new T.Quaternion()),active:false};
}
export function resetDuel(slot){
 const rig=slot.duelRig;
 if(!rig?.active)return;
 for(let i=0;i<rig.bones.length;i++)rig.bones[i].quaternion.copy(rig.base[i]);
 rig.active=false;
}

// Player 03 extends each arm link along local +Y. Keep the gait's axial
// twist while aiming the elbow and wrist relative to the moving chest.
function aim(joint,weight){
 axis.set(0,1,0).applyQuaternion(joint.quaternion);
 swing.setFromUnitVectors(axis,target.normalize()).multiply(joint.quaternion);
 joint.quaternion.slerp(swing,weight);
}
function arm(upper,lower,side,lateral,load,weight){
 const inside=.5+.5*side*lateral;
 // Keep the contact elbow in, and spread the free arm for balance.
 target.set(side*(.64-.50*inside),-.78,-.21+.12*inside);
 aim(upper,weight);
 target.set(side*(.22-.36*inside),-.41+.25*load,.84);
 target.applyQuaternion(swing.copy(upper.quaternion).invert());
 aim(lower,weight);
}

// The free arm checks the roll while the outside boot takes a wider step.
// A matched run stays loaded longer than a glancing shoulder. The head
// remains level through the smaller counter-lean on the next stride.
function catchStride(rig,age,lock,side,power){
 const [,spine,chest,head,left,elbowL,right,elbowR]=rig.bones;
 const plant=.29+.065*lock;
 const reach=power*smooth(plant-.15,plant,age)*(1-smooth(plant,.56,age));
 const righting=power*smooth(plant,plant+.112,age)*(1-smooth(plant+.112,.6,age));
 const roll=(.18*reach-.063*righting)*side;
 spine.rotateZ(roll);
 spine.rotateX(.10*reach+.038*righting);
 chest.rotateY(.09*side*(reach-righting));
 head.rotateZ(-.83*roll);
 head.rotateX(-.084*reach);
 const counter=.79*reach+.22*righting;
 arm(left,elbowL,1,side,reach,counter);
 arm(right,elbowR,-1,side,reach,counter);
 const plantLoad=reach+.27*righting;
 return {drop:.056*plantLoad,lateral:-.056*side*reach,step:.090*plantLoad};
}

export function duelPose(slot,contact,p,players,heading,turn=0,settling=false){
 const first=p.id===contact.id;
 if(!first&&p.id!==contact.otherId)return;
 resetDuel(slot);
 const t=contact.age,yaw=first?contact.yaw:contact.otherYaw;
 const measured=contact.pressure!=null;
 if(!(t>(measured?-.1:0)&&t<(settling?.6:.4))||!Number.isFinite(yaw)||contact.pressure===0)return;
 const opponent=first?contact.otherId:contact.id;
 let q;
 for(let i=0;i<players.length;i++)if(players[i].id===opponent){q=players[i];break;}
 if(!q||p.row===0||q.row===0||p.side&&p.side===q.side)return;
 const dx=q.worldX-p.worldX,dz=q.worldZ-p.worldZ,gap=Math.hypot(dx,dz);
 if(!(gap>.1))return;
 // Stop pushing if the opponent has run past or pulled away.
 const alignment=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/gap;
 const lateral=(dx*Math.cos(heading)-dz*Math.sin(heading))/gap;
 const forward=(dx*Math.sin(heading)+dz*Math.cos(heading))/gap;
 const pressure=contact.pressure??1,lock=contact.lock??.5;
 // Project the recorded impulse into the player's current frame, even
 // when the opponent has already crossed behind the recovering runner.
 const side=Math.sin(yaw-heading),impulse=first?contact.impulse:contact.otherImpulse;
 const power=settling&&impulse>0?smooth(.12,1.8,impulse)*pressure*smooth(.12,.76,Math.abs(side)):0;
 // Tuck the near elbow as the bodies converge. The glancing shoulder
 // slides free early, while matched runners brace over a second step.
 const approach=measured?smooth(-.1,.073-.036*pressure,t):smooth(0,.095,t);
 const release=measured?1-smooth(.11+.115*lock,.29+.11*lock,t):1-smooth(.21,.4,t);
 const sideOn=smooth(.05,.76,Math.abs(lateral));
 const near=(1-smooth(1.20,1.49,gap))*smooth(.1,.75,alignment);
 const weight=approach*release*near*smooth(0,.30,pressure)*(.68+.32*pressure)*(.18+.82*sideOn);
 // Continue looking into the exit even after the two shoulders separate.
 const exit=turn*smooth(.075,.23,t)*(1-smooth(.27,.4,t));
 if(!(weight>0)&&!exit&&!power)return;
 const rig=slot.duelRig??=bind(slot.avatar);
 const [avatar,spine,chest,head,left,elbowL,right,elbowR]=rig.bones;
 for(let i=0;i<rig.bones.length;i++)rig.base[i].copy(rig.bones[i].quaternion);
 rig.active=true;
 if(exit){
  head.rotateY(.26*exit);
  chest.rotateY(.17*exit);
  spine.rotateZ(-.078*exit);
 }
 if(!(weight>0))return power?catchStride(rig,t,lock,side,power):null;
 const load=first?contact.strength:contact.otherStrength;
 // A larger packet impulse means this player was displaced more.
 const edge=(first?1:-1)*(contact.otherStrength-contact.strength);
 // Share the space between shirts. The stronger shoulder drives through
 // while the other yields. Account for the camera's player magnification.
 const shift=T.MathUtils.clamp(gap*.5/avatar.scale.x-.212+edge*.06*smooth(.07,.18,t),0,.33);
 // Load the inside shoulder first, then recoil as contact releases.
 const peak=.185+.1*lock;
 const rebound=smooth(peak-.115,peak,t)*(1-smooth(peak,.395,t))*load*pressure*near*sideOn;
 const roll=-shift*lateral,press=(.045+.055*load)*weight;
 const yieldAngle=lateral*rebound*(.12-.055*edge);
 avatar.rotation.x+=.055*rebound;
 chest.rotateX(-.07*rebound);
 spine.rotateZ(yieldAngle);
 chest.rotateY(yieldAngle*.72);
 head.rotateZ(-yieldAngle*.56);
 avatar.rotation.z+=(roll*.48-avatar.rotation.z)*weight;
 spine.rotateZ(roll*.70*weight);
 spine.rotateX(press*(.55+.85*forward));
 chest.rotateY(-lateral*press*1.85);
 chest.rotateZ(roll*.28*weight);
 head.rotateZ(-roll*1.15*weight);
 head.rotateX(-press*.7);
 // Hide the ball behind the carrying shoulder, then lead out with the
 // head. The opponent holds a lower stance and follows the exposed side.
 if(measured){
  const guard=contact.shield===p.id,coil=weight*lateral*(.48+.52*pressure);
  // The carrier puts the outside hip between opponent and ball while
  // keeping the contact elbow tucked. The challenger follows the ribs
  // instead of pushing with a straight arm or rotating through the body.
  const brace=weight*pressure*(.65+.35*lock);
  chest.rotateY((guard?-.25:.12)*coil);
  spine.rotateX((guard?.076:.132)*brace);
  head.rotateY((guard?.31:-.17)*coil);
  head.rotateX(-.07*brace);
 }
 const armLoad=weight*(1-.28*rebound);
 arm(left,elbowL,1,lateral,load,armLoad);
 arm(right,elbowR,-1,lateral,load,armLoad);
 return power?catchStride(rig,t,lock,side,power):null;
}

// Anticipation follows the dummy. The eyes pick up the real exit first,
// then the ribs turn over the braking knee and the next leg opens up.
// The separate stance solver receives metres in the player's local frame.
export function recoveryPose(slot,cue,heading){
 resetDuel(slot);
 const duration=cue.duration??.62,pre=cue.pre||0;
 if(!(cue.age> -pre&&cue.age<duration))return;
 const t=cue.age<0?cue.age*.16/pre:cue.age*.62/duration;
 const strain=cue.load,stagger=cue.kind==='stumble'?1:0;
 const lateral=T.MathUtils.clamp(-(cue.vy||0)*cue.exit/4,0,1);
 const approach=T.MathUtils.clamp(-(cue.vx||0)*(cue.dir||0)/6,0,1);
 const stop=.13+.04*lateral+.025*stagger;
 const plant=smooth(pre?-.16:0,stop,t)*(1-smooth(stop,.39,t));
 const wrongFoot=cue.decoy==='bodyFeint';
 const look=smooth(wrongFoot?-.035:.015,wrongFoot?.118:.17,t)*(1-smooth(.29,.54,t));
 const turn=smooth(wrongFoot?.125:.09,stop+.17,t)*(1-smooth(.36,.59,t));
 const drive=smooth(stop,.40,t)*(1-smooth(.41,.62,t));
 // Keep the direction continuous as the defender turns side-on.
 const side=-cue.exit*Math.sin(heading);
 // The decoy is a committed step. The head sees the runner change
 // sides while the plant leg and torso are still loading the old lane.
 const sold=cue.decoy?1:0;
 const out=side*plant*(.10+.14*strain+.054*lateral+.055*stagger+.065*sold);
 const rig=slot.duelRig??=bind(slot.avatar);
 const [,spine,chest,head,left,elbowL,right,elbowR]=rig.bones;
 for(let i=0;i<rig.bones.length;i++)rig.base[i].copy(rig.bones[i].quaternion);
 rig.active=true;
 spine.rotateZ(out-.14*drive*side);
 spine.rotateX((.07+.08*strain+.09*stagger+.055*approach)*plant+.093*drive);
 chest.rotateY(side*(turn*(.39+.075*sold)-plant*(.20+.08*sold)));
 chest.rotateZ(out*.33-.07*drive*side);
 head.rotateX(-plant*(.06+.085*stagger)-.058*drive);
 head.rotateY(side*((.58+.10*sold)*look-.18*turn-.16*plant*(1-look)));
 head.rotateZ(-out*.88+.12*drive*side);
 const reach=(.34+.34*strain+.16*stagger+.105*sold)*plant+.23*turn;
 arm(left,elbowL,1,side,strain,reach);
 arm(right,elbowR,-1,side,strain,reach);
 const load=plant*(.54+.46*strain);
 // Only a marker who actually took the dummy has to push back from
 // that lane. Fade the pin when side-on, before the hips turn through.
 const pin=wrongFoot?smooth(-.115,.058,t)*(1-smooth(.121,.256,t))*smooth(.22,.76,Math.abs(side)):0;
 return {plantSide:pin?-Math.sign(side):0,plant:pin,drop:load*(.065+.019*stagger+.013*sold)+.019*drive,
  lateral:side*(.037*drive-(.066+.024*sold)*load),step:(.092+.023*sold)*load+.063*drive};
}

// The official is tracked in pitch coordinates, not camera space.
// Restore the same shoulder joints used for a duel before the next frame.
export function appealPose(slot,cue,heading,referee,p){
 resetDuel(slot);
 const t=cue.age,weight=smooth(.5,.73,t)*(1-smooth(.91,1.23,t));
 if(!weight||!referee)return;
 const yaw=Math.atan2((referee.x-.5)*105-p.worldX,(referee.y-.5)*68-p.worldZ)-heading;
 const delta=T.MathUtils.clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-1.26,1.26);
 const rig=slot.duelRig??=bind(slot.avatar);
 const [,spine,chest,head,left,elbowL,right,elbowR]=rig.bones;
 for(let i=0;i<rig.bones.length;i++)rig.base[i].copy(rig.bones[i].quaternion);
 rig.active=true;
 spine.rotateY(delta*.23*weight);
 chest.rotateY(delta*.24*weight);
 head.rotateY(delta*.51*weight);
 head.rotateX(-.09*weight);
 const both=cue.penalty||!!cue.card;
 const pulse=smooth(.70,.81,t)*(1-smooth(.81,1.05,t));
 for(const side of [-1,1]){
  // Hold the same lead arm when the runner crosses the referee's line.
  const lead=side===(cue.lead??(delta>=0?1:-1));
  if(!lead&&!both)continue;
  const upper=side>0?left:right,lower=side>0?elbowL:elbowR;
  const w=lead?weight:weight*smooth(.57,.82,t)*.85*(1-.52*smooth(2,5,p.speed||0));
  target.set(side*.86,lead?.06:-.19,.41);
  aim(upper,w);
  target.set(side*.22,.46+.30*pulse,.83);
  target.applyQuaternion(swing.copy(upper.quaternion).invert());
  aim(lower,w);
 }
}
