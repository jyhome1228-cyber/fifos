import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PitchSlot,advanceRun,guardStride,carryBalance,freeKickFacing} from '../game/match-3d.mjs';

test('reserving player fields leaves each rig lazy and preserves every stride',()=>{
 const slots=Array.from({length:25},(_,i)=>new PitchSlot({
  id:'p'+i,phase:i*.371%1,heading:0,x:0,z:0,action:null,weights:new Float32Array(4)
 }));
 const fields=Object.keys(slots[0]);
 for(const [index,slot] of slots.entries()){
  assert.equal(slot.dribbleRig,undefined);
  assert.equal(slot.faceGeometry,undefined);
  assert.equal(slot.carryBalance,undefined);
  // Catch a first-use field addition during a later action.
  Object.preventExtensions(slot);
  const old={id:slot.id,phase:slot.phase,heading:0,x:0,z:0,action:null};
  const p={id:slot.id,side:'home',dir:1,row:1,worldX:2,worldZ:1};
  const runner={id:'opponent',side:'away',worldX:4,worldZ:3};
  for(let i=0;i<60;i++){
   for(const state of [old,slot]){
    if(i===30)freeKickFacing(state,p.id,{kind:'freekick',yaw:1,wall:[p.id]});
    const pair=i>20&&i<40?{runner:runner.id,id:p.id,weight:.7}:null;
    const guard=guardStride(state,p,runner,pair,1,.2,.04,i===0);
    advanceRun(state,Math.sin(i+index)*.1,.17,.04,1.1,5,.8,i===0,0,i<20,guard);
    carryBalance(state,{vx:2,vz:.4},.04,i===0);
   }
   for(const key of Object.keys(old))assert.deepEqual(slot[key],old[key],key);
  }
  assert.deepEqual(Object.keys(slot),fields);
 }
 assert.equal(new Set(slots.map(s=>s.carryBalance)).size,25);
});
