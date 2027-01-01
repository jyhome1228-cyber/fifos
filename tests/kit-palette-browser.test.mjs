// Run against a static server at the repo root. Compare the actual skin
// shader outputs on the same WebGL context, including consecutive poses.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text())});
 const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/';
 await page.goto(new URL('3d-test/assets/player-03-lod.json',base).href);
 const result=await page.evaluate(async base=>{
  const {THREE:T,GLTFLoader,cloneSkeleton}=await import(base+'3d-test/vendor/three-runtime.mjs');
  const {kitPalette,twoJointRig,bindTwoJoints,fieldLayout}=await import(base+'match-3d.mjs');
  const {prepareShoulders,poseShoulders}=await import(base+'shoulder-rig.mjs');
  const {poseHands,relaxHands}=await import(base+'hand-rig.mjs');
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.6,1.6,1.45,-1.45,.1,20);
  camera.position.set(0,1,6); camera.lookAt(0,1,0);
  const renderer=new T.WebGLRenderer({antialias:false}),gl=renderer.getContext();
  const target=new T.WebGLRenderTarget(384,320);
  renderer.setRenderTarget(target);
  const model=(await new GLTFLoader().loadAsync(base+'3d-test/assets/player-03.glb')).scene;
  model.traverse(node=>{if(node.isSkinnedMesh)prepareShoulders(node);});
  scene.add(new T.AmbientLight(0xffffff,2));
  const avatars=[-1,1].map(side=>{
   const actor=cloneSkeleton(model);
   scene.add(actor);actor.position.x=.7*side;
   let mesh;actor.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
   const slim=twoJointRig(mesh.geometry.attributes.skinWeight),rig=mesh.skeleton;
   if(!slim||rig.bones.length!==33)throw Error('unexpected shoulder rig');
   const Kit=side===1?T.MeshBasicMaterial:T.MeshLambertMaterial;
   const stock=new Kit({vertexColors:true,color:side===1?0x44aaff:0xff5522});
   if(slim)stock.onBeforeCompile=bindTwoJoints;
   const fast=stock.clone();
   if(kitPalette(fast,rig,32,slim))throw Error('low uniform limit must fall back');
   if(!kitPalette(fast,rig,renderer.capabilities.maxVertexUniforms,slim))throw Error('no palette');
   return {actor,mesh,stock,fast,side,joint:actor.getObjectByName(side===1?'thighL':'thighR')};
  });
  let uploads=0;
  const sub=gl.texSubImage2D.bind(gl);
  gl.texSubImage2D=(...args)=>{uploads++;return sub(...args)};
  function render(key){
   for(const a of avatars)a.mesh.material=a[key];
   renderer.render(scene,camera);
   const pixels=new Uint8Array(target.width*target.height*4);
   renderer.readRenderTargetPixels(target,0,0,target.width,target.height,pixels);
   return pixels;
  }
  let changed=0,diff=0,lit=0,fastUploads=0,previous=null;
  for(let i=0;i<6;i++){
   for(const a of avatars){
    a.actor.rotation.y=a.side*(.24+i*.13);
    a.joint.rotation.x=.19*i*a.side;
    a.actor.getObjectByName('upper_armL').rotateZ(.21);
    a.actor.getObjectByName('forearmL').rotation.x=.39*i;
    poseShoulders({skin:a.mesh});
    poseHands({skin:a.mesh},i%2?'fists':'sky',.3+i*.22,1,0,true);
   }
   const stock=render('stock'),before=uploads,fast=render('fast');
   fastUploads+=uploads-before;
   for(let j=0;j<stock.length;j+=4){
    if(stock[j]!==fast[j]||stock[j+2]!==fast[j+2])diff++;
    if(stock[j])lit++;
    if(previous&&previous[j]!==stock[j])changed++;
   }
   previous=stock;
  }
  // Compare the same sampled kick and keeper clips, down to every RGBA
  // channel, with the stock and compact indices on the actual textured kit.
  const load=path=>fetch(base+'3d-test/assets/player-03-'+path);
  const {levels}=await (await load('lod.json')).json(),bin=await (await load('lod.bin')).arrayBuffer();
  const {clips}=await (await load('actions.json')).json();
  const {mesh,actor,fast}=avatars[1],original=mesh.geometry;
  avatars[0].actor.visible=false;relaxHands({skin:mesh});
  actor.position.set(0,0,0);actor.rotation.set(0,0,0);
  model.traverse(o=>{if(o.isSkinnedMesh)fast.map=o.material.map;});
  fast.needsUpdate=true;
  const counts={};let fieldDiff=0,frames=0;
  for(const name of ['low','medium']){
   const {offset,count}=levels[name],ref=original.clone();
   ref.setIndex(new T.BufferAttribute(new Uint16Array(bin,offset,count),1));
   const layout=fieldLayout(ref),packed=layout.create(ref.attributes.position);
   counts[name]=packed.attributes.position.count;
   for(const action of ['Kick_R','SaveLeft','SaveRight']){
    if(action==='SaveLeft'){
     // A newly fitted physique must propagate to both levels.
     ref.scale(1.08,.97,1);
     layout.refit(packed,ref.attributes.position);
    }
    for(const t of [.18,.43,.7]){
     for(const [bone,prop,times,values] of clips[action].tracks){
      const node=actor.getObjectByName(T.PropertyBinding.sanitizeNodeName(bone));
      const k=times.findLastIndex(time=>time<=t);
      if(prop==='rotation')node.quaternion.fromArray(values,k*4);
      else node[prop==='translation'?'position':'scale'].fromArray(values,k*3);
     }
     poseShoulders({skin:mesh});
     mesh.geometry=ref;const before=render('fast');
     mesh.geometry=packed;const after=render('fast');
     if(!before.some((v,i)=>i%4!==3&&v!==0))throw Error('empty clip '+action);
     for(let j=0;j<before.length;j++)if(before[j]!==after[j])fieldDiff++;
     frames++;
    }
   }
   mesh.geometry=original;ref.dispose();packed.dispose();
  }
  // Isolate the palmar shading on each wrist. Keep nail beds, colour,
  // lighting, pose and projection fixed. Identical blank renders would
  // otherwise pass the stock-versus-palette checks above.
  const palmPixels=[];
  for(const [i,a] of avatars.entries()){
   for(const b of avatars)b.actor.visible=b===a;
   // Clear the previous save animation and compare under the same
   // skin colour, independent of the red/blue kit used for field tests.
   a.mesh.skeleton.pose();
   a.fast.map=null;
   a.fast.color.setHex(0xd19873);
   a.fast.needsUpdate=true;
   const hand=a.actor.getObjectByName(i?'handL':'handR');
   poseHands({skin:a.mesh},'clap',1.28,1,0,true,1);
   a.actor.updateMatrixWorld(true);
   const targetAt=hand.localToWorld(new T.Vector3(0,.047,0));
   const normal=new T.Vector3(i?-.361:.361,0,.932568).transformDirection(hand.matrixWorld);
   camera.position.copy(targetAt).addScaledVector(normal,.4);
   camera.up.set(0,1,0).transformDirection(hand.matrixWorld);
   camera.lookAt(targetAt);camera.near=.32;camera.far=.48;camera.zoom=27;camera.updateProjectionMatrix();
   const detail=a.mesh.geometry.attributes.nailCoord,start=i?5687:5339;
   const both=render('fast'),saved=detail.array.slice();
   detail.array.fill(0,2*start,2*(start+100));detail.needsUpdate=true;
   const plain=render('fast');
   detail.array.set(saved);detail.needsUpdate=true;
   let altered=0;
   for(let k=0;k<plain.length;k+=4)if(Math.abs(both[k]-plain[k])>2)altered++;
   palmPixels.push(altered);
  }
  // Render only the four sleeve rows rigidly bound to each upper arm.
  // Flexing the forearm should move the hem and shift the cloth folds
  // even with the arm, camera, light and all skin weights held fixed.
  const sleevePixels=[];
  for(const [i,a] of avatars.entries()){
   for(const b of avatars)b.actor.visible=b===a;
   a.mesh.skeleton.pose();
   a.actor.updateMatrixWorld(true);
   const start=(i?2599:2094)+3*26;
   const geo=a.mesh.geometry.clone(),idx=geo.index.array,strip=[];
   for(let k=0;k<idx.length;k+=3){
    const tri=idx.subarray(k,k+3);
    if(tri.every(v=>v>=start&&v<start+104))strip.push(...tri);
   }
   geo.setIndex(strip);a.mesh.geometry=geo;
   const mid=new T.Vector3();
   for(let k=start;k<start+104;k++){
    const v=new T.Vector3().fromBufferAttribute(geo.attributes.position,k);
    mid.add(a.mesh.localToWorld(a.mesh.applyBoneTransform(k,v)));
   }
   mid.divideScalar(104);
   camera.position.copy(mid);camera.position.z+=1;
   camera.up.set(0,1,0);camera.lookAt(mid);
   camera.near=.5;camera.far=1.5;camera.zoom=12;camera.updateProjectionMatrix();
   poseShoulders({skin:a.mesh});
   const relaxed=render('fast');
   a.mesh.skeleton.bones[i?9:6].rotateX(2.1);
   poseShoulders({skin:a.mesh});
   const bent=render('fast');
   let edge=0,fold=0;
   for(let j=0;j<bent.length;j+=4){
    if(!!bent[j]!==!!relaxed[j])edge++;
    else if(Math.abs(bent[j]-relaxed[j])>2)fold++;
   }
   sleevePixels.push({edge,fold});
   a.mesh.geometry=original;geo.dispose();
  }
  const error=gl.getError();target.dispose();renderer.dispose();
  return {sleevePixels,palmPixels,diff,lit,changed,uploads,fastUploads,error,fieldDiff,counts,frames};
 },base);
 console.log('KIT_PALETTE',result);
 assert.deepEqual(errors,[]);
 assert.ok(result.sleevePixels.every(({edge,fold})=>edge>20&&fold>150),JSON.stringify(result.sleevePixels));
 assert.ok(result.palmPixels.every(n=>n>250),JSON.stringify(result.palmPixels));
 assert.ok(result.lit>3000&&result.changed>1000&&result.uploads>=8);
 assert.equal(result.fieldDiff,0);assert.equal(result.frames,18);
 assert.deepEqual(result.counts,{low:666,medium:1808});
 assert.equal(result.error,0);assert.equal(result.fastUploads,0);assert.equal(result.diff,0);
}finally{await browser.close()}
