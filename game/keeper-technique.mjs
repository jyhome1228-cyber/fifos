// All distances are in metres. Select once from collision data so changes
// in camera or interpolated body position cannot switch the movement.
export function techniqueFor(save){
 const e=save.event,c=e.contact;
 if(e.attempt||e.restart==='penalty'&&e.type!=='save')return 'lastReach';
 if(c?.claim)return c.punch?'punch':'highTake';
 if(!c)return 'stretch';
 if(save.repeat||e.secondEffort||c.scoop&&!c.rush)return 'secondReach';
 if(c.rush&&c.gather)return c.parry?'spread':'smother';
 if(c.lunge)return 'smother';
 if(c.gather){
  if(c.height<.55)return 'basket';
  if(c.parry)return 'reflex';
  return 'chest';
 }
 if(c.height>1.68)return c.parry?'tip':'highTake';
 if(c.height<.78)return Math.abs(e.end.y-c.y)*68>1.75?'lowFlight':'collapse';
 return 'stretch';
}

const ease=(a,b,v)=>{const u=Math.min(1,Math.max(0,(v-a)/(b-a)));return u*u*(3-2*u);};
function bind(avatar){
 const joint=name=>avatar.getObjectByName(name);
 const limbs=['R','L'].map(s=>['thigh','shin','foot','upper_arm','forearm'].map(n=>joint(n+s)));
 const torso=['spine','chest','head'].map(joint);
 const joints=[...torso,...limbs.flat()];
 return {avatar,joints,torso,limbs,rest:joints.map(b=>b.quaternion.clone())};
}
export function resetTechnique(slot){
 const r=slot.techniqueRig;
 if(!r?.active)return;
 for(let i=0;i<r.joints.length;i++)r.joints[i].quaternion.copy(r.rest[i]);
 r.active=false;
}

// Add the loading and follow-through between the sampled gait and the
// final glove solver. The leading hand is reserved for contact alignment.
export function applyTechnique(slot,pose,save){
 resetTechnique(slot);
 if(!pose||pose.weight<=0)return;
 if(slot.techniqueRig?.avatar!==slot.avatar)slot.techniqueRig=bind(slot.avatar);
 const r=slot.techniqueRig;
 r.active=true;
 for(let i=0;i<r.joints.length;i++)r.rest[i].copy(r.joints[i].quaternion);
 const [back,chest,head]=r.torso,side=pose.kind===2?1:-1;
 const [hip,knee,ankle,arm,elbow]=r.limbs[side>0?0:1];
 const [rear,fold,boot,wing,other]=r.limbs[side>0?1:0];
 const t=pose.seconds,w=pose.weight;
 const spring=w*(1-ease(-.19,.02,t)),reach=w*ease(-.27,-.02,t)*(1-ease(.02,.33,t));
 const wrap=w*ease(0,.31,t)*(1-ease(.46,1.04,t));
 const land=w*ease(.09,.41,t)*(1-ease(.47,.92,t));
 const free=pose.parry||pose.attempt;
 switch(techniqueFor(save)){
  case 'spread': // Running K-block, inside knee down and far boot wide.
   hip.rotateZ(side*.50*reach);ankle.rotateY(-side*.32*reach);
   rear.rotateX(-.40*reach);fold.rotateX(.78*reach);boot.rotateX(-.38*reach);
   chest.rotateX(.16*reach);wing.rotateZ(-side*.48*reach);break;
  case 'smother': // Get the chest over the ball before wrapping it.
   back.rotateX(.23*(spring+reach));head.rotateX(-.18*reach);
   rear.rotateX(.22*reach);fold.rotateX(.34*reach);
   chest.rotateX(.18*wrap);elbow.rotateX(-.27*wrap);other.rotateX(-.27*wrap);break;
  case 'basket':
   hip.rotateZ(.20*side*reach);rear.rotateZ(-.16*side*reach);
   back.rotateX(.13*reach);head.rotateX(.21*wrap);
   elbow.rotateX(-.32*wrap);other.rotateX(-.32*wrap);break;
  case 'chest':
   chest.rotateX(-.14*reach+.16*wrap);head.rotateX(.18*wrap);
   elbow.rotateX(-.23*wrap);other.rotateX(-.23*wrap);break;
  case 'reflex':
   chest.rotateY(-side*.25*reach);head.rotateY(side*.18*reach);
   arm.rotateZ(side*.20*spring);wing.rotateZ(-side*.51*reach);
   knee.rotateX(.16*reach);break;
  case 'collapse':
   hip.rotateX(-.28*reach);knee.rotateX(.52*reach);ankle.rotateX(-.22*reach);
   rear.rotateZ(-side*.21*land);head.rotateZ(-side*.18*land);break;
  case 'lowFlight':
   rear.rotateX(.29*reach);fold.rotateX(.19*reach+.34*land);
   hip.rotateX(-.18*reach);wing.rotateZ(-side*.27*reach);break;
  case 'highTake':
   hip.rotateX(-.22*spring);knee.rotateX(.36*spring);
   head.rotateX(-.21*reach+.21*wrap);chest.rotateX(.14*wrap);break;
  case 'tip':
   chest.rotateZ(side*.11*spring);head.rotateX(-.25*reach);
   fold.rotateX(.55*reach);wing.rotateZ(-side*.48*reach);break;
  case 'secondReach':
   rear.rotateX(-.29*spring);fold.rotateX(.52*spring);boot.rotateX(-.23*spring);
   chest.rotateY(-side*.21*reach);head.rotateY(side*.16*reach);break;
  case 'punch':
   chest.rotateY(-side*.17*spring+side*.25*wrap);
   other.rotateX(-.35*spring);fold.rotateX(.22*reach);break;
  case 'stretch':
   rear.rotateX(.21*reach);fold.rotateX(.35*reach);hip.rotateX(-.12*reach);
   head.rotateZ(-side*.16*land);break;
  case 'lastReach':{
   // Follow the missed ball with the eyes while the trailing arm
   // cushions the landing. Do not give this pose an IK ball target.
   const chase=w*ease(-.12,.16,t)*(1-ease(.19,.49,t));
   const turn=w*ease(.10,.42,t)*(1-ease(.62,1.13,t));
   const high=pose.high||0;
   arm.rotateX(-(.18+.36*high)*chase);elbow.rotateX(-.17*chase);
   wing.rotateZ(-side*.45*chase);wing.rotateX(-.28*land);
   head.rotateY(-side*.42*turn);head.rotateX(-.24*high*chase+.15*land);
   chest.rotateY(side*.21*land);fold.rotateX(.48*chase+.27*land);
   rear.rotateX(-.21*land);hip.rotateX(.23*chase);break;
  }
 }
 if(save.event.restart==='penalty'){
  const kick=w*ease(-.32,-.085,t)*(1-ease(-.05,.28,t));
  const scissor=w*ease(-.17,.08,t)*(1-ease(.10,.52,t));
  hip.rotateX(-.22*kick);knee.rotateX(.41*kick);
  rear.rotateX(.19*scissor);fold.rotateX(.34*scissor);
  if(!pose.gather){
   const top=pose.high??ease(.55,1.85,pose.point?.y??.4);
   wing.rotateX(-(.12+.27*top)*scissor);
   chest.rotateY(side*.12*kick);
   head.rotateX(-.13*top*scissor);
   // The eyes find the opposite corner before the torso turns back.
   const check=w*ease(.055,.31,t)*(1-ease(.45,1.12,t));
   if(pose.wrong)head.rotateY(-side*.36*check);
   const brace=check*ease(.18,.46,t);
   fold.rotateX(.24*brace);
   boot.rotateX(-.12*brace);
   back.rotateZ(-side*.09*brace);
  }
 }
 if(!pose.claim&&!pose.gather){
  // Cushion the outer shoulder, plant the free arm and step out of the
  // kneel. Keep both arms around the ball when the keeper retained it.
  const plant=w*ease(.43,.72,t)*(1-ease(.86,1.30,t));
  head.rotateZ(-side*.14*land);back.rotateX(.16*plant);
  if(free){
   // The planted hand stays with the support solver. Track the spill
   // with the neck first, letting the free shoulder follow on push-off.
   const follow=w*ease(.06,.24,t)*(1-ease(.38,.76,t));
   const push=w*ease(.54,.79,t)*(1-ease(.91,1.24,t));
   if(pose.parry){
    head.rotateY(side*.16*follow);
    head.rotateX(.085*follow);
    chest.rotateY(side*.085*plant);
   }
   wing.rotateX(-.35*plant);other.rotateX(-.40*push);
   head.rotateX(-.085*push);
  }
  rear.rotateX(-.38*plant);fold.rotateX(.66*plant);boot.rotateX(-.28*plant);
 }
}
