import test from 'node:test';
import assert from 'node:assert/strict';
import {frameBudget,displayDue,presentationReady} from '../game/match-3d.mjs';

function driver(pipeline=false){
 const state={polls:0,created:0,ready:0,flushed:0,failures:0,retired:[]};
 const gate=frameBudget({
  TIMEOUT_EXPIRED:1,WAIT_FAILED:2,
  fenceSync:()=>++state.created,
  deleteSync:id=>state.retired.push(id),
  clientWaitSync(id,bits,timeout){
   state.polls++;assert.equal(bits,0);assert.equal(timeout,0);
   return id>state.ready?1:0;
  },
  flush:()=>state.flushed++
 },250,()=>state.failures++,pipeline,!pipeline);
 return {gate,state};
}
test('presented goal and decision frames keep their fences without a redundant flush',()=>{
 const {gate,state}=driver();
 for(let i=0;i<4;i++){
  gate.mark(i*20,true);
  state.ready++;
  assert.equal(gate.busy(i*20+16),false);
 }
 assert.deepEqual(state.retired,[1,2,3,4]);assert.equal(state.flushed,0);
 gate.mark(90);
 assert.equal(state.flushed,1);
 gate.release();
 assert.deepEqual(state.retired,[1,2,3,4,5]);
});
test('an unpresented frame gets one explicit push, never an unbounded wait',async()=>{
 const {gate,state}=driver();
 gate.mark(0,true);
 for(const t of [16,32])assert.equal(gate.busy(t),true);
 assert.equal(state.flushed,0);
 for(let t=48;t<800;t+=16)assert.equal(gate.busy(t),true);
 await Promise.resolve();
 assert.equal(state.flushed,1);assert.equal(state.failures,1);assert.deepEqual(state.retired,[1]);
});
test('a second pipelined goal frame remains protected after the first fence retires',()=>{
 const {gate,state}=driver(true);
 gate.mark(0,true);
 assert.equal(gate.busy(16),false);
 gate.mark(16,true);
 assert.equal(gate.busy(32),true);
 state.ready=1;
 assert.equal(gate.busy(34,true),true);
 // The new renderer polls the second fence on the same drain.
 assert.deepEqual(state.retired,[1]);assert.equal(state.flushed,1);
 assert.equal(gate.busy(60,true),true);
 assert.equal(state.flushed,1);
 state.ready=2;
 assert.equal(gate.busy(72,true),false);
 assert.deepEqual(state.retired,[1,2]);
});
test('display timestamps admit 60, 75 and 90 Hz but coalesce callbacks at very high rates',()=>{
 for(const [hz,expected] of [[60,60],[75,75],[90,90],[120,60],[144,72]]){
  let last=-Infinity,admitted=0;
  for(let i=0;i<hz;i++){
   const stamp=i*1000/hz+(i%2)*.3;
   if(displayDue(stamp,last)){last=stamp;admitted++}
   assert.equal(displayDue(stamp,last),false);
  }
  assert.equal(admitted,expected);
  assert.equal(displayDue(0,last),true);
 }
});
test('a preflight and draw share a timeout but never a new fence or a forced drain',()=>{
 const {gate,state}=driver(true);
 gate.mark(0,true);
 assert.equal(gate.busy(16),false);
 assert.equal(gate.busy(16.5),false);
 assert.equal(state.polls,1);
 assert.equal(gate.busy(16.6,true),true);
 assert.equal(state.flushed,1);
 gate.mark(16.7,true);
 assert.equal(gate.busy(16.8),true);
 assert.equal(state.polls,3);
 state.ready=2;
 assert.equal(gate.busy(18,true),false);
 assert.equal(gate.busy(18.1,true),false);
 assert.deepEqual(state.retired,[1,2]);
});
test('a long shader warmup drains before a new upload on pipelined mobile',()=>{
 const {gate,state}=driver(true);
 gate.mark(0);
 for(const t of [0,16,32,48,100,270,520])assert.equal(gate.busy(t,true),true);
 assert.equal(state.flushed,1);
 state.ready=1;
 assert.equal(gate.busy(560,true),false);
 assert.deepEqual(state.retired,[1]);
});
test('cold uploads can finish late but a hung upload and a late live frame still fail',async()=>{
 const {gate,state}=driver(true);
 gate.mark(0);
 for(const t of [1,90,540,2000,3000])assert.equal(gate.busy(t,true,true),true);
 state.ready=1;
 assert.equal(gate.busy(3300,true,true),false);
 await Promise.resolve();assert.equal(state.failures,0);
 gate.mark(3400);
 assert.equal(gate.busy(4300,true),true);
 assert.equal(gate.busy(4440,true),true);
 await Promise.resolve();assert.equal(state.failures,1);
 const stuck=driver(true);
 stuck.gate.mark(0);
 assert.equal(stuck.gate.busy(8000,true,true),true);
 assert.equal(stuck.gate.busy(8150,true,true),true);
 await Promise.resolve();assert.equal(stuck.state.failures,1);
});

test('late draws and software drivers submit their fence immediately',()=>{
 const {gate,state}=driver(true);
 for(const [gap,cost,recovery,software] of [[28,5,false,false],[50,1,false,false],[7,4,true,false],[5,1,false,true]]){
  gate.mark(20,presentationReady(gap,cost,recovery,software));
  state.ready++;
  assert.equal(gate.busy(36),false);
 }
 assert.equal(state.flushed,4);
 assert.equal(presentationReady(11,3,false,false),true);
});
