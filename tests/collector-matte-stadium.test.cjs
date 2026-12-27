"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('../collector-portrait-matte.js');require('../data/stadium-assets.js');
const {removePaper}=FORZACollectorMatte;
test('paper matte preserves dark hair at the top and enclosed highlights; no white-shirt knockout',()=>{
 const w=40,h=40,pixels=new Uint8ClampedArray(w*h*4).fill(255);
 const set=(x,y,r,g,b)=>pixels.set([r,g,b,255],(y*w+x)*4);
 const alpha=(x,y)=>pixels[(y*w+x)*4+3];
 for(let y=0;y<h;y++)for(let x=13;x<27;x++)set(x,y,50,37,30);
 set(20,12,255,255,255);set(12,8,226,226,226);
 for(let y=30;y<h;y++)for(let x=14;x<26;x++)set(x,y,246,246,246);
 assert(removePaper(pixels,w,h)>0);
 assert.equal(alpha(0,0),0);assert.equal(alpha(20,0),255);
 assert.equal(alpha(20,12),255);assert.equal(alpha(20,39),255);
 assert(alpha(12,8)>0&&alpha(12,8)<255);
});
test('sepia and already transparent portraits are not whitened or discarded',()=>{
 const w=20,h=20,pixels=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<w*h;i++)pixels.set([183,165,149,255],i*4);
 const original=pixels.slice();assert.equal(removePaper(pixels,w,h),0);assert.deepEqual(pixels,original);
});
test('all 30 special clubs resolve a catalogued stadium and ordinary assignments remain intact',()=>{
 const {catalog,assignments,resolve}=FORZAStadiums;
 const challenger=require('../data/star-challenger-league.json').teams,legend=require('../data/legendary-league.json').teams;
 assert.equal(challenger.length,15);assert.equal(legend.length,15);
 for(const club of [...challenger,...legend]){
  const asset=resolve(club);assert(asset,club.id);assert.equal(asset,catalog[assignments[club.id]||club.stadium?.assetId]);assert.match(asset.image,/^public\/assets\/stadiums\/STAD-/);
  const local=path.join(__dirname,'..',asset.image);if(fs.existsSync(path.dirname(local)))assert(fs.existsSync(local),local);
 }
 assert.equal(resolve(challenger.find(t=>t.id==='SC-02')).colorFamily,'burgundy-gold');
 for(const [id,asset] of Object.entries(assignments))assert.equal(resolve({id}),catalog[asset],id);
 assert.equal(resolve({id:'unknown',stadium:{assetId:'../fake'}}),null);
});
