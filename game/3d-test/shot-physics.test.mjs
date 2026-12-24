import assert from 'node:assert/strict';
import {goalCrossing,frameCollision,FIELD_X,GOAL_HALF,GOAL_HEIGHT,BALL_RADIUS} from './shot-physics.mjs';
import {createBallDrill,stepBallDrill} from './ball-motion.mjs';
const at=(x,y=BALL_RADIUS,z=0)=>({x,y,z});
assert.equal(goalCrossing(at(52),at(FIELD_X+.05)),null);
assert.equal(goalCrossing(at(52),at(53)).sign,1);
assert.equal(goalCrossing(at(-52),at(-53)).sign,-1);
assert.equal(goalCrossing(at(52,1,GOAL_HALF-.02),at(53,1,GOAL_HALF-.02)),null);
assert.equal(goalCrossing(at(52,GOAL_HEIGHT),at(53,GOAL_HEIGHT)),null);
assert.ok(frameCollision(at(51.8,1,GOAL_HALF),at(53.1,1,GOAL_HALF)));
assert.ok(frameCollision(at(51.8,GOAL_HEIGHT,0),at(53.1,GOAL_HEIGHT,0)));
assert.equal(frameCollision(at(51.8,1,0),at(53.1,1,0)),null);
// Fixture isolates the goal plane. Directly inject a legal shot to test score and restart.
const match=createBallDrill();
Object.assign(match.ball,{x:52.2,y:.6,z:1.9,vx:24,vz:0,vy:0,mode:'shot',owner:-1,receiver:-1,lastTouch:9,passFrom:9,looseSince:0,countedOnTarget:false,onTarget:true});
match.stats.shots[0]=1;
stepBallDrill(match);assert.equal(match.ball.mode,'goal');assert.deepEqual(match.stats.goals,[1,0]);assert.deepEqual(match.stats.onTarget,[1,0]);
for(let i=0;i<40;i++)stepBallDrill(match);assert.deepEqual(match.stats.goals,[1,0]);assert.equal(match.ball.mode,'goal');
let seen=false;for(let i=0;i<30;i++){stepBallDrill(match);if(match.event.type==='kickoff'){seen=true;assert.equal(match.ball.owner,20);assert.equal(match.ball.x,0);assert.equal(match.resetSerial,1);break;}}
assert.ok(seen);
// A miss beyond the post is not a goal, including at high speed.
const miss=createBallDrill();
Object.assign(miss.ball,{x:52.2,y:.5,z:5,vx:24,vz:0,vy:0,mode:'shot',owner:-1,receiver:-1,passFrom:9,lastTouch:9,looseSince:0});
stepBallDrill(miss);assert.deepEqual(miss.stats.goals,[0,0]);assert.equal(miss.stats.out,1);
console.log('PASS: whole-ball goal line, both goals, post/crossbar clearance, goal deduplication, conceding-team kickoff and wide miss');
