// Corrections over the received kick, aerial, tackle and running clips.
// Snapshot only when a player uses this layer. Restore it before gait IK.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const defend=new Set(["read","aerial","recover","goalLine","block","tackle"]);
function bind(avatar){
 const joints=["spine","chest","head","upper_armL","upper_armR","forearmL","forearmR",
  "thighL","shinL","footL","thighR","shinR","footR"].map(n=>avatar.getObjectByName(n));
 return {joints,base:joints.map(j=>j.quaternion.clone())};
}
export function resetFieldSkill(slot){
 const rig=slot.fieldSkill;
 if(!rig?.active)return;
 for(let i=0;i<rig.joints.length;i++)rig.joints[i].quaternion.copy(rig.base[i]);
 rig.active=false;
}
const axis=new T.Vector3(1,0,0),pitch=new T.Quaternion();
function flex(bone,angle,weight){
 bone.quaternion.slerp(pitch.setFromAxisAngle(axis,angle),weight);
}
export function fieldSkillPose(slot,release,motion,leftFoot,sliding){
 resetFieldSkill(slot);
 const pass=release?.passSkill;
 if(!pass&&!defend.has(motion?.key))return;
 const k=pass||motion.key,t=pass?release.age:motion.age;
 const w=pass?smooth(release.quick?-.23:-.42,-.045,t)*(1-smooth(.045,release.quick?.29:.47,t)):
  smooth(0,.13,t)*(1-smooth(motion.duration*.48,motion.duration,t));
 if(!(w>0))return;
 const rig=slot.fieldSkill??=bind(slot.avatar),b=rig.joints;
 for(let i=0;i<b.length;i++)rig.base[i].copy(b[i].quaternion);
 rig.active=true;
 const [spine,chest,head,left,right,elbowL,elbowR]=b;
 const side=pass?release.passSide:motion.side;
 const i=(pass?leftFoot:side<0)?7:10,thigh=b[i],shin=b[i+1],foot=b[i+2];
 const sign=leftFoot?-1:1;
 // The far shoulder opens through the plant, then folds on the exit.
 const balance=pass?w*(1-.58*smooth(.015,release.quick?.16:.28,t)):w;
 const farArm=leftFoot?right:left;
 switch(k){
  case "heel":{
   // Plant facing away from the receiver. Fold the striking shin behind
   // the thigh instead of playing the ordinary forward instep clip.
   const up=1-smooth(-.11,0,t),flick=smooth(-.015,.13,t);
   flex(thigh,Math.PI-.62-.28*up+.77*flick,w);
   flex(shin,.31+.24*up+.37*flick,w);
   flex(foot,-1.36-.50*flick,w);
   spine.rotateX(.22*w);chest.rotateY(-.36*side*w);head.rotateY(.55*side*w);
   left.rotateZ(-.24*balance);right.rotateZ(.24*balance);
   break;
  }
  case "noLook":
   head.rotateY(.96*side*w);chest.rotateY(.24*side*w);spine.rotateY(-.12*side*w);
   (side>0?left:right).rotateZ(-.36*side*balance);break;
  case "outsidePass":
   thigh.rotateZ(-.14*sign*w);foot.rotateY(.42*sign*w);foot.rotateZ(.17*sign*w);
   chest.rotateZ(.18*sign*w);spine.rotateY(-.19*sign*w);break;
  case "lobThrough":
   spine.rotateX(-.18*w);shin.rotateX(.14*w);foot.rotateX(-.31*w);
   farArm.rotateZ(-.32*sign*balance);(leftFoot?left:right).rotateZ(.19*sign*balance);break;
  case "wall":{
   // Start the return run as the ball leaves the instep.
   const drive=smooth(-.08,.16,t)*w;
   spine.rotateX(.17*drive);head.rotateY(-.35*side*drive);
   chest.rotateY(-.22*side*drive);(leftFoot?elbowL:elbowR).rotateX(-.3*drive);break;
  }
  case "oneTouch":
   spine.rotateX(.15*w);foot.rotateY(-.26*sign*w);shin.rotateX(.10*w);
   farArm.rotateZ(-.32*sign*balance);break;
  case "through":
   spine.rotateX(.08*w);chest.rotateY(-.23*side*w);foot.rotateY(-.16*sign*w);
   head.rotateX(-.14*w);break;
  case "cross":
   chest.rotateZ(.11*sign*w);farArm.rotateZ(-.33*sign*balance);
   head.rotateX(-.08*w);break;
  case "short": foot.rotateY(-.15*sign*w);spine.rotateX(.07*w);break;
  case "long": chest.rotateX(-.12*w);farArm.rotateZ(-.27*sign*balance);break;
  case "switchPlay": chest.rotateY(-.2*side*w);head.rotateY(.36*side*w);break;
  case "aerial":
   // Keep the head contact locked to the aerial solver.
   left.rotateZ(-.24*balance);right.rotateZ(.24*balance);elbowL.rotateX(-.24*w);elbowR.rotateX(-.24*w);break;
  case "read":
   spine.rotateX(.12*w);head.rotateY(.34*side*w);foot.rotateY(.18*side*w);break;
  case "recover":
   spine.rotateX(.17*w);head.rotateX(-.11*w);head.rotateY(.53*side*w);
   elbowL.rotateX(-.17*w);elbowR.rotateX(-.17*w);break;
  case "goalLine":case "block":case "tackle":{
   // A full slide has its own contact solver. Protect the torso and
   // use the free arm for balance while preserving the planted boot.
   const reach=k==="goalLine"?.42:k==="block"?.28:.18;
   if(!sliding){
    spine.rotateX(.10*w);chest.rotateZ(-side*reach*.49*w);
    if(k!=="tackle"){thigh.rotateZ(side*reach*w);shin.rotateX(.10*w);}
   }
   if(k==="block"){elbowL.rotateX(-.4*w);elbowR.rotateX(-.4*w);}
   else (side>0?left:right).rotateZ(-side*reach*w);
   break;
  }
 }
}
