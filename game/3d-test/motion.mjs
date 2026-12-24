import {speedFactor,accelerationFactor,updateCondition} from './player-abilities.mjs';
// Deterministic 4-3-3 movement drill. Metres, radians, seconds, +Z model forward.
// Shared movement integrator; standalone movement benchmark and ball-play drill.
export const DT=.05, PLAYERS=22, STRIDE=7;
export const LIMITS={acceleration:3.8,braking:5.5,yaw:4.4,speed:6.4};
export const SLOT={x:0,z:1,heading:2,speed:3,turn:4,accel:5,phase:6};
const formation=[[-49,0],[-34,-23],[-37,-8],[-37,8],[-34,23],[-13,-18],[-17,0],[-13,18],[11,-22],[16,0],[11,22]];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export function gaitWeights(speed,turn=0,out=new Float32Array(4)){
  // Pivoting has a small walking weight even at zero translational speed.
  const v=Math.max(speed,Math.min(.75,Math.abs(turn)*.16));
  const locomotion=smooth(.10,.85,v),jog=smooth(1.55,2.8,v),sprint=smooth(3.2,5.25,v);
  out[0]=1-locomotion;out[1]=locomotion*(1-jog);out[2]=locomotion*jog*(1-sprint);out[3]=locomotion*jog*sprint;
  return out;
}
function phaseRate(speed,turn){
  const v=Math.max(speed,Math.min(.75,Math.abs(turn)*.16));
  const jog=smooth(1.55,2.8,v),sprint=smooth(3.2,5.25,v);
  // Speed * cycle duration from the authored walking, jogging and sprint cycles.
  const stride=1.4*(1-jog)+2.4*jog*(1-sprint)+3.1167*jog*sprint;
  return v<=.08?0:v/stride;
}
export function createDrill(){
  const players=formation.concat(formation.map(([x,z])=>[-x,-z])).map(([x,z],i)=>({x,z,baseX:x,baseZ:z,heading:i<11?Math.PI/2:-Math.PI/2,speed:0,turn:0,accel:0,phase:(i*.371)%1}));
  return {players,time:0,tick:0,ballX:0,ballZ:0};
}
export function stepDrill(s,dt=DT){
  // Preserve the integration step when a caller accelerates time.
  if(dt>DT+1e-9){const n=Math.ceil(dt/DT);for(let i=0;i<n;i++)stepDrill(s,dt/n);return s;}
  if(!(dt>0))return s;
  s.time+=dt;s.tick++;
  const t=s.time;
  s.ballX=36*Math.sin(t*.235);s.ballZ=17*Math.sin(t*.385);
  const goals=s.players.map((p,i)=>{
    const role=i%11,side=i<11?1:-1,phase=role*.64+side,keeper=role===0;
    const surge=smooth(-.25,.75,Math.sin(t*.40+phase));
    const support=keeper?0:side*(role>=8?10:role>=5?7:4)*(surge-.45);
    const x=clamp(p.baseX+support+(keeper?1.1:4.8)*Math.sin(t*.49+phase)+(keeper?.015:.27)*s.ballX,-49.8,49.8);
    const z=clamp(p.baseZ+(keeper?1.8:5.8)*Math.sin(t*.57+phase)+(keeper?.10:.22)*s.ballZ,-30,30);
    return {x,z};
  });
  return movePlayers(s,goals,dt);
}
// Same acceleration, braking, yaw and avoidance model for both test modes.
// A stationary ball interaction may supply an explicit facing angle and speed cap.
export function movePlayers(s,goals,dt=DT){
  const tactical=goals.some(g=>g.space!==undefined);
  // Match players can reach the touchline; retain the legacy benchmark's narrower limits.
  const fieldX=s.mode==='ball'?52.25:51,fieldZ=s.mode==='ball'?33.75:31.5;
  const targets=s.players.map((p,i)=>{
    const {x:tx,z:tz,face,speedCap=Infinity,space=3.5,engage=-2}=goals[i],keeper=i%11===0;
    let dx=tx-p.x,dz=tz-p.z,avoidCap=Infinity,escapeX=0,escapeZ=0;
    const vx=Math.sin(p.heading)*p.speed,vz=Math.cos(p.heading)*p.speed;
    // Compute avoidance from the same state for both teams, not from partially updated positions.
    for(let j=0;j<PLAYERS;j++){
      if(i===j||s.players[j].dismissed)continue;const q=s.players[j],ax=p.x-q.x,az=p.z-q.z,d2=ax*ax+az*az;
      if(d2>.000001&&d2<36){
        const d=Math.sqrt(d2),rvx=vx-Math.sin(q.heading)*q.speed,rvz=vz-Math.cos(q.heading)*q.speed;
        const closing=ax*rvx+az*rvz<0,r2=rvx*rvx+rvz*rvz;
        const ahead=closing&&r2>.001?clamp(-(ax*rvx+az*rvz)/r2,0,1.05):0;
        const px=ax+rvx*ahead,pz=az+rvz*ahead,predicted=Math.hypot(px,pz);
        const engagement=engage===j||goals[j].engage===i,spacing=engagement?1.20:tactical?Math.max(space,2.75):space;
        if(d<spacing){const push=(spacing-d)*2.6;dx+=ax/d*push;dz+=az/d*push;}
        if(tactical){
          // Near contact, remove the goal component pushing into a neighbour.
          // This makes congested players turn out of a collision instead of oscillating at zero speed.
          const safe=engagement?.92:1.65;
          if(d<safe){
            const ux=ax/d,uz=az/d,into=dx*ux+dz*uz;
            if(into<0){dx-=ux*into;dz-=uz*into;}
            const weight=1+(safe-d)*4.8;escapeX+=ux*weight;escapeZ+=uz*weight;
          }
          // Early relative-velocity braking keeps running approaches from intersecting.
          const ux=ax/d,uz=az/d;
          const approach=-((Math.sin(p.heading))*ux+Math.cos(p.heading)*uz);
          // Account for a neighbour's current advance as well as our own stopping distance.
          if(approach>.25&&d<4.6){
            const neighborAdvance=Math.max(0,Math.sin(q.heading)*ux+Math.cos(q.heading)*uz)*q.speed;
            const buffer=engagement?.70:1.20;
            const safeSpeed=Math.max(0,Math.sqrt(2*LIMITS.braking*Math.max(0,d-buffer))*.76-neighborAdvance*(engagement?.35:.55));
            avoidCap=Math.min(avoidCap,safeSpeed);
          }
          const risk=engagement?1.12:1.95;
          if(closing&&predicted<risk){
            const stopping=Math.sqrt(2*LIMITS.braking*Math.max(0,d-(engagement?.70:1.25)))*(engagement?.73:.58);
            avoidCap=Math.min(avoidCap,stopping);
          }
        }
        const avoidance=engagement?1.12:1.8;
        if(closing&&predicted<avoidance){
          const side=(1-predicted/avoidance)*5.3;
          dx+=Math.cos(p.heading)*side;dz-=Math.sin(p.heading)*side;
          avoidCap=Math.min(avoidCap,Math.sqrt(2*LIMITS.braking*Math.max(0,d-(engagement?.66:1.15)))*.72);
        }
      }
    }
    const crowded=tactical&&Math.hypot(escapeX,escapeZ)>.1;
    if(crowded&&speedCap>0){dx+=escapeX*1.9;dz+=escapeZ*1.9;}
    return {dx,dz,keeper,avoidCap,face:crowded&&speedCap>0?undefined:face,speedCap};
  });
  for(let i=0;i<PLAYERS;i++){
    const p=s.players[i],{dx,dz,keeper,avoidCap,face,speedCap}=targets[i],distance=Math.hypot(dx,dz);if(p.dismissed){p.speed=0;continue;}
    const desiredHeading=Number.isFinite(face)?face:distance>.12?Math.atan2(dx,dz):p.heading;
    const turnError=angleDelta(p.heading,desiredHeading);
    // Large direction changes brake before rotating. Running turn radius grows with speed.
    const maxYaw=LIMITS.yaw-1.75*smooth(0,LIMITS.speed,p.speed);
    const yawStep=clamp(turnError,-maxYaw*dt,maxYaw*dt);
    const oldHeading=p.heading,oldSpeed=p.speed;
    p.heading=Math.atan2(Math.sin(p.heading+yawStep),Math.cos(p.heading+yawStep));
    p.turn=yawStep/dt;
    const physicalCap=keeper?2.30:LIMITS.speed;
    const cap=Math.min(physicalCap*speedFactor(p),avoidCap,speedCap*speedFactor(p));
    const arrive=distance<.07?0:Math.min(cap,1.35*distance,Math.sqrt(2*LIMITS.braking*distance));
    const turnFactor=1-smooth(.28,1.48,Math.abs(turnError));
    let goal=arrive*turnFactor;
    // No instant direction flips or acceleration jumps at the touchline.
    const mid=oldHeading+yawStep*.5,fx=Math.sin(mid),fz=Math.cos(mid);
    const edge=Math.min(fx>0?(fieldX-p.x)/Math.max(fx,.001):fx<0?(-fieldX-p.x)/fx:Infinity,
      fz>0?(fieldZ-p.z)/Math.max(fz,.001):fz<0?(-fieldZ-p.z)/fz:Infinity);
    goal=Math.min(goal,Math.sqrt(2*LIMITS.braking*Math.max(0,edge-.2)));
    p.speed=oldSpeed+clamp(goal-oldSpeed,-LIMITS.braking*dt,LIMITS.acceleration*accelerationFactor(p)*dt);
    const travel=(oldSpeed+p.speed)*.5*dt;
    const oldX=p.x,oldZ=p.z;
    p.x=clamp(p.x+fx*travel,-fieldX,fieldX);p.z=clamp(p.z+fz*travel,-fieldZ,fieldZ);
    p.accel=(p.speed-oldSpeed)/dt;
    p.phase+=phaseRate((oldSpeed+p.speed)*.5,p.turn)*dt;
    if(p.profile)updateCondition(p,(oldSpeed+p.speed)*.5,dt,Math.hypot(p.x-oldX,p.z-oldZ));
  }
  return s;
}
export function snapshot(s){
  const positions=new Float32Array(PLAYERS*STRIDE);
  s.players.forEach((p,i)=>positions.set([p.x,p.z,p.heading,p.speed,p.turn,p.accel,p.phase],i*STRIDE));
  return {positions,tick:s.tick,time:s.time,ballX:s.ballX,ballZ:s.ballZ};
}
