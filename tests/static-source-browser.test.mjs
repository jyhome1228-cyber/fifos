import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');

// Serve the repository root locally, following the other browser checks.
test('releasing immutable CPU sources preserves every WebGL pixel across repeated UV changes',async t=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:100,height:100}});
 const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/';
 await page.goto(new URL('3d-test/assets/player-03-lod.json',base).href);
 const results=await page.evaluate(async base=>{
  const {THREE:T}=await import(base+'3d-test/vendor/three-runtime.mjs');
  const {releaseStaticSource}=await import(base+'match-3d.mjs');
  const {loadFace}=await import(base+'face-library.mjs');
  const renderer=new T.WebGLRenderer({antialias:false});
  renderer.setSize(64,64,false);
  const gl=renderer.getContext();
  const target=new T.WebGLRenderTarget(64,64);
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  camera.position.z=1;
  const mat=new T.MeshBasicMaterial({toneMapped:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  scene.add(mesh);
  renderer.setRenderTarget(target);
  async function mapOf(kind){
   if(kind==='face'){
    const {image}=await loadFace("B01");
    const tex=new T.Texture(image);tex.flipY=false;tex.needsUpdate=true;return tex;
   }
   const c=document.createElement('canvas'); c.width=512;c.height=256;
   const ctx=c.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,512,128);
   ctx.fillStyle='#00ff00';ctx.fillRect(0,128,512,128);
   if(kind==='bitmap'){
    const target=document.createElement('canvas');target.width=512;target.height=256;
    target.getContext('bitmaprenderer').transferFromImageBitmap(await createImageBitmap(c));
    return new T.CanvasTexture(target);
   }
   return new T.CanvasTexture(c);
  }
  const results=[];
  for(const k of ['canvas','bitmap','face']) {
   const metrics={releasedSourcePixels:0};
   const test=await mapOf(k),ref=await mapOf(k);
   releaseStaticSource(test,metrics);
   function draw(map,y){
    mat.map=map;mat.needsUpdate=true;
    map.repeat.y=.5;map.offset.y=y;
    renderer.render(scene,camera);const pixels=new Uint8Array(4*64*64);
    renderer.readRenderTargetPixels(target,0,0,64,64,pixels);
    if(gl.getError())throw Error("gl error");
    return pixels;
   }
   if(k!=='face')renderer.initTexture(test);
   for(let y of [0,.5,0]){
    const a=draw(ref,y),b=draw(test,y);
    if(!a.every((v,i)=>v===b[i]))throw Error("pixel drift "+k);
    if(a.every(v=>v===0))throw Error("clear frame "+k);
    if(test.image!==null)throw Error('retained '+k);
    results.push(metrics.releasedSourcePixels);
   }
   test.dispose();ref.dispose();
  }
  mesh.geometry.dispose();mat.dispose();target.dispose();
  renderer.dispose();
  return results;
 },base);
 assert.deepEqual(results,[...Array(6).fill(512*256),...Array(3).fill(512*512)]);
});
