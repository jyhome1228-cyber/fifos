import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {matchCamera} from '../game/match-camera.mjs';
import {strikeHeading} from '../game/match-3d.mjs';
import {buildShadows} from '../game/pitch-details.mjs';

test('broadcast frames all four corner approaches, both posts and the dropping ball',()=>{
 for(const aspect of [352/210,873/520,1.3,16/9])for(const zoom of [.85,1,1.15,1.3]){
  for(const d of [-1,1])for(const side of [-1,1]){
   const camera=new T.PerspectiveCamera(35,aspect,.3,400),update=matchCamera(camera);
   const corner={x:d*51.8/105+.5,y:side*33.35/68+.5};
   const ball={worldX:d*51.8,worldY:.12,worldZ:side*33.35};
   update({ball,corner},'broadcast',0,true,zoom);
   for(const [x,y,z] of [[53.9,0,35.6],[53.9,2,35.6],[52.5,2.44,-3.66],[52.5,0,3.66],[34,0,-8]]){
    const p=new T.Vector3(d*x,y,side*z).project(camera);
    assert.ok(Math.abs(p.x)<.97&&Math.abs(p.y)<.95&&Math.abs(p.z)<1);
   }
   for(let i=1;i<=28;i++){
    const u=i/28;
    ball.worldX=d*(51.8-8*u);ball.worldY=.12+4*u*(1-u)*5+1.75*u;ball.worldZ=side*(33.35-38*u);
    update({ball,corner},'broadcast',1/30,false,zoom);
    const p=new T.Vector3(ball.worldX,ball.worldY,ball.worldZ).project(camera);
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<=.78);
   }
  }
 }
});
test('a corner follows through its intended line even across the yaw seam',()=>{
 for(const yaw of [-3.08,3.08,-.12,.12]){
  for(const age of [-.10,0,.12,.25]){
   assert.equal(strikeHeading(yaw+Math.PI,{kind:'pass',restart:'corner',yaw,age}),yaw);
  }
 }
});
test('small distant silhouettes submit only live vertices and keep planted feet',()=>{
 const scene=new T.Scene(),shadows=buildShadows(scene);
 const root=new T.Group(),bones=Array.from({length:17},()=>new T.Bone());
 root.add(...bones);
 const slot={root,skin:{skeleton:{bones}}};
 const geometry=scene.children[0].geometry;
 for(const distant of [false,true,true,false]){
  shadows.add(slot,1,distant);shadows.finish();
  const quads=geometry.drawRange.count/6;
  if(distant)assert.equal(quads,8);else assert.ok(quads>12);
  for(const [attribute,floats] of [['position',12],['shape',16]]){
   const ranges=geometry.attributes[attribute].updateRanges;
   assert.equal(ranges.length,1);assert.equal(ranges[0].count,floats*quads);
  }
 }
 // Lifting both boots removes two contact patches, preserving the silhouette.
 bones[13].position.y=bones[16].position.y=.35;
 shadows.add(slot,1,true);shadows.finish();assert.equal(geometry.drawRange.count,6*6);
 shadows.finish();assert.equal(geometry.drawRange.count,0);
});
