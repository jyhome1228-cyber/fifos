// Local joint layer on Player 03. The engine already determines ball travel,
// cuts, changes of possession and the marker's reaction. A paused redraw
// restores this layer before the gait, stance lock and instep are reapplied.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';

const keys=new Set(['bodyFeint','feint','doubleTouch','elastico','roulette','rainbow','nutmeg','sprint','shield','touch','escape']);
const names=['spine','chest','head','upper_armR','upper_armL','forearmR','forearmL',
 'thighR','shinR','footR','thighL','shinL','footL'];
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const pulse=(a,b,c,t)=>smooth(a,b,t)*(1-smooth(b,c,t));
const axis=new T.Vector3(0,1,0),turn=new T.Quaternion(),inv=new T.Quaternion();
const toe=new T.Vector3(),base=new T.Vector3(),aim=new T.Vector3(),toward=new T.Vector3();

function bind(avatar){
 const bones=[avatar,...names.map(n=>avatar.getObjectByName(n))];
 return {bones,original:bones.map(()=>new T.Quaternion()),active:false};
}
export function resetSkillDribble(slot){
 const rig=slot.skillDribble;
 if(!rig?.active)return;
 for(let i=0;i<rig.bones.length;i++)rig.bones[i].quaternion.copy(rig.original[i]);
 rig.active=false;
}

// Swing from the hip toward the current ball. This does not move the
// support leg or pull a distant ball back to a foot after the release.
function instep(bones,k,ball,weight,scale){
 if(weight<=0||!ball)return;
 const hip=bones[k],foot=bones[k+2];
 foot.updateWorldMatrix(true,false);
 toe.set(0,.183,.04).applyMatrix4(foot.matrixWorld);
 toward.copy(ball).sub(toe);
 const gap=toward.length()/scale;
 if(gap<.16||gap>1.05)return;
 base.setFromMatrixPosition(hip.matrixWorld);
 hip.parent.getWorldQuaternion(inv).invert();
 aim.copy(toe).addScaledVector(toward,Math.min(.20,gap-.16)/gap);
 aim.y=Math.max(.11*scale,aim.y);
 aim.sub(base).applyQuaternion(inv).normalize();
 toe.sub(base).applyQuaternion(inv).normalize();
 turn.setFromUnitVectors(toe,aim);
 turn.slerp(identity,1-weight*(1-smooth(.70,1.05,gap)));
 hip.quaternion.premultiply(turn);
}
const identity=new T.Quaternion();
function flex(b,k,weight){
 b[k].rotateX(-weight);
 b[k+1].rotateX(1.85*weight);
 b[k+2].rotateX(-.85*weight);
}

export function skillDribblePose(slot,cue,p,scale,displayBall){
 resetSkillDribble(slot);
 if(!cue||cue.id!==p.id||!keys.has(cue.key)||cue.age<0||!(cue.age<cue.duration))return false;
 const t=cue.age/cue.duration,sign=cue.side<0?-1:1;
 const weight=smooth(0,.13,t)*(1-smooth(.69,1,t));
 if(!weight)return false;
 if(slot.skillDribble?.bones[0]!==slot.avatar)slot.skillDribble=bind(slot.avatar);
 const rig=slot.skillDribble,b=rig.bones;
 for(let i=0;i<b.length;i++)rig.original[i].copy(b[i].quaternion);
 rig.active=true;
 const [avatar,spine,chest,head,armR,armL,elbowR,elbowL]=b;
 // The exit points toward pitch +Z for a positive right-foot cue on a
 // runner facing +X. Each foot has its own hip, knee and ankle chain.
 const k=sign>0?8:11,other=19-k;
 const plant=pulse(0,.18,.39,t),leave=pulse(.22,.39,.68,t);
 let bank=0,twist=0,fold=0,pump=0,spread=0;
 switch(cue.key){
  case 'elastico':{
   // Sweep the outside of the boot first, then turn its instep across
   // the front of the ball without changing the contacting foot.
   const flick=plant-.83*leave;
   b[other].rotateZ(-sign*.29*flick);
   b[other+2].rotateY(-sign*.53*flick);
   flex(b,other,.14*(plant+leave));
   instep(b,other,displayBall,.91*(plant+leave),scale);
   bank=-.135*flick;twist=.27*flick;fold=.09*plant;
   pump=.31*flick;spread=.21*weight;
   break;
  }
  case 'doubleTouch':{
   const first=pulse(.01,.14,.32,t),second=pulse(.23,.39,.61,t);
   b[other+2].rotateY(-sign*.47*first);
   b[k+2].rotateY(sign*.38*second);
   flex(b,other,.14*first);flex(b,k,.12*second);
   instep(b,other,displayBall,first,scale);instep(b,k,displayBall,second,scale);
   bank=.12*(second-first);twist=.19*(first-second);
   spread=.19*weight;pump=.33*(first-second);
   break;
  }
  case 'roulette':{
   // The head leads the pivot. Transfer weight from one sole to the
   // next as the ball rolls behind the heel, then open to the exit.
   const rotation=smooth(.035,.81,t),spin=Math.sin(rotation*Math.PI*2);
   avatar.quaternion.premultiply(turn.setFromAxisAngle(axis,sign*2*Math.PI*rotation));
   const drag=pulse(.01,.20,.43,t),roll=pulse(.31,.52,.78,t);
   flex(b,other,.24*drag);flex(b,k,.20*roll);
   b[other+2].rotateY(-sign*.38*drag);b[k+2].rotateY(sign*.39*roll);
   instep(b,other,displayBall,drag*.84,scale);instep(b,k,displayBall,roll*.84,scale);
   bank=-.10*spin;twist=.24*spin;fold=.16*weight;
   head.rotateY(sign*.28*spin);
   spread=.43*weight;pump=.22*spin;
   break;
  }
  case 'rainbow':{
   const gather=pulse(0,.15,.34,t),flick=pulse(.12,.31,.62,t);
   flex(b,k,.18*gather);
   // Trap, draw the heel up the trailing calf, then release into the
   // engine's ballistic arc. Eyes follow the ball over the defender.
   b[other].rotateX(-.19*flick);
   b[other+1].rotateX(.79*flick);
   b[other+2].rotateX(-.58*flick);
   instep(b,k,displayBall,gather,scale);
   fold=.29*flick-.09*leave;bank=.11*gather;twist=.16*flick;
   head.rotateX(-.36*pulse(.26,.56,.99,t));
   spread=.45*weight;pump=.24*(gather-flick);
   break;
  }
  case 'nutmeg':{
   const jab=pulse(.08,.24,.49,t);
   b[k].rotateX(-.37*jab);b[k+1].rotateX(.43*jab);
   b[k+2].rotateX(-.06*jab);
   instep(b,k,displayBall,jab,scale);
   bank=.14*leave;fold=.13*jab;twist=-.20*leave;spread=.24*jab;pump=.39*jab;
   break;
  }
  case 'bodyFeint':
   // Existing shoulder dip and leg IK handle the plant. Disguise the
   // exit with the eyes and open the opposite forearm for balance.
   if(!p.duel?.shoulder)head.rotateY(sign*(.19*pulse(0,.115,.28,t)-.22*leave));
   (sign>0?elbowR:elbowL).rotateX(.29*plant);
   (sign>0?elbowL:elbowR).rotateX(.21*leave);
   bank=-.053*(plant-leave);twist=.064*plant-.107*leave;
   spread=.14*plant+.08*leave;pump=.19*(plant-leave);
   break;
  case 'feint':
   // The live stepover already describes the high sweeping boot.
   // Let the hips follow the circle and check with the trailing arm.
   head.rotateY(sign*(.13*plant-.18*leave));
   bank=-.063*plant+.092*leave;twist=.21*plant-.22*leave;
   spread=.22*plant+.10*leave;pump=.27*(plant-leave);
   b[other+2].rotateY(sign*(.21*leave-.11*plant));
   break;
  case 'escape':
   // Check over the nearer shoulder and tuck the ball away from the press.
   head.rotateY(-sign*.38*plant);b[k+2].rotateY(sign*.29*leave);
   fold=.16*plant;twist=.27*plant-.31*leave;bank=.13*leave;
   pump=.18*(leave-plant);spread=.19*weight;
   break;
  case 'shield':
   // Place the body between the defender and the safe foot.
   fold=.14*weight;twist=.36*weight;bank=.093*weight;
   (sign>0?armR:armL).rotateZ(sign*.36*weight);
   (sign>0?elbowR:elbowL).rotateX(.27*weight);
   head.rotateY(-sign*.46*weight);
   break;
  case 'sprint':
   // The first drive and arm swing already come from the running pose.
   // Add effort at the elbows without pitching forward a second time.
   fold=.068*weight;
   pump=.18*weight*Math.sin(2*Math.PI*(slot.phase||0));
   elbowR.rotateX(-.16*weight);elbowL.rotateX(-.16*weight);
   break;
  case 'touch':{
   // The existing instep solver owns the touching leg. Turn the torso
   // away from pressure as the foot gives under the incoming pass.
   const absorb=pulse(0,.25,.67,t);
   fold=.09*absorb;bank=-.09*absorb;twist=.23*absorb-.14*leave;
   spread=.23*absorb;
   head.rotateX(.093*absorb);
   break;
  }
 }
 // An exit burst can begin during the last step of an earlier trick.
 // Keep the same cue and layer the acceleration over its follow-through.
 if(cue.key!=='sprint'&&Number.isFinite(p.duel?.burstAge)){
  const push=weight*pulse(0,.18,.67,p.duel.burstAge);
  fold+=.105*push;
  pump+=.18*push*Math.sin(2*Math.PI*(slot.phase||0));
 }
 spine.rotateX(fold);
 spine.rotateZ(bank*sign);
 chest.rotateY(twist*sign);
 head.rotateZ(-.68*bank*sign);
 head.rotateX(-.47*fold);
 // Open away from the ribs on the plant. Recover the elbows as the
 // runner pushes back into stride, keeping the gait's opposing swing.
 armR.rotateZ(spread);armL.rotateZ(-spread);
 const tuck=.38*spread*leave;
 elbowR.rotateX(-tuck);elbowL.rotateX(-tuck);
 armR.rotateX(pump*sign);armL.rotateX(-pump*sign);
 return true;
}
