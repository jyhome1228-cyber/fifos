import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader,cloneSkeleton} from '../game/3d-test/vendor/three-runtime.mjs';
import {sole} from '../game/match-3d.mjs';

// Preserve the real Player 03 hierarchy. Node does not need to load the kit.
const file=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
const end=20+file.readUInt32LE(12),asset=JSON.parse(file.toString('utf8',20,end));
for(const mesh of asset.meshes)for(const primitive of mesh.primitives)delete primitive.material;
file.fill(32,20,end).write(JSON.stringify(asset),20);
const {scene:source}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
function player(){
 const scene=new T.Scene(),root=new T.Group(),avatar=cloneSkeleton(source);
 scene.add(root);root.add(avatar);
 const feet=['footL','footR'].map(name=>avatar.getObjectByName(name));
 const pelvis=feet[0].parent.parent.parent;
 const rig={root,avatar,feet,pelvis,visits:0};
 const update=pelvis.updateMatrix;
 pelvis.updateMatrix=function(){rig.visits++;update.call(this);};
 return rig;
}
test('planting both feet and flexing the knee sample the same boots with one pelvis update',()=>{
 const rig=player(),baseline=player();
 for(let i=0;i<64;i++){
  const phase=i*.15,scale=.82+.1*(i%6);
  function pose({root,avatar,feet,pelvis},share){
   root.position.set(i*.4-15,.007,Math.sin(phase)*3);
   root.rotation.y=phase;
   avatar.scale.setScalar(scale);
   avatar.rotation.set(.08*Math.sin(phase),.11*Math.cos(phase),.02);
   pelvis.position.x=.07*Math.sin(phase);
   for(let j=0;j<2;j++)feet[j].parent.parent.rotation.x=.5*Math.sin(phase+j*Math.PI);
   const updated=share?pelvis:null;
   const left=sole(feet[0],new T.Vector3(),scale);
   const right=sole(feet[1],new T.Vector3(),scale,updated);
   const boot=feet[i%2],shin=boot.parent,thigh=shin.parent;
   thigh.rotateX(-.06);shin.rotateX(.12);boot.rotateX(-.06);
   const planted=sole(boot,new T.Vector3(),scale,updated);
   return [left,right,planted,...[thigh,shin,boot].map(j=>j.matrixWorld)];
  }
  assert.deepEqual(pose(rig,true),pose(baseline,false));
 }
 assert.equal(rig.visits,64);
 assert.equal(baseline.visits,192);
});

test('a different runner cannot inherit another player’s support transform',()=>{
 const a=player(),b=player();
 const first=sole(a.feet[0],new T.Vector3(),1);
 b.root.position.set(12,0,5);
 const next=sole(b.feet[0],new T.Vector3(),1,a.pelvis);
 assert.equal(b.visits,1);
 assert.ok(next.distanceTo(first.add(b.root.position))<1e-12);
});
