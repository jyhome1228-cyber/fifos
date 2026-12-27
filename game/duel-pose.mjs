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
 if(!(t>0&&t<.4)||!Number.isFinite(yaw))return;
 const opponent=first?contact.otherId:contact.id;
 let q;
 for(let i=0;i<players.length;i++)if(players[i].id===opponent){q=players[i];break;}
 if(!q)return;
 const dx=q.worldX-p.worldX,dz=q.worldZ-p.worldZ,gap=Math.hypot(dx,dz);
 // Stop pushing if the opponent has run past or pulled away.
 const alignment=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/(gap||1);
 const weight=smooth(0,.095,t)*(1-smooth(.21,.4,t))*(1-smooth(1.22,1.55,gap))*smooth(.1,.75,alignment);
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
 const lateral=(dx*Math.cos(heading)-dz*Math.sin(heading))/gap;
 const forward=(dx*Math.sin(heading)+dz*Math.cos(heading))/gap;
 // Share the space between shirts. The stronger shoulder drives through
 // while the other yields. Account for the camera's player magnification.
 const shift=T.MathUtils.clamp(gap*.5/avatar.scale.x-.22+edge*.06*smooth(.07,.18,t),0,.33);
 // Load the inside shoulder first, then recoil as contact releases.
 const rebound=smooth(.14,.24,t)*(1-smooth(.24,.395,t))*load;
 const roll=-shift*lateral,press=(.045+.055*load)*weight;
 const yieldAngle=lateral*rebound*.084;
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
 const armLoad=weight*(1-.28*rebound);
 arm(left,elbowL,1,lateral,load,armLoad);
 arm(right,elbowR,-1,lateral,load,armLoad);
}
