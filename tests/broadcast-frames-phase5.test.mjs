import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {frameBudget} from '../game/match-3d.mjs';

function fakeDriver(){
 const state={errors:0,deleted:0,status:1};
 const gl={TIMEOUT_EXPIRED:1,WAIT_FAILED:2,fenceSync:()=>({}),clientWaitSync:()=>state.status,deleteSync(){state.deleted++;}};
 const gate=frameBudget(gl,2400,()=>state.errors++,false,true);
 gate.mark(0);return {state,gate};
}
test("a late first GPU poll after a 9s browser freeze does not discard a healthy pitch",async()=>{
 const {gate,state}=fakeDriver();
 assert.ok(gate.busy(16));
 assert.ok(gate.busy(9016));
 assert.equal(state.deleted,0);
 state.status=0;
 assert.equal(gate.busy(9032),false);
 await Promise.resolve();assert.equal(state.errors,0);assert.equal(state.deleted,1);
});
test("suspended GPU poll confirmation is bounded and a true loss is reported immediately",async()=>{
 for(const failed of [false,true]){
  const {gate,state}=fakeDriver();
  if(failed)state.status=2;
  gate.busy(9000);
  await Promise.resolve();
  assert.equal(state.errors,failed?1:0);
  gate.busy(9200);gate.busy(9350);
  await Promise.resolve();
  assert.equal(state.errors,1);assert.equal(state.deleted,1);
 }
});
test("continuous GPU polling keeps the existing recovery limit",async()=>{
 const {gate,state}=fakeDriver();
 for(let t=100;t<=7200;t+=100)gate.busy(t);
 await Promise.resolve();
 assert.equal(state.errors,1);
});

const src=readFileSync(new URL('../game/match-view.js',import.meta.url),'utf8');
const at=vm.runInNewContext(src.slice(src.indexOf('const liveWindows='),src.indexOf('function spatialFrame('))+'\neventsAt');
test('replay window preserves shot order, VAR decisions, previous rebounds and half boundaries',()=>{
 const save=m=>({minute:m,type:'save',contact:{parry:true}}),from=save(44),a=save(45),b={minute:45,type:'miss'},ref={minute:45,type:'var'};
 const report={timeline:[from,a,b],decisions:[ref]};
 const first=at(report,45);
 assert.deepEqual([...first.shots],[a,b]);
 assert.deepEqual([...first.reviews],[ref]);
 assert.deepEqual([...first.parries],[from,a]);
 assert.equal(at(report,45),first);
 assert.equal(at(report,46).parries.length,0);
 assert.equal(at(report,44).parries[0],from);
});
test('new live results, time added and scorer changes invalidate the cached shot window',()=>{
 const first={minute:90,type:'goal'},second={minute:90,type:'save',contact:{parry:true}};
 const report={timeline:[first],decisions:[]};
 assert.equal(at(report,90).shots[0],first);
 report.timeline=[second];
 assert.equal(at(report,90).shots[0],second);
 report.timeline.push(first);
 assert.equal(at(report,90).shots.length,2);
 report.decisions.push({minute:90,subject:'goal'});
 assert.equal(at(report,90).reviews.length,1);
 assert.equal(at({...report,timeline:[first]},90).shots.length,1);
});

const engine=readFileSync(new URL('../game/ai.js',import.meta.url),'utf8');
function packets(restoreSample){
 return vm.runInNewContext(engine.slice(engine.indexOf('function stageOrderMinute'),engine.indexOf('function background(args)'))+'\nstageOrderMinute',{root:{FIFOSSpatial:{restoreSample}}});
}
test('orders expand only requested minutes, once, retaining sample identities across a seek',()=>{
 let restored=0;
 const stage=packets(sample=>{restored++;sample.players=sample.players.motion;});
 const frames=[],row=i=>({step:i,players:{motion:[i]}});
 for(let i=0;i<90;i++)stage(frames,i,[row(0),row(1)]);
 assert.equal(restored,0);
 assert.equal(frames.length,90);
 const progress=frames.slice(0,6);
 assert.equal(restored,12);
 assert.equal(progress[4],frames[4]);
 assert.equal(frames[89][1].players[0],1);
 assert.equal(frames[89].length,2);
 assert.equal(restored,14);
 frames[60]=progress[1];
 assert.equal(frames[60],progress[1]);
 assert.equal(restored,14);
});
test('a missing packet fails before it can replace committed footage',()=>{
 const stage=packets(()=>assert.fail('Malformed replay must not be decoded'));
 const frames=[];
 assert.throws(()=>stage(frames,0,[]),/Empty replay/);
 assert.throws(()=>stage(frames,0,[{players:{motion:[1]}},{}]),/Missing replay/);
 assert.equal(frames.length,0);
});
