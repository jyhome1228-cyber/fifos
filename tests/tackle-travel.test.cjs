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
