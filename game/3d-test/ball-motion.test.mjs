import assert from 'node:assert/strict';
import {createBallDrill,stepBallDrill,ballSnapshot,pointSegment,BALL_RADIUS,MAX_BALL_SPEED,ACTION,KICK_CONTACT} from './ball-motion.mjs';
import {DT,PLAYERS,STRIDE,LIMITS,angleDelta} from './motion.mjs';
assert.deepEqual(pointSegment(1,1,0,0,2,0),{distance:1,t:.5});
assert.equal(pointSegment(3,0,0,0,2,0).t,1);
const a=createBallDrill(),b=createBallDrill(),events=new Set();
let minGap=Infinity,maxBallSpeed=0,maxBallStep=0,lastEvent=0,passCount=0,trapCount=0,lastPlayTime=0,maxPlayGap=0,shotCount=0,goalCount=0,saveCount=0,stealCount=0,kickoffs=0,resetSerial=0;
for(let i=0;i<18000;i++){
 const old=a.players.map(p=>({...p})),prev={...a.ball};stepBallDrill(a);stepBallDrill(b);
 const ball=a.ball,move=Math.hypot(ball.x-prev.x,ball.z-prev.z),speed=Math.hypot(ball.vx,ball.vz);
 assert.ok([ball.x,ball.z,ball.y,ball.vx,ball.vz,ball.vy].every(Number.isFinite));
 assert.ok(Math.abs(ball.x)<=54.8&&Math.abs(ball.z)<=34&&ball.y>=BALL_RADIUS-1e-7);
 assert.ok(ball.owner>=-1&&ball.owner<PLAYERS&&ball.receiver>=-1&&ball.receiver<PLAYERS);
 assert.equal(ball.mode==='owned',ball.owner>=0);
 assert.ok(speed<=MAX_BALL_SPEED+.001);
 const cut=a.resetSerial!==resetSerial;resetSerial=a.resetSerial;
 if(!cut){assert.ok(move<=MAX_BALL_SPEED*DT+.22,'Unphysical ball displacement '+move);maxBallStep=Math.max(maxBallStep,move);}
 maxBallSpeed=Math.max(maxBallSpeed,speed);
 if(a.event.seq!==lastEvent){
   lastEvent=a.event.seq;events.add(a.event.type);
   if(['pass','shot','goal','kickoff','restart'].includes(a.event.type)){maxPlayGap=Math.max(maxPlayGap,a.time-lastPlayTime);lastPlayTime=a.time;}
   if(a.event.type==='pass'||a.event.type==='shot'){
     const at=a.actions[a.event.player];assert.equal(at.kind,ACTION.kick);
     assert.ok(a.time-at.start>=KICK_CONTACT-1e-7&&a.time-at.start<=KICK_CONTACT+DT+1e-7);
     assert.equal(ball.owner,-1);if(a.event.type==='pass')passCount++;else shotCount++;
   }
   if(a.event.type==='goal'){goalCount++;assert.equal(ball.mode,'goal');assert.ok(a.goal);assert.ok(Math.abs(ball.x)>=52.5+BALL_RADIUS-1e-6);assert.equal(a.stats.goals.reduce((x,y)=>x+y),goalCount);}
   if(a.event.type==='kickoff'){kickoffs++;assert.ok(cut);assert.equal(ball.x,0);assert.equal(ball.z,0);}
   if(a.event.type==='save'){saveCount++;assert.ok(a.event.player%11===0);assert.ok(a.actions[a.event.player].kind>=ACTION.saveLeft);}
   if(a.event.type==='challenge'){stealCount++;assert.notEqual(a.event.player<11,a.event.target<11);}
   if(['receive','intercept','recover','challenge'].includes(a.event.type)){
     assert.equal(ball.owner,a.event.player);assert.equal(a.actions[ball.owner].kind,ACTION.trap);trapCount++;
   }
 }
 for(let j=0;j<PLAYERS;j++){
   const p=a.players[j],q=old[j],acc=(p.speed-q.speed)/DT,yaw=Math.abs(angleDelta(q.heading,p.heading)/DT);
   assert.ok(Math.abs(p.x)<=52.25&&Math.abs(p.z)<=33.75&&p.speed<=LIMITS.speed+.00001);
   if(!cut)assert.ok(acc<=LIMITS.acceleration+1e-6&&acc>=-LIMITS.braking-1e-6&&yaw<=LIMITS.yaw+1e-6);
   for(let k=j+1;k<PLAYERS;k++)minGap=Math.min(minGap,Math.hypot(p.x-a.players[k].x,p.z-a.players[k].z));
 }
}
assert.deepEqual(ballSnapshot(a),ballSnapshot(b));
assert.ok(maxPlayGap<20&&a.time-lastPlayTime<20,'Ball drill stalled');
assert.ok(minGap>.65);assert.ok(stealCount>0);assert.equal(stealCount,a.stats.steals.reduce((x,y)=>x+y));assert.ok(shotCount>10&&goalCount>2&&saveCount>2);assert.equal(shotCount,a.stats.shots.reduce((x,y)=>x+y));assert.equal(goalCount,a.stats.goals.reduce((x,y)=>x+y));assert.equal(saveCount,a.stats.saves.reduce((x,y)=>x+y));assert.ok(kickoffs>=goalCount-1);assert.ok(a.stats.goals.every(x=>x>0));assert.ok(a.stats.attempts.every(x=>x>10)&&a.stats.completed.every(x=>x>5));
assert.ok(a.stats.interceptions.every(x=>x>0));assert.equal(passCount,a.stats.attempts[0]+a.stats.attempts[1]);assert.ok(trapCount>50);
assert.ok(a.stats.completed[0]+a.stats.completed[1]+a.stats.interceptions[0]+a.stats.interceptions[1]<=passCount);
assert.equal(ballSnapshot(a).positions.length,PLAYERS*STRIDE);assert.equal(ballSnapshot(a).actions.length,PLAYERS*2);
assert.ok(events.has('dribble')&&events.has('prepare')&&events.has('pass')&&events.has('receive')&&events.has('intercept'));
// Boundary restart is reachable on the short player field bounds, without teleporting players.
const restart=createBallDrill();Object.assign(restart.ball,{x:0,z:33.9,vx:0,vz:10,mode:'loose',owner:-1,receiver:-1,y:BALL_RADIUS});
stepBallDrill(restart);assert.equal(restart.ball.mode,'restart');assert.equal(restart.stats.out,1);
let resumed=false;for(let i=0;i<600;i++){stepBallDrill(restart);if(restart.ball.mode!=='restart'){resumed=true;break;}}assert.ok(resumed);
const x=createBallDrill(),y=createBallDrill();stepBallDrill(x,.1);stepBallDrill(y);stepBallDrill(y);assert.deepEqual(ballSnapshot(x),ballSnapshot(y));
console.log(JSON.stringify({seconds:900,players:PLAYERS,passes:passCount,completed:a.stats.completed,interceptions:a.stats.interceptions,recoveries:a.stats.recoveries,dribble:a.stats.dribble.map(x=>+x.toFixed(2)),maxBallSpeed:+maxBallSpeed.toFixed(3),maxBallStep:+maxBallStep.toFixed(3),minGap:+minGap.toFixed(3),trapCount,maxPlayGap:+maxPlayGap.toFixed(2),shots:a.stats.shots,onTarget:a.stats.onTarget,goals:a.stats.goals,saves:a.stats.saves,blocks:a.stats.blocks,woodwork:a.stats.woodwork,steals:a.stats.steals,transitions:a.tactics.transitions,kickoffs,restart:resumed,deterministic:true}));
