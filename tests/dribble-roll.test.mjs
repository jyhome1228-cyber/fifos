import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carryTouch} from '../game/match-3d.mjs';

const player={side:'home',worldX:0,worldZ:0,profile:{stats:{dribbling:80}}};
const marker={side:'away',worldX:0,worldZ:.8};
const sample=(cycle,speed,pressure=false)=>carryTouch(player,pressure?[marker]:[],0,(cycle+.9)%1,speed);

test('a free sprint coasts past the recovery foot without a sideways kick',()=>{
 const tap=sample(0,6),recovery=sample(.5,6);
 assert.equal(tap.touchWeight,1);
 assert.equal(recovery.touchWeight,0);
 assert.equal(sample(.5,5.2).touchWeight,0);
 assert.equal(sample(.5,3).touchWeight,1);
 assert.ok(recovery.forward-tap.forward>.42);
 let previous=0,velocity=0;
 for(let i=0;i<=100;i++){
  const t=i/100,b=sample(t,6);
  assert.ok(Math.abs(b.side-tap.side)<1e-8);
  const position=3.12*t+b.forward;
  // The ball keeps advancing while the runner closes the gap.
  assert.ok(position>previous);
  if(i>1)assert.ok(position-previous<velocity);
  velocity=position-previous;
  previous=position;
 }
});

test('pressure restores alternating contacts, with smaller taps than an open run',()=>{
 const left=sample(0,6,true),right=sample(.5,6,true);
 assert.equal(left.touchFoot,-right.touchFoot);
 assert.equal(right.touchWeight,1);
 assert.ok(left.side*right.side<0);
 assert.ok(Math.abs(left.forward-right.forward)<1e-8);
 assert.ok(right.roll<1e-8);
 const peak=sample(.25,6,true);
 assert.ok(peak.forward>left.forward&&peak.forward<sample(.25,6).forward);
 assert.ok(sample(.25,1.6).forward<sample(.25,3.2).forward);
});

test('crossing a gait boundary or changing pace does not snap the ball',()=>{
 for(const speed of [1,3.25,4.5,5.8,7]){
  for(const t of [.25,.5,.75,1]){
   const a=sample(t-1e-6,speed),b=sample(t+1e-6,speed+.00001);
   assert.ok(Math.hypot(a.forward-b.forward,a.side-b.side,a.roll-b.roll)<.0001);
  }
 }
});
