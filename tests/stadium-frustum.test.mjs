import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildGround} from '../game/pitch-details.mjs';

function field(){
 // Atlas pixels are irrelevant to bounds. Use actual Three geometry, the two
 // animated nets and the same instance transforms as the match renderer.
 const old=globalThis.document,noop=()=>{};
 const ctx={beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,scale:noop,fillText:noop,fillRect:noop};
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const scene=new T.Scene();
  const stands=buildGround(scene,{}, {},true,{grass:{},lower:{},visitors:{}});
  return {stands,benches:stands.children.filter(m=>m.isInstancedMesh),
   posts:scene.children.find(m=>m.material?.vertexColors),
   net:scene.children.find(m=>m.isMesh&&m.material.transparent)};
 }finally{
  if(old===undefined)delete globalThis.document;else globalThis.document=old;
 }
}
function frame(x,z,width=10){
 const camera=new T.OrthographicCamera(-width/2,width/2,5,-5,.1,14);
 camera.position.set(x,2,z+7);camera.lookAt(x,2,z);camera.updateMatrixWorld();
 return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
}
test('only visible team benches are submitted and all staff return after a medical camera cut',()=>{
 const {stands,benches}=field();
 const tally=()=>benches.reduce((n,b)=>n+(b.visible?b.count:0),0);
 assert.equal(benches.length,4);
 const count=tally();
 assert.equal(count,26*3+24*10+2*8);
 stands.userData.cullPitch(frame(0,0));
 assert.equal(tally(),0);
 for(const side of [-1,1]){
  stands.userData.cullPitch(frame(10*side,-38,13));
  assert.equal(tally(),count/2);
  for(const m of benches)assert.equal(m.visible,Math.sign(m.boundingBox.min.x)===side);
 }
 stands.userData.cullPitch(null);
 assert.equal(tally(),count);
 const disposed=new Set();
 for(const b of benches)b.addEventListener('dispose',()=>disposed.add(b));
 stands.userData.disposeBenches();
 assert.equal(disposed.size,4);
});
test('bench LOD follows projected head size without changing instances, close shots or medical cuts',()=>{
 const {stands,benches}=field();
 const camera=new T.PerspectiveCamera(35,1.8,.3,400);
 camera.position.set(0,2,44);
 camera.updateMatrixWorld();
 const view=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const faces=benches.filter(m=>m.name.endsWith('Round'));
 const count=()=>benches.reduce((sum,m)=>sum+(m.visible?m.count*m.geometry.index.count/3:0),0);
 const full=faces[0].geometry;
 const matrices=benches.map(m=>m.instanceMatrix.version);
 assert.equal(count(),282*12+52*80);
 for(const m of benches)assert.equal(m.geometry.attributes.position.count,faces.includes(m)?42:8);
 const cut=px=>stands.userData.cullPitch(view,px);
 cut(700);
 assert.equal(count(),282*12+52*20);
 const far=faces[0].geometry;
 assert.equal(far.attributes.position.count,12);
 cut(880);
 assert.ok(faces.every(m=>m.geometry===far));
 cut(1200);
 assert.ok(faces.every(m=>m.geometry===full));
 cut(880);
 assert.ok(faces.every(m=>m.geometry===full));
 cut(700);
 stands.userData.cullPitch(null,700);
 assert.ok(faces.every(m=>m.geometry===full));
 assert.deepEqual(benches.map(m=>m.instanceMatrix.version),matrices);
 let disposed=0;
 far.addEventListener('dispose',()=>disposed++);
 cut(700);
 stands.userData.disposeBenches();
 assert.equal(disposed,1);
 assert.ok(faces.every(m=>m.geometry===full));
});
test('only the net hit by the ball needs a subdivided back, even after a camera cut',()=>{
 const {stands,net}=field(),g=net.geometry,rest=4*6,full=(3+40*16)*6;
 const points=g.attributes.position,initial=points.array.slice();
 const old=globalThis.ForzaStadium;let heard=0;
 globalThis.ForzaStadium={netHit:()=>heard++};
 function check(side,moving){
  stands.userData.cullPitch(side?frame(52.5*side,0,1):frame(0,0,120));
  assert.ok(net.visible);
  const {start,count}=g.drawRange;
  for(const end of [-1,1]){
   const visible=!side||side===end;
   let hits=0;
   for(let j=start;j<start+count;j++)
    if(end*points.getX(g.index.getX(j))>=52.49)hits++;
   assert.equal(hits,visible?(moving===end?full:rest):0);
  }
 }
 try{
  for(const side of [-1,1]){
   const e={type:'goal'},hit={at:0,side,power:1,h:1.2,z:0},before=heard;
   check(side,0);check(0,0);
   stands.userData.cullPitch(frame(0,0));
   assert.equal(net.visible,false);
   stands.userData.netFrame(e,hit,.06,false);
   assert.equal(heard,before+1);
   assert.ok(points.array.some((v,i)=>v!==initial[i]));
   check(-side,side);check(side,side);check(0,side);
   stands.userData.netFrame(e,hit,2,false);
   assert.deepEqual(points.array,initial);assert.equal(heard,before+1);
   check(side,0);check(0,0);
   stands.userData.netFrame(e,hit,.06,true);
   check(side,0);
  }
 }finally{if(old===undefined)delete globalThis.ForzaStadium;else globalThis.ForzaStadium=old;}
});
test('the goal frame batch keeps both corner flags even when the net is outside the shot',()=>{
 const {stands,posts,net}=field(),g=posts.geometry,points=g.attributes.position;
 assert.deepEqual(stands.userData.goalMeshes,[net,posts]);
 assert.equal(net.geometry.drawRange.count,48);
 stands.userData.cullPitch(frame(0,0));
 assert.equal(posts.visible,false);
 for(const side of [-1,1])for(const z of [-34,34]){
  stands.userData.cullPitch(frame(52.5*side,z,1));
  assert.equal(net.visible,false);assert.equal(posts.visible,true);
  const {start,count}=g.drawRange;
  assert.equal(count,points.count/2);
  for(let i=start;i<start+count;i++)assert.ok(side*points.getX(i)>51);
 }
 stands.userData.cullPitch(null);
 assert.deepEqual(g.drawRange,{start:0,count:points.count});
});
