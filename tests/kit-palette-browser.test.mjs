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
  const {kitPalette,twoJointRig,bindTwoJoints}=await import(base+'match-3d.mjs');
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.6,1.6,1.45,-1.45,.1,20);
  camera.position.set(0,1,6); camera.lookAt(0,1,0);
  const renderer=new T.WebGLRenderer({antialias:false}),gl=renderer.getContext();
  const target=new T.WebGLRenderTarget(384,320);
  renderer.setRenderTarget(target);
  const model=(await new GLTFLoader().loadAsync(base+'3d-test/assets/player-03.glb')).scene;
  scene.add(new T.AmbientLight(0xffffff,2));
  const avatars=[-1,1].map(side=>{
   const actor=cloneSkeleton(model);
   scene.add(actor);actor.position.x=.7*side;
   let mesh;actor.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
   const slim=twoJointRig(mesh.geometry.attributes.skinWeight),rig=mesh.skeleton;
   const Kit=side===1?T.MeshBasicMaterial:T.MeshLambertMaterial;
   const stock=new Kit({color:side===1?0x44aaff:0xff5522});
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
  const error=gl.getError();target.dispose();renderer.dispose();
  return {diff,lit,changed,uploads,fastUploads,error};
 },base);
 console.log('KIT_PALETTE',result);
 assert.deepEqual(errors,[]);
 assert.ok(result.lit>3000&&result.changed>1000&&result.uploads>=8);
 assert.equal(result.error,0);assert.equal(result.fastUploads,0);assert.equal(result.diff,0);
}finally{await browser.close()}
