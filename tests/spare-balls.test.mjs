import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {delivery,pitchSupply,stations} from '../game/spare-balls.mjs';

test('a spare comes from the closest station, settles at the mark and leaves setup time',()=>{
 assert.equal(delivery({kind:'freekick',supplyAge:1}),null);
 assert.equal(delivery({kind:'goalkick'}),null);
 for(const p of stations){
  assert.ok(Math.abs(p.z)>35||Math.abs(p.x)>53.5&&Math.abs(p.z)>4);
 }
 for(const side of [-1,1])for(const line of [-1,1]){
  for(const [kind,x,z,end] of [
   ['corner',side*51.8,line*33.35,1.36],
   ['goalkick',side*47.3,line*5.1,3],
   ...[0,9.5,19,27,39,50.5].map(a=>['throw',side*a,line*34,1.54])
  ]){
   const sample=supplyAge=>delivery({kind,x:x/105+.5,y:z/68+.5,supplyAge});
   const {index}=sample(0),source=stations[index],gap=p=>Math.hypot(p.x-x,p.z-z);
   assert.equal(gap(source),Math.min(...stations.map(gap)));
   let prior=sample(0);
   assert.equal(prior.x,source.x);assert.equal(prior.z,source.z);
   for(let i=1;i<=180;i++){
    const p=sample(i*end/180);
    assert.ok(gap(p)<=gap(prior)+1e-7);
    assert.ok(Math.hypot(prior.x-p.x,prior.z-p.z)<.25);
    prior=p;
   }
   assert.ok(gap(prior)<1e-7);
  }
 }
});

test('outgoing shots stay visible through the rebound; only the released spare leaves its station',()=>{
 const scene=new T.Scene(),ball=new T.Mesh();
 ball.userData.shadow=new T.Mesh();
 const supply=pitchSupply(scene,ball);
 assert.equal(scene.children.length,3);
 const pos=new T.Vector3(53,.7,4.2),r={kind:'goalkick',x:99.8/105,y:39.1/68,takerId:'GK'};
 const sample=(age,clock=age/5)=>supply.update({restart:{...r,supplyAge:age}},clock,pos,.14);
 assert.equal(sample(.64),undefined);
 assert.deepEqual(pos.toArray(),[53,.7,4.2]);
 const balls=scene.children[0],mat=new T.Matrix4();
 const sizes=()=>stations.map((_,i)=>{balls.getMatrixAt(i,mat);return mat.getMaxScaleOnAxis()});
 assert.ok(sizes().every(v=>v>0));
 assert.equal(sample(1.65),1);
 const d=delivery({...r,supplyAge:1.65});
 assert.deepEqual(pos.toArray(),[d.x,.14,d.z]);
 assert.equal(sizes().filter(v=>v===0).length,1);
 assert.equal(sizes()[d.index],0);
 supply.update({},.74,pos,.14);assert.equal(sizes()[d.index],0);
 supply.update({},2,pos,.14);assert.ok(sizes().every(v=>v>0));
 for(const mesh of scene.children)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
 supply.dispose();
});

test('station culling preserves the actual gesture, colors, shadows and outgoing ball through camera cuts',()=>{
 const scene=new T.Scene(),ball=new T.Mesh();
 ball.userData.shadow=new T.Mesh();
 const supply=pitchSupply(scene,ball),[balls,shadows,crew]=scene.children;
 const attrs=[balls.instanceMatrix,shadows.instanceMatrix,crew.instanceMatrix,crew.instanceColor];
 const clear=()=>attrs.forEach(a=>a.clearUpdateRanges());
 const copy=()=>attrs.map(a=>a.array.slice());
 const slot=(a,i,width)=>a.slice(i*width,(i+1)*width);
 const view=(x,y,z)=>{
  const c=new T.OrthographicCamera(-.1,.1,.1,-.1,.01,1);
  c.position.set(x,y,z+.5);c.updateMatrixWorld();
  return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
 };
 const midfield=view(0,.12,0),p=stations[12],r={kind:'throw',x:p.x/105+.5,y:1,
  exitBall:{x:52.5,y:34,z:2,vz:2,vx:.6,vy:.3}};
 const frame=age=>supply.update({restart:{...r,supplyAge:age}},age/5,new T.Vector3(),.13);
 const nearShadow=view(p.x,.025,p.z+1),escaped=new T.Matrix4();
 frame(.33);
 const full=copy();
 supply.cull(midfield);
 assert.deepEqual(scene.children.map(m=>m.count),[1,1,0]);
 assert.deepEqual(scene.children.map(m=>m.visible),[true,true,false]);
 assert.deepEqual(slot(attrs[0].array,0,16),slot(full[0],stations.length,16));
 assert.deepEqual(slot(attrs[1].array,0,16),slot(full[1],2*stations.length,16));
 supply.cull(nearShadow);
 assert.deepEqual(scene.children.map(m=>m.count),[2,3,13]);
 for(const [i,stride] of [16,32,13*16,13*3].entries()){
  assert.deepEqual(slot(attrs[i].array,0,stride),slot(full[i],12,stride));
 }
 assert.deepEqual(slot(attrs[0].array,1,16),slot(full[0],stations.length,16));
 clear();
 supply.cull(nearShadow);
 assert.ok(attrs.every(a=>a.updateRanges.length===0));
 frame(.38);supply.cull(nearShadow);
 assert.deepEqual(crew.instanceMatrix.updateRanges,[{start:0,count:13*16}]);
 assert.equal(crew.instanceColor.updateRanges.length,0);
 assert.deepEqual(balls.instanceMatrix.updateRanges,[{start:16,count:16}]);
 supply.cull(midfield);clear();
 frame(.51);supply.cull(midfield);
 assert.equal(crew.instanceMatrix.updateRanges.length,0);
 assert.equal(crew.instanceColor.updateRanges.length,0);
 balls.getMatrixAt(0,escaped);assert.ok(escaped.elements[13]>1);
 supply.cull(nearShadow);
 assert.equal(slot(attrs[0].array,0,16)[0],0,'a released spare cannot respawn on re-entry');
 assert.deepEqual(slot(attrs[0].array,1,16),new Float32Array(escaped.elements));
 supply.update({},2,new T.Vector3(),.13);supply.cull(midfield);
 assert.ok(scene.children.every(m=>!m.visible&&m.count===0));
 supply.cull(null);
 assert.deepEqual(scene.children.map(m=>m.count),[18,36,234]);
 assert.ok(stations.every((_,i)=>balls.instanceMatrix.array[i*16]>0));
 assert.ok(attrs.every(a=>a.updateRanges.length<=1));
 supply.dispose();
});

test('the replay clock interpolates real exit samples without delaying a restart or changing its taker',async()=>{
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url);
 for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+name+'.js');
 const [home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
 const opts={seed:'supply21',homeTactic:'balanced',awayTactic:'balanced',homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize()};
 for(const kind of ['throw','goalkick','corner']){
  const w=FIFOSSpatial.run(home,away,{...opts,endMinute:0}).world;
  w.restart=null;
  Object.assign(w.ball,{x:104.8,y:15,z:0,vx:5,vy:0,vz:0,side:kind==='corner'?'away':'home',owner:null,flight:null});
  if(kind==='throw')Object.assign(w.ball,{x:68,y:.2,vx:0,vy:-5});
  const run=captureFrames=>FIFOSSpatial.run(home,away,{...opts,previous:structuredClone(w),endMinute:3,captureFrames});
  const data=run(true),bare=run(false);
  assert.deepEqual(data.timeline,bare.timeline);
  assert.deepEqual(data.decisions,bare.decisions);
  const session={frames:data.frames,fixture:{report:data},minute:1,ownHome:true,team:home,opponent:away};
  const start=data.frames[0][1].restart;
  assert.equal(start.kind,kind);
  const middle=FIFOSPitch.spatialFrame(session,1,6.5/FIFOSSpatial.STEPS).restart;
  assert.equal(middle.takerId,start.takerId);
  assert.ok(Math.abs(middle.supplyAge-start.supplyAge-.45)<1e-6);
  assert.equal(!!middle.exitBall,kind!=='goalkick');
  const kick=data.frames.flat().find(f=>f.release?.restart===kind);
  assert.equal(kick.release.playerId,start.takerId);
  assert.ok(!kick.restart);
 }
});
