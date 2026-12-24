const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.FORZA_CHROMIUM?{executablePath:process.env.FORZA_CHROMIUM}:{}),args:['--no-sandbox',...(process.env.FORZA_SOFTWARE==='1'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];let loads=0;
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().endsWith('player-03.glb'))loads++;});
  await page.goto(process.env.FORZA_TEST_URL||'http://127.0.0.1:8000/game/3d-test/',{waitUntil:'networkidle'});
  await page.waitForSelector('body[data-ready=true]',{timeout:60000});
  await page.locator('#quality').selectOption('low');await page.locator('#rate').selectOption('2');
  await page.locator('#referee-choice').selectOption('RF-02');await page.locator('#match-length').selectOption('30');await page.locator('#reset').click();
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.rules?.referee.chief==='RF-02'&&window.__FORZA_3D_TEST__.simTicks>5,null,{timeout:30000});
  assert.equal(await page.locator('#rules-controls').isVisible(),true);
  assert.match(await page.locator('#referee-crew').textContent(),/엘레나/);
  await page.locator('#formation-0').selectOption('3-5-2');
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.lineup.formations[0]==='3-5-2');
  await page.locator('#sub-out-0').selectOption('9');await page.locator('#sub-in-0').selectOption('18');await page.locator('#sub-submit-0').click();
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.lineup.used[0]===1,null,{timeout:60000});
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.rules.phase==='second'||window.__FORZA_3D_TEST__.rules.phase==='fulltime',null,{timeout:60000});
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.rules.phase==='fulltime',null,{timeout:90000});
  await page.waitForSelector('#match-result:not([hidden])');
  const result=await page.evaluate(()=>window.__FORZA_3D_TEST__);
  assert.equal(result.loadedCount,22);assert.equal(loads,1);assert.equal(result.rules.result.ratings.length,23);
  assert.equal(await page.locator('#play').isDisabled(),true);assert.deepEqual(errors,[]);
  await page.screenshot({path:'/tmp/forza-v9-browser.png'});
  console.log(JSON.stringify({phase:result.rules.phase,referee:result.rules.referee.chief,formations:result.lineup.formations,substitutions:result.lineup.used,ratings:result.rules.result.ratings.length,score:result.rules.result.score,ticks:result.simTicks,loads,errors,fps:result.fps,p95:result.p95}));
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);assert(await page.locator('#rules-controls').isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log('Mobile 390px rules panel: no horizontal overflow');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
