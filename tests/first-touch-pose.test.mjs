import test from 'node:test';
import assert from 'node:assert/strict';
import {readPass,turnTouch,followPass} from '../game/receive-pose.mjs';

test('check the closing shoulder once, then return to the arriving pass',()=>{
 const p={side:'home',dir:1,worldX:0,worldZ:0,speed:0};
 const close={side:'away',id:1,row:2,worldX:2,worldZ:.3,vx:2/105};
 const runner={...close,id:2,worldX:-3.1,vx:5/105};
 const check=(range,prior)=>readPass(p,[p,close,runner],{worldX:range,worldY:.14,worldZ:0},0,18,0,prior);
 const early=check(13);
 assert.equal(early.index,2);
 assert.equal(early.scan,1);
 assert.ok(early.gaze<-.9);
 // The first marker has a marginally better angle for one frame.
 close.vx=0;
 runner.vx=2.8/105;
 assert.equal(check(12.6,runner.id).index,2);
 assert.equal(check(6,runner.id).scan,0);
 assert.ok(check(4,runner.id).gaze>1.2);
});

test('a touch loads the outside leg before the hips lead away on either wing',()=>{
 for(const dir of [-1,1])for(const side of [-1,1]){
  const exit={dx:.6*dir,dy:.8*side,marker:3,side};
  const touch=(age,speed=1)=>turnTouch({exit,age},dir*Math.PI/2,speed);
  const load=touch(-.035),contact=touch(0),push=touch(.15),end=touch(.44);
  assert.ok(load.plant>.6&&load.sweep===0&&load.push===0);
  assert.ok(contact.drop>.05&&contact.step>.04);
  assert.ok(load.lateral*push.lateral<0&&load.bank*push.bank<0);
  assert.ok(push.open*side*dir<0&&push.sweep>.1&&push.push>.98);
  assert.ok(Math.abs(push.open)>Math.abs(touch(.15,6).open));
  assert.ok(end.push<.01&&end.plant===0);
  assert.equal(touch(.45),null);
  assert.equal(turnTouch({exit,age:0,spill:true},0,1),null);
  assert.equal(turnTouch({age:0},0,1),null);
  for(const fps of [20,30,60]){
   const dt=1.5/fps;
   let open=0;
   for(let t=0;t<.45;t+=dt){
    const before=open;
    open=followPass(before,touch(t).open,dt);
    assert.ok(Math.abs(open-before)<=3.6*dt+1e-8);
    assert.equal(followPass(open,touch(t).open,0),open);
   }
  }
 }
});
