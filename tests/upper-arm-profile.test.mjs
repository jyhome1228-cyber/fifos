import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {buildFor,sculpt} from '../game/player-shape.mjs';
import {finishKit} from '../game/kit-finish.mjs';
import {applyLook,prepareLook} from '../game/player-look.mjs';
import {prepareShoulders} from '../game/shoulder-rig.mjs';

test('both sleeves clear the muscle and taper to a rounded elbow',async()=>{
 const glb=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
 const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
 for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 glb.fill(32,20,end).write(JSON.stringify(data),20);
 const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
 let skin;
 scene.traverse(node=>{if(node.isSkinnedMesh)skin=node;});
 prepareShoulders(skin);
 const original=skin.geometry.attributes.position,fit=original.clone();
 for(const weightKg of [49,74,113]){
  sculpt(original,fit,buildFor({id:'arm',heightCm:179,weightKg}));
  for(const [start,side] of [[2094,-1],[2599,1]]){
   const point=(row,k)=>new T.Vector3().fromBufferAttribute(fit,start+26*row+k).multiplyScalar(1000);
   const elbow=new T.Vector3(side*285.23,1164.25,-6);
   const axis=new T.Vector3(-side*.409,.9125,-.0067).normalize();
   const radius=(row,k)=>point(row,k).sub(elbow).projectOnPlane(axis).length();
   // Use the actual arm plane, including its tilt. A single diameter
   // misses flared edges and the oblique triceps profile at the cuff.
   for(let k=0;k<26;k++){
    const clearance=radius(6,k)-radius(7,k);
    assert.ok(clearance>3&&clearance<6,'fabric allowance in mm: '+clearance);
    for(let r=4;r<=8;r++)assert.ok(radius(r,k)>radius(r+1,k),'local taper at '+r);
   }
   const outer=side===1?0:13;
   const crown=radius(2,outer);
   assert.ok(crown>radius(1,outer)&&crown>radius(3,outer),'rounded deltoid');
   const front=point(9,20).z+6,rear=-6-point(9,7).z;
   assert.ok(rear-front>2&&rear-front<6,'elbow tendon and flexor crease');
  }
 }
});

test('the cuff crosses the UV cut at the same height on both atlas sizes',()=>{
 for(const width of [256,512]){
  const height=Math.round(width*1199/1312),ctx={canvas:{width,height},putImageData(){}};
  const data=new Uint8ClampedArray(width*height*4);
  const blue=[23,36,78,255],tan=[198,120,92,255];
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   // Start with different skin boundaries on the front and back.
   data.set((j+.5)*1199/height<(i<width/2?357:383)?blue:tan,(j*width+i)*4);
  }
  const mask=prepareLook(ctx,{data});
  for(const shirt of ['#107047','#ffffff']){
   const image={width,height,data:data.slice()};
   finishKit(image,shirt,'#11213c');
   applyLook(ctx,{id:'probe',skin:[122,80,64]},image,mask);
   for(const x of [165,489,821,1145]){
    const rgb=y=>{
     const k=(Math.floor(y*height/1199)*width+Math.floor(x*width/1312))*4;
     return image.data.slice(k,k+3);
    };
    const stripe=rgb(350),cloth=rgb(365),arm=rgb(383);
    assert.ok(Math.abs(stripe[0]-cloth[0])>130,'binding contrast');
    assert.ok(shirt==='#ffffff'?cloth[0]>170:cloth[1]>cloth[0]+52,'cloth below stripe');
    assert.ok(arm[0]>arm[1]+25&&arm[0]<119,'skin in cuff shadow');
   }
  }
 }
});
