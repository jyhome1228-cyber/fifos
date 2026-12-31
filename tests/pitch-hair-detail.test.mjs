import {test} from 'node:test';
import assert from 'node:assert/strict';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {hairFitter,hairDetail,makeHair,styles} from '../game/hair-models.mjs';

function slot(){
 const head=new T.Bone();head.name='head';
 return {skin:{skeleton:new T.Skeleton([head]),bindMatrix:new T.Matrix4()}};
}
test('the broadcast hair mesh reuses the close-up colours, ends and profile of every haircut',()=>{
 const fit=hairFitter(g=>g),a=slot(),b=slot();
 for(let cut=7;cut<styles.length;cut++){
  fit(a,{cut});fit(b,{cut});
  const {fullHair:full,fieldHair:field}=a;
  assert.deepEqual(full.index.array,makeHair(cut).index.array);
  assert.equal(full,b.fullHair);assert.equal(field,b.fieldHair);
  assert.equal(full.attributes.position,field.attributes.position);
  assert.equal(full.attributes.color,field.attributes.color);
  assert.ok(field.index.count<=full.index.count*.5);
  const p=full.attributes.position,v=new T.Vector3();
  const outer=new T.Box3().setFromBufferAttribute(p),simplified=new T.Box3();
  for(const i of field.index.array){
   assert.ok(i<p.count);simplified.expandByPoint(v.fromBufferAttribute(p,i));
  }
  for(const end of ['min','max'])for(const axis of ['x','y','z']){
   const diff=Math.abs(outer[end][axis]-simplified[end][axis]);
   assert.ok(diff*68/1.79<.5,'half a pixel at the transition '+[cut,end,axis,diff]);
  }
 }
});
test('a camera change immediately restores full hair and substitutions cannot revive a previous cut',()=>{
 const fit=hairFitter(g=>g),a=slot();
 fit(a,{cut:7});
 const low=a.fieldHair,high=a.fullHair;
 for(const [pixels,close,geometry] of [[36,false,low],[65,false,low],[68,false,high],[59,false,high],[56,false,low],[36,true,high]]){
  hairDetail(a,pixels,close);
  assert.equal(a.hair.geometry,geometry);assert.equal(a.hair.visible,true);
 }
 hairDetail(a,23,false);assert.equal(a.hair.visible,false);
 hairDetail(a,25,false);assert.equal(a.hair.visible,false);
 hairDetail(a,28,false);assert.equal(a.hair.visible,true);
 fit(a,{cut:7,bald:true});hairDetail(a,150,true);assert.equal(a.hair.visible,false);
 fit(a,{cut:16});assert.notEqual(high,a.hair.geometry);
 hairDetail(a,31,false);assert.notEqual(low,a.hair.geometry);assert.equal(a.hair.geometry,a.fieldHair);
});
