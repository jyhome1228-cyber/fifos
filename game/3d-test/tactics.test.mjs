import assert from 'node:assert/strict';
import {createBallDrill,stepBallDrill,ballSnapshot} from './ball-motion.mjs';
import {createTactics,updateTactics,tacticsSnapshot,ROLES,teamOf,dribbleGoal} from './tactics.mjs';
const setBall=(s,owner,x,z)=>{
 Object.assign(s.ball,{owner,lastTouch:owner,x,z,vx:0,vz:0,mode:'owned'});
 s.players[owner].x=x-.6;s.players[owner].z=z;s.tactics=createTactics(s);s.dribblePlan=null;
 return updateTactics(s,0,true);
};
const s=createBallDrill();
assert.equal(ROLES.length,11);assert.equal(new Set(ROLES).size,11);
const goals=setBall(s,5,8,-18);
assert.equal(goals.length,22);
assert.deepEqual(s.tactics.phase,['advance','defend']);
assert.ok(goals[1].x>goals[2].x&&goals[1].z<-24,'Ball-side fullback must overlap');
assert.ok(goals[4].x<goals[1].x-10,'Far-side fullback must remain in rest defense');
assert.ok(goals[6].x<8&&goals[9].x>8,'Anchor behind ball, striker ahead');
assert.ok(goals[8].z<0&&goals[10].z>0,'Wingers hold distinct channels');
assert.equal(s.tactics.press[0],-1);
assert.ok(s.tactics.press[1]>=12&&s.tactics.press[1]<22);
assert.notEqual(s.tactics.press[1],s.tactics.cover[1]);
assert.equal(goals.filter(g=>g.purpose==='press').length,1);
assert.equal(goals.filter(g=>g.purpose==='run').length,1);
const before=s.tactics.replans;for(let j=1;j<=3;j++){s.tick=j;updateTactics(s,.05);}
assert.equal(s.tactics.replans,before,'Decision schedule is 5 Hz, not every render/integration step');
s.tick=4;updateTactics(s,.05);assert.equal(s.tactics.replans,before+1);
const passer=s.tactics.press[1];s.tick=8;s.time=.4;updateTactics(s,.05);assert.equal(s.tactics.press[1],passer,'Do not flicker the presser during a committed approach');
const prior=goals[2].x;s.ball.x=29;s.tick=12;s.time=.6;
const changed=updateTactics(s,.05);assert.ok(Math.abs(changed[2].x-prior)<Math.abs(s.tactics.shape[2].x-prior),'Tactical target changes are filtered, not snapped');
s.ball.owner=16;s.ball.lastTouch=16;s.ball.x=0;s.time=.8;s.tick=13;updateTactics(s,.05);
assert.deepEqual(s.tactics.phase,['counterpress','counter']);
assert.equal(s.tactics.press[1],-1);assert.equal(teamOf(s.tactics.press[0]),0);
assert.equal(s.tactics.transitions[1],1);
// Deep defending fixture: no two zonal defenders may mark the same attacker.
const d=createBallDrill();setBall(d,20,-31,3);
for(const [i,x,z] of [[19,-36,-13],[20,-32,0],[21,-36,14],[16,-28,-7],[18,-28,8]])Object.assign(d.players[i],{x,z});
updateTactics(d,.05,true);
const marked=d.tactics.marks.slice(0,11).filter(i=>i>=0);
assert.ok(marked.length>=1);assert.equal(new Set(marked).size,marked.length);
for(let i=1;i<5;i++)if(d.tactics.marks[i]>=0){assert.ok(d.tactics.shape[i].purpose==='mark');assert.ok(d.tactics.shape[i].x<=-6);}
const carry=dribbleGoal(d,20);const repeat=dribbleGoal(d,20);assert.deepEqual(carry,repeat,'Dribble lane is held briefly, not recomputed for every frame');
assert.ok(carry.speedCap<=4.35&&carry.speedCap>=2.8);
// Mirrored initial possession must use the opposite side's tactical direction.
const m=createBallDrill(),mirror=setBall(m,16,-8,18);
assert.ok(mirror[12].x<mirror[13].x&&mirror[12].z>24);
assert.equal(m.tactics.press[1],-1);assert.equal(teamOf(m.tactics.press[0]),0);
for(const g of [...goals,...changed,...mirror])assert.ok([g.x,g.z,g.speedCap].every(Number.isFinite)&&Math.abs(g.x)<=49.8&&Math.abs(g.z)<=30);
// Whole simulation: press, cover, runner and assignment invariants and real role transitions.
const match=createBallDrill();const phases=new Set(),purposes=new Set(),seenMarks=new Set();
for(let i=0;i<18000;i++){
 stepBallDrill(match);
 const a=match.tactics;
 for(let t=0;t<2;t++){
  phases.add(a.phase[t]);assert.ok(a.press[t]<0||teamOf(a.press[t])===t);assert.ok(a.cover[t]<0||teamOf(a.cover[t])===t);assert.ok(a.runs[t]<0||teamOf(a.runs[t])===t);
  assert.ok(a.press[t]<0||a.press[t]!==a.cover[t]);
  const assigned=a.marks.slice(t*11,t*11+11).filter(i=>i>=0);assert.equal(new Set(assigned).size,assigned.length);
  assigned.forEach(i=>seenMarks.add(i));
 }
 a.shape.forEach(g=>purposes.add(g.purpose));
}
assert.ok(match.stats.steals.every(n=>n>0));
assert.ok(match.tactics.transitions.every(n=>n>0));
for(const phase of ['build','advance','final','counter','counterpress','defend','contest','restart'])assert.ok(phases.has(phase),phase);
for(const purpose of ['overlap','rest-defense','screen','mark','width','depth','press','cover','run'])assert.ok(purposes.has(purpose),purpose);
const snap=ballSnapshot(match);assert.equal(snap.tactics.intentions.length,22);assert.deepEqual(tacticsSnapshot(match),snap.tactics);
assert.ok(match.tactics.replans<match.tick*.35,'Planning frequency exceeds budget');
console.log(JSON.stringify({phases:[...phases],purposes:[...purposes],markedOpponents:seenMarks.size,replans:match.tactics.replans,ticks:match.tick,transitions:match.tactics.transitions,steals:match.stats.steals,pressSeconds:match.tactics.pressTime.map(Math.round),runSeconds:match.tactics.runTime.map(Math.round)}));
