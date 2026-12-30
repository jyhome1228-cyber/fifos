import {reachGloves} from './throw-in.mjs?v=gloves19';

// The reach in Player 03's clips peaks one third of a second in.
// Drive the whole pose from the event clock, including paused / skipped frames.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u);};
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// A cross is timed to its real interception, independently of the shot
// clips. Let a low ball come to the keeper. Only jump for a high delivery.
function claimPose(save,p,scale){
 const {event:{contact:c,end},seconds:t}=save,punch=c.punch;
 const drop=(c.hold??1.4)-(c.secured?.18:.34);
 if(t<-.55||t>=(punch?.68:drop+.12))return null;
 const height=c.height/scale,high=ease(1.5,1.92,height);
 // Keep take-off and landing on the same physics ticks in every camera.
 // Only the lift needed for the scaled gloves to meet the cross varies.
 const peak=clamp(Math.max(high*.19,c.height-1.835*scale,2.35*(c.hang||0)**2),0,.80);
 const flight=c.hang??Math.sqrt(2*peak/9.81);
 const up=flight?Math.max(0,1-(t/flight)**2):0;
 const impact=c.impact,force=impact?.strength||0;
 const lateral=impact?impact.nx*Math.cos(c.yaw)-impact.ny*Math.sin(c.yaw):0;
 const frontal=impact?impact.nx*Math.sin(c.yaw)+impact.ny*Math.cos(c.yaw):0;
 // The torso gives on contact. Transfer the remaining load to the
 // outside leg only once the trailing boot is close to the turf.
 const recoil=force*ease(0,.12,t)*(1-ease(.15,flight+.18,t));
 const brace=force*ease(flight-.06,flight+.065,t)*(1-ease(flight+.065,flight+.28,t));
 // Compress the plant leg and land with flexed knees. The other knee
 // leads the jump and the trailing boot is first back on the ground.
 const preload=ease(-flight-.17,-flight-.06,t)*(1-ease(-flight-.06,-flight+.015,t));
 const landing=ease(flight-.02,flight+.075,t)*(1-ease(flight+.075,flight+.25+.046*force,t));
 const load=ease(0,.18,flight);
 const bend=load*(.31*preload+(.185+flight*.36+force*.105)*landing)+clamp(1.27-height,0,.34)*ease(-.25,-.04,t)*(1-ease(.04,.42,t));
 const release=punch?0:ease(drop-.11,drop+.05,t);
 const weight=ease(-.55,-.25,t)*(1-(punch?ease(Math.max(.35,flight+.09),.68,t):ease(drop-.02,drop+.12,t)));
 const scan=!punch&&c.hold>.98?.34*Math.sin(2*Math.PI*ease(c.gather?.5:.84,c.hold-.18,t)):0;
 const yaw=c.yaw+turn(c.yaw,p.dir*Math.PI/2)*ease(.35,.9,t)+scan*.36;
 const x=(end.x-.5)*105,z=(end.y-.5)*68;
 const pull=ease(-.37,0,t)*(1-ease(.02,.43,t));
 const reach=scale*(.445-.11*high);
 // Keep the shoulders inside the reach of both arms. Remove the small
 // sampling error only around impact so the landing follows the runner.
 const correction=1-ease(0,.16,Math.abs(t));
 const dx=x-Math.sin(c.yaw)*reach-((c.x-.5)*105*(1-correction)+p.worldX*correction);
 const dz=z-Math.cos(c.yaw)*reach-((c.y-.5)*68*(1-correction)+p.worldZ*correction);
 const shift=pull*Math.min(1,.58/Math.max(.001,Math.hypot(dx,dz)));
 return {claim:true,scan,corner:c.corner,parry:punch,kind:2,gather:true,time:0,weight,roll:0,yaw,seconds:t,
  high,up:up*load,bend,release,offsetX:dx*shift,offsetZ:dz*shift,lift:peak*up,point:{x,y:c.height,z},
  lead:lateral>.25?0:1,sway:(recoil-.31*brace)*lateral,rock:recoil*frontal,
  brace,landingSide:lateral,
  step:load*ease(flight-.11,flight,t)*(1-ease(flight,flight+.11+.05*force,t))};
}

// The renderer restores these joints before the next gait sample, so
// scrubbing, pausing and changing camera cannot accumulate rotations.
function bindClaim(avatar){
 const joint=name=>avatar.getObjectByName(name);
 const arm=s=>['upper_arm','forearm','hand'].map(n=>joint(n+s));
 const leg=s=>['thigh','shin','foot'].map(n=>joint(n+s));
 const arms=[arm('R'),arm('L')],legs=[leg('R'),leg('L')];
 const spine=joint('spine'),head=joint('head');
 const joints=[spine,head,...arms.flat(),...legs.flat()].map(b=>[b,b.quaternion.clone()]);
 return {arms,legs,spine,head,joints,target:avatar.position.clone()};
}

export function claimGloves(slot,pose,ball,radius,carrier){
 const {avatar,root}=slot,{seconds:t,weight:w,up,bend,parry}=pose;
 const {arms,legs,spine,head,joints,target}=slot.claimRig??=bindClaim(avatar);
 for(const [bone,base] of joints)base.copy(bone.quaternion);
 slot.groundPose=joints;
 const scale=avatar.scale.x;
 for(let i=0;i<2;i++){
  const [hip,knee,boot]=legs[i];
  // Keep the raised boot clear for one more fraction of a stride while
  // the trailing leg accepts the weight, then settle onto both feet.
  const lead=i===pose.lead;
  const drive=lead?.62*up+.20*pose.step:-.13*up;
  if(!lead)hip.rotateZ(.105*pose.brace*pose.landingSide);
  const fold=lead?.42*up+.24*pose.step:.54*up;
  hip.rotateX(-bend-drive);
  knee.rotateX(2*bend+fold);
  boot.rotateX(-bend+drive-fold+.32*up);
 }
 // Compensate knee flexion using Player 03's combined thigh/shin length.
 root.position.y+=.768*scale*(Math.cos(.27+bend)-Math.cos(.27));
 const snap=parry?ease(0,.09,t)*(1-ease(.09,.32,t)):0;
 // Wind up for the punch, then pull the elbows in around a catch.
 const wind=parry?ease(-.29,-.14,t)*(1-ease(-.14,0,t)):0;
 const cradle=!parry?ease(.04,.39,t)*(1-ease(.56,.96,t)):0;
 spine.rotateX(-.12*wind+.085*cradle);
 head.rotateX(.07*wind-.04*cradle);
 spine.rotateX(.45*bend+.14*snap+.055*up-.23*pose.rock);
 spine.rotateZ(.24*pose.sway);
 head.rotateZ(-.12*pose.sway);
 head.rotateY(pose.scan||0);
 head.rotateX(-.46*bend-.34*w*pose.high*(1-ease(.01,.32,t)));
 const point=pose.point;
 avatar.worldToLocal(target.set(point.x,point.y,point.z));
 const ready=1-ease(-.36,-.025,t),follow=ease(.015,parry?.29:.47,t);
 // Start with open hands at chest level. Punches continue through the
 // ball, catches draw it into the chest while the keeper comes down.
 const reset=ready+follow;
 target.x*=1-reset;
 target.y+=(1.27-target.y)*reset;
 target.z+=(.327-target.z)*reset;
 if(parry){
  target.y+=.14*snap;
  target.z+=.20*snap-.115-.075*wind;
  target.y+=.065*snap-.12*wind;
  target.x+=.09*pose.sway*snap;
 }else if(cradle){
  target.z-=.057*cradle;target.y+=.05*cradle;
 }else if(pose.release){
  avatar.localToWorld(target);
  avatar.worldToLocal(target.lerp(ball,pose.release));
 }
 const gap=(parry?.078:radius/scale+.035)+.115*ready+.07*pose.release;
 reachGloves(avatar,arms,target,gap,w);
 if(parry||t<0||!carrier)return false;
 // At impact the world-space match point is exact. Once secured the
 // ball follows the chest at any camera scale until the keeper releases.
 ball.lerp(avatar.localToWorld(target),w);
 return true;
}

// Follow a failed dive into the goal scene. The ball remains independent.
export function attemptPose(save,p,scale,elapsed=0){
 const pk=save.event.restart==='penalty';
 const a=save.event.attempt;
 const side=a?.side||(Math.sign(save.event.end.y-.5)||p.dir);
 const lead=pk?.34:a.lead,reach=pk?1:a.reach,past=a?.elapsed||0;
 const t=save.seconds+past+elapsed;
 // Load the outside leg, drive across the face of goal and let
 // the shoulder land before the body starts pushing back up.
 const launch=ease(-lead,pk?.005:.08,t),land=ease(pk?0:.08,.48,t),recover=ease(.54,1.42,t);
 const plant=Math.sin(Math.PI*ease(-lead,-lead*.28,t))*reach;
 const power=launch*(1-recover)*reach;
 // PK frames already include lateral movement. Blend towards a landing
 // point relative to the middle of the goal, not another full stride.
 const travel=pk?1.24+.26*land-side*(p.worldZ??0):.55+.24*land;
 const roll=p.dir*side*power*(pk?1.01-.05*land:.64+.26*land);
 return {attempt:true,kind:side*p.dir>0?2:3,yaw:p.dir*Math.PI/2,roll,
  weight:ease(-lead,0,t)*(1-recover)*reach,
  lift:scale*(.46*Math.abs(Math.sin(roll))+(pk?.31:.14)*power*(1-land)-.045*plant),
  offsetX:pk?p.dir*.22*power:0,offsetZ:side*power*travel,
  time:.333*launch+.179*land+.58*recover,seconds:t};
}

export function savePose(save,p,scale){
 const {event:e,seconds}=save,hit=e.contact||p;
 if(hit.hold&&!hit.parry&&e.type==="save"){
  const start=hit.gather?.58:1.08;
  if(hit.claim||seconds>=start){
   const secured={...hit,secured:true,claim:true,yaw:hit.yaw??p.dir*Math.PI/2};
   return claimPose({seconds,event:{contact:secured,end:e.end}},p,scale);
  }
 }
 if(hit.claim)return claimPose(save,p,scale);
 // Compress the wind-up for breakaways without moving the glove contact.
 // A parry frees the hands earlier than a catch. The keeper can plant
 // and face the second shot before a full catch animation would finish.
 const dx=(e.end.x-hit.x)*105,dz=(e.end.y-hit.y)*68;
 const side=dz*p.dir>0?-1:1;
 // Recover onto the feet sooner after pushing a live ball away.
 // A full extension needs longer on the ground than a short lateral block.
 const distance=Math.hypot(dx,dz);
 const regain=hit.parry?.95+.36*ease(.8,3,distance):1.48;
 let t=seconds;
 if(t<0&&(save.windup||hit.reaction))t*=.76/(save.windup||hit.reaction);
 // On a quick return shot, load the supporting leg before reaching again.
 // Keep both end poses and the instant of glove contact unchanged.
 if(save.repeat&&t<0&&t>-.76)
  t-=.045*Math.sin(Math.PI*ease(-.76,0,t));
 else if(t>0&&hit.parry){
  const duration=hit.gather ? .64 : regain+.10;
  const end=clamp(save.recoverBy??hit.recoverBy??duration,.01,duration);
  t*=duration/end;
 }else if(t>0&&hit.scoop)t*=1.23/.87;
 else if(t>0&&hit.hold&&!hit.gather)t*=1.42/1.08;
 const reach=ease(-.62,0,t),land=ease(.035,.46,t);
 // Tuck the trailing knee before pushing off the lower glove.
 const push=ease(.38,.68,t)*(1-ease(.68,regain,t));
 const recover=ease(.46,regain,t);
 const power=reach*(1-recover),weight=ease(-.76,-.38,t)*(1-ease(regain-.45,regain+.1,t));
 const height=clamp(hit.height??.42,.21,2.7);
 // Local X is lateral. Choose the reaching glove and turn the torso towards
 // the shot, including low blocks in front of the keeper.
 const pitch=p.dir*Math.PI/2;
 // Follow the loose ball only after the gloves have released it.
 const track=-p.dir*(hit.reboundAngle||0)*.27*ease(.04,.32,t)*(1-ease(.36,hit.gather?.64:regain,t));
 if(hit.gather){
  // Stay square for body-line shots. The two-glove catch has no lateral
  // dive or roll, and a parry releases the hands sooner than a catch.
  const held=1-ease(hit.parry?.16:.55,hit.parry?.64:1.12,t);
  const bend=ease(-.72,0,t)*held;
  const low=1-ease(.24,.78,height/scale);
  const yaw=pitch+track+clamp(turn(pitch,Math.atan2(dx,dz)),-.52,.52)*bend;
  return {gather:true,kind:side<0?2:3,roll:0,lift:0,yaw,weight:weight*held,time:.333,
   crouch:bend*clamp(1.25-height/scale,.08,1),offsetX:clamp(dx-p.dir*.34*scale,-.55,.55)*low*bend,
   offsetZ:clamp(dz*(.34+.32*low),-.265,.265)*bend,low,
   point:{x:(e.end.x-.5)*105,y:height,z:(e.end.y-.5)*68},parry:hit.parry,seconds:t};
 }
 const aim=Math.atan2(dx,dz)-Math.atan2(side*1.72,.27);
 const yaw=pitch+track+turn(pitch,aim)*ease(-.68,-.04,t)*(1-recover);
 const fullStretch=e.restart==='penalty'?.32*ease(.32,1.4,Math.abs(dz)):0;
 const angle=clamp(Math.acos(clamp(height/scale/1.42,-1,1))-.53+fullStretch,.05,1.0);
 const roll=-side*power*(angle+(.96-angle)*land+(hit.parry?.085:0)*ease(0,.12,t)*(1-ease(.12,.38,t)));
 // The legs compress slightly before takeoff. Zero at impact,
 // preserving both the glove target and the real ball trajectory.
 // A short second reaction leaves less time for a deep knee bend.
 const preload=save.repeat?1.15+.5*ease(.12,.42,save.windup??.42):1;
 const load=preload*Math.sin(Math.PI*ease(-.76,-.37,t));
 const clearance=.46*Math.abs(Math.sin(roll))-.025*load+.035*push;
 const jump=Math.max(0,height/scale-1.23*Math.cos(angle)+.72*Math.sin(angle));
 const lift=scale*(clearance+jump*reach*(1-land)+.16*Math.sin(Math.PI*reach)-.055*ease(.23,.45,t)*(1-ease(.45,.68,t)));
 const time=t<=0?.333*ease(-.76,0,t):.333+.179*land+.58*ease(.41,regain+.1,t);
 // Let the shoulder travel through the contact, then brake on the turf.
 const slide=clamp(distance*.11,.04,.28)*ease(0,.29,t)*(1-ease(.32,regain,t));
 // Move the body by the remainder beyond the outstretched arm. Keep the
 // glove aligned on the exact frame of impact even between coarse samples.
 const x=(e.end.x-.5)*105,z=(e.end.y-.5)*68;
 const extension=side*scale*(1.18*Math.cos(angle)+1.23*Math.sin(angle));
 const forward=.27*scale;
 const offsetX=x-p.worldX-extension*Math.cos(aim)-forward*Math.sin(aim);
 const offsetZ=z-p.worldZ+extension*Math.sin(aim)-forward*Math.cos(aim);
 const close=1-ease(.05,.36,t);
 const tx=offsetX*close+(dx-extension*Math.cos(aim)-forward*Math.sin(aim))*(1-close);
 const tz=offsetZ*close+(dz+extension*Math.sin(aim)-forward*Math.cos(aim))*(1-close);
 const travel=power*Math.min(1,3.8/Math.max(.001,Math.hypot(tx,tz)));
 return {kind:side<0?2:3,roll,lift,yaw,weight,time,offsetX:tx*travel,offsetZ:tz*travel+Math.sign(dz)*slide,
         push,side,
         point:{x,y:height,z},parry:hit.parry,seconds:t};
}

export function gloveInfluence(pose,carrying){
 const t=pose.seconds;
 if(t<0)return ease(-.18,0,t);
 if(pose.parry||!carrying)return 1-ease(0,.15,t);
 return 1-ease(.68,1.23,t);
}
