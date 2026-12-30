// Contact-relative layers for Player 03. The pitch owns the ball's flight.
// The two airborne strikes are posed about the pelvis, then registered to
// the swept contact, so a paused replay cannot add an extra kick or turn.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';

const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const clamp=T.MathUtils.clamp,pi=Math.PI;
const x=new T.Vector3(1,0,0),z=new T.Vector3(0,0,1);
const turn=new T.Quaternion(),roll=new T.Quaternion(),target=new T.Quaternion();
const point=new T.Vector3(),rigs=new WeakMap();
function bind(slot){
 const joint=n=>slot.avatar.getObjectByName(n);
 const limb=s=>['thigh','shin','foot','upper_arm','forearm','hand'].map(n=>joint(n+s));
 const pelvis=joint('pelvis'),spine=joint('spine'),chest=joint('chest'),head=joint('head');
 const right=limb('R'),left=limb('L'),bones=[slot.avatar,pelvis,spine,chest,head,...right,...left];
 const contacts=[[pelvis,0,.118],[spine,0,.132],[chest,.117,.15],[head,.103,.149]];
 for(const [,knee,boot,,elbow,hand] of [right,left]){
  contacts.push([knee,0,.055],[boot,-.022,.024,.025],[boot,.068,.015,.139],
   [boot,.225,.021,.012],[boot,.233,.011,-.015],[elbow,0,.058],[hand,.1,.038]);
 }
 const rig={pelvis,spine,chest,head,right,left,bones,contacts,base:bones.map(b=>b.quaternion.clone()),origin:new T.Vector3()};
 rigs.set(slot,rig);
 return rig;
}
export function resetSkillShot(slot){
 const r=rigs.get(slot);
 if(!r?.active)return;
 for(let i=0;i<r.bones.length;i++)r.bones[i].quaternion.copy(r.base[i]);
 slot.root.position.copy(r.origin);
 r.active=false;
}
function bend(bone,pitch,w,bank=0){
 turn.setFromAxisAngle(x,pitch);
 if(bank)turn.premultiply(roll.setFromAxisAngle(z,bank));
 bone.quaternion.slerp(turn,w);
}
// Hip angles are local flexion. The legs exchange the lead while the
// player is airborne. Keep the near palm open to absorb the landing.
function side(chain,sign,hip,knee,ankle,arm,elbow,spread,w){
 const [thigh,shin,boot,upper,lower,hand]=chain;
 bend(thigh,pi-hip,w,sign*.13);
 bend(shin,knee,w);
 bend(boot,ankle,w);
 bend(upper,pi-arm,w,sign*spread);
 bend(lower,-elbow,w);
 bend(hand,-.22,w);
}
function highBody(slot,r,cue,lead,trail,sign,scale,overhead,w,t){
 const load=smooth(-.57,-.38,t)*(1-smooth(-.38,-.22,t));
 const rise=smooth(-.36,-.045,t),drop=smooth(.21,.50,t);
 const tuck=smooth(.12,.29,t)*(1-smooth(.34,.52,t));
 const air=rise*(1-drop),landing=smooth(.035,.23,t)*(1-smooth(.26,.47,t));
 const swing=smooth(-.2,.045,t),sweep=swing*(1-smooth(.055,.28,t));
 const counter=smooth(-.36,-.17,t)*(1-smooth(-.17,.04,t));
 // Face away for the overhead kick. A scissor stays side-on, the
 // opposite shoulder and elbow leading the roll to the grass.
 const open=smooth(-.58,-.22,t)*(1-smooth(.19,.54,t));
 target.setFromAxisAngle(T.Object3D.DEFAULT_UP,sign*(overhead?pi*open:.39*open-.71*sweep));
 slot.avatar.quaternion.slerp(target,w);
 const pitch=overhead?-.27*load-1.54*rise+1.84*drop:-.33*air+.39*tuck;
 const bank=overhead?-.23*landing:-1.12*rise+.94*drop-.30*landing;
 bend(r.pelvis,pitch,w,sign*bank);
 bend(r.spine,.12*landing,w);
 bend(r.chest,.095*landing,w);
 bend(r.head,overhead?.51*air+.2*landing:-.20*air,w,-sign*bank*.4);
 const high=clamp(cue.height/scale-1.42,-.70,.40);
 const reach=overhead?2.4-.72*high:1.27+1.22*high;
 side(lead,-sign,.32+.34*load+reach*sweep+1.08*tuck,
  .42+.52*load+.96*counter-.29*sweep+1.12*tuck,
  -.77-.32*sweep,-.19+.46*counter-.42*landing,.48+.52*load,.38+.58*air,w);
 side(trail,sign,.37+1.42*counter+.32*load+1.20*tuck,
  .53+.53*load+.32*counter+.56*tuck+.23*sweep,-.79,
  .13-.55*counter+.35*sweep,.62-.36*landing,.38+.54*air,w);
 slot.root.updateMatrixWorld(true);
}
function highKick(slot,r,cue,lead,trail,sign,scale,overhead,w){
 const t=cue.age;
 // Compute the actual reach once in model space at t=0. Locking the
 // rising boot to a future ball position would drag the hips up and
 // down as the two legs cross, instead of keeping a ballistic jump.
 if(r.height!==cue.height||r.sign!==sign||r.scale!==scale||r.overhead!==overhead){
  highBody(slot,r,cue,lead,trail,sign,scale,overhead,1,0);
  const impact=r.impact??=new T.Vector3();
  impact.set(0,.18,.043).applyMatrix4(lead[2].matrixWorld);
  impact.sub(point.setFromMatrixPosition(r.pelvis.matrixWorld));
  impact.applyQuaternion(turn.copy(slot.root.quaternion).invert());
  r.height=cue.height;r.sign=sign;r.scale=scale;r.overhead=overhead;
  for(let i=0;i<r.bones.length;i++)r.bones[i].quaternion.copy(r.base[i]);
 }
 highBody(slot,r,cue,lead,trail,sign,scale,overhead,w,t);
 let floor=Infinity;
 for(const [joint,along,radius,offset=0] of r.contacts){
  const m=joint.matrixWorld.elements;
  floor=Math.min(floor,m[13]+m[5]*along+m[9]*offset-radius*scale);
 }
 const root=slot.root.position;
 const lock=smooth(-.31,-.02,t)*(1-smooth(.018,.39,t));
 const jump=smooth(-.35,-.16,t)*(1-smooth(.27,.45,t));
 const grass=.009*scale-floor;
 point.setFromMatrixPosition(r.pelvis.matrixWorld);
 // The center of the ball is ahead of the instep, with the boot just
 // under it. Correct the body, never pin the travelling ball to a limb.
 const sx=Math.sin(cue.yaw),sz=Math.cos(cue.yaw);
 const dx=(cue.x-.5)*105-(.14+r.impact.z)*sx-r.impact.x*sz-point.x;
 const dz=(cue.y-.5)*68-(.14+r.impact.z)*sz+r.impact.x*sx-point.z;
 const weight=lock*Math.min(1,1.9/Math.max(.001,Math.hypot(dx,dz)));
 root.x+=weight*dx;root.z+=weight*dz;
 const arc=cue.height-.04-r.impact.y-4.9*t*(t+.21);
 const y=grass*(1-jump)+jump*(arc-point.y);
 root.y+=Math.max(grass,y)*w;
}
// Smaller layers add recognisable differences to existing kick, lob,
// volley and header tracks without lifting the planted support foot.
export function skillShotPose(slot,cue,p,scale,displayBall){
 resetSkillShot(slot);
 const key=cue.shotSkill,t=cue.age;
 const acro=key==="bicycle"||key==="scissorsKick";
 const w=acro?smooth(-.595,-.4,t)*(1-smooth(.36,.55,t)):
  smooth(-.35,-.12,t)*(1-smooth(.12,.42,t));
 if(!w)return false;
 const r=rigs.get(slot)||bind(slot);
 r.origin.copy(slot.root.position);
 for(let i=0;i<r.bones.length;i++)r.base[i].copy(r.bones[i].quaternion);
 r.active=true;
 const sign=cue.foot==="L"?-1:1,lead=sign>0?r.right:r.left,trail=sign>0?r.left:r.right;
 if(acro){
  highKick(slot,r,cue,lead,trail,sign,scale,key==="bicycle",w);
  return true;
 }
 const wind=w*(1-smooth(-.16,.012,t)),through=w*smooth(-.02,.17,t);
 const strike=w*smooth(-.095,.015,t)*(1-smooth(.05,.23,t));
 // Carry the opposite shoulder through contact before the elbow
 // folds on the follow-through. The supporting ankle stays under IK.
 const balance=w*(1-.70*smooth(.015,.24,t));
 switch(key){
  case 'header':
   r.spine.rotateX(-.10*wind+.14*through);r.head.rotateX(.145*through-.105*wind);
   trail[3].rotateZ(-.16*sign*(wind+.4*through));break;
  case 'volley':
   r.chest.rotateY(sign*(.22*wind-.21*through));trail[3].rotateX(.23*through);
   lead[1].rotateX(.21*wind+.22*through);break;
  case 'distance':
   r.spine.rotateX(.19*through-.09*wind);r.chest.rotateY(sign*(.24*wind-.21*through));
   lead[1].rotateX(.36*wind);trail[3].rotateZ(-sign*.28*balance);
   trail[4].rotateX(-.19*through);break;
  case 'curl':
   r.chest.rotateZ(sign*.12*strike);r.spine.rotateY(-sign*.21*through);
   trail[3].rotateX(-.19*w);lead[2].rotateY(sign*.14*strike);break;
  case 'outsideShot':
   r.spine.rotateZ(-sign*.16*w);r.chest.rotateY(sign*.32*through);
   lead[2].rotateY(-sign*.44*strike);lead[0].rotateZ(-sign*.27*through);
   trail[3].rotateX(.27*w);break;
  case 'knuckle':
   r.chest.rotateX(.13*w);lead[1].rotateX(.41*wind+.39*through);
   lead[2].rotateX(.22*strike);trail[3].rotateZ(-sign*.19*balance);break;
  case 'chip':
   r.chest.rotateX(-.12*w);lead[2].rotateX(-.17*strike);
   lead[1].rotateX(.28*through);trail[3].rotateX(-.23*wind);break;
  case 'penalty':
   // Delay showing the chosen side until the plant is down.
   r.head.rotateY(sign*.18*wind);r.chest.rotateX(.09*strike);
   lead[2].rotateY(sign*.24*strike);trail[3].rotateX(.16*through);break;
  case 'freeKick':
   r.spine.rotateY(sign*(.19*wind-.33*through));r.chest.rotateZ(.13*sign*strike);
   trail[3].rotateX(-.32*wind);lead[0].rotateZ(-.17*sign*through);break;
  case 'tight':
   r.chest.rotateY(-sign*.32*strike);r.head.rotateY(sign*.29*w);
   lead[2].rotateY(sign*.3*strike);trail[3].rotateX(-.23*through);break;
  case 'rebound':
   // Shorten the recovery swing to get over a loose ball quickly.
   r.spine.rotateX(.17*w);lead[1].rotateX(.33*through);
   lead[0].rotateX(.14*through);trail[4].rotateX(-.19*strike);break;
  case 'finish':
   r.head.rotateY(-sign*.24*wind);r.chest.rotateY(sign*.18*wind);
   lead[2].rotateY(sign*.23*strike);lead[0].rotateX(.12*through);break;
 }
 return false;
}
