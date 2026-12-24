// Optional smoke/A-B test: npm install playwright && npx playwright install chromium
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({...(process.env.FORZA_CHROMIUM?{executablePath:process.env.FORZA_CHROMIUM}:{}),headless:true,args:process.env.FORZA_SOFTWARE==='1'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const url=process.env.FORZA_TEST_URL||'http://127.0.0.1:8000/game/3d-test/';
async function measure(page,ms=5000){
 const read=()=>page.evaluate(()=>({...window.__FORZA_3D_TEST__,at:performance.now()}));
 const a=await read();await page.waitForTimeout(ms);const b=await read();
 return {fps:Number(((b.renderedFrames-a.renderedFrames)*1000/(b.at-a.at)).toFixed(1)),p95:b.p95,draws:b.draws,triangles:b.triangles,playerTriangles:b.playerTriangles,lod:b.lod,profile:b.profile,ticks:b.simTicks-a.simTicks,poseUpdates:b.poseUpdates};
}
for(const [name,viewport] of [['desktop',{width:1366,height:768}],['mobile',{width:390,height:844}]]){
 const page=await browser.newPage({viewport});let loads=0,errors=[];
 page.on('request',r=>{if(r.url().endsWith('player-03.glb'))loads++});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.text().includes('PropertyBinding'))console.log('console:',m.text())});
 await page.goto(url,{waitUntil:'networkidle'});
 await page.waitForSelector('body[data-ready=true]',{timeout:60000});
 await page.locator('#drill').selectOption('movement');
 await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='movement'&&window.__FORZA_3D_TEST__.simTicks>2);
 let st=await page.evaluate(()=>({...window.__FORZA_3D_TEST__}));assert.equal(st.loadedCount,22);assert.equal(loads,1);assert.equal(st.gaitClips.length,4);
 if(name==='desktop'){
  await page.locator('#quality').selectOption('original');await page.waitForTimeout(1200);
  const original=await measure(page,5000);await page.locator('#quality').selectOption('medium');await page.waitForTimeout(1200);
  const optimized=await measure(page,5000);
  assert.equal(original.lod.high,22);assert.equal(optimized.lod.low,22);assert.ok(optimized.playerTriangles<original.playerTriangles*.12);assert.ok(optimized.triangles<original.triangles*.20);assert.ok(optimized.ticks>0);
  await page.locator('#quality').selectOption('low');await page.waitForTimeout(1500);const low=await measure(page,5000);console.log(JSON.stringify({name,original,optimized,low,assetReadyMs:st.assetReadyMs}));if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'forza-desktop-wide.png'});
  await page.locator('#camera').selectOption('player');await page.locator('#quality').selectOption('high');await page.waitForTimeout(3500);
  if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'forza-player.png'});const close=await page.evaluate(()=>({...window.__FORZA_3D_TEST__}));assert.ok(close.lod.high>=1);assert.ok(close.lod.culled>=1);
  console.log('tracking',JSON.stringify({lod:close.lod,triangles:close.triangles,playerTriangles:close.playerTriangles}));
  await page.locator('#camera').selectOption('wide');
 }else{
  await page.locator('#quality').selectOption('low');await page.waitForTimeout(1500);const mobile=await measure(page,5000);console.log(JSON.stringify({name,mobile}));assert.equal(mobile.lod.low,22);if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'forza-mobile.png'});
 }
 await page.locator('#play').click();await page.waitForTimeout(2200);
 let a=await page.evaluate(()=>({ticks:window.__FORZA_3D_TEST__.simTicks,frames:window.__FORZA_3D_TEST__.renderedFrames}));await page.waitForTimeout(700);
 let b=await page.evaluate(()=>({ticks:window.__FORZA_3D_TEST__.simTicks,frames:window.__FORZA_3D_TEST__.renderedFrames}));assert.equal(a.ticks,b.ticks);assert.equal(a.frames,b.frames);
 await page.locator('#play').click();await page.waitForTimeout(700);assert.ok(await page.evaluate(()=>window.__FORZA_3D_TEST__.simTicks)>b.ticks);
 await page.locator('#reset').click();await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>window.__FORZA_3D_TEST__.simTicks)<b.ticks);
 await page.locator('#rate').selectOption('2');await page.waitForTimeout(300);let t=await page.evaluate(()=>window.__FORZA_3D_TEST__.simTicks);await page.waitForTimeout(1000);assert.ok(await page.evaluate(()=>window.__FORZA_3D_TEST__.simTicks)>t+20);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
 assert.equal(overflow,false);assert.equal(errors.length,0,errors.join('; '));
 console.log('PASS '+name+' pause (0 new draw frames), resume, reset, 2×, no overflow, no page errors');
 await page.close();
}
await browser.close();
})().catch(err=>{console.error(err);process.exit(1)});
