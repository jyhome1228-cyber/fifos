import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
import {reachGloves} from './throw-in.mjs?v=pose7-outlet17-gloves19';

const rigs=new WeakMap();
const first=new T.Vector3(),second=new T.Vector3(),point=new T.Vector3(),carry=new T.Vector3();
const axis=new T.Vector3(1,0,0),rotation=new T.Quaternion(),shin=new T.Quaternion(),boot=new T.Quaternion();

function bind(slot){
 const get=name=>slot.avatar.getObjectByName(name);
 const pelvis=get('pelvis'),spine=get('spine'),chest=get('chest'),head=get('head');
 const arms=['R','L'].map(s=>[get('upper_arm'+s),get('forearm'+s),get('hand'+s)]);
 const legs=['R','L'].map(s=>[get('thigh'+s),get('shin'+s),get('foot'+s)]);
 const bones=[spine,chest,head,...arms.flat(),...legs.flat()];
 const rig={pelvis,spine,chest,head,arms,legs,bones,base:new T.Vector3(),saved:bones.map(()=>new T.Quaternion())};
 rigs.set(slot,rig);
 return rig;
}

// Player 03 local rotations, in shoulder, elbow and wrist order. The
// left elbow folds forward and the fingertips finish just off the lips.
// Blend from the live gait without touching the pointing arm on the right.
const whistle=[
 new T.Quaternion(.719,.227,.187,.629).normalize(),
 new T.Quaternion(-.894,0,0,.448).normalize(),
 new T.Quaternion(-.019,.457,-.034,.888).normalize()
];
export function applyWhistlePose(slot,weight){
 resetPenaltyPose(slot);
 if(!(weight>0))return;
 const rig=rigs.get(slot)||bind(slot);
 savePose(rig,rig.arms[1]);
 for(let i=0;i<3;i++)rig.active[i].quaternion.slerp(whistle[i],Math.min(1,weight));
}

function savePose(rig,bones){
 rig.active=bones;
 if(bones===rig.bones)rig.base.copy(rig.pelvis.position);
 for(let i=0;i<bones.length;i++)rig.saved[i].copy(bones[i].quaternion);
}

export function resetPenaltyPose(slot){
 const rig=rigs.get(slot);
 if(!rig?.active)return;
 if(rig.active===rig.bones)rig.pelvis.position.copy(rig.base);
 // An idle glance does not change the legs. Avoid invoking Three's
 // Euler conversion callback for every joint that already matches.
 for(let i=0;i<rig.active.length;i++){
  const q=rig.active[i].quaternion;
  if(!q.equals(rig.saved[i]))q.copy(rig.saved[i]);
 }
 rig.active=null;
}

// Flex in the pelvis YZ plane. Preserve each ankle's original position,
// foot angle and lateral stance, even when the idle clip shifts weight.
function plant([hip,knee,foot],drop,back){
 shin.multiplyQuaternions(hip.quaternion,knee.quaternion);
 boot.multiplyQuaternions(shin,foot.quaternion);
 first.copy(knee.position).applyQuaternion(hip.quaternion);
 second.copy(foot.position).applyQuaternion(shin);
 const y=first.y+second.y+drop,z=first.z+second.z+back;
 const a=Math.hypot(first.y,first.z),b=Math.hypot(second.y,second.z),d=Math.hypot(y,z);
 const aim=Math.atan2(z,-y);
 const upper=Math.acos(T.MathUtils.clamp((a*a+d*d-b*b)/(2*a*d),-1,1));
 const lower=Math.acos(T.MathUtils.clamp((b*b+d*d-a*a)/(2*b*d),-1,1));
 hip.quaternion.premultiply(rotation.setFromAxisAngle(axis,Math.atan2(first.z,-first.y)-aim-upper));
 shin.premultiply(rotation.setFromAxisAngle(axis,Math.atan2(second.z,-second.y)-aim+lower));
 knee.quaternion.copy(hip.quaternion).invert().multiply(shin);
 foot.quaternion.copy(shin).invert().multiply(boot);
}

export function applyPenaltyPose(slot,cue,ball,radius){
 resetPenaltyPose(slot);
 if(!cue)return false;
 const glance=cue.phase==="retreat"?T.MathUtils.smoothstep(cue.phaseT,.42,1):
  cue.phase==="wait"?1:cue.phase==="signal"?1-T.MathUtils.smoothstep(cue.phaseT,.16,.86):0;
 if(!cue.grip&&!cue.crouch&&!glance)return false;
 const rig=rigs.get(slot)||bind(slot);
 const {avatar}=slot,{crouch,grip,hold}=cue;
 savePose(rig,rig.bones);
 if(glance){
  rig.head.rotateY(.26*glance*cue.dir);
  rig.head.rotateX(-.12*glance);
  rig.chest.rotateY(.085*glance*cue.dir);
 }
 if(crouch){
  const drop=.34*crouch,back=.09*crouch;
  rig.pelvis.position.y-=drop;
  rig.pelvis.position.z-=back;
  for(const leg of rig.legs)plant(leg,drop,back);
  rig.spine.rotateX(1.36*crouch);
  rig.chest.rotateX(.19*crouch);
 }
 rig.head.rotateX(-.53*crouch+.15*hold);
 if(!grip)return false;
 // Lock the ground contact to the real spot. Once lifted, bring the ball
 // in towards the sternum so it follows the walking gait at any zoom.
 avatar.worldToLocal(point.copy(ball));
 if(hold>0){
  avatar.worldToLocal(rig.chest.getWorldPosition(carry));
  const step=cue.phase==="carry"?Math.sin(2*Math.PI*cue.phaseT):0;
  carry.y-=.16+.012*step;carry.z+=.36;carry.x+=.022*step;
  point.lerp(carry,hold);
  const arc=Math.sin(Math.PI*hold);
  point.y+=.07*arc;
  point.z+=.06*arc; // clear the knees on the way up and down
  avatar.localToWorld(ball.copy(point));
 }
 reachGloves(avatar,rig.arms,point,radius/avatar.scale.x+.008,grip);
 return hold>0;
}
