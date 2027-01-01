import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildGround} from '../game/pitch-details.mjs';

function field(){
 // Atlas pixels are irrelevant to bounds. Use actual Three geometry, the two
 // animated nets and the same articulated figures as the match renderer.
 const old=globalThis.document,noop=()=>{};
 const ctx={beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,scale:noop,fillText:noop,fillRect:noop};
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const scene=new T.Scene();
  const stands=buildGround(scene,{}, {},true,{grass:{},lower:{},visitors:{}});
  return {stands,benches:stands.children.filter(m=>m.userData.people),
   shadows:stands.children.find(m=>m.isInstancedMesh),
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
test('only visible technical areas run, with independent culling for warm-ups and shadow reuse after cuts',()=>{
 const {stands,benches,shadows}=field(),api=stands.userData;
 const tally=()=>benches.reduce((n,b)=>n+(b.visible?b.userData.people:0),0);
 const drawn=()=>benches.reduce((n,{visible,geometry:g})=>{
  if(!visible)return n;
  const {start,count}=g.drawRange;
  return n+g.userData.spans.filter(s=>s.element>=start&&s.element<start+count).length;
 },0);
 const versions=()=>benches.map(m=>m.geometry.attributes.position.version);
 assert.equal(benches.length,4);
 assert.equal(tally(),32);
 const before=versions();
 api.cullPitch(frame(0,0));api.updateBenches(3);
 assert.equal(tally(),0);
 assert.equal(shadows.visible,false);
 assert.deepEqual(versions(),before);
 for(const side of [-1,1]){
  api.cullPitch(frame(10*side,-38,10));api.updateBenches(6);
  assert.equal(tally(),13);
  assert.equal(drawn(),13);
  assert.equal(shadows.count,13);
  api.cullPitch(frame(25*side,-38,8));api.updateBenches(9);
  // One of the three runners is outside this narrow view. His shadow
  // must come back with him when the camera cuts to the full bench.
  assert.equal(tally(),3);
  assert.equal(drawn(),2);
  assert.equal(shadows.count,2);
  api.cullPitch(frame(20*side,-38,36));api.updateBenches(10);
  assert.equal(tally(),16);
  assert.equal(drawn(),16);
  assert.equal(shadows.count,16);
  for(const m of benches)assert.equal(m.visible,Math.sign(m.geometry.boundingBox.min.x)===side);
 }
 api.cullPitch(null);api.updateBenches(15);
 assert.equal(tally(),32);
 assert.equal(shadows.count,32);
 let disposed=0;
 shadows.addEventListener('dispose',()=>disposed++);
 api.disposeBenches();
 assert.equal(disposed,1);
});
test('distant bench silhouettes have a lower triangle budget, hysteresis and clean disposal after cuts',()=>{
 const {stands,benches}=field();
 const camera=new T.PerspectiveCamera(35,1.8,.3,400);
 camera.position.set(0,2,44);camera.updateMatrixWorld();
 const view=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const count=()=>benches.reduce((sum,m)=>sum+(m.visible?m.geometry.index.count/3:0),0);
 const geometry=()=>benches.map(m=>m.geometry);
 const matches=list=>benches.every((m,i)=>m.geometry===list[i]);
 const full=geometry(),total=count();
 const cut=px=>stands.userData.cullPitch(view,px);
 cut(700);
 const far=geometry();
 assert.ok(count()>0&&count()<16000&&count()<total/4);
 cut(1600);assert.ok(matches(far));
 cut(2100);assert.ok(matches(full));
 cut(1600);assert.ok(matches(full));
 cut(700);stands.userData.cullPitch(null,700);assert.ok(matches(full));
 let disposed=0;
 for(const g of far)g.addEventListener('dispose',()=>disposed++);
 cut(700);stands.userData.disposeBenches();
 assert.equal(disposed,4);assert.ok(matches(full));
});
test('coach round trip, pacing manager, seated players and warm-ups stay within their own area across frames',()=>{
 const {stands,benches,shadows}=field(),api=stands.userData;
 const point=new T.Matrix4(),center=i=>{
  shadows.getMatrixAt(i,point);return new T.Vector3().setFromMatrixPosition(point);
 };
 const position=()=>benches[0].geometry.attributes.position;
 const ball={worldX:15,worldZ:10};
 api.updateBenches(.1,ball,false);
 const start=position().array.slice(),coach=center(1),manager=center(0),seat=center(4),runner=center(13);
 api.updateBenches(6,ball,false);
 assert.ok(Math.abs(manager.x-center(0).x)>3);
 assert.ok(center(1).z>coach.z+1.5);
 assert.ok(center(13).distanceTo(runner)>12);
 assert.ok(center(4).distanceTo(seat)<.01);
 assert.ok(position().array.some((v,i)=>v!==start[i]));
 api.updateBenches(18,ball,false);
 assert.ok(center(1).distanceTo(coach)<.01);
 for(let t=0;t<24;t+=.5){
  api.updateBenches(t,ball,false,{event:{side:'home'},elapsedMs:850});
  for(const mesh of benches){
   const box=new T.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
   assert.ok(mesh.geometry.boundingBox.containsBox(box),mesh.name+' at '+t);
   if(mesh.userData.people===3)assert.ok(box.min.z>-40.74&&box.max.z< -37.35);
  }
 }
 api.updateBenches(.1,ball,false);
 assert.ok(position().array.every((v,i)=>v===start[i]));
 api.updateBenches(3,ball,true);
 const version=position().version;
 api.updateBenches(8,{worldX:-25,worldZ:0},true);
 assert.equal(position().version,version);
 api.disposeBenches();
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
