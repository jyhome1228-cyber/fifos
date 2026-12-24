import assert from 'node:assert/strict';
import {createBallDrill,stepBallDrill,applyManagerTactic,ballSnapshot,BALL_RADIUS,KICK_CONTACT} from './ball-motion.mjs';
import {createDrill,movePlayers,DT,LIMITS,PLAYERS,angleDelta} from './motion.mjs';
import {TEST_ROSTER,attachAbilities,normalizeProfile,updateCondition,abilitySnapshot,challengeChance,decisionDelay} from './player-abilities.mjs';
const sum=a=>a.reduce((x,y)=>x+y,0);
const avg=a=>sum(a)/a.length;
const attribute=(i,key,rating)=>TEST_ROSTER.map((p,j)=>j===i?{...p,[key]:rating}:p);
assert.equal(TEST_ROSTER.length,22);assert.equal(new Set(TEST_ROSTER.map(p=>JSON.stringify(p))).size,22);
assert.equal(normalizeProfile({pace:999,passing:-2,control:NaN},TEST_ROSTER[9]).pace,99);
assert.equal(normalizeProfile({passing:-2}).passing,1);
assert.throws(()=>attachAbilities(createDrill(),[]));
// Same player, identical physical start and command; only pace/acceleration or energy differs.
function run(grade,energy=1){
 const s=createDrill();attachAbilities(s,TEST_ROSTER.map((p,j)=>j===9?{...p,pace:grade,acceleration:grade}:p));
 s.players[9].energy=energy;
 Object.assign(s.players[9],{x:0,z:0,heading:Math.PI/2,speed:0});
 for(let i=0;i<22;i++)if(i!==9)Object.assign(s.players[i],{x:-40+(i%10)*7,z:i<11?-28:28});
 const start=s.players[9].distanceRun,goals=s.players.map(p=>({x:p.x,z:p.z,speedCap:0}));goals[9]={x:45,z:0,speedCap:6.4};
 let peak=0;
 for(let i=0;i<60;i++){movePlayers(s,goals);peak=Math.max(peak,s.players[9].speed);}
 return {peak:peak.toFixed(3),metres:(s.players[9].distanceRun-start).toFixed(3),energy:s.players[9].energy};
}
const slow=run(40),fast=run(94),tired=run(94,.35);
assert.ok(+fast.peak>+slow.peak+.8&&+fast.metres>+slow.metres+2);
assert.ok(+tired.peak<+fast.peak-.6&&+tired.metres<+fast.metres-1);
const endurance=[40,94].map(stamina=>{const p={profile:{stamina},energy:1,distanceRun:0};for(let i=0;i<18000;i++)updateCondition(p,5,DT,5*DT);return p.energy;});
assert.ok(endurance[1]>endurance[0]+.1);
assert.ok(challengeChance({profile:{defending:94},energy:1},{profile:{control:78},energy:1})>challengeChance({profile:{defending:40},energy:1},{profile:{control:78},energy:1}));
assert.ok(decisionDelay({profile:{decisions:94},energy:1})<decisionDelay({profile:{decisions:40},energy:1}));
console.log('Paired locomotion',JSON.stringify({slow,fast,tired,endurance}));

// Call the actual physics step at the authored kick contact. Same kick aim and deterministic
// sample stream; compare the real released ball's target/velocity, not a display-only rating.
function kick(kind,grade,serial){
 const shooter=9,key=kind==='pass'?'passing':'finishing',s=createBallDrill({abilities:true,profiles:attribute(shooter,key,grade)});
 for(let i=0;i<PLAYERS;i++)Object.assign(s.players[i],{x:-45+(i%10)*6,z:i<11?-28:28,speed:0});
 const p=s.players[shooter],x=kind==='shot'?31:0;
 Object.assign(p,{x,z:0,heading:Math.PI/2,speed:0});
 const target=kind==='shot'?{x:52.63,z:2.1,y:1.1}:{x:22,z:0,y:.11};
 Object.assign(s.players[8],{x:22,z:0,speed:0});s.kickSerial=serial;s.time=10;
 Object.assign(s.ball,{x:x+.55,z:.12,y:BALL_RADIUS,vx:0,vz:0,vy:0,owner:shooter,mode:'owned',holdSince:10,trapUntil:0,receiver:-1,lastTouch:shooter,passFrom:-1});
 s.pending={from:shooter,to:kind==='shot'?-1:8,kind,aimX:target.x,aimZ:target.z,aimY:target.y,face:Math.PI/2,stage:'windup',began:9,start:10-KICK_CONTACT};
 stepBallDrill(s);assert.equal(s.ball.mode,kind);assert.equal(s.ball.owner,-1);
 assert.equal(p.individual[kind==='shot'?'shots':'passes'],1);
 return {error:Math.hypot(s.ball.aimZ-target.z,kind==='shot'?s.ball.aimY-target.y:s.ball.aimX-target.x),onTarget:!!s.ball.onTarget,ballVelocity:Math.hypot(s.ball.vx,s.ball.vz)};
}
for(const kind of ['pass','shot']){
 const results=[40,94].map(grade=>{const a=Array.from({length:64},(_,i)=>kick(kind,grade,i));return {grade,meanError:avg(a.map(x=>x.error)),onTarget:a.filter(x=>x.onTarget).length,maxSpeed:Math.max(...a.map(x=>x.ballVelocity))};});
 assert.ok(results[1].meanError<results[0].meanError*.45);if(kind==='shot')assert.ok(results[1].onTarget>results[0].onTarget);
 assert.ok(results.every(x=>x.maxSpeed<=27.0001));console.log(kind+' actual kick outcomes',JSON.stringify(results));
}
// Actual ball recovery uses the rating-adjusted contact radius and seeded duel decision.
function duel(grade,serial){
 const defender=12,owner=9,s=createBallDrill({abilities:true,profiles:attribute(defender,'defending',grade)});
 for(let i=0;i<PLAYERS;i++)Object.assign(s.players[i],{x:-40+(i%10)*7,z:i<11?-28:28,speed:0});
 Object.assign(s.players[owner],{x:0,z:0,heading:Math.PI/2,speed:0});
 Object.assign(s.players[defender],{x:.55,z:.78,heading:Math.PI,speed:0});
 Object.assign(s.ball,{x:.55,z:.12,y:BALL_RADIUS,vx:0,vz:0,vy:0,owner,mode:'owned',receiver:-1,lastTouch:owner,passFrom:-1,holdSince:9.3,trapUntil:0});
 s.time=10;s.challengeSerial=serial;s.tactics.press[1]=defender;s.tactics.pressUntil[1]=11;s.tactics.lastTick=0;
 stepBallDrill(s);
 return s.stats.steals[1];
}
const duels=[40,94].map(grade=>sum(Array.from({length:64},(_,i)=>duel(grade,i))));
assert.ok(duels[1]>duels[0]+10);console.log('Actual controlled contact steals out of 64',JSON.stringify(duels));

// Goalkeeper reach changes actual swept-contact outcome with the same incoming shot.
function save(grade){
 const s=createBallDrill({abilities:true,profiles:attribute(11,'keeping',grade)});
 for(let i=0;i<PLAYERS;i++)Object.assign(s.players[i],{x:-40+(i%10)*7,z:i<11?-28:28,speed:0});
 Object.assign(s.players[11],{x:49,z:0,heading:-Math.PI/2,speed:0});
 Object.assign(s.ball,{x:48.4,z:.92,y:.6,vx:23,vz:0,vy:0,owner:-1,mode:'shot',receiver:-1,lastTouch:9,passFrom:9,looseSince:0,countedOnTarget:false});
 s.time=1;stepBallDrill(s);return s.stats.saves[1];
}
assert.equal(save(40),0);assert.equal(save(94),1);

// A goal restart retains stamina/profile/cumulative stats. Orders while paused
// (zero simulation time) also preserve the exact player snapshot.
const kickoff=createBallDrill({abilities:true});
kickoff.players[9].energy=.63;kickoff.players[9].distanceRun=123;kickoff.players[9].individual.shots=5;
Object.assign(kickoff.ball,{x:52.2,y:.6,z:1.9,vx:24,vz:0,vy:0,mode:'shot',owner:-1,receiver:-1,lastTouch:9,passFrom:9,looseSince:0,countedOnTarget:false});
kickoff.stats.shots[0]=1;stepBallDrill(kickoff);assert.equal(kickoff.ball.mode,'goal');
const before=abilitySnapshot(kickoff),prior=structuredClone(kickoff.players);
assert.ok(applyManagerTactic(kickoff,1,'attacking'));assert.deepEqual(kickoff.players,prior);assert.deepEqual(abilitySnapshot(kickoff),before);
for(let i=0;i<60;i++)stepBallDrill(kickoff);
assert.equal(kickoff.resetSerial,1);assert.ok(kickoff.players[9].energy<.64);assert.ok(kickoff.players[9].distanceRun>=123);
assert.equal(kickoff.players[9].individual.shots,5);assert.equal(kickoff.players[9].profile.finishing,94);assert.equal(kickoff.manager.presets[1],'attacking');
assert.equal(createBallDrill({abilities:true}).players[9].energy,1);

function match(preset,seconds,live=false){
 const s=createBallDrill({abilities:true});applyManagerTactic(s,0,preset);
 let minGap=Infinity,maxGap=0,seq=0,last=0,orders=0,maxSpeed=0;
 const began=performance.now();
 for(let i=0;i<seconds/DT;i++){
  if(live&&i%2400===100){const t=Math.floor(i/2400)%2,before=abilitySnapshot(s);applyManagerTactic(s,t,['attacking','defensive','balanced'][Math.floor(i/2400)%3]);assert.deepEqual(abilitySnapshot(s),before);orders++;}
  const old=s.players.map(p=>[p.x,p.z,p.heading,p.speed,p.energy]),reset=s.resetSerial;stepBallDrill(s);
  if(seq!==s.event.seq){seq=s.event.seq;maxGap=Math.max(maxGap,s.time-last);last=s.time;}
  for(let j=0;j<PLAYERS;j++){
    const p=s.players[j],q=old[j];maxSpeed=Math.max(maxSpeed,p.speed);
    assert.ok([p.x,p.z,p.speed,p.energy,p.heading].every(Number.isFinite));
    assert.ok(p.energy>=.25&&p.energy<=1&&p.speed<=LIMITS.speed+1e-6&&Math.abs(p.x)<=52.25&&Math.abs(p.z)<=33.75);
    if(reset===s.resetSerial){assert.ok(Math.hypot(p.x-q[0],p.z-q[1])<=LIMITS.speed*DT+1e-6);assert.ok(Math.abs(angleDelta(q[2],p.heading)/DT)<=LIMITS.yaw+1e-6);assert.ok((p.speed-q[3])/DT<=LIMITS.acceleration+1e-6);}
    for(let k=j+1;k<PLAYERS;k++)minGap=Math.min(minGap,Math.hypot(p.x-s.players[k].x,p.z-s.players[k].z));
  }
 }
 const a=abilitySnapshot(s);assert.equal(s.tick,seconds/DT);
 for(let t=0;t<2;t++){
  const r=a.individual.slice(t*11,t*11+11);for(const [key,total] of [['passes','attempts'],['completed','completed'],['shots','shots'],['steals','steals'],['saves','saves']])assert.equal(sum(r.map(p=>p[key])),s.stats[total][t]);
 }
 assert.ok(sum(s.stats.attempts)>60&&sum(s.stats.shots)>5&&sum(s.stats.goals)>0);
 assert.ok(Math.max(maxGap,s.time-last)<25,'Stalled match '+JSON.stringify({ball:s.ball,event:s.event,elapsed:s.time-last,maxGap}));
 assert.ok(minGap>.55,'Separation '+minGap);
 assert.ok(Math.min(...a.energy)<99&&new Set(a.energy).size>5);
 const result={preset,seconds,orders,average:a.average,energyRange:[Math.min(...a.energy),Math.max(...a.energy)],distanceRange:[Math.min(...a.distance),Math.max(...a.distance)],passes:s.stats.attempts,completed:s.stats.completed,shots:s.stats.shots,goals:s.stats.goals,steals:s.stats.steals,saves:s.stats.saves,maxSpeed:+maxSpeed.toFixed(3),minGap:+minGap.toFixed(3),maxGap:+Math.max(maxGap,s.time-last).toFixed(2),msPerTick:+((performance.now()-began)/s.tick).toFixed(3)};
 console.log('Live 22-player match',JSON.stringify(result));return {s,result};
}
const balanced=match('balanced',900),defensive=match('defensive',900),attacking=match('attacking',900),live=match('balanced',5400,true);
assert.ok(defensive.result.average[0]>attacking.result.average[0]);
assert.ok(live.result.average[0]<balanced.result.average[0]&&live.result.average[1]<balanced.result.average[1]);
const repeat=createBallDrill({abilities:true});for(let i=0;i<18000;i++)stepBallDrill(repeat);assert.deepEqual(ballSnapshot(repeat),ballSnapshot(balanced.s));
console.log('PASS abilities: actual launch, keeper collision, fatigue, deterministic 90-minute stress drill and v6 orders');
