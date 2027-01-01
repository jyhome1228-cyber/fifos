// Outfield locomotion layered over the recorded gait. Time is match time,
// positions and velocities are in pitch metres, angles in radians.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const smooth=(lo,hi,x)=>T.MathUtils.smoothstep(x,lo,hi);
const {clamp}=T.MathUtils;
const tau=2*Math.PI;
const y=new T.Vector3(0,1,0),z=new T.Vector3(0,0,1);
const hipTurn=new T.Quaternion(),undo=new T.Quaternion();

// Keep the loading knee low for a moment after decelerating. A short
// hesitation at the top of a cut must not reset the runner to upright.
export function runLoad(slot,dt,fresh,yawRate,vx,vz){
 const state=slot.runLoad??={push:0,stop:0,turn:0,effort:0};
 const pace=slot.runSpeed,drive=slot.drive;
 if(fresh||dt>.14)state.push=state.stop=state.turn=state.effort=0;
 else if(dt>0){
  const across=vx*Math.cos(slot.heading)-vz*Math.sin(slot.heading);
  const ahead=vx*Math.sin(slot.heading)+vz*Math.cos(slot.heading);
  // Read the exit through the measured lateral velocity. Keep a pivot
  // through a slow apex, but ignore direction noise at walking speed.
  const curve=clamp(.21*yawRate+.35*across,-1,1)*smooth(.43,1.86,pace);
  const stop=Math.max(-drive,smooth(.30,1.8,pace-ahead))*smooth(.12,1.15,pace);
  const push=Math.max(0,drive)*(1-stop);
  state.stop+=(stop-state.stop)*(1-Math.exp(-dt*(stop>state.stop?20:7.5)));
  state.push+=(push-state.push)*(1-Math.exp(-dt*15));
  state.turn+=(curve-state.turn)*(1-Math.exp(-dt*20));
  state.effort+=(smooth(.19,1.45,pace)-state.effort)*(1-Math.exp(-dt*15));
 }
 const turn=state.turn,push=state.push,stop=state.stop;
 const hard=Math.min(1,Math.abs(turn)+.61*stop);
 state.drop=.078*stop+.027*push+.052*hard;
 state.forward=.055*push-.068*stop;
 state.lateral=.056*turn;
 state.step=.044*hard+.012*push;
 return state;
}

export function resetRunPose(slot){
 const pose=slot.runRig;
 if(!pose?.active)return;
 for(const [bone,base] of pose.joints)bone.quaternion.copy(base);
 pose.active=false;
}

// The source animates translation only on the pelvis. Rotate the hip
// sockets around the vertical axis, then take that rotation out of the
// thigh chains and spine. A planted leg must not sweep with the belt.
export function runPose(slot,load,amount,carrying){
 const rig=slot.runRig??={joints:['pelvis','spine','chest','head','thighL','thighR','upper_armL','upper_armR'].map(name=>{
  const bone=slot.avatar.getObjectByName(name);
  return [bone,bone.quaternion.clone()];
 })};
 resetRunPose(slot);
 const j=rig.joints;
 for(const [bone,base] of j)base.copy(bone.quaternion);
 rig.active=true;
 const [pelvis]=j[0],[spine]=j[1],[chest]=j[2],[head]=j[3];
 const pace=slot.runSpeed,sprint=smooth(3.2,5.8,pace),jog=smooth(1.55,2.8,pace);
 const phase=tau*(slot.phase-.15+.084*jog);
 const reach=Math.sin(phase)*smooth(.25,1.65,pace)*amount;
 const weight=amount*(carrying?.54:1);
 const push=load.push*weight,stop=load.stop*weight,turn=load.turn*weight;
 const lean=amount*sprint*(carrying?.035:.084)+.154*push+.091*stop;
 const side=.164*turn,twist=.127*turn;
 const swing=reach*(.044+.033*jog+.027*sprint)*(carrying?.84:1);
 const hip=swing+.048*turn;
 const roll=.020*Math.cos(phase)*load.effort*amount-.022*turn;
 hipTurn.setFromAxisAngle(y,hip).multiply(undo.setFromAxisAngle(z,roll));
 pelvis.quaternion.multiply(hipTurn);
 undo.copy(hipTurn).invert();
 j[4][0].quaternion.premultiply(undo);
 j[5][0].quaternion.premultiply(undo);
 spine.quaternion.premultiply(undo);
 // The eyes and upper trunk read the exit through the bend. Share
 // flexion along the back, keeping the horizon stable over the stride.
 spine.rotateX(.66*lean);spine.rotateZ(-.64*side);
 spine.rotateY(.58*twist-.28*swing);
 chest.rotateX(.34*lean);chest.rotateZ(-.36*side);
 chest.rotateY(.42*twist-.29*swing);
 head.rotateX(-.72*lean);head.rotateZ(.61*side);head.rotateY(.49*swing+.074*turn);
 const open=.165*stop+.045*push+.049*Math.abs(turn);
 j[6][0].rotateZ(-open-.22*Math.max(0,-turn));
 j[7][0].rotateZ(open+.22*Math.max(0,turn));
}
