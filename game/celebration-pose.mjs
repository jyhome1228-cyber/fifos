import {THREE as T} from './3d-test/vendor/three-runtime.mjs';

import {poseHands,relaxHands} from './hand-rig.mjs?v=hands3-arms6-grip7b-nails8-pad9-flex10';
const rigs=new WeakMap(), smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const V=()=>new T.Vector3(), Q=()=>new T.Quaternion();
const reach=V(), elbow=V(), outward=V(), up=V(), across=V(), normal=V(),pole=V();
const shoulder=Q(), forearm=Q(), wrist=Q(), frame=new T.Matrix4();
const wristPitch=Q(),wristAxis=new T.Vector3(1,0,0),wristRoll=new T.Vector3(0,1,0);
// Player 03 uses the same local +Y axis for both arm segments.
const forearmRoll=.65;
const armAxes=[-1,1].map(side=>({
 upper:Q().setFromAxisAngle(wristRoll,side*1.26),
 hinge:new T.Vector3(.933,0,side*.361).normalize(),
 lower:Q().setFromAxisAngle(wristRoll,side*forearmRoll)
}));
const target=V(),local=V(),gaze=V(),shoulderPoint=V(),worldToChest=new T.Matrix4();
const clamp=T.MathUtils.clamp;

// The running animation continues below the waist. Keep a per-frame snapshot
// so changing camera or skipping the final frame never leaves a raised arm.
function bind(slot){
 const bones=['upper_arm.R','forearm.R','hand.R','upper_arm.L','forearm.L','hand.L','head','chest','spine','pelvis','thigh.R','shin.R','foot.R','thigh.L','shin.L','foot.L']
   .map(name=>slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)));
 const saved=bones.map(Q);
 const rig={bones,saved,active:false,height:0,restore(){
   if(!rig.active)return;
   for(let i=0;i<bones.length;i++){
    const q=bones[i]?.quaternion;
    if(q&&!q.equals(saved[i]))q.copy(saved[i]);
   }
 relaxHands(slot);
   slot.root.position.y=rig.height;
   rig.active=false;
 }};
 rigs.set(slot,rig);
 return rig;
}

export function resetCelebration(slot){rigs.get(slot)?.restore();}

function pointAlong(direction,q){
 up.copy(direction).normalize();
 // Use the actual elbow plane for both segments. A fixed global X
 // reference collapses when a wing-run arm is horizontal and makes the
 // forearm's roll unrelated to the upper arm. This basis stays continuous
 // as the two-bone IK elbow bends and gives the wrist a stable local axis.
 normal.copy(pole).addScaledVector(up,-pole.dot(up)).normalize();
 if(normal.lengthSq()<.5){
  normal.set(0,0,1).addScaledVector(up,-up.z).normalize();
  if(normal.lengthSq()<.5)normal.set(0,1,0).addScaledVector(up,-up.y).normalize();
 }
 across.crossVectors(up,normal).normalize();
 return q.setFromRotationMatrix(frame.makeBasis(across,up,normal));
}

// Target the palm in chest space and bend the elbow away from the ribs.
// The palm centre is about six centimetres beyond the wrist on Player 03.
function arm(bones,i,side,weight,x,y,z,twist,salute=0,contact=0,clap=0,maxBend=2.29){
 const a=bones[i],b=bones[i+1],c=bones[i+2];
 if(!a||!b||!c||weight===0)return;
 const first=b.position.length(),second=c.position.length()+.052;
 reach.set(side*x,y,z);
 // Ease into a 23–131 degree range. An abrupt clamp near full
 // extension makes the elbow snap as the palm leaves the reachable arc.
 // The quadratic joins have unit slope at the free end and zero at rest.
 const long=Math.sqrt(first*first+second*second+2*first*second*Math.cos(.395));
 const short=Math.sqrt(first*first+second*second+2*first*second*Math.cos(maxBend));
 const d=reach.length(),ease=.056;
 const distance=d>long-ease?long-Math.max(0,long+ease-d)**2/(4*ease)
  :d<short+ease?short+Math.max(0,d-short+ease)**2/(4*ease):d;
 reach.divideScalar(d||1);
 const along=(first*first-second*second+distance*distance)/(2*distance);
 // Keep both elbows below the palms for overhead and chest-level claps.
 if(clap)outward.set(side*(clap===1?.03:-.086),-.9,clap===1?.45:.04);
 else outward.set(side*(.62+.53*salute),-.49+.10*salute,-.38+.62*salute);
 outward.addScaledVector(reach,-outward.dot(reach));
 if(outward.lengthSq()<1e-6)outward.set(0,-1,0).addScaledVector(reach,reach.y);
 if(outward.lengthSq()<1e-6)outward.set(0,0,-1).addScaledVector(reach,reach.z);
 outward.normalize();
 pole.crossVectors(reach,outward).normalize().multiplyScalar(-side);
 elbow.copy(reach).multiplyScalar(along).addScaledVector(outward,Math.sqrt(Math.max(0,first*first-along*along)));
 pointAlong(elbow,shoulder);
 pointAlong(reach.multiplyScalar(distance).sub(elbow),forearm);
 // The elbow plane determines aim but the scan's local roll differs from
 // that plane. Match the upper arm and forearm about their long axes so
 // the two sides of the sleeve do not nearly cancel during skinning.
 const axes=armAxes[side<0?0:1];
 shoulder.multiply(axes.upper);
 forearm.multiply(axes.lower);
 // Share the turn with the forearm before pressing the hand to the
 // crest or turning to a teammate. Never twist the wrist past the palm.
 const turn=clamp(twist*.43,-.54,.54);
 const pronation=contact*.26+(salute>0?Math.min(0,turn-.24)*.97:0);
 if(pronation)forearm.multiply(wrist.setFromAxisAngle(wristRoll,side*pronation));
 a.quaternion.slerp(shoulder,weight);
 b.quaternion.slerp(shoulder.invert().multiply(forearm),weight);
 if(clap){
  // Flatten the hands as the gap closes and let them recoil together.
  wrist.setFromAxisAngle(wristRoll,side*(-.019-.294*twist));
  wrist.multiply(wristPitch.setFromAxisAngle(axes.hinge,(clap===1?-.20:-.227)+.17*twist));
 }else{
  // Turn the palm on approach, keeping the wrist close to the
  // extension of the forearm as the pads settle on the shoulder.
  const roll=turn-forearmRoll-pronation;
  wrist.setFromAxisAngle(wristRoll,side*(roll+1.06*contact));
  wrist.multiply(wristPitch.setFromAxisAngle(wristAxis,-.07+.10*salute-.15*contact));
 }
 c.quaternion.slerp(wrist,weight);
}

// Keep the current stride, free hand and support boot. This layer is
// applied last and unwound first, including on seeks and camera cuts.
const callRigs=new WeakMap();
export function resetPassCall(slot){
 const rig=callRigs.get(slot);
 if(!rig?.active)return;
 for(let i=0;i<8;i++)rig.bones[i]?.quaternion.copy(rig.saved[i]);
 rig.active=false;
}
export function passCallPose(slot,cue,heading,source,runner){
 resetPassCall(slot);
 if(!cue?.weight||!source||!runner)return;
 let r=callRigs.get(slot);
 if(!r){
  const bones=['upper_armR','forearmR','handR','upper_armL','forearmL','handL','head','chest'].map(n=>slot.avatar.getObjectByName(n));
  r={bones,saved:bones.map(Q),active:false};callRigs.set(slot,r);
 }
 const {bones,saved}=r;
 for(let j=0;j<8;j++)if(bones[j])saved[j].copy(bones[j].quaternion);
 r.active=true;
 const dx=source.worldX-runner.worldX,dz=source.worldZ-runner.worldZ;
 const turn=Math.atan2(dx,dz)-heading;
 // First look over the shoulder. The elbow opens before the wrist,
 // then the hand indicates the run while the head returns to play.
 const side=cue.side,w=cue.weight,u=cue.u;
 const set=cue.kind==='corner'||cue.kind==='freekick';
 const lift=smooth(.10,.44,u),drop=smooth(.57,.98,u);
 const glance=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-1.1,1.1);
 const look=smooth(0,.19,u)*(1-smooth(.49,.94,u));
 const open=smooth(.04,.36,u)*(1-smooth(.58,.97,u));
 bones[6]?.rotateY(.46*look*glance);
 bones[7]?.rotateY(.16*open*glance);
 bones[7]?.rotateZ(-side*.065*open);
 const high=set?.565:cue.kind==='cross'?.51:.43;
 const sweep=Math.sin(Math.PI*smooth(.29,.76,u));
 const x=(set?.18:.29)+.10*(1-lift)+.075*sweep+.09*drop;
 const y=high-.24*(1-lift)-.17*drop;
 const z=(set?.18:.26)+.12*drop+.05*side*glance;
 arm(bones,side<0?0:3,side,w,x,y,z,.38+.36*lift-.24*drop,.7+.3*lift);
}

// Open-play poses are layered after the existing kick/feint/stance rigs.
// Only the six arm rotations are touched: the ball contact, planted foot,
// player dimensions, root motion and all specialised event poses stay intact.
const fieldRigs=new WeakMap();
export function resetFieldBalance(slot){
 const rig=fieldRigs.get(slot);
 if(rig?.active){
  rig.bones.forEach((bone,i)=>bone.quaternion.copy(rig.saved[i]));
  rig.active=false;
 }
}
export function hasFieldBalance(slot){return !!fieldRigs.get(slot)?.continuous;}
export function clearFieldBalance(slot){resetFieldBalance(slot);const rig=fieldRigs.get(slot);if(rig)rig.continuous=false;}
export function fieldBalancePose(slot,mode,{age=0,speed=0,phase=0,drive=0,chaseTouch=0,fastCarry=0,cut=0,bank=0,quick=false,placed=false,leftFoot=false,weight=1,dt,fresh=false}={}){
 resetFieldBalance(slot);
 const strike=mode==='pass'||mode==='shot',receive=mode==='receive';
 const valid=strike||receive||mode==='dribble';
 if(fresh)clearFieldBalance(slot);
 if(!valid&&!(dt!==undefined&&fieldRigs.get(slot)?.continuous))return false;
 const power=mode==='shot'?(placed?.67:1):quick?.44:.63;
 const wind=strike?smooth(-.40,-.12,age):0;
 const recovery=strike?1-smooth(.10,quick?.28:.43,age):1;
 const impact=strike?smooth(-.15,.04,age):0;
 const follow=strike?smooth(-.02,.16,age):0;
 const trap=receive?smooth(0,.10,age)*(1-smooth(.20,.53,age)):0;
 const run=smooth(.55,4.8,speed),turn=clamp(Math.max(cut,Math.abs(bank)*5),0,1);
 const motion=valid?clamp(weight,0,1)*(strike?wind*recovery:receive?trap:run):0;
 if(motion<.015&&!(dt!==undefined&&fieldRigs.get(slot)?.continuous))return false;
 let rig=fieldRigs.get(slot);
 if(!rig){
  const bones=['upper_armR','forearmR','handR','upper_armL','forearmL','handL'].map(n=>slot.avatar.getObjectByName(n));
  if(!bones.every(Boolean))return false;
  rig={bones,saved:bones.map(Q),last:bones.map(Q),active:false,continuous:false};fieldRigs.set(slot,rig);
 }
 const {bones,saved}=rig;
 bones.forEach((b,i)=>saved[i].copy(b.quaternion));rig.active=true;
 for(let i=0;i<=3;i+=3){
  const side=i===0?-1:1,opposite=side===(leftFoot?-1:1);
  let x,y,z,twist;
  if(strike){
   // Open the arm opposite the striking boot, keeping quick passes compact.
   x=(opposite?.16:.10)+power*(opposite?.30:.13)*(1-.48*follow);
   y=-(opposite?.34:.40)+power*(opposite?.19:.12)*impact;
   z=opposite?-.12+power*.31*follow:.19-power*.33*impact;
   twist=opposite?.42:.30;
  }else if(receive){
   x=.12+.10*trap;y=-.39+.05*trap;z=.18-.09*trap;twist=.22;
  }else{
   // Running with the ball uses a shorter arm swing with open elbows,
   // especially on the braking/turning step. No rigid airplane pose.
   const wave=Math.sin(phase*Math.PI*2)*side;
   const lean=clamp(side*bank*4,-.6,.6);
   x=.08+.12*turn+.04*lean;
   y=-.32-.05*clamp(-drive,0,1)+.035*wave;
   z=.19+wave*(.10+.09*run)*(1-.40*turn)+.04*clamp(drive,-1,1);
   // Short elbow strokes in traffic, a longer opposing arm drive
   // when the player runs onto a ball that has already been pushed.
   const swing=.14*chaseTouch+.052*fastCarry;
   x+=.029*fastCarry-.018*chaseTouch;
   y+=.048*chaseTouch+.035*wave*fastCarry;
   z+=wave*swing+.028*chaseTouch;
   twist=.24+.12*turn+.10*chaseTouch;
  }
  if(motion>=.015)arm(bones,i,side,motion*(strike?.88:receive?.78:.60),x,y,z,twist);
 }
 // Limit per-frame angular velocity during action changes and exits. Only
 // an active rig keeps state; no per-frame allocations for idle players.
 if(dt!==undefined){
  let remaining=false;
  bones.forEach((b,i)=>{
   const last=rig.last[i];
   if(!rig.continuous)last.copy(saved[i]);
   if(!fresh){
    const angle=last.angleTo(b.quaternion),step=clamp(dt,0,.10)*(i%3===2?8:11);
    if(angle>step&&angle>.001){last.slerp(b.quaternion,step/angle);b.quaternion.copy(last);remaining=true;}
    else last.copy(b.quaternion);
   }else last.copy(b.quaternion);
  });
  rig.continuous=motion>=.015||remaining;
 }
 return motion>=.015;
}

// Reject a pat if the shortest approach to the intended shoulder
// intersects another player's torso. All coordinates are disposable
// presentation coordinates; no skeleton or match-player moves here.
export function contactLaneWeight(ax,az,bx,bz,obstacles,partner,scale=1){
 if(!obstacles?.length)return 1;
 const dx=bx-ax,dz=bz-az,length=dx*dx+dz*dz;
 let weight=1;
 for(const p of obstacles){
  if(p===partner||(p.id!=null&&p.id===partner.id)||p.x===partner.x&&p.z===partner.z)continue;
  const u=clamp(((p.x-ax)*dx+(p.z-az)*dz)/Math.max(.0001,length),0,1);
  const radius=.26*clamp(p.width??(p.height||179)/179,.84,1.26)*scale;
  const x=p.x-ax-u*dx,z=p.z-az-u*dz,edge=radius+.14*scale;
  if(Math.abs(x)>=edge||Math.abs(z)>=edge)continue;
  weight=Math.min(weight,smooth(radius*.88,edge,Math.hypot(x,z)));
  if(weight<=.001)return 0;
 }
 return weight;
}

// A goal frame supplies the actual partner position, not a scripted
// left/right pose. Work in the moving chest's space; never move bones,
// modify the body mesh or depend on which player is rendered first.
function contactArms(slot,bones,p,t,w,cameraScale,primary){
 const partners=p.huddle;
 if(!partners?.length||!bones[7])return 0;
 const chest=bones[7];
 let count=0,used=0;
 const ownX=slot.root.position.x,ownZ=slot.root.position.z;
 for(const partner of partners){
  const dx=partner.x-ownX,dz=partner.z-ownZ,d=Math.hypot(dx,dz);
  if(d<.36||d>1.6||partner.weight<=0)continue;
  const scale=clamp(partner.height/179,.84,1.21)*cameraScale;
  // Arrivals reach for the exposed sleeve of the turning scorer.
  // The scorer replies to a teammate facing inwards, so offset the
  // target towards the front of that shoulder. Keep the fingers clear
  // as the hand swings up and back down past the wider upper sleeve.
  const width=clamp(partner.width??partner.height/179,.84,1.26)*cameraScale;
  const ux=dx/d,uz=dz/d,pat=smooth(.63,.985,partner.weight);
  const yaw=primary?slot.root.rotation.y:partner.yaw;
  const cross=Number.isFinite(yaw)?ux*Math.cos(yaw)-uz*Math.sin(yaw):.58;
  const flank=smooth(.05,.97,Math.abs(cross));
  const radius=(primary?.173+.016*(1-pat):.243+.081*flank+.072*(1-pat))*scale+.05*(width-scale);
  const lateral=(primary?-.115*clamp(4*cross,-1,1):(p.cheerSlot===2?.046:-.046)*flank)*scale;
  target.set(partner.x-ux*radius+uz*lateral,(1.435-.018*pat)*scale,
   partner.z-uz*radius-ux*lateral);
  local.copy(target).applyMatrix4(worldToChest);
  const side=primary?(local.x<0?-1:1):(p.cheerSlot===2?1:-1);
  const index=side<0?0:3,bit=side<0?1:2;
  if(used&bit||!bones[index])continue;
  const alignment=primary?smooth(.045,.19,side*local.x):1-smooth(.01,.34,-side*local.x);
  local.sub(bones[index].position);
  // Reject unreachable targets, rather than letting the hands tunnel
  // through a shirt or stretching the arm to catch a distant player.
  const gap=local.length();
  // If a partner is behind this shoulder, relax that arm instead of
  // rotating it backwards to hit a point outside the player's reach.
  const facing=primary?smooth(-.245,-.035,local.z):smooth(-.18,.235,local.z);
  // A wrist-to-palm extension of 52 mm puts full reach at 0.59 m.
  // Ease out just before extension and keep the inside elbow uncrossed.
  const reachWeight=facing*(1-smooth(.56,.74,gap))*smooth(.13,.24,gap);
  // Other shirts can only reduce the blend. Test reach before scanning
  // the entire group while the partner is still running into place.
  const strength=w*partner.weight*alignment;
  if(strength*reachWeight<.005)continue;
  shoulderPoint.copy(bones[index].position).applyMatrix4(chest.matrixWorld);
  const corridor=contactLaneWeight(shoulderPoint.x,shoulderPoint.z,target.x,target.z,p.huddleObstacles,partner,cameraScale);
  const blend=strength*corridor;
  const amount=blend*reachWeight;
  if(amount<.005)continue;
  local.x=side*Math.max(primary?-.075:-.16,side*local.x);
  local.y=clamp(local.y,-.28,.25);
  local.z=Math.max(primary?-.08:.03,local.z);
  arm(bones,index,side,amount,side*local.x,local.y,local.z,.54,0,1);
  if(side<0)slot.celebrationPatR=amount;
  else slot.celebrationPatL=amount;
  used|=bit;count++;
 }
 return count;
}

function lookAtPartner(slot,bones,p,primary,t,w,cameraScale){
 if(!p.gaze||!bones[6]||!bones[7])return false;
 gaze.set(p.gaze.x,1.64*clamp(p.gaze.height/179,.84,1.21)*cameraScale,p.gaze.z);
 gaze.applyMatrix4(worldToChest).sub(bones[6].position);
 const yaw=Math.atan2(gaze.x,gaze.z),pitch=Math.atan2(-gaze.y,Math.hypot(gaze.x,gaze.z));
 // Looking across a shoulder is fine; twisting the head backwards isn't.
 // A nearer teammate receives a brief glance even if the scorer faces fans.
 const attention=w*smooth(.40,.92,t)*(1-smooth(2.78,3.45,t))*(1-smooth(1.05,2.12,Math.abs(yaw)));
 if(attention<=.025)return false;
 const head=bones[6];
 const desired=wrist.setFromAxisAngle(wristRoll,clamp(yaw,-.80,.80))
  .multiply(wristPitch.setFromAxisAngle(wristAxis,clamp(pitch,-.20,.23)));
 head.quaternion.slerp(desired,attention*(primary?.67:.88));
 return true;
}

// Match the rig's +Y limb axes. Fold the shins backwards and let the
// leading foot plant before the trailing knee leaves the turf.
const pitchAxis=new T.Vector3(1,0,0),pitchTarget=Q();
function kneeSlide(slot,bones,t,w){
 const plant=smooth(1.32,1.95,t);
 const arch=-.20+.39*plant+.075*Math.sin(Math.PI*smooth(.56,.95,t));
 const pitch=(i,a)=>bones[i].quaternion.slerp(pitchTarget.setFromAxisAngle(pitchAxis,a),w);
 pitch(9,arch);
 for(const i of [10,13]){
  const lead=i===10?plant:0;
  const thigh=Math.PI-.09-lead*1.03;
  // Fold the calves up and point the toes behind the runner. A
  // vertical boot would support the entire body above both knees.
  const knee=2.04+lead*.02;
  pitch(i,thigh-arch);pitch(i+1,knee);pitch(i+2,3.82-1.70*lead-thigh-knee);
  bones[i].rotateZ((i===10?1:-1)*.105*w);
 }
 bones[8].rotateX(.12*w);
 // Only the two shin/boot pairs inform the landing. Their ancestor
 // chains include the current pelvis, root scale and knee flexion.
 bones[12].updateWorldMatrix(true,false);
 bones[15].updateWorldMatrix(true,false);
 const scale=slot.avatar.scale.x;
 let low=Infinity;
 for(const i of [11,14]){
  const knee=bones[i].matrixWorld.elements,boot=bones[i+1].matrixWorld.elements;
  low=Math.min(low,knee[13]-.045*scale,boot[13]-.025*scale,
   boot[13]+boot[5]*.225+boot[9]*.012-.008*scale,
   boot[13]+boot[5]*.068+boot[9]*.139-.005*scale);
 }
 slot.root.position.y+=(.008*scale-low)*(low<0?1:w);
}

// The jump takes off from both boots. The striking knee folds above the
// other foot, then the legs share a second compression on landing.
function victoryJump(slot,bones,t){
 const load=smooth(.74,1.06,t)*(1-smooth(1.06,1.24,t));
 const land=smooth(1.76,1.94,t)*(1-smooth(1.94,2.25,t));
 const u=clamp((t-1.24)/.52,0,1),air=4*u*(1-u);
 const tuck=air*air,flex=.54*load+.44*land;
 const scale=slot.avatar.scale.x;
 slot.root.position.y+=scale*(air*.332-.84*(1-Math.cos(flex)));
 bones[8]?.rotateX(.27*load+.21*land-.12*air);
 for(let i=10;i<=13;i+=3){
  const lead=i===10;
  bones[i]?.rotateX(-flex-(lead?1.09:.23)*tuck);
  bones[i+1]?.rotateX(2*flex+(lead?1.02:.72)*tuck);
  bones[i+2]?.rotateX(-flex-.18*tuck);
 }
}

// Hand targets are in metres from the shoulder, in the local chest frame.
// Keep the same elbow and wrist constraints as a teammate's shoulder pat.
function victoryArms(bones,i,side,weight,style,t,release,pressure,spread){
 const lift=smooth(.32,.95,t),right=side<0;
 const pulse=(1+Math.cos((t-1.18)*11.6))*.5;
 const wave=Math.sin(5*t+side*.18);
 switch(style){
  case "fists":{
   const pull=lift*(1-.64*pulse);
   arm(bones,i,side,weight,.14+.09*pull,-.26+.53*pull,.29-.11*pull,1.24);
   break;
  }
  case "badge":
   if(right)arm(bones,i,side,weight,.12-.375*lift,-.35+.27*lift,.265-.111*lift*pulse,.72-1.32*lift,.52*lift);
   else arm(bones,i,side,weight,.12+.27*lift,-.36+.41*lift,.22,1.05);
   break;
  case "ear":
   // Leave room for the forearm beside the cuff on the way to the
   // ear. Ease the limit by eight degrees as the palm comes up.
   if(right)arm(bones,i,side,weight,.12-.18*lift,-.16+.40*lift,.32-.27*lift,1.43,lift,0,0,2.29-.14*lift);
   else arm(bones,i,side,weight,.11+.45*lift,-.32+.35*lift,.17,.48);
   break;
  case "sky":
   arm(bones,i,side,weight,.13+.07*lift,-.22+.82*lift,.31-.18*lift,.66);
   break;
  case "jump":{
   const punch=smooth(.99,1.39,t)*(1-smooth(1.57,1.92,t));
   if(right)arm(bones,i,side,weight,.14+.13*punch,-.31+.87*punch,.27-.13*punch,1.02);
   else arm(bones,i,side,weight,.16+.20*punch,-.26-.085*punch,.32-.28*punch,.56);
   break;
  }
  case "clap":{
   const gap=T.MathUtils.lerp(.010+.155*spread*smooth(0,.05,spread)-.00121*pressure,.206,release);
   const shoulder=Math.abs(bones[i]?.position.x??.16);
   arm(bones,i,side,weight,.16+(gap-shoulder-.16)*lift,-.18+.59*lift,.39-.12*lift,spread,0,0,1);
   break;
  }
  case "punch":{
   const thrust=smooth(.71,1.02,t)*(1-smooth(1.11,1.39,t))+
    smooth(1.44,1.69,t)*(1-smooth(1.78,2.07,t));
   if(right)arm(bones,i,side,weight,.14+.03*thrust,-.19+.51*thrust,.26+.21*thrust,1.13);
   else arm(bones,i,side,weight,.14,-.29-.09*thrust,.20-.23*thrust,.46);
   break;
  }
  case "knees":
   arm(bones,i,side,weight,.15+.39*lift,-.22+.43*lift,.28-.20*lift,1.12);
   break;
  case "corner":
   arm(bones,i,side,weight,.18+.14*lift,-.17+.65*lift+.065*wave,.26,.85);
   break;
  default:
   arm(bones,i,side,weight,.14+.49*lift,-.22+lift*(.26+.12*side*Math.sin(3.2*t)),.21-.18*lift,.9);
 }
}

export function celebratePose(slot,seconds,primary,p={},cameraScale=1){
 const rig=rigs.get(slot)||bind(slot);
 rig.restore();
 slot.celebrationPatR=slot.celebrationPatL=0;
 slot.celebrationContacts=0;slot.celebrationGaze=false;
 if(!(seconds>0&&seconds<4))return rig.restore;
 const {bones,saved}=rig;
 const variant=Math.abs(p.cheerVariant??slot.cheerVariant??(Number(slot.number)||0))%3;
 const t=seconds-(primary?0:.20+.19*variant);
 const w=smooth(0,.32,p.regret?seconds-p.delay:t);
 if(!w)return rig.restore;
 for(let i=0;i<bones.length;i++)if(bones[i])saved[i].copy(bones[i].quaternion);
 rig.active=true;rig.height=slot.root.position.y;
 if(p.regret){
  const k=p.regret,age=seconds-p.delay;
  const flag=p.offsideAppeal,lower=flag?smooth(.87+.075*k,1.43+.075*k,age):1;
  const settle=w*lower,sigh=settle*(1-.46*smooth(1.14,2.24,age));
  const look=Math.sin(age*4.1)*sigh;
  bones[8]?.rotateX((k===4?.26:k===1?.32:.10)*sigh);
  bones[7]?.rotateY(.09*look);
  bones[6]?.rotateX((k===2?-.21:.34)*sigh);
  bones[6]?.rotateY(k===4?.38*look:.17*look);
  for(let i=0;i<=3;i+=3){
   const side=i===0?-1:1;
   const hold=settle*(1-smooth(1.12,1.98,age+.08*side));
   if(k===2)arm(bones,i,side,hold,-.055,.21,.135,1.4,.9);
   else if(k===3||k===4&&side===1)
    arm(bones,i,side,hold,.39,-.18+.065*look,.29,-.84);
   else arm(bones,i,side,settle,.073,-.52,.12,.44);
  }
  if(flag&&lower<1){
   // Look down the touchline and call for offside with the anatomical
   // right hand. Leave both feet and the counter-swinging left arm free.
   const turn=Math.atan2(flag*52-p.worldX,flag*34.8-p.worldZ)-slot.root.rotation.y;
   const glance=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-1.32,1.32);
   const call=w*(1-lower),pulse=Math.sin(smooth(.29,.86,age)*Math.PI);
   bones[8]?.rotateY(.18*glance*call);
   bones[7]?.rotateY(.23*glance*call);
   bones[6]?.rotateY(.54*glance*call);
   bones[6]?.rotateX(-.10*call);
   arm(bones,0,-1,call,.14+.09*pulse+.13*lower,.57-.18*lower,.08+.055*pulse,.60,1);
  }
  return rig.restore;
 }
 // Let the trunk settle before the arms rise, then let the head
 // follow the first shoulder turn. Use scene time for replay seeks.
 const plant=primary?smooth(.05,.30,t)*(1-smooth(.31,.59,t)):0;
 const wave=Math.sin(t*6.3),lift=smooth(.22,.82,t)*(1-smooth(2.03,2.59,seconds));
 const pump=smooth(.82,1.10,t)*(1-smooth(1.15,1.47,t))+.8*smooth(1.58,1.82,t)*(1-smooth(1.90,2.22,t));
 const turn=primary?(variant===2?-1:1):variant-1;
 bones[8]?.rotateX(w*(.06-.17*lift+.11*pump+.10*plant));
 bones[7]?.rotateY(w*(turn*.15*lift+.07*wave));
 bones[6]?.rotateX(w*(-.14*lift+.09*pump-.08*plant));
 bones[6]?.rotateY(w*(primary&&variant===2?.055*wave:turn*(.13+.13*smooth(.12,.50,t))+.11*Math.sin((t-.055)*6.3)));
 const style=primary&&p.celebrationStyle;
 // As the group closes, move the clap targets apart *before*
 // lowering the elbows. Interpolating directly from a closed clap to
 // the resting arm rotations takes both wrists through the centreline.
 const wide=!style||style==="wings"||style==="knees";
 const clearance=wide?1:smooth(1.67,2.01,t);
 const settle=p.huddle?w*clamp(Math.max(p.join||0,(p.crowd||0)*clearance),0,1):0;
 const release=1-Math.max(0,1-settle/.42)**2;
 const solo=w*(1-smooth(1.95,2.51,t));
 // A short pressure pulse at minimum separation. Use the same phase as
 // the arm targets, and release before the huddle opens either arm.
 let pressure=0,spread=1;
 if(primary?style==="clap":variant===1){
  spread=primary?.5+.5*Math.cos((t-1)*11.1):1-smooth(.16,.52,t)*(.5-.5*Math.cos(10.8*t));
  pressure=(1-smooth(.001,.042,spread))*(1-smooth(0,.035,release))*
   (primary?smooth(.76,1,t)*(1-smooth(1.95,2.08,t)):1);
 }
 if(style==="jump")victoryJump(slot,bones,t);
 if(style==="sky"||style==="knees")bones[6]?.rotateX(-.30*solo);
 if(style==="badge")bones[6]?.rotateX(.31*solo);
 if(style==="ear")bones[7]?.rotateZ(.15*solo);
 if(style==="wings")bones[8]?.rotateZ(.16*Math.sin(t*3.2)*solo);
 if(style==="punch")bones[7]?.rotateY(.21*Math.sin((t-.7)*9)*solo);
 // At full blend Quaternion.slerp copies its target. Avoid solving the
 // outgoing arms only when the next layer replaces both completely.
 if(settle!==1)for(let i=0;i<=3;i+=3){
  const side=i===0?-1:1;
  const join=p.huddle?0:(primary?(side>0?p.rightHug:p.leftHug):p.join)||0;
  if(join){
   // Give the huddle shoulder space. One arriving arm pats the scorer,
   // the other relaxes instead of sending both forearms across the waist.
   const squeeze=smooth(2.04,2.38,seconds)*join;
   const pat=.018*Math.sin(11*seconds);
   if(primary)arm(bones,i,side,w*join,.38-.045*squeeze,.06+pat,-.10-.035*squeeze,.88);
   else if(side===(p.cheerSlot===2?1:-1))
    arm(bones,i,side,w*join,.14-.035*squeeze,-.03+pat,.46+.025*squeeze,.78);
   else arm(bones,i,side,w*join,.16,-.34,.17,.43);
   if(join>.99)continue;
  }
  const free=w*(1-join);
  if(primary){
   if(style){
    // Drop into a relaxed stance before reaching for the other players.
    const pose=solo*(1-join);
    if(pose!==1)arm(bones,i,side,free,.09,-.48,.14,.45);
    if(pose)victoryArms(bones,i,side,pose,style,t,release,pressure,spread);
    continue;
   }
   // Open from the elbows into a wing run, then lift toward the stands.
   if(variant===0){
    const open=smooth(.08,1.04,t+.075*side);
    const raise=smooth(1.67,2.31,t);
    const bank=Math.sin(3.1*t)*side;
    arm(bones,i,side,free,.12+open*(.51-.14*raise),-.25+open*(.29+.33*raise+.085*bank),
     .31+open*(-.39+.18*raise),.68+.54*open);
    continue;
   }
   const lead=variant===1||side===turn;
   if(variant===2&&lead){
    const salute=smooth(.12,.62,t)*(1-smooth(1.68,2.12,t));
    arm(bones,i,side,free,.12-.177*salute,-.19+.445*salute,.35-.208*salute,.66+.89*salute,salute);
   }else if(lead){
    const rise=lift*(1-.72*pump),spread=variant===1?.19:.12;
    arm(bones,i,side,free,.10+rise*spread,-.19+.71*rise+side*.035*wave,.35-.18*rise+.055*pump,.65+.27*rise);
   }else if(variant!==2)arm(bones,i,side,.52*w,.08+.08*lift,-.31+.08*lift-.05*wave,.24+.10*wave,.75);
  }else if(variant===1){
   // Repeated claps forward of the chest, not crossed forearms.
   const gap=T.MathUtils.lerp(.009+.148*spread*smooth(0,.05,spread)-.00119*pressure,.164,release);
   arm(bones,i,side,free,gap-Math.abs(bones[i]?.position.x??.16),-.01,.44,spread,0,0,2);
  }else if(side===turn||variant===2){
   const rise=lift*(.90+.08*Math.sin(t*8+side));
   arm(bones,i,side,free,.09+.10*rise+.07*wave,-.22+.70*rise,.30-.085*rise,1.05);
  }
 }
 if(primary&&p.knees&&bones.slice(9).every(Boolean))kneeSlide(slot,bones,t,p.knees);
 if(!primary&&p.join)bones[7]?.rotateX(.045*p.join);
 // The shoulder reach and gaze share this final torso orientation.
 // The arm solve below changes only descendants of the chest.
 if(bones[7]&&(p.huddle?.length||p.gaze&&bones[6])){
  bones[7].updateWorldMatrix(true,false);
  worldToChest.copy(bones[7].matrixWorld).invert();
 }
 if(p.huddle){
  // Settle both hands before applying the actual pat. A free wing-run
  // arm must not swing through the teammate on the opposite shoulder.
  // An upright fist or clap remains inside the shoulders. Do not
  // pull it down in mid-air just because a teammate has arrived.
  if(settle)for(let i=0;i<=3;i+=3){
   const side=i===0?-1:1;
   const sway=Math.sin(4*t+variant*.93)*side;
   arm(bones,i,side,settle,.066+.014*sway,-.532+.009*sway,.116+.037*sway,.25);
  }
  slot.celebrationContacts=contactArms(slot,bones,p,t,w,cameraScale,primary);
 }
 poseHands(slot,style,t,w,variant,primary,pressure);
 slot.celebrationGaze=lookAtPartner(slot,bones,p,primary,t,w,cameraScale);
 if(primary&&!style&&variant===1){
  const u=T.MathUtils.clamp((t-1.35)/.42,0,1);
  slot.root.position.y+= .62*u*(1-u);
 }
 return rig.restore;
}
