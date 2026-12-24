// Optional browser integration test for shot physics and goal HUD.
// Run with Playwright installed. The URL can be served with python -m http.server 8000.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({...(process.env.FORZA_CHROMIUM?{executablePath:process.env.FORZA_CHROMIUM}:{}),headless:true,args:process.env.FORZA_SOFTWARE==='1'?['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
const url=process.env.FORZA_TEST_URL||'http://127.0.0.1:8000/game/3d-test/';
for(const [name,viewport] of [['desktop',{width:1366,height:768}],['mobile',{width:390,height:844}]]){
 const page=await browser.newPage({viewport});let loads=0,errors=[];
 page.on('request',r=>{if(r.url().endsWith('player-03.glb'))loads++});page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('PropertyBinding'))errors.push(m.text())});
 await page.goto(url,{waitUntil:'networkidle'});await page.waitForSelector('body[data-ready=true]',{timeout:45000});
 await page.locator('#quality').selectOption('low');await page.locator('#rate').selectOption('2');
 const read=()=>page.evaluate(()=>window.__FORZA_3D_TEST__);
 const initial=await read();assert.equal(initial.loadedCount,22);assert.equal(loads,1);assert.deepEqual(initial.actionClips,['Kick_R','Trap','SaveLeft','SaveRight']);
 await page.waitForFunction(()=>window.__FORZA_3D_TEST__.stats?.saves.reduce((a,b)=>a+b,0)>=1,{},{timeout:60000});
 let saved=await read();assert.ok(saved.stats.shots.reduce((a,b)=>a+b,0)>=1);assert.ok(saved.actionSamples>0);
 console.log(JSON.stringify({name,phase:'save',stats:saved.stats,draws:saved.draws,triangles:saved.triangles,fps:saved.fps,actions:saved.actionSamples,loaded:saved.loadedCount}));
 if(name==='desktop'){
  await page.waitForSelector('#goal-celebration:visible',{timeout:100000});
  const goal=await read();assert.ok(goal.stats.goals.reduce((a,b)=>a+b,0)>=1);
  assert.match(await page.locator('#score').textContent(),/[1-9]/);
  if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'/tmp/forza-v4-goal.png'});
  console.log('GOAL',JSON.stringify({score:await page.locator('#score').textContent(),stats:goal.stats,event:goal.event,ball:goal.ballPosition,draws:goal.draws,triangles:goal.triangles}));
  await page.waitForSelector('#goal-celebration',{state:'hidden',timeout:10000});
  assert.match(await page.locator('#score').textContent(),/[1-9]/);
 }
 await page.locator('#play').click();await page.waitForTimeout(1800);const p=await read();await page.waitForTimeout(600);const q=await read();assert.equal(p.simTicks,q.simTicks);assert.equal(p.renderedFrames,q.renderedFrames);
 await page.locator('#play').click();await page.locator('#drill').selectOption('movement');await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='movement'&&window.__FORZA_3D_TEST__.simTicks>3,{},{timeout:12000});assert.equal(await page.locator('#ball-stats').isVisible(),false);
 await page.locator('#drill').selectOption('ball');await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='ball'&&window.__FORZA_3D_TEST__.simTicks>3,{},{timeout:12000});
 await page.locator('#reset').click();await page.waitForTimeout(300);assert.equal(await page.locator('#score').textContent(),'0 - 0');assert.equal(loads,1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(errors.length,0,errors.join(';'));
 console.log('PASS '+name+' shot/save, scoreboard, pause/resume, movement mode, reset, layout, single GLB');
 await page.close();
}
await browser.close();
})().catch(err=>{console.error(err);process.exit(1)});
