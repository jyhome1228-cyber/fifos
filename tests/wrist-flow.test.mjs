import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {prepareShoulders,poseShoulders} from '../game/shoulder-rig.mjs';
import {buildFor,sculpt} from '../game/player-shape.mjs';

// Use the match rig without decoding the kit image in Node.
const load=file=>readFileSync(new URL('../game/3d-test/assets/player-03-'+file,import.meta.url));
const glb=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
for(const mesh of data.meshes)for(const part of mesh.primitives)delete part.material;
glb.fill(32,20,end).write(JSON.stringify(data),20);
const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
let skin;
scene.traverse(o=>{if(o.isSkinnedMesh)skin=o;});
prepareShoulders(skin);
const raw=skin.geometry.attributes.position,p=raw.clone();
sculpt(raw,p,buildFor({id:'wrist',heightCm:179,weightKg:74}));
skin.geometry.setAttribute('position',p);
const bones=skin.skeleton.bones,frame=new T.Matrix4();
function section(start,n){
 const row=Array.from({length:n},(_,k)=>skin.applyBoneTransform(start+k,
  new T.Vector3().fromBufferAttribute(p,start+k)).applyMatrix4(frame));
 const centre=row.reduce((c,x)=>c.add(x),new T.Vector3()).multiplyScalar(1/n);
 const spoke=row[0].clone().sub(centre);
 return {row,centre,angle:Math.atan2(spoke.z,spoke.x)};
}
for(const [side,id,wrist,palm] of [['R',7,2510,5339],['L',10,3015,5687]]){
 test('continuous wrist roll and unchanged glove pivot on '+side,()=>{
  const hand=bones[id],bind=hand.quaternion.clone();
  const sample=()=>{
   poseShoulders({skin});
   scene.updateMatrixWorld(true);
   frame.copy(bones[id-1].matrixWorld).invert().multiply(skin.matrixWorld);
   return [[-78,-52,-26,0,26].map(d=>section(wrist+d,26)),
    [0,20,40].map(d=>section(palm+d,20))];
  };
  const rest=sample();
  const check=q=>{
   hand.quaternion.copy(q);
   const glove=new T.Vector3(0,.074,0).applyQuaternion(q).add(hand.position);
   const now=sample();
   const actual=hand.localToWorld(new T.Vector3(0,.074,0));
   assert.ok(bones[id-1].worldToLocal(actual).distanceTo(glove)<1e-6);
   for(const [j,strip] of now.entries()){
    let previous;
    for(const [k,s] of strip.entries()){
     const delta=s.angle-rest[j][k].angle;
     const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
     if(k){
      const distance=s.centre.distanceTo(strip[k-1].centre);
      // Compare rotation per unit length, since the two overlapping
      // strips have different row spacing. No pinched strip or fold.
      assert.ok(Math.abs(turn-previous)<15*distance,'concentrated wrist roll');
      for(const [v,point] of s.row.entries()){
       const original=rest[j][k].row[v].distanceTo(rest[j][k-1].row[v]);
       assert.ok(point.distanceTo(strip[k-1].row[v])>.87*original,'collapsed wrist edge');
      }
     }
     previous=turn;
    }
   }
  };
  const rotation=new T.Quaternion();
  for(const yaw of [-.90,-.4,0,.4,.90])for(const pitch of [-.22,.23])for(const tilt of [-.08,.08])
   check(rotation.setFromEuler(new T.Euler(pitch,yaw,tilt,'YXZ')));
  for(const clip of Object.values(JSON.parse(load('actions.json')).clips)){
   const track=clip.tracks.find(([name,kind])=>name==='hand.'+side&&kind==='rotation');
   for(let i=0;i<track[2].length;i++)check(rotation.fromArray(track[3],4*i).normalize());
  }
  hand.quaternion.copy(bind);
 });
}
