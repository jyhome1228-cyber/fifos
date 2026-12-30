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

export function duelPose(slot,contact,p,players,heading,turn=0){
 const first=p.id===contact.id;
 if(!first&&p.id!==contact.otherId)return;
 resetDuel(slot);
 const t=contact.age,yaw=first?contact.yaw:contact.otherYaw;
 const measured=contact.pressure!=null;
 if(!(t>(measured?-.1:0)&&t<.4)||!Number.isFinite(yaw)||contact.pressure===0)return;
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
 // Tuck the near elbow as the bodies converge. The glancing shoulder
 // slides free early, while matched runners brace over a second step.
 const approach=measured?smooth(-.1,.073-.036*pressure,t):smooth(0,.095,t);
 const release=measured?1-smooth(.11+.115*lock,.29+.11*lock,t):1-smooth(.21,.4,t);
 const sideOn=smooth(.05,.76,Math.abs(lateral));
 const near=(1-smooth(1.20,1.49,gap))*smooth(.1,.75,alignment);
 const weight=approach*release*near*smooth(0,.30,pressure)*(.68+.32*pressure)*(.18+.82*sideOn);
 // Continue looking into the exit even after the two shoulders separate.
 const exit=turn*smooth(.075,.23,t)*(1-smooth(.27,.4,t));
 if(!(weight>0)&&!exit)return;
 const rig=slot.duelRig??=bind(slot.avatar);
 const [avatar,spine,chest,head,left,elbowL,right,elbowR]=rig.bones;
 for(let i=0;i<rig.bones.length;i++)rig.base[i].copy(rig.bones[i].quaternion);
 rig.active=true;
 if(exit){
  head.rotateY(.26*exit);
  chest.rotateY(.17*exit);
  spine.rotateZ(-.078*exit);
 }
 if(!(weight>0))return;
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
  chest.rotateY((guard?-.19:.085)*coil);
  spine.rotateX((guard?.052:.116)*weight*pressure);
  head.rotateY((guard?.25:-.135)*coil);
  head.rotateX(-.062*weight*pressure);
 }
 const armLoad=weight*(1-.28*rebound);
 arm(left,elbowL,1,lateral,load,armLoad);
 arm(right,elbowR,-1,lateral,load,armLoad);
}

// A fooled marker takes a checking step into the decoy, follows the
// real exit with the eyes and only then brings the shoulders around.
// The running rig still controls both boots. Never move the root.
export function recoveryPose(slot,cue,heading){
 resetDuel(slot);
 const age=cue.age;
 if(!(age>0&&age<.62))return;
 const plant=smooth(0,.13,age)*(1-smooth(.14,.41,age));
 const turn=smooth(.14,.36,age)*(1-smooth(.38,.62,age));
 const look=smooth(.055,.20,age)*(1-smooth(.32,.58,age));
 const strain=cue.load,stagger=cue.kind==='stumble'?1:0;
 // Pitch Y maps to world Z. Express the exit on the defender's lateral
 // axis, so reversing play or changing camera never reverses the lean.
 const side=-cue.exit*Math.sin(heading);
 const out=side*plant*(.08+.17*strain+.08*stagger);
 const rig=slot.duelRig??=bind(slot.avatar);
 const [,spine,chest,head,left,elbowL,right,elbowR]=rig.bones;
 for(let i=0;i<rig.bones.length;i++)rig.base[i].copy(rig.bones[i].quaternion);
 rig.active=true;
 spine.rotateZ(out-.12*turn*side);
 spine.rotateX((.08+.09*strain+.16*stagger)*plant);
 chest.rotateY(side*(turn*.28-plant*.12));
 chest.rotateZ(out*.45);
 head.rotateX(-plant*(.07+.09*stagger));
 head.rotateY(side*(.44*look-.13*turn));
 head.rotateZ(-out*.8);
 const reach=(.35+.37*strain+.14*stagger)*plant+.18*turn;
 arm(left,elbowL,1,side,strain,reach);
 arm(right,elbowR,-1,side,strain,reach);
}

// The official is tracked in pitch coordinates, not camera space.
// Restore the same shoulder joints used for a duel before the next frame.
export function appealPose(slot,cue,heading,referee,p){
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
  const lead=side===(delta>=0?1:-1);
  if(!lead&&!both)continue;
  const upper=side>0?left:right,lower=side>0?elbowL:elbowR;
  const w=lead?weight:weight*smooth(.57,.82,t)*.85;
  target.set(side*.86,lead?.06:-.19,.41);
  aim(upper,w);
  target.set(side*.22,.46+.30*pulse,.83);
  target.applyQuaternion(swing.copy(upper.quaternion).invert());
  aim(lower,w);
 }
}
