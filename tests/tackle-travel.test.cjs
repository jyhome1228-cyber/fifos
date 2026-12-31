const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../game/match-view.js');
global.FIFOSSpatial={STEPS:50,STRIDE:2};

// Replay a challenge through the same interpolation used by the 3D match.
function replay(xs,hit={}){
 const frames=xs.map((x,i)=>({
  step:i*2,players:[{id:'D',row:1,side:0,x:.5+x/105,y:.45,vx:5/105,vy:0}],
  ball:{x:.5,y:.48,carrierId:hit.kind==='missed-tackle'?'A':'D'},
  challenge:i?Object.freeze({time:.2,age:(i-1)*.2,id:'D',kind:'tackle',closing:8,stride:5,
   reach:1.4,yaw:Math.PI/2,victimYaw:0,slide:true,...hit}):undefined
 }));
 const s={frames:[frames],ownHome:true,fixture:{report:{timeline:[]}}};
 return t=>FIFOSPitch.spatialFrame(s,1,t/(xs.length-1),{}).challenge;
}

test('only a sideways run with momentum holds a slide across contact and recovery',()=>{
 const glide=[0,1,1.6,1.8,1.9,2];
 for(const hit of [{},{slide:false},{kind:'missed-tackle',slide:false}]){
  const side=replay(glide,hit);
  const key=hit.slide!==false?'slide':hit.kind?'slideMiss':'slideWin';
  for(const t of [.8,1,1.5,2,1])assert.equal(side(t)[key],true);
  for(const victimYaw of [-Math.PI/2,Math.PI/2]){
   const straight=replay(glide,{...hit,victimYaw});
   for(const t of [.8,1,1.5,2]){
    const h=straight(t);
    assert.equal(h.standing,true);
    assert.equal(h[key],false);
    assert.equal(h.offenderFall,0);
   }
  }
 }
 assert.equal(replay(glide.map(x=>-x),{yaw:-Math.PI/2})(1).slide,true);
});

test('a late pickup, braking to a stop or reversing direction cannot fake a slide',()=>{
 for(const xs of [[0,1,1,2],[0,1,2,2],[0,1,2.5,1.8]]){
  const h=replay(xs,{foul:true,fall:true,victimFall:.8})(1);
  assert.equal(h.standing,true);
  assert.equal(h.slide,false);
  assert.equal(h.fall,true);
  assert.equal(h.victimFall,.8);
 }
});

test('the pass line selects a moving cut, never a stationary, straight or standing slide',()=>{
 const hit={intercept:true,slide:true,reach:.97,ballX:.51,ballY:.46};
 const xs=[0,1,1.6,1.83,2,2.1];
 const attack=replay(xs,hit);
 assert.equal(attack(.3).slide,true);
 assert.equal(attack(1).ballX,hit.ballX);
 assert.equal(attack(1.6).slide,true);
 for(const stationary of [[0,0,0,0],[0,1,1,2],[-1,0,1,1]]){
  const h=replay(stationary,hit)(1);
  assert.equal(h.slide,false);
  assert.equal(h.standing,true);
 }
 for(const change of [{victimYaw:Math.PI/2},{standing:true},{pull:true,foul:true}]){
  const h=replay(xs,{...hit,...change})(1);
  assert.equal(h.slide,false);
  assert.equal(h.standing,true);
 }
});

test('fractional interceptions and tackles change owner at the boot, never at the sample midpoint',()=>{
 for(const incoming of [true,false])for(const spill of [true,false]){
  const contact=incoming?1.68:1,old=incoming?null:'A',winner=spill?null:'D';
  const hit={id:'D',kind:'tackle',standing:true,poke:true,reach:1.15,intercept:incoming,spill,
   time:contact*.1,ballX:.49,ballY:.51};
  const row=Array.from({length:6},(_,i)=>({
   step:i*2,players:[{id:'D',row:1,side:0,x:.48,y:.51,vx:0,vy:0}],
   ball:{x:i?.495:.47,y:i?.5:.51,height:0,carrierId:i?winner:old},
   challenge:i?{...hit,age:i*.2-hit.time}:undefined
  }));
  const s={frames:[row],ownHome:true,fixture:{report:{timeline:[]}}};
  const read=step=>FIFOSPitch.spatialFrame(s,1,step/10,{}).ball;
  const at=read(contact);
  assert.equal(read(contact-.01).carrierId,old);
  assert.equal(at.carrierId,winner);
  assert.equal(at.x,hit.ballX);assert.equal(at.y,hit.ballY);
  for(const side of [-1,1]){
   const near=read(contact+.001*side);
   assert.ok(Math.hypot((near.x-at.x)*105,(near.y-at.y)*68)<.005);
  }
  assert.deepEqual(read(contact),at);
 }
});
