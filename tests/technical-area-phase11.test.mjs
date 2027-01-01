import assert from 'node:assert/strict';
import test from 'node:test';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {technicalAreas} from '../game/technical-area.mjs';

function benches(compact){
 const group=new T.Group();
 technicalAreas(T,group,'#c9a832','#ba6541',compact);
 return group;
}
function windowAt(left,right){
 return new T.Frustum().setFromProjectionMatrix(new T.OrthographicCamera(left,right,4,-2,.1,90).projectionMatrix);
}
function frame(group,view,t,focal,reduce=false){
 group.userData.cullBenches(view,focal);
 group.userData.updateBenches(t,{worldX:17,worldZ:2},reduce,{elapsedMs:1450,event:{side:'away'}});
}
const wide=windowAt(-45,45);
for(const compact of [false,true])test('bench edges retain exact poses, shadows and single upload ranges on camera cuts '+(compact?'mobile':'desktop'),()=>{
 const full=benches(compact),clipped=benches(compact);
 const expected=full.children.at(-1),shadows=clipped.children.at(-1);
 const matrix=new T.Matrix4(),actual=new T.Matrix4(),box=new T.Box3();
 let trimmed=0,empty=0;
 for(const focal of [800,100,800])for(const t of [1.8,4.7,8.1,13.2]){
  frame(full,wide,t,focal);
  // Pan across both touchlines without advancing the animation clock.
  for(const view of [windowAt(-9,9),windowAt(-26,-23),windowAt(32,35),windowAt(15.6,15.7),windowAt(-12,12),wide]){
   frame(clipped,view,t,focal);
   let seen=0,total=0;
   for(let j=0;j<4;j++){
    const mesh=clipped.children[j],g=mesh.geometry,ref=full.children[j].geometry;
    const spans=ref.userData.spans,src=ref.attributes.position.array;
    const attr=g.attributes.position,range=g.drawRange;
    if(mesh.visible){
     assert.equal(g.index.count,ref.index.count);
     if(!range.count)empty++;
     else if(range.count<g.index.count){
      trimmed++;
      const start=spans.find(s=>s.element===range.start).start;
      const end=spans.find(s=>s.element===range.start+range.count)?.start??src.length;
      assert.deepEqual(attr.updateRanges,[{start,count:end-start}]);
     }else assert.equal(attr.updateRanges.length,0);
    }
    for(let i=0;i<spans.length;i++,total++){
     const {start,element,model}=spans[i],end=start+model.pos.length;
     const vertices=src.subarray(start,end);
     expected.getMatrixAt(total,matrix);
     if(mesh.visible&&element>=range.start&&element<range.start+range.count){
      assert.deepEqual(attr.array.subarray(start,end),vertices);
      shadows.getMatrixAt(seen++,actual);
      assert.deepEqual(actual,matrix);
     }else{
      assert.equal(view.intersectsBox(box.setFromArray(vertices)),false);
      assert.equal(view.intersectsBox(box.setFromBufferAttribute(expected.geometry.attributes.position).applyMatrix4(matrix)),false);
     }
    }
   }
   assert.equal(shadows.count,seen);
   assert.equal(shadows.visible,seen>0);
  }
 }
 assert.ok(trimmed>0&&empty>0);
});

test('missing frustum restores all actors and shadows immediately, including in reduced motion',()=>{
 const reference=benches(true),group=benches(true);
 for(const reduce of [false,true,false]){
  frame(group,windowAt(-4,4),3,100,reduce);
  assert.equal(group.children.at(-1).count,0);
  frame(group,windowAt(7,11),3,100,reduce);
  frame(group,null,3,100,reduce);
  frame(reference,null,3,100,reduce);
  for(let j=0;j<4;j++){
   const mesh=group.children[j],g=mesh.geometry;
   assert.ok(mesh.visible);
   assert.deepEqual(g.drawRange,{start:0,count:g.index.count});
   assert.deepEqual(g.attributes.position.array,reference.children[j].geometry.attributes.position.array);
  }
  assert.equal(group.children.at(-1).count,32);
  assert.deepEqual(group.children.at(-1).instanceMatrix.array,reference.children.at(-1).instanceMatrix.array);
 }
});
