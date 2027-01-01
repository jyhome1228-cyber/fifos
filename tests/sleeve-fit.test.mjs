import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {prepareShoulders,poseShoulders} from '../game/shoulder-rig.mjs';
import {buildFor,sculpt} from '../game/player-shape.mjs';
import {celebratePose,resetCelebration} from '../game/celebration-pose.mjs';

const asset=name=>readFileSync(new URL('../game/3d-test/assets/player-03'+name,import.meta.url));
test('overhead claps keep the closed sleeve ends inside all three shirt meshes',async()=>{
 // Load the production skeleton without decoding the atlas in Node.
 const glb=asset('.glb'),end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
 for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 glb.fill(32,20,end).write(JSON.stringify(data),20);
 const {scene:avatar}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
 let skin;
 avatar.traverse(o=>{if(o.isSkinnedMesh)skin=o;});
 prepareShoulders(skin);
 const root=new T.Group(),slot={root,avatar,skin};
 root.add(avatar);
 const {position}=skin.geometry.attributes,xyz=position.clone();
 const bytes=asset('-lod.bin'),levels=JSON.parse(asset('-lod.json')).levels;
 const meshes={high:skin.geometry.index.array};
 for(const [name,l] of Object.entries(levels))meshes[name]=new Uint16Array(bytes.buffer,bytes.byteOffset+l.offset,l.count);
 const nearest=new T.Vector3(),delta=new T.Vector3(),normal=new T.Vector3();
 for(const [name,indices] of Object.entries(meshes)){
  // Only consider vertices the current index buffer actually draws.
  const points=new Map(),at=i=>{
   if(!points.has(i))points.set(i,new T.Vector3());
   return points.get(i);
  };
  const body=[];
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2];
   if(Math.min(a,b,c)>=846&&Math.max(a,b,c)<1224)body.push(new T.Triangle(at(a),at(b),at(c)));
  }
  const caps=[2057,2562].map(start=>[...new Set(indices)].filter(i=>i>=start&&i<start+37).map(at));
  assert.ok(body.length&&caps.every(cap=>cap.length));
  for(const weightKg of [45,49]){
   sculpt(position,xyz,buildFor({id:'slim',heightCm:159,weightKg}));
   for(const seconds of [.75,1.1,77/60,1.35,1.75]){
    resetCelebration(slot);
    celebratePose(slot,seconds,true,{celebrationStyle:'clap'});
    poseShoulders(slot);
    root.updateMatrixWorld(true);
    for(const [i,v] of points)skin.applyBoneTransform(i,v.fromBufferAttribute(xyz,i));
    // The closest outward-facing shirt triangle must be in front of
    // the hidden cap. Full detail alone misses the low-LOD protrusion.
    for(const cap of caps)for(const p of cap){
     let best=Infinity,signed=Infinity;
     for(const face of body){
      face.closestPointToPoint(p,nearest);
      const distance=p.distanceToSquared(nearest);
      if(distance>=best)continue;
      best=distance;
      signed=delta.subVectors(p,nearest).dot(face.getNormal(normal));
     }
     assert.ok(signed<0,`${name} shirt, ${weightKg} kg, ${seconds}s: sleeve outside by ${signed*1000} mm`);
    }
   }
  }
 }
});
