// Player 03: the limb chains extend along +Y. Pitch angles below are
// measured against the pitch, not the rotating hips or the sampled stride.
import {THREE as T} from './3d-test/vendor/three-runtime.mjs';
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const x=new T.Vector3(1,0,0),z=new T.Vector3(0,0,1),rotation=new T.Quaternion(),turn=new T.Quaternion();
const rigs=new WeakMap();
const turnAxis=new T.Vector3(),gripPoint=new T.Vector3();
function bind(slot){
 const joint=name=>slot.avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
 const pelvis=joint('pelvis'),spine=joint('spine'),chest=joint('chest'),head=joint('head');
 const limb=side=>['thigh','shin','foot','upper_arm','forearm','hand'].map(name=>joint(name+'.'+side));
 const right=limb('R'),left=limb('L');
 const joints=[pelvis,spine,chest,head,...right,...left];
 const saved=joints.map(b=>b.quaternion.clone());
 // Local support points on the boot, knee, elbow and palm. A wrist or
 // ankle alone is not the lowest point when a player is on the turf.
 const support=[[pelvis,0,.112],[spine,0,.13],[chest,.11,.127],[head,.105,.115]];
 for(const [,knee,foot,,elbow,hand] of [right,left]){
  // Three studs and the toe, sampled from the Player 03 boot in its
  // own local space. The toe points down when the back knee folds.
  support.push([knee,0,.033],[foot,-.022,.013,.025],[foot,.068,.005,.139],
   [foot,.10,.007,.131],[foot,.225,.008,.012],[foot,.233,.008,-.015],
   [elbow,0,.056],[hand,0,.035],[hand,.103,.015,-.023]);
 }
 const rig={pelvis,spine,chest,head,right,left,joints,saved,support,y:0,active:false};
 rigs.set(slot,rig);
 return rig;
}
export function resetContact(slot){
 const rig=rigs.get(slot);
 if(!rig?.active)return;
 for(let i=0;i<rig.joints.length;i++)rig.joints[i].quaternion.copy(rig.saved[i]);
 slot.root.position.set(rig.x,rig.y,rig.z);
 rig.active=false;
}
// Time, hip pitch, neck pitch, then for each side:
// hip flexion, knee bend, boot angle, arm reach, elbow bend and spread.
// The front foot takes the load before the rear knee leaves the grass.
const tuck=[.754,1.10,-.44, -.51,1.49,2.83, -.38,1.06,.37, .06,2.18,2.86, -.32,.98,-.48];
const kneel=[.875,.88,-.38, -.23,1.75,2.76, -.38,.75,.24, 1.40,2.42,2.18, -.12,.81,-.33];
const plant=[1.065,.56,-.27, .35,1.41,2.13, -.43,.95,.20, 1.03,1.47,2.18, .02,.78,-.26];
const stand=[1.27,.14,-.06, .12,.43,1.76, -.09,.47,.20, .34,.50,1.61, .02,.44,-.20];
// A forward trip: break the fall with both hands, tuck a knee under
// the hips, then plant the other foot to stand.
const trip=[
 [.12,.39,-.16, -.36,.78,2.2, .46,.36,.40, .54,.72,2.15, .52,.42,-.39],
 [.276,1.03,-.39, -.75,.71,2.67, .37,.29,.35, .30,1.55,2.40, .35,.38,-.32],
 [.48,1.33,-.49, -1.31,.52,2.83, -.41,1.52,.52, -1.22,.53,2.83, -.53,1.54,-.53],
 [.63,1.28,-.50, -.90,1.08,2.86, -.38,1.31,.45, -.89,1.00,2.86, -.47,1.28,-.51],
 tuck,kneel,plant,stand
];
// The trailing shin catches a glove. The free foot tries to clear the
// obstacle before the runner reaches for the ground with both palms.
const penaltyTrip=[
 [.045,.18,-.09, -.26,1.12,2.2, .10,.71,.65, .63,.85,2.0,-.33,.68,-.59],
 [.18,.56,-.19, -.73,1.28,2.56, .59,.50,.70, .85,1.44,2.32,.45,.53,-.55],
 [.33,1.13,-.40, -1.21,.71,2.94, .38,.46,.46, -.16,1.71,2.67,.44,.37,-.37],
 trip[2],trip[3],tuck,kneel,plant,stand
];
// On a lost header the outside knee buckles on touchdown. Absorb the
// second impact on a hip and forearm before rolling onto the front knee.
const airDrop=[
 [.03,.09,-.16, .54,1.13,1.76, .10,.73,.85,.23,.74,1.88,.54,.82,-.77],
 [.18,-.18,.02, .94,1.46,1.51,-.43,.38,.67,1.21,1.89,1.81,.62,.85,-.54],
 [.37,-.49,.24, 1.16,.63,1.17,-.57,.31,.38,1.99,2.05,1.74,.29,.91,-.40],
 [.55,-.32,.18, 1.32,.62,1.6,-.46,.35,.46,1.87,2.38,1.88,.52,.88,-.28],
 [.73,.36,-.15, .72,.83,1.97,-.48,.7,.35,1.63,2.35,2.1,.21,.86,-.32],
 kneel,plant,stand
];
const dive=[
 [.12,.75,-.31, -.52,.39,2.29, .80,.46,.34, .48,1.19,1.92, .87,.36,-.28],
 [.37,1.34,-.46, -1.28,.49,2.91, .89,.25,.33, -1.18,.65,2.96, .88,.20,-.28],
 [.59,1.29,-.5, -.96,1.04,2.94, .17,.99,.30, -.93,1.01,2.94, .12,1.04,-.26],
 tuck,kneel,plant,stand
];
// An advancing keeper cups the ball, lands on the forearms and draws
// one knee under the hip without ever using the ball as a support point.
const smother=[
 [.04,.39,-.19, .26,.74,1.87,.32,.45,.27,.54,1.18,2.2,.37,.46,-.28],
 [.22,1.02,-.19, -.50,1.38,2.66,.54,.36,.25,.45,1.86,2.71,.56,.32,-.26],
 [.36,1.32,-.40, -1.17,.57,2.86,.47,.69,.35,-.85,1.09,2.86,.45,.68,-.34],
 [.61,1.36,-.37, -1.28,.36,2.92,.31,.85,.34,-1.02,.79,2.95,.32,.84,-.34],
 [.75,1.19,-.38, -.83,1.06,2.86,.17,1.03,.30,-.53,1.76,2.85,.19,.98,-.32],
 kneel,plant,stand
];
// The tackler leads with one leg. His trailing arm braces behind the
// body as the opposite foot folds underneath for the push off.
// Land across the outside thigh and brace on the near forearm.
// Keep the long leg in the ball lane while the hips roll onto one side.
const slide=[
 [.035,.17,-.08, .63,.79,1.67,-.46,.63,.46,.58,1.24,1.99,.45,.58,-.49],
 [.14,-.35,.12, .96,.28,.88, -.79,.23,.36, 1.20,1.91,1.96, .30,.49,-.49],
 [.35,-.82,.35, 1.49,.12,.92, -.70,.26,.35, 2.38,2.54,2.12, .51,.47,-.57],
 [.59,-.71,.31, 1.48,.08,.98, -.65,.26,.36, 2.39,2.57,2.17, .44,.41,-.48],
 [.72,-.08,.02, 1.66,.91,1.61,-.52,.41,.52,1.97,2.37,2.12,.38,.76,-.52],
 [.856,.59,-.27, 1.62,1.83,2.16, -.35,.64,.49, 1.61,2.20,2.15, .41,.56,-.39],
 [1.04,.58,-.31, .89,1.82,1.94, -.28,.53,.27, 1.18,1.76,2.15, .14,.50,-.29],
 stand
];
// Twist to take the impact on the ribs. Arms stay close until the ball
// is clear. The near knee and elbow take the weight of the landing.
const block=[
 [.01,.13,-.06,.42,.77,1.8,-.12,1.18,.11,.32,.58,1.70,-.14,1.15,-.14],
 [.21,.35,-.19,.55,.54,1.9,-.17,1.4,.08,.28,1.24,2.18,-.13,1.34,-.08],
 [.42,.47,-.27,.82,.9,1.73,-.14,.74,.28,.64,1.58,2.1,-.12,1.08,-.18],
 [.68,.66,-.34,.63,1.31,2.02,-.13,.84,.32,1.02,1.98,2.42,-.04,.84,-.21],
 kneel,plant,stand
];
// Forehead leads a shallow dive, then the palms, chest and knees land.
const fly=[
 [.01,.24,-.16,.51,.95,1.7,-.11,.88,.47,.28,.69,1.75,-.08,.91,-.48],
 [.15,.62,-.39,.04,.40,2.03,.41,.85,.71,-.17,.72,2.37,.36,.86,-.77],
 [.32,1.22,-.71,-1.15,.35,2.68,.30,.91,.72,-1.34,.54,2.84,.27,.93,-.76],
 [.52,1.45,-.69,-1.44,.43,2.75,-.16,.89,.4,-1.58,.52,2.85,-.13,.94,-.41],
 [.66,1.29,-.5,-1.06,1,2.94,-.03,1,.34,-.91,1.14,2.86,-.02,1.02,-.34],
 tuck,kneel,plant,stand
];
// Load the supporting knee, reach the ball and recoil into a running step.
const reach=[
 [.015,.19,-.08,.69,.81,1.64,-.34,.71,.33,.29,.68,1.94,.32,.53,-.41],
 [.105,.31,-.15,1.14,.20,1.36,-.55,.5,.52,.48,.98,2.11,.41,.47,-.57],
 [.218,.26,-.13,.92,.56,1.54,-.32,.52,.45,.39,.79,1.99,.27,.55,-.43],
 [.39,.14,-.06,.46,.91,1.98,.26,.65,.31,.13,.41,1.72,-.22,.53,-.36]
];
function bend(joint,pitch,weight,spread=0){
 rotation.setFromAxisAngle(x,pitch);
 if(spread)rotation.premultiply(turn.setFromAxisAngle(z,spread));
 joint.quaternion.slerp(rotation,weight);
}
function poseSide(chain,k,a,b,t,pitch,w,spread,side){
 const [upper,knee,boot,arm,elbow,hand]=chain;
 const thigh=a[k]+(b[k]-a[k])*t,shin=a[k+1]+(b[k+1]-a[k+1])*t;
 const shoe=a[k+2]+(b[k+2]-a[k+2])*t;
 const swing=a[k+3]+(b[k+3]-a[k+3])*t;
 const flex=a[k+4]+(b[k+4]-a[k+4])*t;
 const out=a[k+5]+(b[k+5]-a[k+5])*t;
 bend(upper,Math.PI-thigh-pitch,w,spread);
 bend(knee,shin,w);
 bend(boot,shoe-(Math.PI-thigh+shin),w);
 bend(arm,Math.PI-swing-pitch,w,out*side);
 bend(elbow,-flex,w);
 bend(hand,-.12,w);
}
// An upright player checks the running step, recoils and balances with
// both arms after a glancing foul. No fall, teleport or root movement.
export function uprightFoulReaction(slot,challenge){
 const age=challenge.age,load=challenge.victimCheck||0;
 const w=load*smooth(0,.12,age)*(1-smooth(.18,.46,age));
 resetContact(slot);
 if(w<=0)return;
 const rig=rigs.get(slot)||bind(slot);
 rig.x=slot.root.position.x;rig.y=slot.root.position.y;rig.z=slot.root.position.z;
 for(let i=0;i<rig.joints.length;i++)rig.saved[i].copy(rig.joints[i].quaternion);
 rig.active=true;
 const side=challenge.crossHit||0;
 rig.spine.rotateX(-.27*w);rig.spine.rotateZ(-side*.22*w);
 rig.chest.rotateY(side*.31*w);rig.head.rotateY(-side*.33*w);
 rig.left[3].rotateZ(-.36*w);rig.right[3].rotateZ(.36*w);
 rig.left[4].rotateX(.30*w);rig.right[4].rotateX(.30*w);
}
export function contactPose(slot,challenge,sliding,falling,scale,pullTarget){
 const keeper=!falling&&challenge.kind==='keeper';
 const striking=!falling&&challenge.violentConduct;
 const pulling=!falling&&challenge.pull;
 const clean=challenge.kind==="tackle"&&!challenge.foul;
 const flying=!!challenge.flying,blocking=!!challenge.bodyBlock;
 const air=falling&&challenge.kind==='landing',penalty=falling&&challenge.penalty;
 const keys=challenge.smother?smother:flying?fly:blocking?block:air?airDrop:penalty?penaltyTrip:falling?trip:keeper?dive:sliding?slide:reach;
 const force=T.MathUtils.clamp((falling?challenge.victimFall:challenge.offenderFall)??1,0,1);
 const age=challenge.age-(falling&&challenge.violentConduct?.2:0);
 // A standing poke peaks on contact, a miss takes longer to pull back.
 const missed=challenge.kind==="missed-tackle"||challenge.kind==="checked-reach";
 const speed=T.MathUtils.clamp((challenge.closing||0)/7,0,1);
 const intercept=clean&&challenge.intercept;
 // Ease into a moving cut before the ball crosses the leg, then spend a
 // little longer over the planted palm before returning to stride.
 const cutTime=intercept&&sliding?.30+age*1.46-.042*Math.sin(Math.PI*smooth(.13,.62,age)):0;
 // A running miss carries the defender beyond the ball before the
 // planted palm and folded knee return him to the run.
 // The leading boot is extended at ball contact. Get back over the
 // planted knee sooner when the tackler wins the ball.
 // Blend through the palm plant rather than pausing at each key.
 // A hard contact takes longer to absorb. Slow the roll on the turf
 // and keep a separate beat for pushing up off the near forearm.
 const blockDrive=blocking?smooth(15,28,challenge.closing||0)*smooth(.40,.96,challenge.height||0):0;
 const blockTime=blocking?.25+age*1.24-.21*blockDrive*smooth(.12,.62,age):0;
 const t=challenge.smother?.22+age*(age<0?.22/challenge.windup:.78):
  keeper&&challenge.penalty?age+.085*(1-smooth(.40,.94,age)):flying?.32+age:blocking?blockTime:
  intercept&&sliding?cutTime:clean&&sliding?(age<0?.29+age*1.4:.29+age*1.69-.055*Math.sin(Math.PI*smooth(.12,.56,age))):missed&&sliding?(age<.15?.16+age*1.27:.3505+(age-.15)*1.32-.062*Math.sin(Math.PI*smooth(.22,.82,age))):clean?.105+age*(age<0?(intercept?.75:1.02):1.01+.21*speed):
  missed?.075+age*(age<0?.91:1-.21*speed+.12*smooth(.18,.46,age)):
  age+(keys===reach?0:(1-force)*.1*smooth(.45,.91,age));
 // A short poke keeps the support knee loaded. Keep more follow-through
 // when a fast runner misses, without moving the planted boot at impact.
 const reachLoad=keys!==reach?1:challenge.standing?.54:challenge.kind==="checked-reach"?.45:
  clean?.52+.29*smooth(.62,1.68,challenge.reach??1.4):missed?.56+.18*speed:1;
 const w=striking?smooth(0,.145,age)*(1-smooth(.30,.62,age)):
  pulling?smooth(0,.11,age)*(1-smooth(.265,.51,age)):
  reachLoad*smooth(falling?.015:0,keys===reach?.105:.18,t)*
  (1-(keys===reach?smooth(.22,.48,t):smooth(1.025,1.24,t)));
 resetContact(slot);
 if(!w)return;
 const rig=rigs.get(slot)||bind(slot);
 rig.x=slot.root.position.x;rig.y=slot.root.position.y;rig.z=slot.root.position.z;
 for(let i=0;i<rig.joints.length;i++)rig.saved[i].copy(rig.joints[i].quaternion);
 rig.active=true;
 if(striking){
  // Load one shoulder, extend an open hand into the upper chest at
  // 200 ms, then recoil. The legs keep their original planted gait.
  const arm=challenge.leadLeft?rig.left:rig.right,side=challenge.leadLeft?1:-1;
  const drive=smooth(.075,.20,age)*(1-smooth(.21,.38,age));
  const yaw=pullTarget?Math.atan2(pullTarget.worldX-rig.x,pullTarget.worldZ-rig.z):challenge.yaw;
  const delta=yaw-slot.root.rotation.y;
  const turn=T.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.72,.72);
  rig.spine.rotateX(w*(.22*drive-.075));
  rig.chest.rotateY(w*(turn*.5+side*(.27-.53*drive)));
  rig.head.rotateY(w*(turn*.3-side*(.18-.4*drive)));
  bend(arm[3],2.59-.86*drive,w,side*(.24-.32*drive));
  arm[3].rotateY(w*(turn*.45-side*.12));
  bend(arm[4],-1.45+1.30*drive,w);
  bend(arm[5],-.16,w);
  return;
 }
 if(pulling){
  // Reach with one hand. Keep the original cadence of both legs
  // and counterbalance with the free arm.
  const arm=challenge.leadLeft?rig.left:rig.right,side=challenge.leadLeft?1:-1;
  const angle=pullTarget?Math.atan2(pullTarget.worldX-rig.x,pullTarget.worldZ-rig.z):challenge.yaw;
  const delta=(angle??slot.root.rotation.y)-slot.root.rotation.y;
  const turn=T.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.85,.85);
  const tug=smooth(.132,.307,age);
  const distance=pullTarget?Math.hypot(pullTarget.worldX-rig.x,pullTarget.worldZ-rig.z):0;
  const lean=smooth(.76,1.14,distance)*(1-tug);
  rig.spine.rotateX(w*(.14+.37*lean-.21*tug));
  rig.head.rotateX(-w*.23*lean);
  rig.chest.rotateY(w*(turn*.55-side*(.23-.30*tug)));
  rig.head.rotateY(w*(turn*.23+side*.12));
  bend(arm[3],1.75-.415*lean+.56*tug,w,-side*.08);
  arm[3].rotateY(w*(turn*.44-side*.13));
  bend(arm[4],-.30-.78*tug,w);
  bend(arm[5],-.12-.34*tug,w);
  if(distance>.72&&distance<1.46&&age<.35){
   // Close the last part of the stride at the shirt surface, then
   // let go. Do not stretch the skeleton or move the victim or ball.
   arm[5].updateWorldMatrix(true,false);
   gripPoint.set(0,.11,-.015).applyMatrix4(arm[5].matrixWorld);
   const dx=pullTarget.worldX-gripPoint.x,dz=pullTarget.worldZ-gripPoint.z;
   const gap=Math.hypot(dx,dz);
   const step=T.MathUtils.clamp(gap-.09,0,.31)*smooth(0,.11,age)*(1-smooth(.17,.35,age));
   if(gap>.09){
    slot.root.position.x+=dx*step/gap;
    slot.root.position.z+=dz*step/gap;
   }
  }
  return;
 }
 let i=0;
 while(i<keys.length-1&&keys[i][0]<t)i++;
 const a=keys[Math.max(0,i-1)],b=keys[i];
 const linear=i?T.MathUtils.clamp((t-a[0])/(b[0]-a[0]),0,1):0;
 const u=sliding&&!falling&&(clean||missed)?linear*(.68+.32*linear*(3-2*linear)):linear*linear*(3-2*linear);
 const pitch=a[1]+(b[1]-a[1])*u;
 const lateral=falling?(challenge.crossHit||0):0;
 const mirror=falling?lateral<0:keeper?(challenge.crossHit||0)<0:challenge.leadLeft;
 const side=mirror?-1:1;
 // Roll away from the challenge. The near palm meets the pitch first,
 // then the opposite knee comes underneath the hips.
 const roll=lateral*(.12+.17*force)*smooth(.06,.34,t)*(1-smooth(.44,.82,t));
 const bank=sliding&&!keeper&&!falling?smooth(.025,.28,t)*(1-smooth(.55,.90,t)):0;

 const flank=blocking?smooth(0,.38,t)*(1-smooth(.49+.12*blockDrive,.88+.05*blockDrive,t)):0;
 const buckle=air?smooth(.04,.33,t)*(1-smooth(.51,.84,t)):0;
 const spill=keeper&&challenge.penalty?smooth(.08,.33,t)*(1-smooth(.43,.77,t)):0;
 const brace=roll+side*(.80*buckle+.35*spill+1.06*bank+(1.15+.38*blockDrive)*flank+(keys===reach?.105:0)*smooth(0,.2,t)*(1-smooth(.21,.41,t)));
 bend(rig.pelvis,pitch,w,brace);
 bend(rig.spine,0,w,-brace*(blocking?.17:bank?.26:.5));
 bend(rig.chest,0,w,-roll*.25);
 bend(rig.head,a[2]+(b[2]-a[2])*u,w);
 poseSide(mirror?rig.left:rig.right,3,a,b,u,pitch,w,-.08*side,side);
 poseSide(mirror?rig.right:rig.left,9,a,b,u,pitch,w,.13*side,side);
 if(flying){
  // Keep sight of the dipping ball. The neck recoils after contact
  // and the shoulders come forward to meet the ground before the hips.
  const tuck=smooth(.01,.105,age)*(1-smooth(.12,.32,age))*w;
  const hands=smooth(.08,.24,age)*(1-smooth(.29,.49,age))*w;
  rig.head.rotateX(.14*tuck);
  rig.chest.rotateX(.07*tuck);
  rig.left[3].rotateX(-.14*hands);rig.right[3].rotateX(-.14*hands);
  rig.left[4].rotateX(.12*hands);rig.right[4].rotateX(.12*hands);
 }
 if(challenge.smother){
  // The forearms take the impact. Keep the chin clear as the hips
  // come down, then slide a knee beneath the chest before rising.
  const absorb=w*smooth(.20,.36,t)*(1-smooth(.41,.69,t));
  const tuck=w*smooth(.55,.73,t)*(1-smooth(.76,.93,t));
  rig.head.rotateX(-.12*absorb);
  rig.spine.rotateX(.075*absorb-.11*tuck);
  rig.left[0].rotateX(-.15*tuck);
  rig.left[1].rotateX(.23*tuck);
 }
 if(air||penalty||spill){
  const twist=side*w*(.39*buckle+.22*spill+.30*roll*side);
  rig.chest.rotateY(twist);rig.head.rotateY(-.61*twist);
  // A trapped boot folds behind the runner. The opposite palm brakes
  // the fall, with a later contact for a hip-first aerial landing.
  const arm=mirror?rig.right:rig.left;
  const stop=w*smooth(air?.18:.11,air?.41:.30,t)*(1-smooth(.46,.70,t));
  arm[3].rotateZ(-side*.16*stop);
  arm[4].rotateX(-.24*stop);
  if(air||penalty){
   // Elbow gives after the first palm touches, then the trailing
   // hand takes weight. Reverse the arms with the direction of fall.
   const give=w*smooth(air?.36:.27,air?.52:.43,t)*(1-smooth(.54,.71,t));
   const trail=mirror?rig.left:rig.right;
   arm[4].rotateX(.21*give);
   trail[3].rotateZ(side*.105*give);
   rig.head.rotateX(-.09*give);
  }
  if(air){
   rig.head.rotateZ(-side*.29*buckle*w);
   rig.spine.rotateY(-side*.16*stop);
  }
  if(penalty){
   const snag=w*smooth(.01,.14,t)*(1-smooth(.18,.39,t));
   const leg=mirror?rig.left:rig.right;
   leg[1].rotateX(.37*snag);leg[2].rotateX(-.19*snag);
   rig.chest.rotateX(.14*snag);
  }
 }
 if(bank||flank){
  // Hips meet the turf ahead of the upper body. The tucked shoulder
  // rolls through the block, then unwinds before the recovery step.
  const settle=smooth(.27,.47,t)*(1-smooth(.48,.72,t));
  rig.chest.rotateY(side*(.35*bank+.58*flank+.09*settle)*w);
  rig.spine.rotateZ(-side*.075*settle*w);
  rig.head.rotateY(-side*.13*settle*w);
  rig.head.rotateZ(-side*(.32*bank+.23*flank)*w);
  const braceArm=mirror?rig.left:rig.right;
  braceArm[3].rotateZ(side*-.06*bank*w);
  if(blockDrive){
   const land=w*blockDrive*smooth(.31,.55,t)*(1-smooth(.64,.97,t));
   // Keep the hands against the ribs until the shot passes.
   braceArm[3].rotateZ(-side*.38*land);
   braceArm[4].rotateX(.40*land);
   rig.head.rotateZ(-side*.21*land);
   rig.spine.rotateX(.19*land);
   const deflect=w*blockDrive*smooth(.005,.14,age)*(1-smooth(.19,.42,age));
   const load=w*blockDrive*smooth(.34,.59,t)*(1-smooth(.61,.81,t));
   const push=w*blockDrive*smooth(.64,.86,t)*(1-smooth(.91,1.13,t));
   rig.chest.rotateY(side*(.24*deflect-.13*push));
   rig.head.rotateX(.12*deflect-.16*push);
   braceArm[4].rotateX(-.29*load+.19*push);
   braceArm[3].rotateZ(side*.17*push);
   braceArm[1].rotateX(.20*load-.12*push);
   rig.spine.rotateY(-side*.15*load);
  }
 }
 const plant=keys===reach?smooth(.015,.075,t)*(1-smooth(.17,.36,t)):0;
 if(keys===reach){
  const lead=mirror?rig.left:rig.right;
  const support=mirror?rig.right:rig.left;
  // Hold one bent leg under the hips even when the sampled running
  // stride has that boot out in front. Only the other boot pokes out.
  const stretch=challenge.kind==="checked-reach"?.15:smooth(.84,1.52,challenge.reach??.9);
  const seat=.16+.18*stretch,flex=.60+.36*stretch;
  bend(support[0],Math.PI-seat-pitch,plant,-side*.09);
  bend(support[1],flex,plant);
  bend(support[2],1.79-(Math.PI-seat+flex),plant);
  // A short jab stays bent. Meet a longer pass with the open instep,
  // extending just the leading leg and counterbalancing with the far arm.
  const poke=plant*(1-smooth(.105,.22,t))*(.72+.14*stretch);
  const close=intercept?1-smooth(.18,.70,challenge.reach??1):0;
  const hip=.64+.18*stretch-.38*close,knee=.40-.23*stretch+.04*close;
  bend(lead[0],Math.PI-hip-pitch,poke,-side*(.08+.08*stretch));
  bend(lead[1],knee,poke);
  bend(lead[2],1.86+.26*stretch-(Math.PI-hip+knee),poke);
  lead[2].rotateY(side*(intercept?.58:.32)*w*(1-smooth(.12,.32,t)));
  support[3].rotateX(-.23*poke);
  support[3].rotateZ(-side*.16*poke);
  rig.spine.rotateX(.068*stretch*poke);
  rig.chest.rotateY(-side*.15*w);
  if(missed){
   // As the runner gets past, fold the missed leg and look around the
   // shoulder before stepping out again. The other boot still bears load.
   const gather=smooth(.121,.235,t)*(1-smooth(.25,.406,t))*(challenge.evade?1:.56);
   lead[0].rotateX(-.18*gather);
   lead[1].rotateX(.49*gather);
   lead[2].rotateX(-.24*gather);
   rig.chest.rotateY(side*.17*gather);
   rig.head.rotateY(side*.26*gather);
  }
 }
 if(!falling&&!keeper&&!blocking&&!flying){
  // Swing only the leading boot across the lane. Use pitch-up in hip
  // space so a reclining tackler doesn't drive the studs into the turf.
  const swing=sliding&&challenge.foul?t-.32:age;
  const arc=Math.abs(challenge.sweep||0)*w*(1-smooth(.12,sliding?.42:.31,swing));
  const fold=sliding?w*smooth(.04,.26,t)*(1-smooth(.60,.92,t)):0;
  if(arc||fold){
   const front=mirror?rig.left:rig.right,rear=mirror?rig.right:rig.left;
   const axis=turnAxis.set(0,1,0).applyQuaternion(rotation.copy(rig.pelvis.quaternion).invert());
   const angle=side*arc*(-.56+.81*smooth(-.035,.19,swing));
   front[0].quaternion.premultiply(turn.setFromAxisAngle(axis,angle));
   rear[0].quaternion.premultiply(turn.setFromAxisAngle(axis,side*.49*fold));
   rig.chest.rotateY(-angle*.53);
   rear[3].rotateZ(-angle*.40);
  }
 }
 if(falling){
  const braceArm=mirror?rig.left:rig.right;
  // Curl around the struck leg after a severe foul. Keep one hand
  // free to bear weight and release the knee before standing up.
  if(challenge.dangerous||challenge.card==="red"&&challenge.slide){
   const pain=w*smooth(.32,.58,t)*(1-smooth(.82,1.09,t));
   const leg=mirror?rig.right:rig.left;
   leg[0].rotateX(-.51*pain);leg[1].rotateX(.66*pain);
   leg[3].rotateX(-.38*pain);leg[4].rotateX(.63*pain);
   rig.chest.rotateX(.31*pain);rig.head.rotateX(.22*pain);
   rig.spine.rotateZ(.18*side*pain);
  }
  const braceLoad=Math.abs(roll)*w;
  braceArm[3].rotateX(-.62*braceLoad);
  braceArm[4].rotateX(.45*braceLoad);
 }else if(sliding&&(clean||missed)){
  const braceArm=mirror?rig.right:rig.left;
  const load=smooth(.42,.68,t)*(1-smooth(.68,.93,t))*w;
  const rise=smooth(.64,.91,t)*(1-smooth(.91,1.22,t))*w;
  // Load the palm before extending the trailing knee. A beaten
  // defender looks back towards play as the shoulders unwind.
  braceArm[4].rotateX(-.26*load+.16*rise);
  braceArm[3].rotateZ(side*.16*load);
  // Bring the trailing foot underneath the hips before the first stride.
  const step=smooth(.79,.98,t)*(1-smooth(.98,1.23,t))*w;
  braceArm[0].rotateX(-.16*step);
  braceArm[1].rotateX(.21*step);
  rig.spine.rotateX(.12*load-.055*rise+.065*step);
  rig.chest.rotateZ(-side*.09*step);
  rig.chest.rotateY(side*(.15*load-.12*rise));
  rig.head.rotateY(side*(missed?.25:.11)*rise);
  rig.head.rotateX(-.11*rise);
  if(intercept){
   const front=mirror?rig.left:rig.right;
   const cut=smooth(.05,.25,t)*(1-smooth(.32,.57,t));
   front[2].rotateY(side*.32*cut);
   // Absorb the stop on a flexed elbow, bring the other knee forward,
   // and look into the next run as the shoulders rise over the hips.
   braceArm[4].rotateX(-.23*load);
   braceArm[3].rotateX(.11*load);
   front[1].rotateX(.17*rise);
   rig.chest.rotateX(.10*rise);
   rig.head.rotateY(-side*.21*step);
  }
 }
 slot.root.updateMatrixWorld(true);
 let floor=Infinity;
 for(const [joint,along,radius,offset=0] of rig.support){
  const m=joint.matrixWorld.elements;
  floor=Math.min(floor,m[13]+m[5]*along+m[9]*offset-radius*scale);
 }
 if(sliding&&!falling){
  // The instep turns on its outside edge during a sweeping interception.
  const m=(mirror?rig.left:rig.right)[2].matrixWorld.elements;
  floor=Math.min(floor,m[13]-.056*Math.abs(m[1]));
 }
 const ground=(.008*scale-floor)*(floor<0?1:Math.max(plant,w));
 if(flying){
  const head=rig.head.matrixWorld.elements;
  const launch=smooth(-.22,-.035,age)*(1-smooth(.028,.31,age));
  const rise=challenge.height-.13*scale-head[13]-4.9*age*age;
  slot.root.position.y+=ground+launch*Math.max(0,rise-ground);
  const correction=smooth(-.32,-.055,age)*(1-smooth(.01,.42,age));
  const dx=(challenge.x-.5)*105-head[12]-.16*scale*Math.sin(challenge.yaw);
  const dz=(challenge.y-.5)*68-head[14]-.16*scale*Math.cos(challenge.yaw);
  const pull=correction*Math.min(1,1.12/Math.max(.001,Math.hypot(dx,dz)));
  slot.root.position.x+=pull*dx;slot.root.position.z+=pull*dz;
 }else slot.root.position.y+=ground;
}
