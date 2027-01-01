import test from 'node:test';
import assert from 'node:assert/strict';
import {readPass,turnTouch,followPass,runningPass,trapWeight} from '../game/receive-pose.mjs';

test('on a running square pass the eyes lead the stride and the ankle opens before the hips turn',()=>{
 for(const sign of [-1,1])for(const yaw of [0,3.05,-3.0]){
  const cue={kind:'pass',yaw:yaw+sign*Math.PI/2,runPass:{yaw,speed:5.6}};
  const sample=age=>runningPass({...cue,age},yaw);
  const scan=sample(-.33),load=sample(-.125),strike=sample(0),release=sample(.17);
  assert.equal(scan.facing,yaw);
  assert.ok(scan.head*sign>1&&scan.chest*sign>.12);
  assert.ok(load.head*sign<.5&&load.pitch>.10);
  assert.ok((strike.facing-yaw)*sign>.3&&(strike.facing-yaw)*sign<.55);
  assert.ok(strike.pitch>.22&&strike.weight<.72);
  assert.ok(release.head*sign>.8&&release.pitch===0);
  assert.equal(sample(.51).facing,yaw);
  assert.equal(sample(.51).head,0*sign);
  assert.deepEqual(sample(0),strike);
  for(const special of [{restart:'freekick'},{loft:true},{direct:true},{kind:'shot'},{runPass:null}])
   assert.equal(runningPass({...cue,...special,age:0},yaw),null);
 }
});

test('the receiving boot keeps its first contact and gives the next stride back to the runner',()=>{
 const fast=age=>trapWeight({age,load:.8,rollX:5.6/105,rollY:0});
 const still=age=>trapWeight({age,load:.8,rollX:.8/105,rollY:0});
 assert.ok(fast(0)>.75&&fast(.2)<.24&&fast(.12)>fast(.2));
 assert.equal(still(0),still(.2));
 assert.ok(still(.2)>.85);
});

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
