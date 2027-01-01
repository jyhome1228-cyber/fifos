import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');

// Serve the repository root locally as for static-source-browser.test.mjs.
test('all opaque WebP face maps keep the original WebGL pixels and mip orientation',async t=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:512,height:512}});
 const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/';
 await page.goto(new URL('3d-test/assets/player-03-lod.json',base).href);
 const comparisons=await page.evaluate(async base=>{
  const {THREE:T}=await import(base+'3d-test/vendor/three-runtime.mjs');
  const {releaseStaticSource}=await import(base+'match-3d.mjs');
  const {catalog,loadFace}=await import(base+'face-library.mjs');
  const renderer=new T.WebGLRenderer({antialias:false}),gl=renderer.getContext();
  const target=new T.WebGLRenderTarget(512,512),scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  camera.position.z=1;
  const mat=new T.MeshBasicMaterial({toneMapped:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  scene.add(mesh);
  const metrics={releasedSourcePixels:0};
  function draw(map,size){
   mat.map=map;mat.needsUpdate=true;
   target.viewport.set(0,0,size,size);
   renderer.setRenderTarget(target);
   renderer.render(scene,camera);
   const pixels=new Uint8Array(size*size*4);
   renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
   if(gl.getError())throw Error('WebGL upload');
   return pixels;
  }
  let count=0;
  for(const {id} of catalog){
   const {image,data}=await loadFace(id);
   if(!(image instanceof ImageBitmap))throw Error('bitmap path not exercised '+id);
   const reference=new Image();
   const url=URL.createObjectURL(new Blob([data.image],{type:'image/webp'}));
   try{reference.src=url;await reference.decode();}finally{URL.revokeObjectURL(url);}
   const [a,b]=[reference,image].map(src=>{
    const map=new T.Texture(src);
    map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
    releaseStaticSource(map,metrics);
    return map;
   });
   for(const size of [512,256]){
    const before=draw(a,size),after=draw(b,size);
    if(!before.some(v=>v>0&&v<255))throw Error('empty '+id);
    if(!before.every((v,i)=>v===after[i]))throw Error('pixel drift '+id+' at '+size);
    if(image.width||b.image)throw Error('retained '+id);
    count++;
   }
   a.dispose();b.dispose();
  }
  mesh.geometry.dispose();mat.dispose();target.dispose();renderer.dispose();
  return count;
 },base);
 assert.equal(comparisons,100);
});
