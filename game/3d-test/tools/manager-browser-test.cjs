// Browser integration: click real controls during a running match and while paused.
// Requires Playwright and a local HTTP server serving the repository root.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({...(process.env.FORZA_CHROMIUM?{executablePath:process.env.FORZA_CHROMIUM}:{}),headless:true,args:process.env.FORZA_SOFTWARE==='1'?['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
 const url=process.env.FORZA_TEST_URL||'http://127.0.0.1:8000/game/3d-test/';
 const sum=a=>a.reduce((x,y)=>x+y,0);
 for(const [name,viewport] of [['desktop',{width:1366,height:768}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport});let loads=0,errors=[];
  page.on('request',r=>{if(r.url().endsWith('player-03.glb'))loads++});page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('PropertyBinding'))errors.push(m.text())});
  await page.goto(url,{waitUntil:'networkidle'});await page.waitForSelector('body[data-ready=true]',{timeout:45000});
  await page.locator('#quality').selectOption('low');await page.locator('#rate').selectOption('2');
  const read=()=>page.evaluate(()=>({...window.__FORZA_3D_TEST__,at:performance.now()}));
  const button=(team,preset)=>page.locator('button[data-manager-team="'+team+'"][data-preset="'+preset+'"]');
  const select=async(team,preset)=>{
   await button(team,preset).click();
   await page.waitForFunction(({team,preset})=>window.__FORZA_3D_TEST__.manager?.presets[team]===preset&&document.querySelector('button[data-manager-team="'+team+'"][data-preset="'+preset+'"]').getAttribute('aria-pressed')==='true'&&document.getElementById('manager-ack-'+team).textContent!=='지시 전달 중',{team,preset},{timeout:12000});
  };
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.simTicks>=100,{},{timeout:18000});
  const start=await read();assert.equal(start.loadedCount,22);assert.equal(loads,1);assert.deepEqual(start.manager.presets,['balanced','balanced']);
  assert.equal(start.abilities.energy.length,22);assert.equal(await page.locator('#ability-player option').count(),22);
  await page.locator('#ability-player').selectOption('8');assert.match(await page.locator('#ability-ratings').textContent(),/주력 92/);
  await page.locator('#ability-player').selectOption('2');assert.match(await page.locator('#ability-ratings').textContent(),/주력 63/);
  // In-play order: clock, possession, stats and models continue; no reset.
  await select(0,'defensive');const accepted=await read();
  assert.ok(accepted.simTicks>=start.simTicks);assert.ok(accepted.simTime>=start.simTime);assert.equal(accepted.resetSerial,start.resetSerial);
  assert.ok(sum(accepted.stats.attempts)>=sum(start.stats.attempts));assert.equal(accepted.manager.revision,1);assert.deepEqual(accepted.manager.presets,['defensive','balanced']);assert.equal(accepted.managerAck.accepted,true);
  await page.waitForFunction(t=>window.__FORZA_3D_TEST__.simTicks>=t+130,accepted.simTicks,{timeout:25000});
  const defended=await read();assert.notDeepEqual(defended.positions,accepted.positions);assert.ok(defended.abilities.distance.some((x,i)=>x>accepted.abilities.distance[i]));assert.notDeepEqual(defended.abilities.energy,accepted.abilities.energy);assert.ok(defended.manager.shape[0].line!==accepted.manager.shape[0].line);
  const fps=+((defended.renderedFrames-accepted.renderedFrames)*1000/(defended.at-accepted.at)).toFixed(1);
  // Pause: two team orders are acknowledged but physical world and score must stay exactly unchanged.
  await page.locator('#play').click();await page.waitForTimeout(1800);const paused=await read();
  await select(0,'attacking');await select(1,'defensive');const ordered=await read();
  assert.equal(ordered.simTicks,paused.simTicks);assert.equal(ordered.simTime,paused.simTime);assert.equal(ordered.resetSerial,paused.resetSerial);
  assert.deepEqual(ordered.positions,paused.positions);assert.deepEqual(ordered.ballPosition,paused.ballPosition);assert.deepEqual(ordered.stats,paused.stats);assert.deepEqual(ordered.abilities,paused.abilities);
  assert.deepEqual(ordered.manager.presets,['attacking','defensive']);assert.equal(ordered.manager.revision,3);
  // Further instructions while paused remain independent, including a rapid pair of clicks.
  await button(1,'attacking').click();await button(1,'balanced').click();
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.manager?.presets[1]==='balanced'&&document.querySelector('button[data-manager-team="1"][data-preset="balanced"]').getAttribute('aria-pressed')==='true',{},{timeout:12000});
  const rapid=await read();assert.equal(rapid.manager.revision,5);assert.equal(rapid.simTicks,paused.simTicks);assert.deepEqual(rapid.positions,paused.positions);assert.deepEqual(rapid.abilities,paused.abilities);
  // Resume the same match under the new mentality.
  await page.locator('#play').click();await page.waitForFunction(t=>window.__FORZA_3D_TEST__.simTicks>=t+120,paused.simTicks,{timeout:25000});
  const attacked=await read();assert.notDeepEqual(attacked.positions,paused.positions);assert.deepEqual(attacked.manager.presets,['attacking','balanced']);
  assert.ok(attacked.simTime>paused.simTime);
  assert.ok(attacked.abilities.distance.some((x,i)=>x>paused.abilities.distance[i]));
  assert.match(await page.locator('#player-condition').textContent(),/\d+\.\d%/);
  assert.match(await page.locator('#player-distance').textContent(),/\d+ m/);
  assert.match(await page.locator('#player-passes').textContent(),/\d+ \/ \d+/);assert.ok(sum(attacked.stats.attempts)>=sum(paused.stats.attempts));assert.equal(loads,1);
  assert.equal(await page.locator('#manager-description-0').textContent(),'높음 수비 라인 · 강함 압박');
  assert.match(await page.locator('#manager-shape-0').textContent(),/수비 라인 [0-9.]+m · 폭 [0-9.]+m/);
  assert.ok(attacked.triangles<40000);assert.ok(attacked.draws>0);assert.ok(attacked.lod.low>=20);
  console.log(JSON.stringify({name,initial:start.manager.shape[0],defended:defended.manager.shape[0],attacked:attacked.manager.shape[0],revision:attacked.manager.revision,ticks:[start.simTicks,accepted.simTicks,paused.simTicks,ordered.simTicks,attacked.simTicks],scoreBefore:paused.stats.goals,scoreAfter:ordered.stats.goals,triangles:attacked.triangles,draws:attacked.draws,fps,loads,condition:attacked.abilities.average,individual:attacked.abilities.individual[2]}));
  if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'/tmp/forza-v7-'+name+'.png'});
  // Legacy movement mode hides manager controls, and explicit restart initializes both teams balanced.
  await page.locator('#drill').selectOption('movement');await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='movement'&&window.__FORZA_3D_TEST__.simTicks>3,{},{timeout:12000});
  assert.equal(await page.locator('#manager-controls').isVisible(),false);assert.equal(await page.locator('#ability-hud').isVisible(),false);
  await page.locator('#drill').selectOption('ball');await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='ball'&&window.__FORZA_3D_TEST__.simTicks>3,{},{timeout:12000});
  assert.equal(await page.locator('#manager-controls').isVisible(),true);
  assert.deepEqual((await read()).manager.presets,['balanced','balanced']);assert.equal(await page.locator('#ability-hud').isVisible(),true);
  await select(1,'defensive');await page.locator('#reset').click();
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.manager?.revision===0&&window.__FORZA_3D_TEST__.manager?.presets.every(x=>x==='balanced'),{},{timeout:12000});
  assert.ok((await read()).abilities.distance.every(d=>d<10),'New match resets cumulative distance');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(loads,1);assert.equal(errors.length,0,errors.join(';'));
  console.log('PASS '+name+' live change, paused physics invariance, independent teams, ordered acknowledgments, resume, explicit reset, player abilities, condition and layout.');
  await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
