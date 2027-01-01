import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');

test('field kits release uploaded canvases without changing GL output, substitute shirts or celebration crops', async t=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/';
 await page.goto(new URL('3d-test/assets/player-03-lod.json',base).href);
 const result=await page.evaluate(async base=>{
  const {THREE:T}=await import(base+'3d-test/vendor/three-runtime.mjs');
  const {fieldKitSources}=await import(base+'match-3d.mjs');
  const renderer=new T.WebGLRenderer({antialias:false});
  const target=new T.WebGLRenderTarget(64,64);
  renderer.setRenderTarget(target);
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,2);
  cam.position.z=1;
  const mat=new T.MeshBasicMaterial({toneMapped:false});
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  function draw(tex){
   mat.map=tex;mat.needsUpdate=true;
   renderer.render(scene,cam);
   const bytes=new Uint8Array(64*64*4);
   renderer.readRenderTargetPixels(target,0,0,64,64,bytes);
   return bytes;
  }
  function crop(src){
   const c=document.createElement('canvas'); c.width=160;c.height=192;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(src,-247,0,1312,1199);
   return ctx.getImageData(0,0,160,192).data;
  }
  function check(a,b){
   if(!a.some(v=>v>0)||a.some((v,i)=>v!==b[i]))throw Error('Pixel mismatch or empty image');
  }
  const totals=[];
  for(const width of [512,256]){
   const height=468*width/512,metrics={},pool=fieldKitSources(metrics);
   function make(){
    const c=document.createElement('canvas');c.width=width;c.height=height;
    const map=new T.CanvasTexture(c);
    if(width===256){map.generateMipmaps=false;map.minFilter=T.LinearFilter;}
    return map;
   }
   const paint=new ImageData(width,height);
   const ref=make(),kits=[];
   for(let i=0;i<27;i++){
    const index=i%25;
    if(i<25){
     const tex=make();
     pool.attach(tex,index<22);
     kits.push(tex);
    }
    const tex=kits[index];
    for(let j=0;j<paint.data.length;j++)paint.data[j]=(i*27+j*71+(j>>10))%256;
    for(const map of [ref,tex]){
     const c=map.image;
     if(!c.width)c.width=width;
     const ctx=c.getContext('2d',{willReadFrequently:true});
     ctx.putImageData(paint,0,0);
     pool.remember(c,paint);
     ctx.fillText(String(i),width*.75,height*.25);
     map.needsUpdate=true;
    }
    renderer.initTexture(tex);
    if(tex.image.width!==0||pool.source(ref.image)!==ref.image)throw Error('Wrong canvas released');
    if(index<22){
     tex.userData.crop=crop(ref.image);
     check(tex.userData.crop,crop(pool.source(tex.image)));
    }
    if(i===0||i>=24)check(draw(ref),draw(tex));
   }
   for(const tex of kits.slice(0,22))check(tex.userData.crop,crop(pool.source(tex.image)));
   const scratch=pool.source(kits[0].image);
   pool.dispose();
   if(scratch.width!==0)throw Error('Retained scratch surface');
   totals.push(metrics.releasedKitPixels);
   for(const tex of [...kits,ref])tex.dispose();
  }
  const error=renderer.getContext().getError();
  renderer.dispose();
  return {totals,error};
 },base);
 assert.deepEqual(result,{totals:[27*512*468,27*256*234],error:0});
});
