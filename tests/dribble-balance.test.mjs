import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceRun,carryBalance,carryPlant} from '../game/match-3d.mjs';
const runner=()=>({heading:0,phase:.16,runSpeed:4,bank:0,drive:0});

test('anticipate a stop, keep knees loaded at rest and settle without turning toward the toes',()=>{
 const slot=runner();
 const stop=carryBalance(slot,{vx:0,vz:0},.10);
 assert.ok(stop.forward<-.025&&stop.drop>.04&&stop.step>0);
 for(let i=0;i<45;i++){
  advanceRun(slot,0,0,1/60,1,0,1.2,false,0,true);
  const balance=carryBalance(slot,null,1/60);
  if(i===6)assert.ok(balance.drop>.030);
 }
 assert.equal(slot.phase,.16);
 assert.equal(slot.heading,0);
 assert.equal(slot.runSpeed,0);
 assert.ok(stop.drop<.002);
 const push=carryBalance(slot,{vx:0,vz:3},.1);
 assert.ok(push.forward>0&&push.launch>.5);
});

test('mirror the cut, freeze paused poses, reset after a change of possession',()=>{
 for(const side of [-1,1]){
  const slot=runner();
  const cue=Object.freeze({vx:side*3,vz:2});
  const state=carryBalance(slot,cue,.15);
  assert.ok(state.turn*side>.65&&state.lateral*side>.02);
  assert.ok(state.drop>0&&state.drop<.08);
  const saved={...state};
  assert.deepEqual(carryBalance(slot,null,0),saved);
  const idle=carryBalance(slot,null,0,true);
  assert.equal(idle.drop,0);
  assert.equal(idle.turn,0);
 }
});

test('the same interval at different draw rates produces the same weight transfer',()=>{
 const sample=hz=>{
  const slot=runner();
  for(let i=0;i<hz/2;i++)carryBalance(slot,{vx:1.9,vz:2.7},1/hz);
  return slot.carryBalance;
 };
 const a=sample(30),b=sample(120);
 for(const k of Object.keys(a))assert.ok(Math.abs(a[k]-b[k])<1e-8,k);
});

test('the dummy side takes the weight before the exit and the knock-on settles before contact',()=>{
 for(const exit of [-1,1]){
  const cue={kind:'feint',shoulder:true,exit};
  const a=carryPlant({...cue,age:.18}),b=carryPlant({...cue,age:.42});
  assert.ok(a.lateral*exit>0&&b.lateral*exit<0);
  assert.ok(a.forward<0&&b.forward>0&&a.drop>b.drop);
  assert.equal(carryPlant({...cue,age:.18},.5).drop,a.drop*.5);
  assert.equal(carryPlant({...cue,age:.7}),null);
  assert.equal(carryPlant({...cue,age:.18,shoulder:false}),null);
  for(const knockDuration of [.7,.8]){
   const chase=knockAge=>carryPlant({kind:'burst',exit,knockDuration,knockAge});
   assert.equal(chase(0),null);
   assert.ok(chase(.3).forward>.03&&Math.abs(chase(.3).lateral)===0);
   assert.ok(chase(knockDuration-.1).forward<chase(.3).forward);
   assert.equal(chase(knockDuration),null);
  }
 }
});
