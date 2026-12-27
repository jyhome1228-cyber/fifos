import assert from 'node:assert/strict';
import {HEAD_WRAP,headProjection,applyHeadWrap,loadHeadWrap} from '../game/head-wrap.mjs';
for(const back of [false,true]){
 let prior=-1;
 for(let y=16;y<=203;y++){
  const p=headProjection(back,0,y);
  assert.ok(p.v>=prior); prior=p.v;
  for(let x=-60;x<=60;x++){
    const p=headProjection(back,x,y);
    for(const v of [p.u,p.v,p.sideU,p.sideV,p.sideMix])assert.ok(v>=0&&v<=1);
  }
 }
 assert.equal(headProjection(back,0,105).sideMix,0);
 assert.ok(headProjection(back,47,105).sideMix>.8);
}
const w=1312,h=1199,pixels=new Uint8ClampedArray(w*h*4).fill(100);
for(let i=3;i<pixels.length;i+=4)pixels[i]=255;
const patch=new Uint8ClampedArray(HEAD_WRAP.width*HEAD_WRAP.height*4).fill(220);
const collar=(190*w+327)*4;pixels[collar+2]=250;
assert.equal(applyHeadWrap(pixels,w,h,{front:patch,back:patch}),true);
assert.ok(pixels[(100*w+327)*4]>100);
assert.ok(pixels[(100*w+983)*4]>100);
assert.equal(pixels[(350*w+327)*4],100);
assert.equal(pixels[(100*w+600)*4],100);
assert.equal(pixels[collar],100);
assert.equal(pixels[(100*w+327)*4+3],255);
assert.equal(await loadHeadWrap('unregistered'),null);
console.log('Head wrap projection, body/collar preservation, alpha and fallback PASS');
