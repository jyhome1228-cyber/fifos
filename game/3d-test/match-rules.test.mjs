import test from 'node:test';
import assert from 'node:assert/strict';
import {createBallDrill,stepBallDrill,ballSnapshot,ruleRestart,requestSubstitution} from './ball-motion.mjs';
import {offsideCandidates,boundaryDecision,inPenaltyArea,judgeContact,discipline,activeCounts,refereeRoster} from './match-rules.mjs';
import {FIELD_X,FIELD_Z,BALL_RADIUS} from './shot-physics.mjs';
const make=(referee='RF-02',halfSeconds=2700)=>createBallDrill({rules:true,abilities:true,lineups:true,referee,halfSeconds});
const advance=(s,condition,max=3000)=>{for(let i=0;i<max;i++){stepBallDrill(s);if(condition(s))return;}assert.fail('condition not reached '+s.ball.mode);};
test('whole-ball boundaries and restart ownership',()=>{
 assert.equal(boundaryDecision({x:0,z:0},{x:0,z:FIELD_Z+.05},9),null);
 assert.equal(boundaryDecision({x:0,z:33},{x:0,z:35},9).kind,'throwIn');
 assert.equal(boundaryDecision({x:52,z:12},{x:53,z:12},9).kind,'goalKick');
 assert.equal(boundaryDecision({x:52,z:12},{x:53,z:12},12).kind,'corner');
 assert.equal(boundaryDecision({x:52,z:12},{x:53,z:12},12).team,0);
 assert.equal(inPenaltyArea(1,40,10),true);assert.equal(inPenaltyArea(1,40,25),false);
});
test('offside at pass contact, level and exempt restarts',()=>{
 const s=make();s.ball.x=20;for(let i=11;i<22;i++)s.players[i].x=25;
 s.players[11].x=49;s.players[9].x=30;s.players[8].x=25;s.players[10].x=-1;
 const list=offsideCandidates(s,5);assert(list.includes(9));assert(!list.includes(8));assert(!list.includes(10));assert.deepEqual(offsideCandidates(s,5,true),[]);
 // A flagged receiver must touch the moving ball for an actual restart.
 for(const [i,p] of s.players.entries()){p.x=i<11?-30:40;p.z=(i%11)*2-10;}
 s.players[9].x=21;s.players[9].z=0;Object.assign(s.ball,{x:20,z:0,y:BALL_RADIUS,vx:14,vz:0,vy:0,owner:-1,passFrom:5,lastTouch:5,receiver:9,mode:'pass',aimX:21,aimZ:0,looseSince:-1});s.rules.offside=[9];
 advance(s,x=>x.restart?.kind==='indirectFreeKick',20);assert.equal(s.rules.stats.offside[0],1);
});
test('individual referee policy differentiates identical contacts and cards',()=>{
 const strict=make('RF-02').rules.referee,lenient=make('RF-08').rules.referee;
 assert.equal(refereeRoster.profiles.length,18);let a=0,b=0,c=0,d=0;
 for(let i=0;i<100;i++){const u=i/100,card=(i*37%100)/100;const x=judgeContact(strict,.55,u,card),y=judgeContact(lenient,.55,u,card);a+=x.called;b+=y.called;c+=!!x.card;d+=!!y.card;}
 assert(a>b&&c>d);console.log({strictCalls:a,lenientCalls:b,strictCards:c,lenientCards:d});
 const s=make();discipline(s,9,'yellow');discipline(s,9,'secondYellow');assert.deepEqual(activeCounts(s),[10,11]);assert.deepEqual(s.rules.stats.yellow,[2,0]);assert.equal(s.rules.stats.red[0],1);
 assert.equal(requestSubstitution(s,0,9,18,s.players[9].identity.id).reason,'dismissed');assert(ballSnapshot(s).rules.dismissed[9]);
 const pos=[s.players[9].x,s.players[9].z];for(let i=0;i<30;i++)stepBallDrill(s);assert.deepEqual([s.players[9].x,s.players[9].z],pos);
});
test('each award produces a physical restart; penalty produces a shot',()=>{
 for(const kind of ['freeKick','indirectFreeKick','penalty','goalKick','corner','throwIn']){
  const s=make();const point={freeKick:[35,3],indirectFreeKick:[30,2],penalty:[40,5],goalKick:[-47,2],corner:[52,33],throwIn:[5,34]}[kind];
  ruleRestart(s,kind,0,...point);assert.equal(s.rules.stats[kind][0],1);
  advance(s,x=>!x.restart,150);assert.equal(s.ball.owner,-1);assert(Math.hypot(s.ball.vx,s.ball.vz)>0);assert.equal(s.ball.mode,kind==='penalty'||kind==='freeKick'?'shot':'pass');
  if(kind==='penalty'){assert.equal(s.stats.shots[0],1);assert.equal(s.ball.x,41.5);advance(s,x=>x.ball.mode!=='shot',120);}
 }
});
test('two full 90-minute engine matches with different referees, no forced calls',()=>{
 const results=[];
 for(const referee of ['RF-08','RF-02']){
  const s=make(referee);let halftime=false,second=false;
  for(let i=0;i<24000&&!['fulltime','abandoned'].includes(s.rules.phase);i++){
   stepBallDrill(s);if(s.rules.phase==='halftime')halftime=true;
   if(!second&&s.rules.phase==='second'){second=true;assert.equal(s.ball.owner>=11,true);assert(Math.abs(ballSnapshot(s).positions[s.ball.owner*7]+s.players[s.ball.owner].x)<1e-5);}
   assert(Number.isFinite(s.ball.x)&&Number.isFinite(s.ball.z));
  }
  assert(halftime&&second);assert.equal(s.rules.phase,'fulltime');assert(s.rules.result.ratings.length>=22);assert(s.rules.incidents.some(x=>x.type==='offside'));
  const tick=s.tick;stepBallDrill(s);assert.equal(s.tick,tick);
  results.push({referee,score:s.stats.goals,fouls:s.rules.stats.foul.reduce((a,b)=>a+b),yellow:s.rules.stats.yellow,red:s.rules.stats.red,offside:s.rules.stats.offside,ticks:s.tick});
 }
 assert(results[1].fouls>results[0].fouls);console.log('90-minute matches',JSON.stringify(results));
});
