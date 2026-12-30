import {test} from "node:test";
import assert from "node:assert/strict";
import {guardStride,advanceRun} from "../game/match-3d.mjs";
const runner={id:"wing",side:"home",worldX:0,worldZ:0};
const pair={runner:"wing",id:"fullback",otherId:"centre",mode:"contain",weight:1};

for(const d of [1,-1])test("the defender faces the ball while retreating, then turns into the chase "+d,()=>{
 const slot={phase:0},p={id:"fullback",dir:d,row:1,side:"away",worldX:-3*d,worldZ:0};
 const beat={...pair,mode:"chase",beatenId:p.id,chaseWeight:1};
 const face=-d*Math.PI/2,dt=1/60;
 for(let i=0;i<102;i++){
  const v=i<42?1.8:5,cue=i<42?pair:beat;
  if(i===42)p.worldX=d;
  const g=guardStride(slot,p,runner,cue,-d*v,0,dt,i===0),prev=slot.heading;
  advanceRun(slot,-d*v*dt,0,dt,1,v,face,i===0,0,false,g);
  if(i)assert.ok(Math.abs(slot.heading-prev)<.18,"turn speed is bounded");
  if(i<42){
   assert.ok(Math.sin(slot.heading)*d>.96);
   assert.ok(g.weight>.95&&g.drive===0);
  }
 }
 assert.ok(Math.sin(slot.heading)*d<-.95);
 assert.ok(slot.guard.weight<.01&&slot.guard.drive>.99);
});
test("inside cover has its own weight, clears on loss and is stable on a paused redraw",()=>{
 const p={id:"centre",dir:-1,row:1,side:"away",worldX:4,worldZ:3};
 const slot={phase:.1},cue={...pair,coverWeight:.53};
 const g=guardStride(slot,p,runner,cue,0,-1,.02,true);
 assert.equal(g.weight,.53);
 const prev={...g};
 guardStride(slot,p,runner,cue,0,-1,0,false);
 assert.deepEqual(slot.guard,prev);
 assert.equal(guardStride(slot,p,runner,null,0,-1,.02,false),null);
 assert.equal(slot.guard,null);
 for(const x of [{...p,side:runner.side},{...p,row:0},{...p,worldX:14},{...p,id:"wrong"}])
  assert.equal(guardStride(slot,x,runner,cue,0,0,.02,true),null);
});
