// Real WebGL/worker UI test; no fixture injection or accelerated physics beyond the existing 2× control.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.FORZA_CHROMIUM?{executablePath:process.env.FORZA_CHROMIUM}:{}),args:process.env.FORZA_SOFTWARE==='1'?['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
 const url=process.env.FORZA_TEST_URL||'http://127.0.0.1:8000/game/3d-test/';
 for(const [name,viewport] of [['desktop',{width:1366,height:768}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport});let loads=0,errors=[];
  page.on('request',r=>{if(r.url().endsWith('player-03.glb'))loads++;});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.text().includes('PropertyBinding'))errors.push(m.text());});
  await page.goto(url,{waitUntil:'networkidle'});await page.waitForSelector('body[data-ready=true]',{timeout:45000});
  await page.locator('#quality').selectOption('low');await page.locator('#rate').selectOption('2');
  const read=()=>page.evaluate(()=>({...window.__FORZA_3D_TEST__,at:performance.now()}));
  const wait=async(fn,arg,timeout=20000)=>page.waitForFunction(fn,arg,{timeout,polling:100});
  const command=async (selector,action,team,kind)=>{
   const old=(await read()).lineupAck?.id??0;await action(page.locator(selector));
   await wait(({old,team,kind})=>{const a=window.__FORZA_3D_TEST__.lineupAck;return a?.id>old&&a.team===team&&a.command===kind&&a.accepted;},{old,team,kind});
  };
  await wait(()=>window.__FORZA_3D_TEST__.simTicks>=100);await page.locator('#play').click();await page.waitForTimeout(900);
  const start=await read();assert.equal(start.loadedCount,22);assert.equal(loads,1);assert.deepEqual(start.lineup.formations,['4-3-3','4-3-3']);assert.equal(start.lineup.bench[0].length,7);
  await command('#formation-0',l=>l.selectOption('3-5-2'),0,'formation');
  await command('#formation-1',l=>l.selectOption('4-2-3-1'),1,'formation');
  const formed=await read();
  assert.equal(formed.simTicks,start.simTicks);assert.deepEqual(formed.positions,start.positions);assert.deepEqual(formed.stats,start.stats);assert.deepEqual(formed.ballPosition,start.ballPosition);assert.deepEqual(formed.abilities,start.abilities);
  assert.deepEqual(formed.lineup.formations,['3-5-2','4-2-3-1']);
  assert.equal(await page.locator('.lineup-home .formation-player').count(),11);assert.equal(await page.locator('.lineup-away .formation-line').count(),5);
  // Position swap is a role reassignment, not a swap of physical positions or player records.
  await page.locator('#sub-out-0').selectOption('9');await page.locator('#swap-target-0').selectOption('8');
  await command('#swap-submit-0',l=>l.click(),0,'swap');
  const swapped=await read();assert.equal(swapped.lineup.roles[9],'CAM');assert.equal(swapped.lineup.roles[8],'LST');assert.deepEqual(swapped.positions,start.positions);
  // Queue, cancel, and requeue using actual bench selectors. GK replacements only show a GK.
  await page.locator('#sub-in-0').selectOption('18');await command('#sub-submit-0',l=>l.click(),0,'sub');
  assert.equal((await read()).lineup.queue.length,1);assert.equal((await read()).lineup.used[0],0);
  await command('.lineup-home .queue-row button',l=>l.click(),0,'cancel');
  assert.equal((await read()).lineup.queue.length,0);
  await page.locator('#sub-in-0').selectOption('18');await command('#sub-submit-0',l=>l.click(),0,'sub');
  await page.locator('#sub-out-1').selectOption('11');assert.equal(await page.locator('#sub-in-1 option').count(),1);
  await page.locator('#sub-in-1').selectOption('112');await command('#sub-submit-1',l=>l.click(),1,'sub');
  const queued=await read();assert.equal(queued.lineup.queue.length,2);assert.equal(queued.simTicks,start.simTicks);assert.deepEqual(queued.positions,start.positions);assert.deepEqual(queued.abilities,start.abilities);
  // No replacement occurs during pause. Let real ball play reach a natural stoppage.
  await page.locator('#play').click();
  await wait(()=>window.__FORZA_3D_TEST__.simTicks>=0&&window.__FORZA_3D_TEST__.lineup.used.every(n=>n===1),null,110000);
  const applied=await read();assert.equal(applied.lineup.queue.length,0);assert.equal(applied.lineup.active[9].id,18);assert.equal(applied.lineup.active[11].id,112);
  assert.equal(applied.lineup.archive.length,2);assert.equal(applied.lineup.archive[0].id,10);assert.ok(applied.abilities.energy[9]>99);assert.ok(applied.simTime>queued.simTime);
  assert.ok(applied.lineup.history.every(e=>e.boundary==='kickoff'||e.boundary==='restart'));
  assert.equal(new Set(applied.lineup.active.map(a=>a.id)).size,22);assert.equal(loads,1);
  await wait(()=>!document.getElementById('sub-overlay').hidden,null,8000);
  assert.match(await page.locator('#sub-overlay').textContent(),/10 OUT.*18 IN/);
  assert.match(await page.locator('#sub-count-0').textContent(),/1 \/ 5/);
  await page.locator('#ability-player').selectOption('9');assert.match(await page.locator('#ability-player option:checked').textContent(),/18/);
  assert.equal(await page.locator('#ability-ratings strong').first().textContent(),String(applied.lineup.active[9].profile.pace));
  assert.equal(await page.locator('.lineup-home .sub-archive').isVisible(),true);
  // Change formation while actually running and confirm clock and score are not reset.
  const before=await read();await command('#formation-0',l=>l.selectOption('4-4-2'),0,'formation');
  const ordered=await read();assert.ok(ordered.simTicks>=before.simTicks);assert.equal(ordered.lineup.used[0],1);assert.equal(ordered.lineup.active[9].id,18);
  await wait(t=>window.__FORZA_3D_TEST__.simTicks>=t+80,ordered.simTicks,22000);
  const after=await read();assert.notDeepEqual(after.positions,ordered.positions);assert.ok(after.abilities.distance.some((d,i)=>d>ordered.abilities.distance[i]));
  assert.equal(after.lineup.formations[0],'4-4-2');assert.ok(after.triangles<40000);assert.ok(after.draws>0);assert.equal(loads,1);
  await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(1000);
  const perfStart=await read();await page.waitForTimeout(4000);const perfEnd=await read();
  const fps=+((perfEnd.renderedFrames-perfStart.renderedFrames)*1000/(perfEnd.at-perfStart.at)).toFixed(1);
  console.log(JSON.stringify({name,timeBefore:start.simTime,appliedAt:applied.lineup.lastBatch.time,boundary:applied.lineup.history[0].boundary,score:after.stats.goals,formations:after.lineup.formations,subs:after.lineup.used,archive:after.lineup.archive.map(a=>({id:a.id,energy:a.energy})),triangles:after.triangles,draws:after.draws,loads,fps}));
  if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'/tmp/forza-v8-'+name+'.png',fullPage:true});
  await page.locator('#drill').selectOption('movement');await wait(()=>window.__FORZA_3D_TEST__.mode==='movement'&&window.__FORZA_3D_TEST__.simTicks>3);
  assert.equal(await page.locator('#lineup-controls').isVisible(),false);
  await page.locator('#drill').selectOption('ball');await wait(()=>window.__FORZA_3D_TEST__.mode==='ball'&&window.__FORZA_3D_TEST__.simTicks>3);
  const reset=await read();assert.deepEqual(reset.lineup.formations,['4-3-3','4-3-3']);assert.deepEqual(reset.lineup.used,[0,0]);assert.equal(reset.lineup.archive.length,0);assert.equal(reset.lineup.active[9].id,10);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(errors.length,0,errors.join(';'));assert.equal(loads,1);
  console.log('PASS '+name+' real substitutions, formation/swap, paused state, live trajectory, overlay, archive, reset and responsive layout.');
  await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
