// A single contact clock drives the two runners. Only the player who
// actually touched the ball can correct its visual position at impact.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const clamp=T.MathUtils.clamp;
const right=new T.Vector3(1,0,0),forward=new T.Vector3(0,0,1);
const rotation=new T.Quaternion(),spread=new T.Quaternion(),point=new T.Vector3();
function bind(slot){
 const limb=side=>['thigh','shin','foot','upper_arm','forearm'].map(name=>name+side);
 const bones=['spine','chest','head',...limb('R'),...limb('L')].map(name=>slot.avatar.getObjectByName(name));
 return {bones,base:bones.map(b=>b.quaternion.clone()),start:new T.Vector3(),active:false};
}
export function resetAerial(slot){
 const rig=slot.aerialRig;
 if(!rig?.active)return;
 for(let i=0;i<rig.bones.length;i++)rig.bones[i].quaternion.copy(rig.base[i]);
 slot.root.position.copy(rig.start);
 rig.active=false;
}
function flex(joint,angle,weight,out=0){
 rotation.setFromAxisAngle(right,angle);
 if(out)rotation.premultiply(spread.setFromAxisAngle(forward,out));
 joint.quaternion.slerp(rotation,weight);
}
// The lead knee takes the landing. Keep elbows bent inside the shoulder
// line and let the trailing boot drop first on the descent.
function side(bones,i,sign,lead,load,lift,w){
 const hip=.12+.35*load+lift*(lead?.6:-.12);
 const knee=.2+.59*load+lift*(lead?.62:.82);
 flex(bones[i],Math.PI-hip,w,sign*.08);
 flex(bones[i+1],knee,w);
 flex(bones[i+2],1.66+.28*lift-(Math.PI-hip+knee),w);
 flex(bones[i+3],Math.PI+.24-.38*lift+.21*load,w,sign*(.28+.25*lift));
 flex(bones[i+4],-.65-.35*lift,w);
}
function studs(foot){
 // Sample heel, sole and toe in Player 03's local boot space.
 const m=foot.matrixWorld.elements,y=m[5],z=m[9];
 return m[13]+Math.min(-.022*y+.025*z,.068*y+.139*z,.096*y+.132*z,.225*y+.012*z,.233*y-.015*z);
}
export function aerialPose(slot,release,scale,ball,rival){
 resetAerial(slot);
 const t=release.age+(rival?.043:0);
 const w=smooth(-.44,-.23,t)*(1-smooth(.32,.54,t));
 if(!w)return;
 const rig=slot.aerialRig??=bind(slot),root=slot.root.position;
 const bones=rig.bones;
 rig.start.copy(root);rig.active=true;
 for(let i=0;i<bones.length;i++)rig.base[i].copy(bones[i].quaternion);
 const height=release.height??1.8;
 const peak=clamp(height-1.58*scale,.20,.59)*(rival?.78:1);
 const flight=Math.sqrt(2*peak/9.8);
 const lift=Math.max(0,1-(t/flight)**2);
 const tuck=smooth(-flight-.18,-flight-.07,t)*(1-smooth(-flight-.07,-flight+.025,t));
 const land=smooth(flight-.04,flight+.08,t)*(1-smooth(flight+.08,flight+.23,t));
 const snap=smooth(-.14,.07,t)*(1-smooth(.07,.31,t));
 const load=tuck+land;
 side(bones,3,-1,!rival,load,lift,w);
 side(bones,8,1,rival,load,lift,w);
 const pitch=.23*load-.11*lift+(rival?.085:.24)*snap;
 bones[0].rotateX(w*pitch*.55);bones[1].rotateX(w*pitch*.45);
 bones[2].rotateX(w*(.2*snap-.18*load-.12*lift));
 const contact=smooth(-.28,-.02,t)*(1-smooth(.02,.32,t));
 if(!rival){
  const dx=(release.x-.5)*105-root.x-Math.sin(release.yaw)*.32;
  const dz=(release.y-.5)*68-root.z-Math.cos(release.yaw)*.32;
  const pull=contact*Math.min(1,.49/Math.max(.001,Math.hypot(dx,dz)));
  root.x+=dx*pull;root.z+=dz*pull;
  // Keep a half shoulder of clearance from the opposing head.
  if(release.aerial?.rivalId){
   const yaw=release.aerial.yaw;
   const gap=(root.x-(release.x-.5)*105)*Math.sin(yaw)+(root.z-(release.y-.5)*68)*Math.cos(yaw);
   const shift=contact*clamp(.09-gap,0,.33);
   root.x+=shift*Math.sin(yaw);root.z+=shift*Math.cos(yaw);
  }
 }
 slot.root.updateMatrixWorld(true);
 const floor=Math.min(studs(bones[5]),studs(bones[10]));
 root.y+=peak*lift+(.009*scale-floor)*(floor<0?1:w);
 if(!rival&&Math.abs(t)<.105){
  bones[2].getWorldPosition(point);
  point.y+=.135*scale;
  point.x+=Math.sin(release.yaw)*.18;point.z+=Math.cos(release.yaw)*.18;
  ball.lerp(point,1-smooth(0,.105,Math.abs(t)));
 }
}
