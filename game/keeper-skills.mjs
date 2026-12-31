// Add a keeper's intent to the sampled gait, save or aerial contact.
// All transforms are local to the current sample. On a held frame, seek,
// substitution or change of camera the base animation is restored first.
const curve=(a,b,x)=>{
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return t*t*(3-2*t);
};
function bind(avatar){
 const get=name=>avatar.getObjectByName(name);
 const sides=['R','L'].map(side=>({
  arm:get('upper_arm'+side),elbow:get('forearm'+side),hip:get('thigh'+side),
  knee:get('shin'+side),boot:get('foot'+side)
 }));
 // Keep a clear signal above the head through both halves of the
 // sprint cycle. Adding a fixed angle to a pumping arm can lower it.
 const target=(joint,x,z)=>joint.quaternion.clone().setFromEuler(joint.rotation.clone().set(x,0,z));
 for(const [i,limb] of sides.entries()){
  limb.signal=target(limb.arm,Math.PI+.32,i?-2.76:2.76);
  limb.open=target(limb.elbow,-.28,0);
 }
 const spine=get('spine'),head=get('head'),chest=get('chest');
 const joints=[spine,head,chest,...sides.flatMap(s=>[s.arm,s.elbow,s.hip,s.knee,s.boot])];
 return {avatar,spine,head,chest,sides,joints,base:joints.map(j=>j.quaternion.clone())};
}
export function resetKeeperSkills(slot){
 const rig=slot.keeperSkillRig;
 if(!rig?.active)return;
 for(let i=0;i<rig.joints.length;i++)rig.joints[i].quaternion.copy(rig.base[i]);
 slot.root.position.y=rig.baseY;
 rig.active=false;
}
function floor(sides){
 let y=Infinity;
 for(const {boot} of sides){
  boot.updateWorldMatrix(true,false);
  const m=boot.matrixWorld.elements,a=m[5],b=m[9];
  y=Math.min(y,m[13]+Math.min(-.022*a+.025*b,.068*a+.139*b,.233*a-.015*b));
 }
 return y;
}
const keys=new Set(['rush','sweep','lastCorner','kick','reflex','dive','catch','penaltySave']);
export function keeperSkillsPose(slot,cue,p,scale,keeper){
 resetKeeperSkills(slot);
 if(!cue||!keys.has(cue.key)||cue.age<0||cue.age>=cue.duration)return;
 const {key,side,age,duration}=cue;
 const t=age/duration,w=curve(0,.19,t)*(1-curve(.53,1,t));
 if(!(w>0))return;
 if(slot.keeperSkillRig?.avatar!==slot.avatar)slot.keeperSkillRig=bind(slot.avatar);
 const rig=slot.keeperSkillRig,{spine,chest,head,sides}=rig;
 for(let i=0;i<rig.joints.length;i++)rig.base[i].copy(rig.joints[i].quaternion);
 rig.active=true;
 rig.baseY=slot.root.position.y;
 const lead=sides[side>0?0:1],trail=sides[side>0?1:0];
 // Once the gloves have met the ball, leave hand alignment to savePose
 // and the two-arm solver. A separated ball permits a full follow-through.
 const holding=keeper&&!keeper.parry&&!keeper.attempt;
 const free=keeper?curve(.08,.23,keeper.seconds??0):1;
 // A save can begin mid-stride with zero blend. Transfer weight to the
 // save rig continuously, and clear the torso before glove contact.
 // A body block also fades out towards zero weight on recovery. That
 // is a return to stance, not a second charge with both arms opening.
 const approach=keeper?.gather&&keeper.seconds>=0?0:keeper?1-curve(0,.82,keeper.weight??1):1;
 const release=holding?0:free;
 const move=cue.reaction||key;
 switch(move){
  case 'sweep':{
   // Drive forward low, then open both hands in front of the knees.
   const drive=w*(1-curve(.31,.82,t)),reach=w*curve(.20,.69,t);
   const strength=approach;
   spine.rotateX((.21*drive+.14*reach)*strength);
   head.rotateX(-.14*w*strength);
   for(let i=0;i<2;i++){
    const {arm,elbow}=sides[i];
    arm.rotateZ((i?-1:1)*(.18*drive+.38*reach)*strength);
    arm.rotateX(-.34*reach*strength);
    elbow.rotateX(-.15*drive*strength);
   }
   break;
  }
  case 'rush':{
   // A split-step with one knee folded protects the central low lane;
   // the other boot and both arms widen the blocking silhouette.
   const set=curve(.04,.29,t),open=curve(.12,.37,t);
   const legs=w*(.66+.34*set)*(keeper?.gather?1:.26+.74*approach)*(1-.72*curve(3,6,p.speed||0));
   const before=approach?floor(sides):0;
   lead.hip.rotateZ(side*.39*legs);
   lead.hip.rotateX(-.12*legs);lead.knee.rotateX(.17*legs);
   trail.hip.rotateZ(-side*.18*legs);
   trail.hip.rotateX(-.34*legs);trail.knee.rotateX(.68*legs);
   trail.boot.rotateX(-.34*legs);
   if(approach){
    slot.root.position.y+=approach*Math.max(-.10*scale,Math.min(.06*scale,before-floor(sides)));
    const brace=w*approach;
    spine.rotateX((.18-.06*open)*brace);head.rotateX(-.09*brace);
    for(let i=0;i<2;i++){
     sides[i].arm.rotateZ((i?-1:1)*(.24+.28*open)*brace);
     sides[i].arm.rotateX(-.12*open*brace);
     sides[i].elbow.rotateX(-(.29-.11*open)*brace);
    }
   }
   break;
  }
  case 'lastCorner':{
   if(cue.stage==="signal"){
    // Call for service on the run. Drop the arm before the normal
    // aerial rig times the actual take-off, contact and landing.
    lead.arm.quaternion.slerp(lead.signal,w);
    lead.elbow.quaternion.slerp(lead.open,w);
    chest.rotateY(-side*.16*w);
    head.rotateY(-side*.32*w);
   }else{
    const nod=w*(1-curve(.28,.69,t));
    spine.rotateX(.14*nod);head.rotateX(.10*nod);
    lead.arm.rotateZ(side*.22*w);trail.elbow.rotateX(-.25*w);
   }
   break;
  }
  case 'kick':{
   // Continue the long punt through the hip and counter-rotate the
   // opposite shoulder after the ordinary foot-contact animation.
   const follow=w*curve(.03,.18,age);
   lead.hip.rotateX(-.26*follow);lead.knee.rotateX(-.07*follow);
   chest.rotateY(side*.19*follow);trail.arm.rotateZ(-side*.37*follow);
   break;
  }
  case 'dive':
   trail.knee.rotateX(.55*w);trail.hip.rotateX(-.22*w);
   lead.arm.rotateX(-.18*release*w);head.rotateZ(-side*.13*w);
   break;
  case 'penaltySave':
   // A longer trailing leg scissor after the committed PK push-off.
   trail.hip.rotateX(.27*w);trail.knee.rotateX(.49*w);
   lead.hip.rotateX(-.34*w);lead.knee.rotateX(.19*w);
   chest.rotateZ(-side*.19*release*w);head.rotateZ(side*.16*w);
   break;

  case 'reflex':{
   const recoil=Math.sin(Math.PI*curve(0,.45,t));
   head.rotateX(-.18*recoil);
   lead.elbow.rotateX(-.31*release*w);
   trail.arm.rotateZ(-side*.31*release*w);
   break;
  }
 }
 if(key==='catch'){
  // Follow the hands into the chest without moving either glove.
  head.rotateX(.25*w*free);head.rotateY(-side*.08*w*free);
 }
}
