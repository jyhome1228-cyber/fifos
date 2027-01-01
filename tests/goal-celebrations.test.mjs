import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {goalRun,worldFrame} from '../game/match-3d.mjs';

const src=readFileSync(new URL('../game/game.js',import.meta.url),'utf8');
const ctx=vm.createContext({sceneRate:speed=>Math.max(1,speed/2)});
vm.runInContext(src.slice(src.indexOf('const GOAL_HOLD_MS='),src.indexOf('function clearGoalScene(')),ctx);
const goal=(minute,side="home")=>({minute,at:.52,type:'goal',side,playerId:'P0',
 origin:{x:.89,y:.48},end:{x:1,y:.5,height:4}});
const session=(timeline,id=1)=>({speed:2,matchViewStatus:'3d',fixture:{id,report:{timeline}}});
const all=['badge','clap','ear','fists','jump','knees','punch','sky','wings'];
test('shuffle holds across redraws and future goals, varies by fixture and uses all nine ordinary reactions',()=>{
 const events=Array.from({length:9},(_,i)=>goal(3+i*7));
 const order=id=>events.map(g=>ctx.createGoalScene(session(events,id),g).style);
 const first=order(1);
 assert.deepEqual([...first].sort(),all);
 assert.deepEqual(first,order(1));
 assert.notDeepEqual(first,order(2));
 assert.equal(first[0],ctx.createGoalScene(session([]),events[0]).style);
 assert.ok(events.every(e=>!('style' in e)));
});
test('only a late lead or last-minute equaliser triggers the flag run, including apparent VAR goals',()=>{
 const style=(minute,prior)=>ctx.createGoalScene(session(prior),goal(minute)).style;
 assert.equal(style(88,[]),'corner');
 assert.equal(style(90,[goal(3,'away')]),'corner');
 assert.notEqual(style(87,[]),'corner');
 assert.notEqual(style(90,[goal(4)]),'corner');
 assert.notEqual(style(90,[goal(1,'away'),goal(77,'away')]),'corner');
 const e=goal(90),s=session([e,goal(90,'away')]);
 const a=ctx.createGoalScene(s,{...e,provisional:true});
 assert.equal(a.style,'corner');
 assert.ok(a.durationMs>6000&&a.durationMs<8500);
 const quick=ctx.createGoalScene({...s,speed:4},e);
 assert.equal(quick.motionMs,a.motionMs);assert.ok(quick.durationMs<a.durationMs);
 assert.equal(ctx.createGoalScene({...s,matchViewStatus:'2d'},e).style,undefined);
 const reduced={...s,matchViewStatus:'3d'};
 ctx.matchMedia=()=>({matches:true});
 try{assert.equal(ctx.createGoalScene(reduced,e).style,undefined);}
 finally{delete ctx.matchMedia;}
});
function sample(side=1,lane=1){
 const players=Array.from({length:11},(_,i)=>({id:'P'+i,position:i===10?'GK':'ST',side:'home',number:i+1,
  x:.5+side*(.38-i*.027),y:.5+lane*(.05+.04*(i%3)),vx:0,vy:0}));
 return {players,ball:{x:.5+.5*side,y:.5}};
}
test('both arrivals track the same shoulder turn, release before the reply and clear both hands',()=>{
 for(const side of [-1,1]){
  const model=sample(side),event=goal(40);
  event.end.x=.5+.5*side;
  for(const elapsedMs of [2050,2220,2400,2530,2920,3260,3520]){
   const snap=worldFrame(model),scorer=goalRun(snap,{event,style:'fists',elapsedMs});
   assert.equal(scorer.huddle.length,2);
   for(const reply of scorer.huddle){
    const [pat]=snap.players.find(p=>p.id===reply.id).huddle;
    assert.equal(pat.id,scorer.id);
    assert.ok(pat.yaw*side>.5,'turn follows the flank on mirrored runs');
    assert.equal(pat.yaw,.58*scorer.flank*scorer.join);
    assert.equal(pat.weight*reply.weight,0,'no reciprocal reach through the same sleeve');
    if(elapsedMs===2050)assert.ok(pat.weight>.9);
    if(elapsedMs===2920)assert.ok(reply.weight>.9);
    if(elapsedMs===3260)assert.ok(reply.weight>0&&reply.weight<.8);
    if(elapsedMs===3520)assert.equal(pat.weight+reply.weight,0);
   }
  }
 }
});
test('all outfield players follow the scorer to the attacking flag, with a separate arriving huddle',()=>{
 for(const side of [1,-1])for(const lane of [1,-1]){
  const event=goal(90);event.end.x=.5+side*.5;event.origin.x=.5+side*.38;
  const scene=ctx.createGoalScene({...session([]),speed:4},event);
  const model=sample(side,lane),orig=structuredClone(model);
  const start=worldFrame(model),snap=worldFrame(model);
  const scorer=goalRun(snap,{...scene,elapsedMs:scene.durationMs-1});
  assert.ok(Math.hypot(scorer.worldX-side*52.5,scorer.worldZ-lane*34)<2.5);
  assert.ok(scorer.poseTime>3&&scorer.poseTime<4);
  assert.ok(scorer.join>.9);
  for(const [i,p] of snap.players.entries()){
   const gap=q=>Math.hypot(q.worldX-side*52.5,q.worldZ-lane*34);
   if(p.position==='GK')assert.equal(gap(p),gap(start.players[i]));
   else assert.ok(gap(p)<gap(start.players[i]));
  }
  const reduced=worldFrame(model);
  goalRun(reduced,{...scene,elapsedMs:scene.durationMs},true);
  assert.deepEqual(reduced.players,start.players);
  assert.deepEqual(model,orig);
 }
});
test('planted celebrations stay put while the knee slide covers ground then recovers',()=>{
 const at=(style,elapsedMs)=>goalRun(worldFrame(sample()),{event:goal(35),style,elapsedMs});
 for(const style of ['clap','jump','fists','badge','sky']){
  const a=at(style,0),b=at(style,1900);
  assert.equal(a.worldX,b.worldX);assert.equal(a.worldZ,b.worldZ);
 }
 const a=at('knees',0),b=at('knees',1100),c=at('knees',2400);
 assert.ok(b.knees>.9&&Math.hypot(a.worldX-b.worldX,a.worldZ-b.worldZ)>3);
 assert.equal(c.knees,0);
});
