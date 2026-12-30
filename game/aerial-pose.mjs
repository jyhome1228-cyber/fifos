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
 const duel=release.aerial?.rivalId&&release.fromCross;
 // The challenger loads a fraction later or earlier depending on approach.
 const offset=duel?(release.aerial.offset??.043):(release.impact?.delay??.043);
 const power=release.header&&!rival?clamp(((release.pace??20)-14)/10,0,1):0;
 // Meet a driven delivery just before the apex. The marker has a separate jump clock.
 const t=release.age+(rival?offset:0);
 const jump=t-(release.fromCross?.024*power:0);
 const w=smooth(-.52,-.28,t)*(1-smooth(.33,.55,t));
 if(!w)return;
 const rig=slot.aerialRig??=bind(slot),root=slot.root.position;
 const bones=rig.bones;
 rig.start.copy(root);rig.active=true;
 for(let i=0;i<bones.length;i++)rig.base[i].copy(bones[i].quaternion);
 const height=release.height??1.8;
 // A dipping delivery calls for a bent-knee nod, not a full jump.
 // Use the player's build for the decision, independent of camera zoom.
 const stoop=1-smooth(1.46,1.98,height/(slot.shape?.scale||1));
 const effort=duel&&rival?clamp(.94-1.85*Math.abs(offset),.75,.94):rival?.78:1;
 const standing=release.fromCross?1.74*(slot.shape?.scale||1):1.56*scale;
 const peak=clamp(height-standing,.17,.70)*(1-.94*stoop)*effort;
 const flight=release.hang||Math.sqrt(2*peak/9.8);
 const lift=Math.max(0,1-(jump/flight)**2)*(1-stoop);
 const tuck=smooth(-flight-.18,-flight-.07,jump)*(1-smooth(-flight-.07,-flight+.025,jump));
 const landing=clamp(peak/.48,0,1);
 const land=smooth(flight-.055,flight+.068,jump)*(1-smooth(flight+.068,flight+.24,jump))*(.72+.38*landing);
 const plant=smooth(flight-.115,flight,jump)*(1-smooth(flight,flight+.15,jump));
 // The chest drives first, the neck follows through at contact.
 const wind=smooth(-.29,-.16,t)*(1-smooth(-.16,-.025,t));
 const snap=smooth(-.155+.048*power,.025,t)*(1-smooth(.05,.31,t));
 const nod=smooth(-.085,.055,t)*(1-smooth(.07,.27,t));
 const load=(tuck+land)*(1-stoop)+.68*stoop*smooth(-.28,-.05,t)*(1-smooth(.06,.3,t));
 // Transfer weight from the trailing boot to the leading knee.
 const settle=(1-stoop)*(.19*land-.22*smooth(flight+.04,flight+.14,jump)*(1-smooth(flight+.14,flight+.25,jump)));
 const leftFirst=duel?Math.sin(release.aerial.yaw-slot.root.rotation.y)>0:rival;
 const bias=(leftFirst?1:-1)*(settle*(duel?1.22:1)+.12*plant*landing);
 side(bones,3,-1,!rival,Math.max(0,load+bias),lift,w);
 side(bones,8,1,rival,Math.max(0,load-bias),lift,w);
 const clear=release.kind==="clearance"&&release.fromCross&&!rival;
 const drive=release.header&&!rival?1:clear?.76:0;
 if(duel){
  const yaw=slot.root.rotation.y,angle=release.aerial.yaw-yaw;
  const sidePush=(rival?-1:1)*Math.sin(angle);
  const brace=smooth(-.26,-.025,t)*(1-smooth(.035,.24,t));
  const absorb=smooth(.02,.17,t)*(1-smooth(.17,.47,t));
  const lean=sidePush*w*(.105*brace-(rival?.22:.095)*absorb);
  bones[0].rotateZ(lean);bones[1].rotateZ(.44*lean);
  bones[2].rotateZ(-.56*lean);
  // Keep the near arm folded against the opponent's shoulder.
  bones[sidePush<0?7:12].rotateX(-.26*brace*w);
 }
 const pitch=.23*load-(.085+.08*power)*drive*wind-(.11+.055*drive)*lift+((rival?.085:.24)+.28*stoop+.08*drive+.09*power)*snap;
 bones[0].rotateX(w*pitch*.55);bones[1].rotateX(w*pitch*.45);
 bones[2].rotateX(w*((.18+.105*power)*nod-.15*load-.09*lift-.065*drive*wind));
 if(rival&&release.impact){
  const {nx,ny,strength}=release.impact,yaw=slot.root.rotation.y;
  const jolt=w*strength*smooth(0,.12,release.age)*(1-smooth(.16,.46,release.age));
  bones[0].rotateX(.30*jolt*(nx*Math.sin(yaw)+ny*Math.cos(yaw)));
  const across=nx*Math.cos(yaw)-ny*Math.sin(yaw);
  const brace=land*w*strength;
  bones[0].rotateZ(-.27*jolt*across);
  // Counter-rotate the head and reach the far arm out for the landing.
  bones[2].rotateZ(.12*jolt*across);
  bones[across>0?11:6].rotateZ(.34*(jolt+.5*brace)*across);
  bones[0].rotateX(.115*brace);
 }
 // Track the cross, then turn the shoulders and neck through the header.
 const angle=release.incomingYaw-(rival?release.aerial?.yaw:release.yaw);
 const turn=Number.isFinite(angle)?clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.34,1.34)*w*(1-smooth(-.13,.12,t)):0;
 bones[1].rotateY(.46*turn);bones[2].rotateY(.54*turn);
 bones[1].rotateZ(-.085*turn*lift);
 // Decelerate over the first boot and let the far arm counterbalance.
 const roll=(leftFirst?1:-1)*landing*land*w;
 bones[0].rotateZ(.075*roll);
 bones[2].rotateZ(-.05*roll);
 bones[leftFirst?6:11].rotateZ(.16*roll);
 slot.root.updateMatrixWorld(true);
 const floor=Math.min(studs(bones[5]),studs(bones[10]));
 const rise=peak*lift+(.009*scale-floor)*(floor<0?1:w);
 root.y+=rise;
 if(rival||Math.abs(t)>.34)return;
 const x=(release.x-.5)*105,z=(release.y-.5)*68;
 const yaw=release.yaw+turn,reach=.11+.10*scale;
 point.setFromMatrixPosition(bones[2].matrixWorld);
 point.y+=rise+.135*scale;
 point.x+=Math.sin(yaw)*reach;point.z+=Math.cos(yaw)*reach;
 const contact=smooth(-.34,-.04,t)*(1-smooth(.02,.32,t));
 const dx=x-point.x,dz=z-point.z;
 const pull=contact*Math.min(1,.64/Math.max(.001,Math.hypot(dx,dz)));
 let sx=dx*pull,sz=dz*pull;
 if(release.aerial?.rivalId){
  // Keep a half shoulder of clearance from the opposing head.
  const axis=release.aerial.yaw,ux=Math.sin(axis),uz=Math.cos(axis);
  const gap=(root.x+sx-x)*ux+(root.z+sz-z)*uz;
  const shift=contact*clamp(.09-gap,0,.33);
  sx+=shift*ux;sz+=shift*uz;
 }
 root.x+=sx;root.z+=sz;
 if(Math.abs(t)<.16){
  // Translate the flight by the residual between the recorded impact and
  // the visible forehead. Pulling the ball to the head itself would stop
  // the cross, then accelerate the header from rest on both sides of t=0.
  if(Math.abs(t)<1e-6){ball.set(point.x+sx,point.y,point.z+sz);return;}
  const weight=1-smooth(.012,.16,Math.abs(t));
  ball.x+=(sx-dx)*weight;ball.z+=(sz-dz)*weight;
  ball.y+=(point.y-height)*weight;
 }
}
