import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {duelPose,resetDuel} from '../game/duel-pose.mjs';

const require=createRequire(import.meta.url);
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"shoulder",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};
function contest(closing,tangent){
 const world=S.run(home,away,{...options,endMinute:0}).world;
 world.restart=null;
 for(const p of world.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*4,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const p=world.players[6],q=world.players[17];
 Object.assign(p,{x:50,y:34,vx:4,vy:closing});
 Object.assign(q,{x:50,y:35.24,vx:4-tangent,vy:-closing});
 Object.assign(world.ball,{x:p.x+.75,y:p.y,owner:p.id,side:p.side});
 const report=S.run(home,away,{...options,endMinute:1,captureFrames:true,previous:world});
 const session={frames:report.frames,team:home,opponent:away,ownHome:true,fixture:{report}};
 const hit=report.frames[0][1].contact;
 assert.equal(hit.shield,p.id);
 const step=2-hit.age*10;
 return {hit,at:t=>FIFOSPitch.spatialFrame(session,1,(step+t*10)/S.STEPS,{})};
}
test('compression, tangential speed and the preparation step come from the live challenge',()=>{
 const strong=contest(2,0),brush=contest(.4,0),glance=contest(2,4);
 assert.ok(strong.hit.pressure>.9&&brush.hit.pressure<.1);
 assert.ok(strong.hit.lock>.9&&glance.hit.lock<.1);
 const set=strong.at(-.05);
 assert.ok(Math.abs(set.shoulderSet.age+.05)<1e-6);
 assert.equal(set.contact,null);
 assert.equal(strong.at(.05).shoulderSet,undefined);
 assert.ok(Math.abs(strong.at(.05).contact.age-.05)<1e-6);
 assert.equal(strong.at(.45).contact,null);
});
test('a matched run holds the shoulder, a brush releases, and only opponents can press',()=>{
 const avatar=new T.Group(),slot={avatar};
 for(const name of ['spine','chest','head','upper_armL','forearmL','upper_armR','forearmR']){
  const bone=new T.Bone();bone.name=name;avatar.add(bone);
 }
 const p={id:'a',worldX:0,worldZ:0,row:3,side:'home'};
 const q={id:'b',worldX:1.12,worldZ:0,row:1,side:'away'};
 const hit={id:'a',otherId:'b',yaw:Math.PI/2,otherYaw:-Math.PI/2,strength:.7,otherStrength:.55,age:.10,pressure:1,lock:1,shield:'a'};
 const pose=(changes={},opponent=q)=>{
  duelPose(slot,{...hit,...changes},p,[p,opponent],0);
  return [avatar.rotation.z,avatar.getObjectByName('chest').rotation.y];
 };
 const peak=pose();
 assert.deepEqual(pose(),peak);
 assert.ok(peak[0]<pose({age:-.05})[0]&&pose({age:-.05})[0]<0);
 assert.ok(Math.abs(peak[0])>4*Math.abs(pose({pressure:.07})[0]));
 assert.ok(peak[1]<pose({shield:'b'})[1]-.18);
 assert.ok(pose({age:.24,lock:1})[0]<pose({age:.24,lock:0})[0]-.08);
 for(const other of [{row:0},{side:'home'},{worldX:1.6},{worldX:-1.1},{worldX:0}]){
  assert.equal(Math.abs(pose({},{...q,...other})[0]),0);
  assert.ok(!slot.duelRig.active);
 }
 assert.equal(Math.abs(pose({age:.4})[0]),0);
 resetDuel(slot);
});
