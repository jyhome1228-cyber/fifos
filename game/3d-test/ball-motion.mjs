// Original 22-player possession, finishing and goalkeeper drill. Not the production match engine.
import {createDrill,movePlayers,snapshot,DT,PLAYERS,clamp,angleDelta} from './motion.mjs';
import {attachAbilities,effective,decisionDelay,controlReach,defensiveReach,keeperReach,keeperReaction,seededUnit,passError,shotError,challengeChance,abilitySnapshot} from './player-abilities.mjs';
import {createLineup,setFormation,swapRoles,queueSub,cancelSub,refreshFits,applyQueuedSubs,lineupSnapshot,roleFor,roleType,ROLE_INFO,isDefaultShape} from './lineup.mjs';
import {createManager,presetFor,managerSnapshot,setTeamPreset} from './manager-tactics.mjs';
import {createTactics,updateTactics,tacticsSnapshot,dribbleGoal} from './tactics.mjs';
import {FIELD_X,FIELD_Z,GOAL_HALF,GOAL_HEIGHT,GOAL_DEPTH,POST_RADIUS,BALL_RADIUS,goalCrossing,frameCollision} from './shot-physics.mjs';
import {createRules,advanceClock,recordRule,offsideCandidates,boundaryDecision,challengeDecision,discipline,activeCounts,inPenaltyArea,matchResult,rulesSnapshot} from './match-rules.mjs';
export {BALL_RADIUS};
export const ROLL_DECEL=2.35,MAX_BALL_SPEED=27;
export const ACTION={none:0,kick:1,trap:2,saveLeft:3,saveRight:4};
export const KICK_DURATION=.90,KICK_CONTACT=13/30,TRAP_DURATION=.60,TRAP_CONTACT=.20;
export const SAVE_DURATION=1.10;
export const actionDuration=kind=>kind===ACTION.kick?KICK_DURATION:kind===ACTION.trap?TRAP_DURATION:SAVE_DURATION;
const TEAM_SIZE=11;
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
  if(s.lineup){s.event.playerIdentity=player<0?null:{...s.players[player].identity,role:roleFor(s,player)};s.event.targetIdentity=target<0?null:{...s.players[target].identity,role:roleFor(s,target)};}
}
function emptyStats(){return {attempts:[0,0],completed:[0,0],interceptions:[0,0],recoveries:[0,0],dribble:[0,0],possession:[0,0],shots:[0,0],onTarget:[0,0],goals:[0,0],saves:[0,0],blocks:[0,0],woodwork:[0,0],steals:[0,0],out:0};}
export function createBallDrill(options={}){
  const s=createDrill(),owner=5,p=s.players[owner],b=front(p);
  s.ball={x:b.x,z:b.z,y:BALL_RADIUS,vx:0,vz:0,vy:0,owner,receiver:-1,lastTouch:owner,passFrom:-1,mode:'owned',holdSince:0,trapUntil:0,looseSince:0,travel:0};
  s.ballX=b.x;s.ballZ=b.z;s.pending=null;s.actions=Array.from({length:PLAYERS},()=>({kind:0,start:0}));
  s.stats=emptyStats();s.event={seq:1,type:'dribble',team:0,player:owner,target:-1,time:0};
  s.previousPasser=-1;s.restart=null;s.goal=null;s.resetSerial=0;s.mode='ball';if(options.abilities||options.lineups)attachAbilities(s,options.profiles);if(options.lineups)createLineup(s);s.manager=createManager();s.tactics=createTactics(s);updateTactics(s,0,true);s.dribblePlan=null;if(options.rules){s.rules=createRules(options);resetKickoff(s,0);}return s;
}
// Segment-distance tests avoid missing a moving ball between the 20 Hz snapshots.
export function pointSegment(px,pz,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,d2=dx*dx+dz*dz;
  const t=d2>1e-12?clamp(((px-ax)*dx+(pz-az)*dz)/d2,0,1):0;
  return {distance:length(px-ax-t*dx,pz-az-t*dz),t};
}
function choosePass(s,owner){
  const p=s.players[owner],b=s.ball,preset=presetFor(s,team(owner));let best=null;
  for(let i=team(owner)*11;i<(team(owner)+1)*11;i++){
    if(i===owner||i%11===0||s.players[i].dismissed)continue;
    const q=s.players[i],d=distance(p,q);if(d<4.3||d>preset.passRange)continue;
    const lead=clamp(d/13,.35,1.25),runner=s.tactics.runs[team(owner)]===i;
    const g=s.tactics.targets[i],gx=g?.x??q.x,gz=g?.z??q.z,delta=length(gx-q.x,gz-q.z),ahead=runner?Math.min(delta,3.1):0;
    const target=position(q.x+Math.sin(q.heading)*q.speed*lead*.45+(delta>.1?(gx-q.x)/delta*ahead:0),q.z+Math.cos(q.heading)*q.speed*lead*.45+(delta>.1?(gz-q.z)/delta*ahead:0));
    let clearance=9,receiverClear=9;
    for(let j=(1-team(owner))*11;j<(2-team(owner))*11;j++){
      const o=s.players[j];if(o.dismissed)continue;const near=pointSegment(o.x,o.z,b.x,b.z,target.x,target.z);
      if(near.t>.05&&near.t<.95){
        const eta=clamp(near.t*d/13,.1,1.25),ox=o.x+Math.sin(o.heading)*o.speed*eta*.65,oz=o.z+Math.cos(o.heading)*o.speed*eta*.65;
        clearance=Math.min(clearance,near.distance,pointSegment(ox,oz,b.x,b.z,target.x,target.z).distance+.20);
      }
      receiverClear=Math.min(receiverClear,distance(o,target));
    }
    const progress=(q.x-p.x)*side(owner),angle=Math.abs(angleDelta(p.heading,heading(p,target)));
    const phase=s.tactics.phase[team(owner)],build=phase==='build',r=i%11,type=roleType(s,i);
    const roleBonus=(runner?preset.runnerBonus:0)+(build&&(isDefaultShape(s,team(owner))?(r===6||r===5||r===7):['anchor','midfield'].includes(type))?1.10:0)+(phase==='final'&&(isDefaultShape(s,team(owner))?r>=8:['striker','wing','attackingMid'].includes(type))?.55:0);
    const judgement=p.profile?(effective(p,'decisions')-78)*.012:0;
    const score=preset.passClearance*(1+judgement)*clamp(clearance,0,4)+preset.passSpace*clamp(receiverClear,0,5)+(phase==='counter'?preset.counterProgress:preset.progress)*clamp(progress,-18,24)-preset.passDistance*d-.78*angle-(i===s.previousPasser?2.0:0)+roleBonus;
    if(!best||score>best.score)best={to:i,aimX:target.x,aimZ:target.z,score};
  }
  return best;
}
function pressure(s,owner){
  let nearest=Infinity;const p=s.players[owner];
  for(let j=(1-team(owner))*11;j<(2-team(owner))*11;j++)if(!s.players[j].dismissed)nearest=Math.min(nearest,distance(p,s.players[j]));
  return nearest;
}
function planPass(s){
  const b=s.ball;if(b.owner<0||b.mode!=='owned'||s.pending||s.time<b.trapUntil)return;
  const p=s.players[b.owner],held=s.time-b.holdSince,sg=side(b.owner),preset=presetFor(s,team(b.owner));
  // Shoot only from a plausible scoring position; otherwise keep the build-up.
  const goalDist=length(sg*FIELD_X-p.x,p.z),angle=Math.atan2(Math.abs(p.z),Math.max(1,FIELD_X-sg*p.x));
  if(b.owner%11!==0&&held>=.75*decisionDelay(p)&&sg*p.x>preset.shotMin&&goalDist<preset.shotDistance+(p.profile?(effective(p,'finishing')-78)*.12:0)&&angle<.91){
    const keeper=s.players[(1-team(b.owner))*11],n=s.stats.shots[0]+s.stats.shots[1];
    const corner=keeper.z>.20?-1:keeper.z<-.20?1:n%2?1:-1;
    const aimZ=corner*(p.profile?1.65+(n%4)*.25:n%6===4?3.90:1.82+(n%4)*.34);
    const aimY=p.profile?.55+(n%3)*.45:n%7===5?2.60:.45+(n%3)*.51;
    const aimX=sg*(FIELD_X+BALL_RADIUS+.02);
    s.pending={from:b.owner,to:-1,aimX,aimZ,aimY,kind:'shot',stage:'align',began:s.time,face:heading(p,{x:aimX,z:aimZ})};
    event(s,'shotPrepare',b.owner);return;
  }
  const press=pressure(s,b.owner);
  const delay=decisionDelay(p);
  if(held<preset.passMin*delay||held<(press<2.6?preset.passUnderPressure:preset.passNormal)*delay&&Math.abs(p.x)<42)return;
  const choice=choosePass(s,b.owner);if(!choice)return;
  s.pending={from:b.owner,...choice,kind:'pass',stage:'align',began:s.time,face:heading(p,{x:choice.aimX,z:choice.aimZ})};
  event(s,'prepare',b.owner,choice.to);
}
function formationGoals(s,dt){
  const b=s.ball,goals=updateTactics(s,dt);
  if(b.mode==='loose'&&length(b.vx,b.vz)<1.0){
    // A stationary ball must not deadlock between two symmetric pressers.
    // Let the nearest player close, while others maintain a playable recovery lane.
    if(!(b.claimant>=0)){
      let best=-1,near=Infinity;
      for(let i=0;i<PLAYERS;i++){if(s.players[i].dismissed)continue;const d=distance(s.players[i],b);if(d<near){best=i;near=d;}}
      b.claimant=best;
    }
    for(let i=0;i<PLAYERS;i++){
      const p=s.players[i],d=distance(p,b);
      if(i===b.claimant)goals[i]={x:clamp(b.x,-52.25,52.25),z:clamp(b.z,-33.75,33.75),speedCap:3.2,space:2.1};
      else if(d<4.6){const ux=d>.01?(p.x-b.x)/d:side(i),uz=d>.01?(p.z-b.z)/d:0;goals[i]={...position(b.x+ux*4.8,b.z+uz*4.8),speedCap:3.3};}
    }
  }
  if(b.owner>=0){
    const p=s.players[b.owner],sg=side(b.owner);
    // Carry the ball into a real open channel, not a scripted sinusoidal path.
    goals[b.owner]=dribbleGoal(s,b.owner);
    if(b.owner%11===0){goals[b.owner]={x:p.x,z:p.z,face:sg*Math.PI/2,speedCap:0};}
    if(s.time<b.trapUntil){goals[b.owner]={x:p.x,z:p.z,face:p.heading,speedCap:.2};}
  }
  const pass=s.pending;
  if(pass&&b.owner===pass.from){
    const p=s.players[pass.from];
    goals[pass.from]={x:p.x,z:p.z,face:pass.face,speedCap:0,space:1.72};
    if(pass.kind!=='shot'){const q=s.players[pass.to],target={x:pass.aimX,z:pass.aimZ},d=distance(q,target);
    goals[pass.to]={...target,space:2.1,speedCap:d<.65?0:4.3,...(d<.8?{face:heading(q,p)}:{})};}
  }
  if(b.mode==='pass'&&b.receiver>=0){
    const i=b.receiver,p=s.players[i],ballDist=distance(p,b);
    // Move toward the scheduled receiving spot, then anticipate the actual rolling ball.
    // A defender may have displaced the receiver from the original target.
    const lead=clamp(ballDist/13,.10,.30),aim={x:b.aimX,z:b.aimZ};
    const target=ballDist<5.5?position(b.x+b.vx*lead,b.z+b.vz*lead):aim;
    const d=distance(p,target),near=ballDist<.95;
    goals[i]={...target,space:1.85,speedCap:near?.35:d<.5?0:5.5,...(near?{face:heading(p,b)}:{})};
  }
  // A recently passing player finishes the kick rather than sliding through the follow-through.
  for(let i=0;i<PLAYERS;i++){
    const a=s.actions[i],p=s.players[i];
    if(a.kind===ACTION.kick&&s.time-a.start<KICK_DURATION&&(!s.pending||s.pending.from!==i))goals[i]={x:p.x,z:p.z,face:p.heading,speedCap:0};
  }
  for(const i of [0,11]){
    const p=s.players[i],sg=side(i),danger=clamp((-sg*b.x-12)/35,0,1);
    if(b.owner===i||s.pending?.from===i)continue;
    const x=-sg*(49.7-2.1*danger),z=clamp(b.z*.17,-2.55,2.55);
    let target={x,z,speedCap:2.3};
    if(b.mode==='shot'&&team(b.passFrom)!==team(i)&&sg*b.vx<0&&s.time-b.looseSince>=keeperReaction(p,.20)){
      const eta=(p.x-b.x)/b.vx;
      if(eta>0&&eta<1.4){
        const predicted=clamp(b.z+b.vz*eta,-3.2,3.2);
        target={x:p.x,z:predicted,speedCap:2.3};
        const height=b.y+b.vy*eta-.5*9.81*eta*eta;
        if(eta<.25&&Math.abs(predicted-p.z)<keeperReach(p,1.32)&&height<keeperReach(p,2.0)&&height>-.35&&!s.actions[i].kind){
          const local=(predicted-p.z)*(-Math.sin(p.heading));
          setAction(s,i,local>=0?ACTION.saveRight:ACTION.saveLeft,s.time);
        }
      }
    }
    if(s.actions[i].kind>=ACTION.saveLeft)target={x:p.x,z:p.z,face:heading(p,b),speedCap:0};
    // Do not override the designated loose-ball recovery player.
    if(!(b.mode==='loose'&&b.claimant===i))goals[i]=target;
  }
  // Near a settled tactical mark, stop and turn to face play rather than orbiting it.
  // Immediate physical action goals have no purpose and retain their authored pose.
  for(let i=0;i<PLAYERS;i++){
    const g=goals[i],p=s.players[i];g.space??=2.45;
    if(g.purpose&&g.purpose!=='press'&&g.purpose!=='carry'&&distance(p,g)<.55&&i!==b.owner&&s.players.every((q,j)=>j===i||distance(p,q)>1.75)){
      g.speedCap=0;g.face=distance(p,b)>.35?heading(p,b):p.heading;
    }
  }
  return goals;
}
function launch(s,pass){
  const b=s.ball,from=pass.from,to=pass.to;
  const p=s.players[from];let dx=pass.aimX-b.x,dz=pass.aimZ-b.z,d=length(dx,dz);
  if(d<2.5)return false;
  if(s.rules)s.rules.offside=offsideCandidates(s,from,['corner','throwIn','goalKick'].includes(pass.restartKind));
  if(p.profile){
    // The animation aligns to the intended kick. Real contact introduces bounded skill error.
    const serial=s.kickSerial++,press=pressure(s,from),u=seededUnit(serial,from,0)*2-1,v=seededUnit(serial,from,1)*2-1;
    if(pass.kind==='shot'){
      const e=shotError(p,d,press);pass.aimZ+=u*e;pass.aimY=clamp(pass.aimY+v*e*.41,.15,4.2);
    }else{
      const e=passError(p,d,press);pass.aimX=clamp(pass.aimX-dz/d*u*e+dx/d*v*e*.25,-FIELD_X-.5,FIELD_X+.5);
      pass.aimZ=clamp(pass.aimZ+dx/d*u*e+dz/d*v*e*.25,-FIELD_Z-.5,FIELD_Z+.5);
    }
    dx=pass.aimX-b.x;dz=pass.aimZ-b.z;d=length(dx,dz);
  }
  if(pass.kind==='shot'){
    const speed=clamp(19+d*.20,20,MAX_BALL_SPEED),eta=d/Math.max(1,speed-.24*d/speed);
    b.vx=dx/d*speed;b.vz=dz/d*speed;b.vy=clamp((pass.aimY-b.y+.5*9.81*eta*eta)/eta,1.3,8.8);
    b.owner=-1;b.receiver=-1;b.passFrom=from;b.lastTouch=from;b.mode='shot';b.countedOnTarget=false;b.claimant=-1;b.looseSince=s.time;b.travel=0;
    b.aimX=pass.aimX;b.aimZ=pass.aimZ;b.aimY=pass.aimY;
    b.onTarget=Math.abs(pass.aimZ)+BALL_RADIUS<GOAL_HALF-POST_RADIUS&&pass.aimY+BALL_RADIUS<GOAL_HEIGHT-POST_RADIUS;
    s.stats.shots[team(from)]++;if(p.individual)p.individual.shots++;s.pending=null;event(s,'shot',from);return true;
  }
  const speed=clamp(Math.sqrt(2*ROLL_DECEL*d+3.2*3.2),6.0,MAX_BALL_SPEED);
  b.vx=dx/d*speed;b.vz=dz/d*speed;b.vy=.62;b.owner=-1;b.receiver=to;b.passFrom=from;b.lastTouch=from;
  b.mode='pass';b.claimant=-1;b.aimX=pass.aimX;b.aimZ=pass.aimZ;b.looseSince=s.time;b.travel=0;
  s.previousPasser=from;s.stats.attempts[team(from)]++;if(p.individual)p.individual.passes++;event(s,'pass',from,to);s.pending=null;return true;
}
function updatePassPlan(s){
  const b=s.ball,pass=s.pending;if(!pass)return;
  if(b.owner!==pass.from){s.pending=null;return;}
  const p=s.players[pass.from],q=s.players[pass.to];
  if(pass.stage==='align'){
    // Track a moving receiver until the plant foot is set, then lock the passing direction.
    pass.face=heading(p,{x:pass.aimX,z:pass.aimZ});
    if((pass.kind!=='shot'&&distance(q,{x:pass.aimX,z:pass.aimZ})>5.5)||s.time-pass.began>4.2){s.pending=null;b.holdSince=s.time-1;return;}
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
  if(s.rules)s.rules.offside=[];
  if(b.mode==='pass'&&from>=0){
    if(team(from)===t){s.stats.completed[t]++;if(s.players[from].individual)s.players[from].individual.completed++;event(s,'receive',i,from);}
    else{s.stats.interceptions[t]++;event(s,'intercept',i,from);}
  }else{s.stats.recoveries[t]++;event(s,kind,i,previous);}
  b.owner=i;b.receiver=-1;b.lastTouch=i;b.passFrom=-1;b.mode='owned';b.claimant=-1;b.holdSince=s.time;b.trapUntil=s.time+.40*(s.players[i].profile?clamp(1.48-effective(s.players[i],'control')*.006,.89,1.48):1);
  b.vx*=.22;b.vz*=.22;b.y=BALL_RADIUS;b.vy=0;s.pending=null;
  // Start at contact phase: no artificial pre-trap pose before a real capture.
  const a=s.actions[i],at=s.time-a.start;
  if(a.kind!==ACTION.trap||at<.05||at>.35)setAction(s,i,ACTION.trap,s.time-TRAP_CONTACT);
}
function contestOwned(s){
 const b=s.ball,owner=b.owner;
 if(owner<0||owner%11===0||s.time-b.holdSince<.58||s.time<b.trapUntil)return;
 const defender=s.tactics.press[1-team(owner)];
 if(defender<0||s.players[defender].dismissed||s.actions[defender].kind)return;
 const p=s.players[defender],op=s.players[owner],d=distance(p,b);
 if(d>defensiveReach(p,.76)+(s.rules?.phase ? .25:0)||distance(p,op)<.58||Math.abs(angleDelta(p.heading,heading(p,b)))>1.10)return;
 // Controlled reach only. Trap starts at contact, ball remains where it was.
 if(p.profile){
  if(s.time<p.nextChallengeAt)return;
  p.nextChallengeAt=s.time+.65;
  if(s.rules){const verdict=challengeDecision(s,defender,owner);if(verdict.called){recordRule(s,'foul',team(defender),defender,owner);discipline(s,defender,verdict.card);const kind=inPenaltyArea(team(defender),op.x,op.z)?'penalty':'freeKick';ruleRestart(s,kind,team(owner),op.x,op.z,owner);if(activeCounts(s).some(n=>n<7))finishMatch(s,'abandoned');return;}}
  if(seededUnit(s.challengeSerial++,defender,2)>challengeChance(p,op))return;
 }
 s.stats.steals[team(defender)]++;if(p.individual)p.individual.steals++;capture(s,defender,'challenge');s.dribblePlan=null;
}
function awardOnTarget(s){
 const b=s.ball;if(b.mode==='shot'&&!b.countedOnTarget&&b.passFrom>=0){s.stats.onTarget[team(b.passFrom)]++;b.countedOnTarget=true;}
}
function goalScored(s,hit){
 const b=s.ball,scoring=hit.sign>0?0:1,scorer=b.lastTouch;
 awardOnTarget(s);s.stats.goals[scoring]++;if(scorer>=0&&team(scorer)===scoring&&s.players[scorer].individual)s.players[scorer].individual.goals++;
 b.owner=-1;b.receiver=-1;b.mode='goal';b.x=hit.x;b.y=hit.y;b.z=hit.z;
 s.pending=null;s.restart=null;s.goal={team:scoring,scorer,until:s.time+2.5,...(s.lineup&&scorer>=0?{scorerIdentity:{...s.players[scorer].identity,role:roleFor(s,scorer)}}:{})};
 event(s,'goal',scorer);s.event.team=scoring;
}
function resetKickoff(s,t=1-s.goal.team){
 const active=Array.from({length:11},(_,i)=>t*11+i).filter(i=>!s.players[i].dismissed),kicker=(!s.lineup&&!s.rules?t*11+9:active.find(i=>roleType(s,i)==='striker'))??active.find(i=>i%11!==0)??t*11,sg=side(kicker),fresh=createDrill();
 if(s.rules)s.rules.offside=[];
 applyQueuedSubs(s,'kickoff');
 for(let i=0;i<PLAYERS;i++){
   const p=s.players[i],q=fresh.players[i],dir=side(i);
   if(s.lineup&&!isDefaultShape(s,team(i))){
     const role=ROLE_INFO[roleFor(s,i)];Object.assign(p,q,{x:dir*Math.min(role.type==='attackingMid'?-8:-3,role.x),z:dir*role.z,baseX:dir*role.x,baseZ:dir*role.z});
   }else Object.assign(p,q,{x:dir*Math.min(-3,dir*q.x),z:q.z});
 }
 const p=s.players[kicker];p.x=-sg*.55;p.z=-sg*.12;p.heading=sg*Math.PI/2;
 const b=s.ball;
 Object.assign(b,{x:0,z:0,y:BALL_RADIUS,vx:0,vz:0,vy:0,owner:kicker,receiver:-1,lastTouch:kicker,passFrom:-1,mode:'owned',holdSince:s.time,trapUntil:s.time+.30,claimant:-1,travel:0});
 s.pending=null;s.previousPasser=-1;s.goal=null;s.resetSerial++;refreshFits(s);
 s.dribblePlan=null;const previous=s.tactics;s.tactics=createTactics(s);s.tactics.replans=previous.replans;s.tactics.changes=previous.changes;s.tactics.transitions=[...previous.transitions];s.tactics.pressTime=[...previous.pressTime];s.tactics.runTime=[...previous.runTime];updateTactics(s,0,true);
 for(let i=0;i<PLAYERS;i++)s.actions[i]={kind:0,start:0};
 event(s,'kickoff',kicker);
}
function outOfPlay(s,old=s.ball){
 if(s.rules){const d=boundaryDecision(old,s.ball,s.ball.lastTouch);if(d){s.stats.out++;ruleRestart(s,d.kind,d.team,d.x,d.z);return;}}
  const b=s.ball,last=b.lastTouch,t=last>=0?1-team(last):0;
  b.x=clamp(b.x,-FIELD_X+.15,FIELD_X-.15);b.z=clamp(b.z,-FIELD_Z+.15,FIELD_Z-.15);
  b.vx=b.vz=b.vy=0;b.y=BALL_RADIUS;b.owner=-1;b.receiver=-1;b.mode='restart';b.passFrom=-1;s.pending=null;
  const restart=position(b.x,b.z);let pick=t*11;
  for(let i=t*11+1;i<t*11+11;i++)if(distance(s.players[i],restart)<distance(s.players[pick],restart))pick=i;
  // Simplified neutral reset at the boundary, not an authentic throw-in/corner.
  s.restart={player:pick,x:restart.x,z:restart.z,began:s.time};s.stats.out++;event(s,'out',last,pick);
}
function integrateFree(s,dt){
  const b=s.ball,ax=b.x,az=b.z,oldY=b.y,old={x:ax,y:oldY,z:az};
  const speed=length(b.vx,b.vz),ground=b.y<=BALL_RADIUS+.0001;
  const next=Math.max(0,speed-(ground&&b.vy<=0?ROLL_DECEL:.42)*dt);
  if(speed>1e-8){const r=next/speed;b.vx*=r;b.vz*=r;}
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  if(b.y>BALL_RADIUS||b.vy>0){b.y+=b.vy*dt-.5*9.81*dt*dt;b.vy-=9.81*dt;if(b.y<BALL_RADIUS){b.y=BALL_RADIUS;b.vy=Math.abs(b.vy)>.65?-b.vy*.20:0;}}
  b.travel+=length(b.x-ax,b.z-az);
  if(b.mode==='goal'){
    // Net absorbs the ball behind the goal plane. Goal remains attributed only once.
    const sg=s.goal.team===0?1:-1;
    b.x=clamp(b.x*sg,FIELD_X+BALL_RADIUS,FIELD_X+GOAL_DEPTH-BALL_RADIUS)*sg;
    b.z=clamp(b.z,-GOAL_HALF+BALL_RADIUS,GOAL_HALF-BALL_RADIUS);
    b.y=clamp(b.y,BALL_RADIUS,GOAL_HEIGHT-BALL_RADIUS);
    b.vx*=.62;b.vz*=.62;b.vy*=.62;return;
  }
  const shot=b.mode==='shot',goal=goalCrossing(old,b),frame=frameCollision(old,b),boundary=s.rules?boundaryDecision(old,b,b.lastTouch):null;
  // Compare swept events in segment order. Contact is not allowed after the goal line.
  let best=null;
  for(let i=0;i<PLAYERS;i++){
    if(s.players[i].dismissed||i===b.passFrom&&s.time-b.looseSince<.38)continue;
    const p=s.players[i],keeper=i%11===0,cross=pointSegment(p.x,p.z,ax,az,b.x,b.z);
    const y=oldY+(b.y-oldY)*cross.t,defending=shot&&keeper&&team(i)!==team(b.passFrom);
    const react=defending&&s.time-b.looseSince>keeperReaction(p,.13);
    const reach=defending?keeperReach(p,react?1.00:.69):i===b.receiver?controlReach(p,.85):shot?defensiveReach(p,.46):b.mode==='pass'&&team(i)!==team(b.passFrom)?defensiveReach(p,.65):controlReach(p,.65);
    if(cross.distance>reach||y>(defending?keeperReach(p,1.94):shot?.98:.36))continue;
    if(!defending&&!shot&&Math.min(oldY,b.y)>.36)continue;
    const score=cross.t+cross.distance*.14-(i===b.receiver?.025:0);
    if(!best||score<best.score)best={i,score,t:cross.t,y,defending};
  }
  if(frame&&(!goal||frame.t<=goal.t)&&(!best||frame.t<=best.t)&&(!boundary||frame.t<=boundary.time)){
    const {nx,ny,nz,axis}=frame,r=BALL_RADIUS+POST_RADIUS+.005;
    const dot=b.vx*nx+b.vy*ny+b.vz*nz;
    b.x=axis.x+nx*r;b.y=Math.max(BALL_RADIUS,axis.y+ny*r);b.z=axis.z+nz*r;
    if(dot<0){b.vx=(b.vx-2*dot*nx)*.68;b.vy=(b.vy-2*dot*ny)*.68;b.vz=(b.vz-2*dot*nz)*.68;}
    if(shot){s.stats.woodwork[team(b.passFrom)]++;event(s,'woodwork',b.passFrom);}
    b.mode='loose';b.receiver=-1;b.claimant=-1;b.looseSince=s.time;return;
  }
  if(goal&&(!best||goal.t<best.t)&&(!boundary||goal.t<=boundary.time+1e-6)){
    goalScored(s,goal);return;
  }
  if(boundary&&(!best||boundary.time<best.t)){outOfPlay(s,old);return;}
  if(best){
    const i=best.i,remain=1-best.t;
    b.x=ax+(b.x-ax)*best.t;b.z=az+(b.z-az)*best.t;b.y=best.y;
    if(s.rules?.offside.includes(i)){recordRule(s,'offside',team(i),i);ruleRestart(s,'indirectFreeKick',1-team(i),b.x,b.z);return;}
    if(shot&&best.defending){
      const shooter=b.passFrom,t=team(i),p=s.players[i],local=(b.x-p.x)*Math.cos(p.heading)-(b.z-p.z)*Math.sin(p.heading);
      awardOnTarget(s);s.stats.saves[t]++;if(p.individual)p.individual.saves++;
      // Low, controlled saves can be held. Strong or elevated shots are parried into play.
      if(speed<keeperReach(p,18)&&best.y<.60&&distance(p,b)<keeperReach(p,.72)){capture(s,i,'save');event(s,'save',i,shooter);}
      else{
        b.vx=side(i)*Math.max(3.8,Math.abs(b.vx)*.23);b.vz=(local>=0?1:-1)*(2.5+Math.abs(b.vz)*.2)*(-Math.sin(p.heading));b.vy=1.4;
        b.owner=-1;b.receiver=-1;b.mode='loose';b.passFrom=i;b.lastTouch=i;b.claimant=-1;b.looseSince=s.time;
        event(s,'save',i,shooter);
      }
      const kind=local>=0?ACTION.saveRight:ACTION.saveLeft;setAction(s,i,kind,s.time-.32);return;
    }
    if(shot){
      const shooter=b.passFrom,t=team(i);
      if(t!==team(shooter)){s.stats.blocks[t]++;event(s,'block',i,shooter);}
      b.vx*=-.24;b.vz+=side(i)*1.8;b.vy=.8;b.owner=-1;b.receiver=-1;b.mode='loose';b.passFrom=i;b.lastTouch=i;b.claimant=-1;b.looseSince=s.time;return;
    }
    b.x+=b.vx*remain*dt*.22;b.z+=b.vz*remain*dt*.22;capture(s,i,'recover');return;
  }
  if(Math.abs(b.x)>FIELD_X+BALL_RADIUS||Math.abs(b.z)>FIELD_Z+(s.rules?BALL_RADIUS:0)){outOfPlay(s,old);return;}
  if((b.mode==='pass'||b.mode==='shot')&&next<.38){b.mode='loose';b.claimant=-1;b.receiver=-1;event(s,'loose',b.lastTouch);}
}
function prepareReceive(s){
  const b=s.ball,i=b.receiver;if(b.mode!=='pass'||i<0||s.actions[i].kind)return;
  const p=s.players[i],v=length(b.vx,b.vz);
  if(v<1.2||p.speed>2.0||b.y>.30)return;
  const sweep=pointSegment(p.x,p.z,b.x,b.z,b.x+b.vx*.22,b.z+b.vz*.22);
  if(sweep.distance<controlReach(p,.78)&&distance(p,b)<v*.22+controlReach(p,.85)){
    const eta=clamp(sweep.t*.22-.04,0,.20);
    setAction(s,i,ACTION.trap,s.time+eta-TRAP_CONTACT);
  }
}
function clearActions(s){
  for(let i=0;i<PLAYERS;i++){
    const a=s.actions[i],duration=actionDuration(a.kind);
    if(a.kind&&s.time-a.start>=duration)s.actions[i]={kind:0,start:0};
  }
}
export function applyManagerTactic(s,t,id){
  const revision=s.manager.revision,ok=setTeamPreset(s,t,id);
  if(ok&&s.manager.revision!==revision)updateTactics(s,0);
  return ok;
}
export function applyFormation(s,t,id){
 const revision=s.lineup?.revision,ok=setFormation(s,t,id);
 if(ok&&s.lineup.revision!==revision)updateTactics(s,0);
 return ok;
}
export function applyRoleSwap(s,t,a,b){
 const ok=swapRoles(s,t,a,b);if(ok)updateTactics(s,0);return ok;
}
export function requestSubstitution(s,t,slot,incoming,outgoing){if(['fulltime','abandoned'].includes(s.rules?.phase))return {ok:false,reason:'finished'};return queueSub(s,t,slot,incoming,outgoing);}
export function cancelSubstitution(s,t,slot){return cancelSub(s,t,slot);}
export function stepBallDrill(s,dt=DT){
  if(dt>DT+1e-9){const n=Math.ceil(dt/DT);for(let i=0;i<n;i++)stepBallDrill(s,dt/n);return s;}
  if(!(dt>0)||['fulltime','abandoned'].includes(s.rules?.phase))return s;
  if(s.rules?.phase==='halftime'){s.time+=dt;s.tick++;if(s.lineup?.queue.length){s.ball.mode='restart';s.restart={kind:'interval'};if(applyQueuedSubs(s,'restart').length)s.resetSerial++;s.restart=null;s.ball.mode='interval';}if(s.time>=s.rules.resumeAt){Object.assign(s.rules,{phase:'second',half:2,elapsed:0,added:0,dead:0,locked:false});resetKickoff(s,1);s.ballX=s.ball.x;s.ballZ=s.ball.z;}return s;}
  s.time+=dt;s.tick++;refreshFits(s);clearActions(s);prepareReceive(s);
  const b=s.ball;
  if(s.rules&&advanceClock(s,dt)){finishMatch(s,s.rules.half===1?'halftime':'fulltime');return s;}
  if(s.rules&&s.restart?.kind){stepRuleRestart(s);s.ballX=b.x;s.ballZ=b.z;return s;}
  if(s.goal){
    if(s.time>=s.goal.until)resetKickoff(s);
    else {movePlayers(s,s.players.map(p=>({x:p.x,z:p.z,face:p.heading,speedCap:0})),dt);integrateFree(s,dt);}
    s.ballX=b.x;s.ballZ=b.z;return s;
  }
  if(s.restart&&b.mode==='restart'){
    const batch=applyQueuedSubs(s,'restart');
    if(batch.length){s.restart.subHoldUntil=s.time+1.6;s.resetSerial++;}
    if(s.time<(s.restart.subHoldUntil??0)){
      movePlayers(s,s.players.map(p=>({x:p.x,z:p.z,face:p.heading,speedCap:0})),dt);
      s.ballX=b.x;s.ballZ=b.z;return s;
    }
  }
  planPass(s);const goals=formationGoals(s,dt);
  if(s.restart){
    const p=s.players[s.restart.player],target={x:clamp(b.x,-51,51),z:clamp(b.z,-31.5,31.5)};
    // Give the restart taker a clear lane even near a goalkeeper and the goalpost.
    for(let i=0;i<PLAYERS;i++){
      if(i===s.restart.player)continue;
      const q=s.players[i],d=distance(q,target);
      if(d<5.4){const dx=q.x-target.x,dz=q.z-target.z;
        goals[i]={...position(target.x+(d>.01?dx/d:-Math.sign(b.x))*5.8,target.z+(d>.01?dz/d:1)*5.8),speedCap:3.8};}
    }
    // Walk to the stationary boundary ball, then recover it. No player teleport.
    goals[s.restart.player]={x:clamp(b.x,-51,51),z:clamp(b.z,-31.5,31.5),speedCap:4.5};
    if(distance(p,target)<1.45||(s.time-s.restart.began>7&&distance(p,target)<3.2)){
      // Roll the ball into reachable play with a short inward velocity, rather than teleporting.
      const dx=s.restart.x-b.x,dz=s.restart.z-b.z,d=length(dx,dz);
      const speed=clamp(Math.sqrt(2*ROLL_DECEL*d+1.5),1.2,5.5);
      b.mode='loose';b.claimant=-1;b.vx=d>.01?dx/d*speed:0;b.vz=d>.01?dz/d*speed:0;b.looseSince=s.time;
      b.lastTouch=s.restart.player;s.restart=null;event(s,'restart',b.lastTouch);
    }
  }
  movePlayers(s,goals,dt);
  if(b.mode==='owned'){
    const old={x:b.x,z:b.z};integrateOwned(s,dt);contestOwned(s);if(s.rules&&['restart','interval'].includes(b.mode)){s.ballX=b.x;s.ballZ=b.z;return s;}updatePassPlan(s);
    if(Math.abs(b.x)>FIELD_X+BALL_RADIUS||Math.abs(b.z)>FIELD_Z+(s.rules?BALL_RADIUS:0))outOfPlay(s,old);
    else if(b.owner>=0&&!s.pending&&s.event.type!=='dribble'&&s.time>=b.trapUntil){event(s,'dribble',b.owner);}
  }else if(b.mode!=='restart'){integrateFree(s,dt);}
  s.ballX=b.x;s.ballZ=b.z;return s;
}
export function ballSnapshot(s){
  const base=snapshot(s),b=s.ball,actions=new Float32Array(PLAYERS*2);
  s.actions.forEach((a,i)=>{actions[i*2]=a.kind;actions[i*2+1]=a.start;});
  const mirror=s.rules?.half===2?-1:1;if(mirror<0){for(let i=0;i<PLAYERS;i++){base.positions[i*7]*=-1;base.positions[i*7+1]*=-1;base.positions[i*7+2]+=Math.PI;}base.ballX*=-1;base.ballZ*=-1;}
  return {...base,rules:rulesSnapshot(s),mode:'ball',ballY:b.y,ballVX:mirror*b.vx,ballVZ:mirror*b.vz,owner:b.owner,receiver:b.receiver,ballMode:b.mode,resetSerial:s.resetSerial,goal:s.goal?{...s.goal}:null,tactics:tacticsSnapshot(s),manager:managerSnapshot(s),abilities:abilitySnapshot(s),lineup:lineupSnapshot(s),actions,event:{...s.event},stats:structuredClone(s.stats)};
}
// Stopped-play cut places the ball and taker; the actual launch uses the existing kick physics.
export function ruleRestart(s,kind,t,x,z,victim=-1){
 const sg=t===0?1:-1,b=s.ball;
 if(kind==='penalty'){x=sg*(FIELD_X-11);z=0;}
 x=clamp(x,-FIELD_X+.12,FIELD_X-.12);z=clamp(z,-FIELD_Z+.12,FIELD_Z-.12);
 Object.assign(b,{x,z,y:BALL_RADIUS,vx:0,vy:0,vz:0,owner:-1,receiver:-1,passFrom:-1,claimant:-1,mode:'restart'});
 s.pending=null;s.goal=null;s.rules.offside=[];s.restart={kind,team:t,x,z,victim,began:s.time,setup:false};recordRule(s,kind,t,victim);event(s,kind,victim);s.event.team=t;
}
function setupRestart(s,r){
 const t=r.team,sg=t===0?1:-1,point={x:r.x,z:r.z},active=s.players.map((p,i)=>({p,i})).filter(({p,i})=>team(i)===t&&!p.dismissed);
 const ordered=active.filter(({i})=>i%11!==0).sort((a,b)=>distance(a.p,point)-distance(b.p,point));
 const pick=r.kind==='goalKick'?active[0]:r.kind==='penalty'?(ordered.find(({i})=>roleType(s,i)==='striker')??ordered[0]):(ordered.find(({i})=>i===r.victim)??ordered[0]);
 const i=pick.i,p=pick.p,shoot=r.kind==='penalty'||(r.kind==='freeKick'&&sg*r.x>27&&Math.abs(r.z)<20);
 const eligible=active.filter(({i:j,p:q})=>j!==i&&distance(q,point)>=4&&distance(q,point)<38);
 const inward={x:clamp(r.x+sg*9,-43,43),z:clamp(r.z,-20,20)},target=eligible.sort((a,b)=>distance(a.p,inward)-distance(b.p,inward))[0]??active.find(({i:j})=>j!==i);
 if(!shoot&&distance(target.p,point)<3){target.p.x=inward.x;target.p.z=inward.z;}
 const aim=shoot?{x:sg*(FIELD_X+BALL_RADIUS+.02),z:(s.rules.serial%2?1:-1)*2.35}:{x:clamp(target.p.x,-49,49),z:clamp(target.p.z,-30,30)};
 if(!shoot&&distance(aim,point)<3)Object.assign(aim,inward);
 const h=heading(point,aim);
 for(let j=0;j<PLAYERS;j++){
  const q=s.players[j];q.speed=0;s.actions[j]={kind:0,start:0};if(j===i||q.dismissed)continue;
  if(r.kind==='penalty'){
   if(j===(1-t)*11){q.x=sg*(FIELD_X-.1);q.z=0;q.heading=-sg*Math.PI/2;continue;}
   q.x=sg*Math.min(sg*q.x,FIELD_X-16.7);if(sg*q.x>sg*r.x-9.3&&Math.abs(q.z-r.z)<9.3)q.x=r.x-sg*9.4;
  }else if(r.kind==='goalKick'&&team(j)!==t&&inPenaltyArea(t,q.x,q.z)){q.x=-sg*(FIELD_X-16.8);}
  else if(team(j)!==t){const min=r.kind==='throwIn'?2.05:9.2,d=distance(q,point);if(d<min){const h=Math.atan2(q.x-r.x,q.z-r.z);q.x=clamp(r.x+Math.sin(h)*min,-51.8,51.8);q.z=clamp(r.z+Math.cos(h)*min,-33.3,33.3);if(distance(q,point)<min-.05)q.x=clamp(r.x-Math.sign(r.x||sg)*min,-51.8,51.8);}}
 }
 Object.assign(p,{x:point.x-Math.sin(h)*.55-Math.cos(h)*(-.12),z:point.z-Math.cos(h)*.55+Math.sin(h)*(-.12),heading:h,speed:0});
 r.pass={from:i,to:shoot?-1:target.i,aimX:aim.x,aimZ:aim.z,aimY:.85,kind:shoot?'shot':'pass',restartKind:r.kind};
 r.player=i;r.setup=true;r.kickAt=s.time+1.4;s.resetSerial++;
}
function stepRuleRestart(s){
 const r=s.restart,b=s.ball,batch=applyQueuedSubs(s,'restart');if(!r.setup||batch.length)setupRestart(s,r);
 if(s.time>=r.kickAt-KICK_CONTACT&&r.kind!=='throwIn'&&!s.actions[r.player].kind)setAction(s,r.player,ACTION.kick,r.kickAt-KICK_CONTACT);
 if(s.time<r.kickAt)return;
 // Throw-in uses a raised ball release; a dedicated hand-throw skeletal clip is not yet authored.
 if(r.kind==='throwIn')b.y=1.8;
 if(launch(s,r.pass)){if(r.kind==='throwIn')b.vy=1.0;s.restart=null;}
 else {r.setup=false;}
}
function finishMatch(s,phase){
 const r=s.rules;r.phase=phase;Object.assign(s.ball,{mode:'interval',owner:-1,receiver:-1,vx:0,vz:0,vy:0});s.pending=null;s.restart=null;s.goal=null;r.offside=[];
 for(const p of s.players)p.speed=0;s.actions=s.actions.map(()=>({kind:0,start:0}));
 recordRule(s,phase,-1);event(s,phase,-1);
 if(phase==='halftime'){r.resumeAt=s.time+2.5;/* permit queued changes at the halftime dead-ball cut */s.ball.mode='restart';s.restart={kind:'interval'};applyQueuedSubs(s,'restart');s.restart=null;s.ball.mode='interval';}
 else r.result=matchResult(s);
}
