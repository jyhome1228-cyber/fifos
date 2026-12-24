import assert from 'node:assert/strict';
import {createBallDrill,stepBallDrill,applyManagerTactic,ballSnapshot,BALL_RADIUS} from './ball-motion.mjs';
import {managerSnapshot,TACTIC_PRESETS,PRESET_IDS} from './manager-tactics.mjs';
import {DT,LIMITS,angleDelta,PLAYERS} from './motion.mjs';
const physical=s=>({time:s.time,tick:s.tick,reset:s.resetSerial,players:structuredClone(s.players),ball:structuredClone(s.ball),stats:structuredClone(s.stats),pending:structuredClone(s.pending),event:{...s.event}});
const sum=a=>a.reduce((x,y)=>x+y,0);
const initial=createBallDrill();
for(let i=0;i<240;i++)stepBallDrill(initial);
const exact=physical(initial);
// Same live physical state; manager order must not alter score, time, momentum, ball or pending action.
const differently=PRESET_IDS.map(id=>{
 const s=structuredClone(initial);
 assert.equal(applyManagerTactic(s,0,id),true);assert.deepEqual(physical(s),exact);
 assert.equal(s.manager.presets[0],id);assert.equal(s.manager.presets[1],'balanced');
 const mark=(s.tactics.shape[2].x+s.tactics.shape[3].x)*.5;
 const pos=managerSnapshot(s).shape[0];assert.equal(pos.line,managerSnapshot(initial).shape[0].line);
 return {id,s,mark};
});
assert.ok(differently[0].mark<differently[1].mark&&differently[1].mark<differently[2].mark,'Different line targets before any physical movement');
const paired=differently.map(({id,s,mark})=>{
 let line=0,width=0,press=0,travel=0;
 for(let i=0;i<160;i++){
   const old=s.players.map(p=>({...p}));stepBallDrill(s);const snap=managerSnapshot(s).shape[0];
   line+=snap.line;width+=snap.width;press+=snap.pressSpeed;
   for(let j=0;j<11;j++)travel+=Math.hypot(s.players[j].x-old[j].x,s.players[j].z-old[j].z);
 }
 assert.equal(s.tick,initial.tick+160);assert.equal(s.resetSerial,initial.resetSerial);
 return {id,mark,meanLine:+(line/160).toFixed(2),meanWidth:+(width/160).toFixed(2),meanPress:+(press/160).toFixed(2),travel:+travel.toFixed(2),positions:ballSnapshot(s).positions};
});
assert.ok(paired[2].meanLine-paired[0].meanLine>5);
assert.ok(paired[2].meanWidth-paired[0].meanWidth>3);
assert.notDeepEqual(paired[0].positions,paired[2].positions);
console.log('Paired 8-second physical match branches, same live tick',JSON.stringify(paired.map(({positions,...x})=>x)));

// Invalid or repeated command is safe, and the two teams' choices are independent.
const s=structuredClone(initial),old=physical(s);
assert.equal(applyManagerTactic(s,0,'__proto__'),false);assert.equal(applyManagerTactic(s,2,'attacking'),false);
assert.equal(applyManagerTactic(s,0,'balanced'),true);assert.equal(s.manager.revision,0);
assert.equal(applyManagerTactic(s,1,'defensive'),true);assert.equal(applyManagerTactic(s,0,'attacking'),true);
assert.equal(applyManagerTactic(s,0,'attacking'),true);
assert.deepEqual(s.manager.presets,['attacking','defensive']);assert.equal(s.manager.revision,2);assert.deepEqual(s.manager.changes,[1,1]);assert.deepEqual(physical(s),old);
const snapshot=ballSnapshot(s);assert.deepEqual(snapshot.manager.presets,['attacking','defensive']);

// Goal/kickoff must retain live settings, even when instructed during celebration.
const score=createBallDrill();
Object.assign(score.ball,{x:52.2,y:.6,z:1.9,vx:24,vz:0,vy:0,mode:'shot',owner:-1,receiver:-1,lastTouch:9,passFrom:9,looseSince:0,countedOnTarget:false,onTarget:true});
score.stats.shots[0]=1;stepBallDrill(score);assert.equal(score.ball.mode,'goal');assert.deepEqual(score.stats.goals,[1,0]);
const pre=physical(score);assert.ok(applyManagerTactic(score,1,'attacking'));assert.deepEqual(physical(score),pre);
for(let i=0;i<60;i++)stepBallDrill(score);
assert.deepEqual(score.manager.presets,['balanced','attacking']);assert.deepEqual(score.stats.goals,[1,0]);assert.equal(score.resetSerial,1);

// Loose ball in the far touchline strip is recoverable without snapping or restarting.
const edge=createBallDrill();
Object.assign(edge.ball,{x:.55,z:-32.66,y:BALL_RADIUS,vx:0,vz:0,vy:0,mode:'loose',owner:-1,receiver:-1,lastTouch:7,passFrom:7,looseSince:0,claimant:-1});
Object.assign(edge.players[21],{x:.55,z:-29.5,heading:Math.PI,speed:0});
let recovered=false;
for(let i=0;i<250;i++){stepBallDrill(edge);if(edge.ball.owner>=0){recovered=true;break;}}
assert.ok(recovered,'Touchline ball must remain playable');

function longRun(id,switches=false){
 const s=createBallDrill();applyManagerTactic(s,0,id);let line=0,width=0,advanced=0,pressTime=0,runTime=0,attackTime=0,seq=0,last=0,maxGap=0,minGap=Infinity,orders=0;
 const order=['defensive','attacking','balanced'];
 for(let i=0;i<18000;i++){
  if(switches&&i%2400===500){
   const n=Math.floor(i/2400),before=physical(s),prev=s.manager.revision;
   assert.ok(applyManagerTactic(s,n%2,order[n%3]));assert.deepEqual(physical(s),before);orders+=s.manager.revision-prev;
  }
  const prior=s.players.map(p=>({...p})),reset=s.resetSerial;stepBallDrill(s);const shape=managerSnapshot(s).shape[0];line+=shape.line;width+=shape.width;advanced+=shape.advanced;
  if(s.tactics.press[0]>=0)pressTime+=DT;if(s.tactics.runs[0]>=0)runTime+=DT;
  if(['build','advance','final','counter'].includes(s.tactics.phase[0]))attackTime+=DT;
  if(seq!==s.event.seq){seq=s.event.seq;maxGap=Math.max(maxGap,s.time-last);last=s.time;}
  for(let j=0;j<PLAYERS;j++){
   const p=s.players[j],q=prior[j];assert.ok([p.x,p.z,p.speed,p.heading].every(Number.isFinite));
   assert.ok(Math.abs(p.x)<=52.25&&Math.abs(p.z)<=33.75&&p.speed<=LIMITS.speed+.0001);
   if(reset===s.resetSerial){assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<=LIMITS.speed*DT+1e-6);assert.ok(Math.abs(angleDelta(q.heading,p.heading)/DT)<=LIMITS.yaw+1e-6);}
   for(let k=j+1;k<PLAYERS;k++)minGap=Math.min(minGap,Math.hypot(p.x-s.players[k].x,p.z-s.players[k].z));
  }
 }
 assert.ok(maxGap<20&&s.time-last<20,'No stationary or out-of-play deadlock');
 assert.ok(minGap>.55,'Player separation '+minGap);
 assert.ok(sum(s.stats.attempts)>60&&sum(s.stats.shots)>4&&sum(s.stats.goals)>0);
 if(switches){assert.ok(orders>=6);assert.equal(s.manager.revision,orders);}
 return {id,switches,orders,meanLine:+(line/18000).toFixed(2),meanWidth:+(width/18000).toFixed(2),meanAdvanced:+(advanced/18000).toFixed(2),pressSeconds:+pressTime.toFixed(1),runSeconds:+runTime.toFixed(1),runShare:+(runTime/attackTime*100).toFixed(1),shots:s.stats.shots,goals:s.stats.goals,passes:s.stats.attempts,steals:s.stats.steals,minGap:+minGap.toFixed(3),maxEventGap:+maxGap.toFixed(2),finalPresets:[...s.manager.presets]};
}
const results=PRESET_IDS.map(id=>longRun(id));
assert.ok(results[0].meanLine<results[1].meanLine&&results[1].meanLine<results[2].meanLine);
assert.ok(results[0].meanWidth<results[1].meanWidth&&results[1].meanWidth<results[2].meanWidth);
assert.ok(results[0].pressSeconds<results[1].pressSeconds&&results[1].pressSeconds<results[2].pressSeconds);
assert.ok(results[0].shots[0]<results[1].shots[0]&&results[1].shots[0]<results[2].shots[0]);
const live=longRun('balanced',true);
console.log('900-second preset and in-play switching tests',JSON.stringify([...results,live]));
