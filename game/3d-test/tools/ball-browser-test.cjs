// Optional ball-play browser smoke test. npm install playwright && npx playwright install chromium
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({...(process.env.FORZA_CHROMIUM?{executablePath:process.env.FORZA_CHROMIUM}:{}),headless:true,args:process.env.FORZA_SOFTWARE==='1'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const url=process.env.FORZA_TEST_URL||'http://127.0.0.1:8000/game/3d-test/';
for(const [name,viewport] of [['desktop',{width:1366,height:768}],['mobile',{width:390,height:844}]]){
 const page=await browser.newPage({viewport});let loads=0,errors=[];
 page.on('request',r=>{if(r.url().endsWith('player-03.glb'))loads++});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.text().includes('PropertyBinding'))console.log('console:',m.text());});
 await page.goto(url,{waitUntil:'networkidle'});
 await page.waitForSelector('body[data-ready=true]',{timeout:45000});
 await page.locator('#quality').selectOption('low');await page.locator('#rate').selectOption('2');
 const read=()=>page.evaluate(()=>({...window.__FORZA_3D_TEST__,at:performance.now()}));
 let initial=await read();assert.equal(initial.loadedCount,22);assert.equal(loads,1);assert.deepEqual(initial.actionClips,['Kick_R','Trap','SaveLeft','SaveRight']);
 await page.waitForFunction(()=>window.__FORZA_3D_TEST__.stats?.completed.reduce((a,b)=>a+b,0)>=2,{},{timeout:45000});
 let a=await read();await page.waitForTimeout(3500);let b=await read();
 assert.ok(b.stats.attempts.reduce((x,y)=>x+y,0)>=3);assert.ok(b.actionSamples>0);assert.ok(b.ballPosition.every(Number.isFinite));assert.equal(b.lod.low,22);assert.notDeepEqual(a.ballPosition,b.ballPosition);assert.ok(b.simTicks>a.simTicks);
 const fps=+((b.renderedFrames-a.renderedFrames)*1000/(b.at-a.at)).toFixed(1);
 console.log(JSON.stringify({name,mode:b.mode,stats:b.stats,event:b.event,actionSamples:b.actionSamples,triangles:b.triangles,draws:b.draws,fps,loaded:b.loadedCount,loadMs:b.assetReadyMs}));
 if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'forza-ball-'+name+'.png'});
 if(name==='desktop'){
  await page.locator('#camera').selectOption('player');await page.locator('#quality').selectOption('high');
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.lod.high>=1&&window.__FORZA_3D_TEST__.lod.culled>=1,{},{timeout:20000});
  await page.waitForTimeout(1000);if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'forza-ball-close.png'});
  console.log('tracking',JSON.stringify((await read()).lod));
 }
 await page.locator('#play').click();await page.waitForTimeout(2100);const p=await read();await page.waitForTimeout(500);const q=await read();assert.equal(p.simTicks,q.simTicks);assert.equal(p.renderedFrames,q.renderedFrames);
 await page.locator('#play').click();await page.waitForTimeout(500);assert.ok((await read()).simTicks>q.simTicks);
 await page.locator('#camera').selectOption('wide');await page.locator('#drill').selectOption('movement');
 await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='movement'&&window.__FORZA_3D_TEST__.simTicks>3,{},{timeout:15000});
 assert.equal(await page.locator('#ball-stats').isVisible(),false);
 await page.locator('#drill').selectOption('ball');await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='ball'&&window.__FORZA_3D_TEST__.simTicks>3,{},{timeout:15000});
 assert.equal(await page.locator('#ball-stats').isVisible(),true);assert.equal((await read()).loadedCount,22);assert.equal(loads,1);
 await page.locator('#reset').click();await page.waitForTimeout(300);assert.ok((await read()).simTicks<60);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(errors.length,0,errors.join(';'));
 console.log('PASS '+name+' ball/legacy mode switch, pause (no new draws), reset, one GLB fetch, no page errors/overflow');
 await page.close();
}
await browser.close();
})().catch(err=>{console.error(err);process.exit(1)});
