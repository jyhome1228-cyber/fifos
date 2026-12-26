// The reach in Player 03's clips peaks one third of a second in.
// Drive the whole pose from the event clock, including paused / skipped frames.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u);};
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// Follow a failed dive into the goal scene. The ball remains independent.
export function attemptPose(save,p,scale,elapsed=0){
 const {side,lead,reach,elapsed:past}=save.event.attempt;
 const t=save.seconds+past+elapsed;
 // Load the outside leg, drive across the face of goal and let
 // the shoulder land before the body starts pushing back up.
 const launch=ease(-lead,.08,t),land=ease(.08,.48,t),recover=ease(.54,1.42,t);
 const plant=Math.sin(Math.PI*ease(-lead,-lead*.28,t))*reach;
 const power=launch*(1-recover)*reach;
 const roll=p.dir*side*power*(.64+.26*land);
 return {attempt:true,kind:side*p.dir>0?2:3,yaw:p.dir*Math.PI/2,roll,
  weight:ease(-lead,0,t)*(1-recover)*reach,
  lift:scale*(.46*Math.abs(Math.sin(roll))+.14*power*(1-land)-.045*plant),
  offsetX:0,offsetZ:side*power*(.55+.24*land),
  time:.333*launch+.179*land+.58*recover,seconds:t};
}

export function savePose(save,p,scale){
 const {event:e,seconds}=save,hit=e.contact||p;
 // Compress the wind-up for breakaways without moving the glove contact.
 // A parry frees the hands earlier than a catch. The keeper can plant
 // and face the second shot before a full catch animation would finish.
 const dx=(e.end.x-hit.x)*105,dz=(e.end.y-hit.y)*68;
 const side=dz*p.dir>0?-1:1;
 // Recover onto the feet sooner after pushing a live ball away.
 // A full extension needs longer on the ground than a short lateral block.
 const regain=hit.parry?1.04+.30*ease(.8,3,Math.hypot(dx,dz)):1.48;
 let t=seconds;
 if(t<0&&hit.reaction)t*=.76/hit.reaction;
 else if(t>0&&hit.parry){
  const duration=hit.gather ? .64 : regain+.10;
  const end=clamp(save.recoverBy??duration,.01,duration);
  t*=duration/end;
 }else if(t>0&&hit.scoop)t*=1.23/.87;
 const reach=ease(-.62,0,t),land=ease(.07,.51,t),recover=ease(.51,regain,t);
 const power=reach*(1-recover),weight=ease(-.76,-.38,t)*(1-ease(regain-.45,regain+.1,t));
 const height=clamp(hit.height??.42,.21,2.7);
 // Local X is lateral. Choose the reaching glove and turn the torso towards
 // the shot, including low blocks in front of the keeper.
 const pitch=p.dir*Math.PI/2;
 if(hit.gather){
  // Stay square for body-line shots. The two-glove catch has no lateral
  // dive or roll, and a parry releases the hands sooner than a catch.
  const held=1-ease(hit.parry?.16:.55,hit.parry?.64:1.12,t);
  const bend=ease(-.72,0,t)*held;
  const yaw=pitch+clamp(turn(pitch,Math.atan2(dx,dz)),-.52,.52)*bend;
  return {gather:true,kind:side<0?2:3,roll:0,lift:0,yaw,weight:weight*held,time:.333,
   crouch:bend*clamp(1.25-height/scale,.08,1),offsetX:0,offsetZ:dz*.34*bend,
   point:{x:(e.end.x-.5)*105,y:height,z:(e.end.y-.5)*68},parry:hit.parry,seconds:t};
 }
 const aim=Math.atan2(dx,dz)-Math.atan2(side*1.72,.27);
 const yaw=pitch+turn(pitch,aim)*ease(-.68,-.04,t)*(1-recover);
 const angle=clamp(Math.acos(clamp(height/scale/1.42,-1,1))-.53,.05,1.0);
 const roll=-side*power*(angle+(.96-angle)*land);
 // The legs compress slightly before takeoff. Zero at impact,
 // preserving both the glove target and the real ball trajectory.
 const load=Math.sin(Math.PI*ease(-.76,-.37,t));
 const clearance=.46*Math.abs(Math.sin(roll))-.045*load;
 const jump=Math.max(0,height/scale-1.23*Math.cos(angle)+.72*Math.sin(angle));
 const lift=scale*(clearance+jump*reach*(1-land)+.16*Math.sin(Math.PI*reach)-.055*ease(.23,.45,t)*(1-ease(.45,.68,t)));
 const time=t<=0?.333*ease(-.76,0,t):.333+.179*land+.58*ease(.42,regain+.1,t);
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
 return {kind:side<0?2:3,roll,lift,yaw,weight,time,offsetX:tx*travel,offsetZ:tz*travel,
         point:{x,y:height,z},parry:hit.parry,seconds:t};
}

export function gloveInfluence(pose,carrying){
 const t=pose.seconds;
 if(t<0)return ease(-.18,0,t);
 if(pose.parry||!carrying)return 1-ease(0,.15,t);
 return 1-ease(.68,1.23,t);
}
