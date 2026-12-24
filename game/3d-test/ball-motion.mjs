// Original possession / ground-pass drill. No match score, offside, fouls, shots or goalkeeper AI yet.
import {createDrill,movePlayers,snapshot,DT,PLAYERS,clamp,angleDelta} from './motion.mjs';
export const BALL_RADIUS=.11,ROLL_DECEL=2.35,MAX_BALL_SPEED=19;
export const ACTION={none:0,kick:1,trap:2};
export const KICK_DURATION=.90,KICK_CONTACT=13/30,TRAP_DURATION=.60,TRAP_CONTACT=.20;
const FIELD_X=52.5,FIELD_Z=34,TEAM_SIZE=11;
const side=i=>i<TEAM_SIZE?1:-1;
export const team=i=>i<0?-1:i<TEAM_SIZE?0:1;
const length=(x,z)=>Math.hypot(x,z);
const distance=(a,b)=>length(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const front=(p,forward=.55,lateral=-.12)=>({x:p.x+Math.sin(p.heading)*forward+Math.cos(p.heading)*lateral,z:p.z+Math.cos(p.heading)*forward-Math.sin(p.heading)*lateral});
const inField=(x,z)=>Math.abs(x)<=FIELD_X&&Math.abs(z)<=FIELD_Z;
const position=(x,z)=>({x:clamp(x,-49.8,49.8),z:clamp(z,-30,30)});
function setAction(s,i,kind,start=s.time){s.actions[i]={kind,start};}
function event(s,type,player,target=-1){
  s.event={seq:s.event.seq+1,type,team:team(player),player,target,time:s.time};
}
function emptyStats(){return {attempts:[0,0],completed:[0,0],interceptions:[0,0],recoveries:[0,0],dribble:[0,0],possession:[0,0],out:0};}
export function createBallDrill(){
  const s=createDrill(),owner=5,p=s.players[owner],b=front(p);
  s.ball={x:b.x,z:b.z,y:BALL_RADIUS,vx:0,vz:0,vy:0,owner,receiver:-1,lastTouch:owner,passFrom:-1,mode:'owned',holdSince:0,trapUntil:0,looseSince:0,travel:0};
  s.ballX=b.x;s.ballZ=b.z;s.pending=null;s.actions=Array.from({length:PLAYERS},()=>({kind:0,start:0}));
  s.stats=emptyStats();s.event={seq:1,type:'dribble',team:0,player:owner,target:-1,time:0};
  s.previousPasser=-1;s.restart=null;s.mode='ball';return s;
}
// Segment-distance tests avoid missing a moving ball between the 20 Hz snapshots.
export function pointSegment(px,pz,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,d2=dx*dx+dz*dz;
  const t=d2>1e-12?clamp(((px-ax)*dx+(pz-az)*dz)/d2,0,1):0;
  return {distance:length(px-ax-t*dx,pz-az-t*dz),t};
}
function choosePass(s,owner){
  const p=s.players[owner],b=s.ball;let best=null;
  for(let i=team(owner)*11;i<(team(owner)+1)*11;i++){
    if(i===owner||i%11===0)continue;
    const q=s.players[i],d=distance(p,q);if(d<4.3||d>34)continue;
    const lead=clamp(d/13,.35,1.25),target=position(q.x+Math.sin(q.heading)*q.speed*lead*.55,q.z+Math.cos(q.heading)*q.speed*lead*.55);
    let clearance=9,receiverClear=9;
    for(let j=(1-team(owner))*11;j<(2-team(owner))*11;j++){
      const o=s.players[j],near=pointSegment(o.x,o.z,b.x,b.z,target.x,target.z);
      if(near.t>.05&&near.t<.95)clearance=Math.min(clearance,near.distance);
      receiverClear=Math.min(receiverClear,distance(o,target));
    }
    const progress=(q.x-p.x)*side(owner),angle=Math.abs(angleDelta(p.heading,heading(p,target)));
    const score=2.1*clamp(clearance,0,4)+.85*clamp(receiverClear,0,5)+.16*clamp(progress,-15,20)-.10*d-.8*angle-(i===s.previousPasser?2:0);
    if(!best||score>best.score)best={to:i,aimX:target.x,aimZ:target.z,score};
  }
  return best;
}
function pressure(s,owner){
  let nearest=Infinity;const p=s.players[owner];
  for(let j=(1-team(owner))*11;j<(2-team(owner))*11;j++)nearest=Math.min(nearest,distance(p,s.players[j]));
  return nearest;
}
function planPass(s){
  const b=s.ball;if(b.owner<0||b.mode!=='owned'||s.pending||s.time<b.trapUntil)return;
  const p=s.players[b.owner],held=s.time-b.holdSince;
  if(held<1.15||held<2.35&&pressure(s,b.owner)>3.1&&Math.abs(p.x)<42)return;
  const choice=choosePass(s,b.owner);if(!choice)return;
  s.pending={from:b.owner,...choice,stage:'align',began:s.time,face:heading(p,{x:choice.aimX,z:choice.aimZ})};
  event(s,'prepare',b.owner,choice.to);
}
function formationGoals(s){
  const b=s.ball,posTeam=team(b.owner>=0?b.owner:b.lastTouch),goals=s.players.map((p,i)=>{
    const role=i%11,sg=side(i),attacking=team(i)===posTeam,keeper=role===0;
    const x=p.baseX+(keeper?.016:.35)*b.x+(keeper?0:sg*(attacking?3:-2));
    const z=p.baseZ+(keeper?.10:.22)*b.z+(keeper?0:1.7*Math.sin(s.time*.50+role*.7+sg));
    return {...position(x,z),speedCap:keeper?2.3:5.2};
  });
  // The closest two players contest the ball; the rest preserve formation and support.
  for(let t=0;t<2;t++){
    if(b.mode==='restart'||(b.owner>=0&&team(b.owner)===t)||(b.mode==='pass'&&team(b.passFrom)===t))continue;
    let rivals=[];for(let i=t*11+1;i<t*11+11;i++)rivals.push(i);
    rivals.sort((i,j)=>distance(s.players[i],b)-distance(s.players[j],b)||i-j);
    const chaser=rivals[0],support=rivals[1],sg=side(chaser);
    goals[chaser]={...position(b.x+b.vx*.15,b.z+b.vz*.15),speedCap:5.9};
    goals[support]={...position(b.x-sg*4,b.z+(s.players[support].z>b.z?3.5:-3.5)),speedCap:4.8};
  }
  if(b.mode==='loose'&&length(b.vx,b.vz)<1.0){
    // A stationary ball must not deadlock between two symmetric pressers.
    // Let the nearest player close, while others maintain a playable recovery lane.
    if(!(b.claimant>=0)){
      let best=-1,near=Infinity;
      for(let i=0;i<PLAYERS;i++){const d=distance(s.players[i],b);if(d<near){best=i;near=d;}}
      b.claimant=best;
    }
    for(let i=0;i<PLAYERS;i++){
      const p=s.players[i],d=distance(p,b);
      if(i===b.claimant)goals[i]={...position(b.x,b.z),speedCap:3.2};
      else if(d<4.6){const ux=d>.01?(p.x-b.x)/d:side(i),uz=d>.01?(p.z-b.z)/d:0;goals[i]={...position(b.x+ux*4.8,b.z+uz*4.8),speedCap:3.3};}
    }
  }
  if(b.owner>=0){
    const p=s.players[b.owner],sg=side(b.owner);
    // Owner advances into space without forcing an impossible goal-line run.
    let z=p.z+Math.sin(s.time*.90+b.owner*.71)*3;
    for(let i=(1-team(b.owner))*11;i<(2-team(b.owner))*11;i++){const q=s.players[i];if(Math.abs(q.x-p.x)<5&&Math.abs(q.z-p.z)<3.8&&sg*(q.x-p.x)>-.5)z+=(p.z>=q.z?1:-1)*2.8;}
    goals[b.owner]={...position(p.x+sg*8,z),speedCap:3.8};
    if(s.time<b.trapUntil){goals[b.owner]={x:p.x,z:p.z,face:p.heading,speedCap:.2};}
  }
  const pass=s.pending;
  if(pass&&b.owner===pass.from){
    const p=s.players[pass.from];
    goals[pass.from]={x:p.x,z:p.z,face:pass.face,speedCap:0};
    const q=s.players[pass.to],target={x:pass.aimX,z:pass.aimZ},d=distance(q,target);
    goals[pass.to]={...target,speedCap:d<.65?0:4.3,...(d<.8?{face:heading(q,p)}:{})};
  }
  if(b.mode==='pass'&&b.receiver>=0){
    const i=b.receiver,p=s.players[i],ballDist=distance(p,b);
    // Move toward the scheduled receiving spot, then anticipate the actual rolling ball.
    // A defender may have displaced the receiver from the original target.
    const lead=clamp(ballDist/13,.10,.30),aim={x:b.aimX,z:b.aimZ};
    const target=ballDist<5.5?position(b.x+b.vx*lead,b.z+b.vz*lead):aim;
    const d=distance(p,target),near=ballDist<.95;
    goals[i]={...target,speedCap:near?.35:d<.5?0:5.5,...(near?{face:heading(p,b)}:{})};
  }
  // A recently passing player finishes the kick rather than sliding through the follow-through.
  for(let i=0;i<PLAYERS;i++){
    const a=s.actions[i],p=s.players[i];
    if(a.kind===ACTION.kick&&s.time-a.start<KICK_DURATION&&(!s.pending||s.pending.from!==i))goals[i]={x:p.x,z:p.z,face:p.heading,speedCap:0};
  }
  return goals;
}
function launch(s,pass){
  const b=s.ball,from=pass.from,to=pass.to;
  const dx=pass.aimX-b.x,dz=pass.aimZ-b.z,d=length(dx,dz);
  if(d<2.5)return false;
  const speed=clamp(Math.sqrt(2*ROLL_DECEL*d+3.2*3.2),6.0,MAX_BALL_SPEED);
  b.vx=dx/d*speed;b.vz=dz/d*speed;b.vy=.62;b.owner=-1;b.receiver=to;b.passFrom=from;b.lastTouch=from;
  b.mode='pass';b.claimant=-1;b.aimX=pass.aimX;b.aimZ=pass.aimZ;b.looseSince=s.time;b.travel=0;
  s.previousPasser=from;s.stats.attempts[team(from)]++;event(s,'pass',from,to);s.pending=null;return true;
}
function updatePassPlan(s){
  const b=s.ball,pass=s.pending;if(!pass)return;
  if(b.owner!==pass.from){s.pending=null;return;}
  const p=s.players[pass.from],q=s.players[pass.to];
  if(pass.stage==='align'){
    // Track a moving receiver until the plant foot is set, then lock the passing direction.
    pass.face=heading(p,{x:pass.aimX,z:pass.aimZ});
    if(distance(q,{x:pass.aimX,z:pass.aimZ})>5.5||s.time-pass.began>4.2){s.pending=null;b.holdSince=s.time-1;return;}
    const contact=front(p),error=distance(contact,b);
    if(p.speed<.55&&Math.abs(angleDelta(p.heading,pass.face))<.18&&error<.34){
      pass.stage='windup';pass.start=s.time;setAction(s,pass.from,ACTION.kick);
    }
  }else if(s.time-pass.start+1e-8>=KICK_CONTACT){
    if(distance(front(p),b)<.44&&launch(s,pass))return;
    s.pending=null;b.holdSince=s.time-.8;event(s,'dribble',b.owner);
  }
}
function capVelocity(x,z,cap){const d=length(x,z);return d>cap?[x*cap/d,z*cap/d]:[x,z];}
function integrateOwned(s,dt){
  const b=s.ball,owner=b.owner,p=s.players[owner],planned=s.pending?.from===owner;
  const inTrap=s.time<b.trapUntil,oldX=b.x,oldZ=b.z;
  // Alternating short touches use the locomotion cycle. The sphere retains actual velocity.
  // During kick preparation, settle onto the authored right-foot contact location.
  const touch=planned||inTrap?0:.5+.5*Math.sin(p.phase*4*Math.PI);
  const target=front(p,.55+(planned||inTrap?0:.23*touch),planned||inTrap?-.12:.13*Math.sin(p.phase*2*Math.PI));
  const vx=Math.sin(p.heading)*p.speed,vz=Math.cos(p.heading)*p.speed;
  let [goalX,goalZ]=capVelocity(vx+(target.x-b.x)*7,vz+(target.z-b.z)*7,7.3);
  let [dvx,dvz]=capVelocity(goalX-b.vx,goalZ-b.vz,18*dt);
  b.vx+=dvx;b.vz+=dvz;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y=BALL_RADIUS;b.vy=0;
  s.stats.possession[team(owner)]+=dt;
  if(p.speed>.45&&!planned&&!inTrap)s.stats.dribble[team(owner)]+=length(b.x-oldX,b.z-oldZ);
  // The ball is never snapped to the feet. An overrun genuinely releases it.
  if(distance(p,b)>1.65){b.owner=-1;b.receiver=-1;b.mode='loose';b.claimant=-1;b.looseSince=s.time;s.pending=null;event(s,'loose',owner);}
}
function capture(s,i,kind){
  const b=s.ball,from=b.passFrom,previous=b.lastTouch,t=team(i);
  if(b.mode==='pass'&&from>=0){
    if(team(from)===t){s.stats.completed[t]++;event(s,'receive',i,from);}
    else{s.stats.interceptions[t]++;event(s,'intercept',i,from);}
  }else{s.stats.recoveries[t]++;event(s,kind,i,previous);}
  b.owner=i;b.receiver=-1;b.lastTouch=i;b.passFrom=-1;b.mode='owned';b.claimant=-1;b.holdSince=s.time;b.trapUntil=s.time+.40;
  b.vx*=.22;b.vz*=.22;b.y=BALL_RADIUS;b.vy=0;s.pending=null;
  // Start at contact phase: no artificial pre-trap pose before a real capture.
  const a=s.actions[i],at=s.time-a.start;
  if(a.kind!==ACTION.trap||at<.05||at>.35)setAction(s,i,ACTION.trap,s.time-TRAP_CONTACT);
}
function outOfPlay(s){
  const b=s.ball,last=b.lastTouch,t=last>=0?1-team(last):0;
  b.x=clamp(b.x,-FIELD_X+.15,FIELD_X-.15);b.z=clamp(b.z,-FIELD_Z+.15,FIELD_Z-.15);
  b.vx=b.vz=b.vy=0;b.y=BALL_RADIUS;b.owner=-1;b.receiver=-1;b.mode='restart';b.passFrom=-1;s.pending=null;
  const restart=position(b.x,b.z);let pick=t*11+1;
  for(let i=t*11+1;i<t*11+11;i++)if(distance(s.players[i],restart)<distance(s.players[pick],restart))pick=i;
  // Simplified neutral reset at the boundary, not an authentic throw-in/corner.
  s.restart={player:pick,x:restart.x,z:restart.z};s.stats.out++;event(s,'out',last,pick);
}
function integrateFree(s,dt){
  const b=s.ball,ax=b.x,az=b.z,oldY=b.y;
  const speed=length(b.vx,b.vz),ground=b.y<=BALL_RADIUS+.0001;
  const next=Math.max(0,speed-(ground?ROLL_DECEL:.42)*dt);
  if(speed>1e-8){const r=next/speed;b.vx*=r;b.vz*=r;}
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  if(b.y>BALL_RADIUS||b.vy>0){b.y+=b.vy*dt-.5*9.81*dt*dt;b.vy-=9.81*dt;if(b.y<BALL_RADIUS){b.y=BALL_RADIUS;b.vy=Math.abs(b.vy)>.65?-b.vy*.20:0;}}
  b.travel+=length(b.x-ax,b.z-az);
  if(!inField(b.x,b.z)){outOfPlay(s);return;}
  // Sweep the moving ball against player foot reach, only for low balls.
  if(Math.min(oldY,b.y)<=.36){
    let best=null;
    for(let i=0;i<PLAYERS;i++){
      if(i===b.passFrom&&s.time-b.looseSince<.38)continue;
      const p=s.players[i],reach=i===b.receiver?.85:.65;
      const cross=pointSegment(p.x,p.z,ax,az,b.x,b.z);
      if(cross.distance>reach)continue;
      // Prefer the actual first contact along the segment; ties use proximity and stable index.
      const score=cross.t+cross.distance*.14-(i===b.receiver?.025:0);
      if(!best||score<best.score)best={i,score,t:cross.t};
    }
    if(best){const remain=1-best.t;b.x=ax+(b.x-ax)*best.t+b.vx*remain*dt*.22;b.z=az+(b.z-az)*best.t+b.vz*remain*dt*.22;capture(s,best.i,'recover');return;}
  }
  if(b.mode==='pass'&&next<.38){b.mode='loose';b.claimant=-1;b.receiver=-1;event(s,'loose',b.lastTouch);}
}
function prepareReceive(s){
  const b=s.ball,i=b.receiver;if(b.mode!=='pass'||i<0||s.actions[i].kind)return;
  const p=s.players[i],v=length(b.vx,b.vz);
  if(v<1.2||p.speed>2.0||b.y>.30)return;
  const sweep=pointSegment(p.x,p.z,b.x,b.z,b.x+b.vx*.22,b.z+b.vz*.22);
  if(sweep.distance<.78&&distance(p,b)<v*.22+.85){
    const eta=clamp(sweep.t*.22-.04,0,.20);
    setAction(s,i,ACTION.trap,s.time+eta-TRAP_CONTACT);
  }
}
function clearActions(s){
  for(let i=0;i<PLAYERS;i++){
    const a=s.actions[i],duration=a.kind===ACTION.kick?KICK_DURATION:TRAP_DURATION;
    if(a.kind&&s.time-a.start>=duration)s.actions[i]={kind:0,start:0};
  }
}
export function stepBallDrill(s,dt=DT){
  if(dt>DT+1e-9){const n=Math.ceil(dt/DT);for(let i=0;i<n;i++)stepBallDrill(s,dt/n);return s;}
  if(!(dt>0))return s;
  s.time+=dt;s.tick++;clearActions(s);prepareReceive(s);
  const b=s.ball;planPass(s);const goals=formationGoals(s);
  if(s.restart){
    const p=s.players[s.restart.player];
    // Walk to the stationary boundary ball, then recover it. No player teleport.
    goals[s.restart.player]={x:clamp(b.x,-51,51),z:clamp(b.z,-31.5,31.5),speedCap:4.5};
    if(distance(p,{x:clamp(b.x,-51,51),z:clamp(b.z,-31.5,31.5)})<1.35){
      // Roll the ball into reachable play with a short inward velocity, rather than teleporting.
      const dx=s.restart.x-b.x,dz=s.restart.z-b.z,d=length(dx,dz);
      const speed=clamp(Math.sqrt(2*ROLL_DECEL*d+1.5),1.2,5.5);
      b.mode='loose';b.claimant=-1;b.vx=d>.01?dx/d*speed:0;b.vz=d>.01?dz/d*speed:0;b.looseSince=s.time;
      b.lastTouch=s.restart.player;s.restart=null;event(s,'restart',b.lastTouch);
    }
  }
  movePlayers(s,goals,dt);
  if(b.mode==='owned'){
    integrateOwned(s,dt);updatePassPlan(s);
    if(!inField(b.x,b.z))outOfPlay(s);
    else if(b.owner>=0&&!s.pending&&s.event.type!=='dribble'&&s.time>=b.trapUntil){event(s,'dribble',b.owner);}
  }else if(b.mode!=='restart'){integrateFree(s,dt);}
  s.ballX=b.x;s.ballZ=b.z;return s;
}
export function ballSnapshot(s){
  const base=snapshot(s),b=s.ball,actions=new Float32Array(PLAYERS*2);
  s.actions.forEach((a,i)=>{actions[i*2]=a.kind;actions[i*2+1]=a.start;});
  return {...base,mode:'ball',ballY:b.y,ballVX:b.vx,ballVZ:b.vz,owner:b.owner,receiver:b.receiver,ballMode:b.mode,actions,event:{...s.event},stats:structuredClone(s.stats)};
}
