import assert from 'node:assert/strict';
import {createBallDrill,stepBallDrill,ballSnapshot,applyManagerTactic,applyFormation,applyRoleSwap,requestSubstitution,cancelSubstitution,BALL_RADIUS} from './ball-motion.mjs';
import {FORMATIONS,FORMATION_IDS,roleType,roleFor,fitFor,applyQueuedSubs,MAX_SUBS,lineupSnapshot} from './lineup.mjs';
import {DT,PLAYERS,LIMITS,angleDelta} from './motion.mjs';
const sum=a=>a.reduce((x,y)=>x+y,0),match=()=>createBallDrill({lineups:true});
const physics=s=>({players:s.players.map(({x,z,heading,speed,turn,accel,phase,identity,profile,energy,distanceRun,individual})=>({x,z,heading,speed,turn,accel,phase,identity,profile,energy,distanceRun,individual})),ball:structuredClone(s.ball),pending:structuredClone(s.pending),tick:s.tick,time:s.time,stats:structuredClone(s.stats),reset:s.resetSerial});
const s=match();for(let i=0;i<240;i++)stepBallDrill(s);
const start=physics(s);const branches=[];
for(const id of FORMATION_IDS){
 const x=structuredClone(s);assert.ok(applyFormation(x,0,id));assert.deepEqual(physics(x),start);assert.equal(x.lineup.formations[1],'4-3-3');
 assert.deepEqual(x.lineup.roles[0],FORMATIONS[id]);
 const shape=x.tactics.shape.slice(0,11).map(g=>[g.x,g.z,g.purpose]);
 for(let i=0;i<160;i++)stepBallDrill(x);
 assert.equal(x.tick,s.tick+160);assert.equal(x.resetSerial,s.resetSerial);assert.equal(new Set(x.players.map(p=>p.identity.id)).size,22);
 const travel=sum(x.players.slice(0,11).map((p,i)=>Math.hypot(p.x-s.players[i].x,p.z-s.players[i].z)));
 branches.push({id,shape,travel,positions:ballSnapshot(x).positions,fit:x.players.slice(0,11).map(p=>Math.round(p.roleFit*100))});
}
for(let i=0;i<branches.length;i++)for(let j=i+1;j<branches.length;j++){
 assert.notDeepEqual(branches[i].shape,branches[j].shape);
 assert.notDeepEqual(branches[i].positions,branches[j].positions);
}
assert.ok(branches[3].fit.some(x=>x<100));
console.log('Identical live state, 8 seconds after formation order',JSON.stringify(branches.map(({id,travel,fit})=>({id,travel:+travel.toFixed(2),fit}))));
assert.ok(applyFormation(s,1,'3-5-2'));assert.equal(s.lineup.formations[0],'4-3-3');assert.equal(s.lineup.roles[1].filter(r=>['CB','LCB','RCB'].includes(r)).length,3);
const before=physics(s);assert.ok(applyRoleSwap(s,0,2,9));assert.deepEqual(physics(s),before);assert.equal(roleFor(s,2),'ST');assert.equal(roleFor(s,9),'LCB');
assert.equal(applyRoleSwap(s,0,0,9),false);assert.equal(applyRoleSwap(s,0,2,12),false);assert.equal(applyFormation(s,0,'__proto__'),false);
const beforeMentality=physics(s),roleAssignments=structuredClone(s.lineup.roles);assert.ok(applyManagerTactic(s,1,'attacking'));assert.deepEqual(physics(s),beforeMentality);assert.deepEqual(s.lineup.roles,roleAssignments);
stepBallDrill(s);assert.equal(s.players[2].roleFit,fitFor('LCB','ST'));assert.equal(s.players[9].identity.shirt,10);

// Queue while ball is in play, never apply mid-action; validate GK restriction, id/slot/team,
// duplicate reservation, cancel/requeue, max five. Keep individual data grouped by identity.
const q=match();q.players[9].energy=.48;q.players[9].distanceRun=900;q.players[9].individual.shots=3;q.stats.shots[0]=3;
assert.equal(requestSubstitution(q,0,9,18,10).ok,true);
assert.equal(requestSubstitution(q,0,9,16,10).ok,false);
assert.equal(requestSubstitution(q,0,8,18,9).ok,false);
assert.equal(requestSubstitution(q,0,0,13,1).reason,'keeper');assert.equal(requestSubstitution(q,0,8,12,9).reason,'keeper');
assert.equal(requestSubstitution(q,0,8,16,99).reason,'stale');assert.equal(requestSubstitution(q,1,8,116,9).reason,'slot');
assert.ok(cancelSubstitution(q,0,9));assert.equal(q.lineup.queue.length,0);assert.ok(requestSubstitution(q,0,9,18,10).ok);
const queued=physics(q);assert.deepEqual(applyQueuedSubs(q,'restart'),[]);assert.deepEqual(physics(q),queued);
for(let i=0;i<10;i++)stepBallDrill(q);
assert.equal(q.players[9].identity.id,10);assert.equal(q.lineup.used[0],0);assert.equal(q.lineup.queue.length,1);
const archiveBefore=q.players[9].individual.shots;
// Actual goal crossing then kickoff cut, retaining original scorer's identity in the goal event.
Object.assign(q.ball,{x:52.2,y:.6,z:1.9,vx:24,vz:0,vy:0,mode:'shot',owner:-1,receiver:-1,lastTouch:9,passFrom:9,looseSince:0,countedOnTarget:false});
q.pending=null;stepBallDrill(q);assert.equal(q.ball.mode,'goal');assert.equal(q.goal.scorerIdentity.id,10);
assert.equal(q.lineup.used[0],0);assert.equal(q.lineup.queue.length,1);
for(let i=0;i<60;i++)stepBallDrill(q);
assert.equal(q.lineup.used[0],1);assert.equal(q.lineup.queue.length,0);assert.equal(q.players[9].identity.id,18);
assert.ok(q.players[9].energy>.998);assert.equal(q.lineup.archive[0].id,10);assert.equal(q.lineup.archive[0].individual.shots,archiveBefore);assert.equal(q.lineup.archive[0].individual.goals,1);
assert.equal(q.players[9].individual.shots,0);assert.equal(q.lineup.history[0].boundary,'kickoff');assert.equal(q.stats.goals[0],1);
assert.equal(requestSubstitution(q,0,9,18,18).reason,'bench');assert.equal(requestSubstitution(q,0,9,17,10).reason,'stale');
// Boundary restart event with actual free ball crossing touchline.
for(const [slot,id] of [[1,14],[2,13],[6,15],[8,17]])assert.ok(requestSubstitution(q,0,slot,id,q.players[slot].identity.id).ok);
assert.equal(requestSubstitution(q,0,7,16,q.players[7].identity.id).reason,'limit');
assert.ok(requestSubstitution(q,1,0,112,q.players[11].identity.id).ok===false); // wrong team slot
assert.ok(requestSubstitution(q,1,11,112,q.players[11].identity.id).ok);
Object.assign(q.ball,{x:0,z:33.95,y:.11,vx:0,vz:2,vy:0,owner:-1,mode:'loose',receiver:-1,lastTouch:9,passFrom:-1,claimant:-1});
q.pending=null;stepBallDrill(q);assert.equal(q.ball.mode,'restart');assert.equal(q.lineup.used[0],1);
const stationary=[q.ball.x,q.ball.z];stepBallDrill(q);assert.equal(q.lineup.used[0],5);assert.equal(q.lineup.used[1],1);assert.equal(q.lineup.lastBatch.items.length,5);
assert.equal(q.lineup.queue.length,0);assert.deepEqual([q.ball.x,q.ball.z],stationary);assert.ok(q.restart.subHoldUntil>q.time);assert.equal(q.lineup.history.at(-1).boundary,'restart');
assert.equal(requestSubstitution(q,0,7,16,q.players[7].identity.id).reason,'limit');
assert.equal(new Set(q.players.map(p=>p.identity.id)).size,22);assert.equal(new Set(q.lineup.archive.map(p=>p.id)).size,6);
assert.equal(q.lineup.archive.some(p=>q.players.some(a=>a.identity.id===p.id)),false);
for(let i=0;i<500&&q.ball.mode==='restart';i++)stepBallDrill(q);assert.notEqual(q.ball.mode,'restart');
assert.equal(match().lineup.archive.length,0);
console.log('PASS substitutions: queued, cancellation, goal cut, boundary hold, limits, GK replacement, identity archive');

// Real matches under all 4 formations and a 15-minute changing-formation/bench drill.
function play(id,live=false){
 const x=match();applyFormation(x,0,id);applyFormation(x,1,id==='3-5-2'?'4-2-3-1':'3-5-2');let min=Infinity,last=0,seq=0,gap=0,changes=0;
 const beginning=performance.now();
 for(let tick=0;tick<18000;tick++){
  if(live&&tick%2400===100){const t=Math.floor(tick/2400)%2,b=physics(x);assert.ok(applyFormation(x,t,FORMATION_IDS[Math.floor(tick/2400)%4]));assert.deepEqual(physics(x),b);changes++;}
  if(live&&tick%2200===1200&&tick<10500){
   for(let t=0;t<2;t++){
    const order=Math.floor(tick/2200),slots=[9,1,2,6,8],idx=t*11+slots[order],bench=[18,14,13,15,17][order]+t*100;
    assert.ok(requestSubstitution(x,t,idx,bench,x.players[idx].identity.id).ok);
   }
  }
  const before=x.players.map(p=>[p.x,p.z,p.heading,p.speed]),reset=x.resetSerial;
  stepBallDrill(x);
  if(x.event.seq!==seq){seq=x.event.seq;gap=Math.max(gap,x.time-last);last=x.time;}
  assert.equal(new Set(x.players.map(p=>p.identity.id)).size,22);
  for(let j=0;j<22;j++){
   const p=x.players[j],prev=before[j];assert.ok([p.x,p.z,p.speed,p.energy,p.heading].every(Number.isFinite));assert.ok(p.speed<=LIMITS.speed+1e-6&&p.energy>=.25&&p.energy<=1&&Math.abs(p.x)<=52.25&&Math.abs(p.z)<=33.75);
   if(reset===x.resetSerial){assert.ok(Math.hypot(p.x-prev[0],p.z-prev[1])<=LIMITS.speed*DT+1e-6);assert.ok(Math.abs(angleDelta(prev[2],p.heading)/DT)<=LIMITS.yaw+1e-6);}
   for(let k=j+1;k<22;k++)min=Math.min(min,Math.hypot(p.x-x.players[k].x,p.z-x.players[k].z));
  }
 }
 for(let t=0;t<2;t++){
  const all=x.players.slice(t*11,t*11+11).map(p=>p.individual).concat(x.lineup.archive.filter(p=>p.id>=t*100&&p.id<(t+1)*100).map(p=>p.individual));
  for(const [key,total] of [['passes','attempts'],['completed','completed'],['shots','shots'],['steals','steals'],['saves','saves']])assert.equal(sum(all.map(p=>p[key])),x.stats[total][t]);
 }
 assert.ok(sum(x.stats.attempts)>40&&sum(x.stats.shots)>4);assert.ok(Math.max(gap,x.time-last)<30,'Game stall '+JSON.stringify({ball:x.ball,restart:x.restart,time:x.time,last,gap}));assert.ok(min>.5,'Minimum gap '+min);
 if(live){assert.deepEqual(x.lineup.used,[5,5]);assert.equal(x.lineup.archive.length,10);assert.equal(x.lineup.queue.length,0);}
 const result={id,live,formations:x.lineup.formations,changes,subs:x.lineup.used,passes:x.stats.attempts,shots:x.stats.shots,goals:x.stats.goals,minGap:+min.toFixed(3),eventGap:+Math.max(gap,x.time-last).toFixed(2),msPerTick:+((performance.now()-beginning)/18000).toFixed(3)};
 console.log('900-second real match',JSON.stringify(result));return result;
}
for(const id of FORMATION_IDS)play(id);
play('4-3-3',true);
console.log('PASS V8 formation movement and identity-safe substitutions');
