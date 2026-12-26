// Optional Playwright smoke test of the v5 tactical AI and visible tactical HUD.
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
  const read=()=>page.evaluate(()=>({...window.__FORZA_3D_TEST__,at:performance.now()}));
  await page.waitForFunction(()=>window.__FORZA_3D_TEST__.stats?.steals.reduce((a,b)=>a+b,0)>0,{},{timeout:25000});
  await page.waitForFunction(()=>document.getElementById('steals').textContent!=='0 : 0',{},{timeout:12000});
  const a=await read();assert.equal(a.loadedCount,22);assert.equal(loads,1);assert.equal(a.tactics.intentions.length,22);
  // The match snapshot flattens the home XI followed by the away XI.
  assert.equal(a.tactics.roles.length,22);
  for(const offset of [0,11]){
   const roles=a.tactics.roles.slice(offset,offset+11);
   assert.ok(roles.every(role=>typeof role==="string"&&role));
   assert.equal(roles.filter(role=>role==="GK").length,1);
  }
  assert.ok(a.tactics.transitions.reduce((x,y)=>x+y)>0);assert.ok(a.tactics.replans<a.simTicks*.5);
  assert.ok((await page.locator('#phase-0').textContent()).length>0);assert.ok((await page.locator('#intent-1').textContent()).length>0);
  await page.waitForTimeout(3500);const b=await read();assert.ok(b.simTicks>a.simTicks);assert.notDeepEqual(b.positions,a.positions);
  assert.ok(b.draws>0&&b.triangles<40000);assert.equal(b.lod.low,22);
  const fps=+((b.renderedFrames-a.renderedFrames)*1000/(b.at-a.at)).toFixed(1);
  console.log(JSON.stringify({name,phase:b.tactics.phase,press:b.tactics.press,cover:b.tactics.cover,runs:b.tactics.runs,steals:b.stats.steals,transitions:b.tactics.transitions,ticks:b.simTicks,plans:b.tactics.replans,triangles:b.triangles,draws:b.draws,fps,loaded:b.loadedCount}));
  if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'/tmp/forza-v5-'+name+'.png'});
  if(name==='desktop'){
   await page.locator('#camera').selectOption('broadcast');await page.waitForTimeout(1500);
   if(process.env.FORZA_SCREENSHOTS==='1')await page.screenshot({path:'/tmp/forza-v5-broadcast.png'});
   await page.locator('#camera').selectOption('player');await page.locator('#quality').selectOption('high');
   await page.waitForFunction(()=>window.__FORZA_3D_TEST__.lod.high>=1&&window.__FORZA_3D_TEST__.lod.culled>=1,{},{timeout:20000});
   console.log('TRACK',JSON.stringify((await read()).lod));
  }
  await page.locator('#play').click();await page.waitForTimeout(2000);const p=await read();await page.waitForTimeout(550);const q=await read();assert.equal(p.simTicks,q.simTicks);assert.equal(p.renderedFrames,q.renderedFrames);
  await page.locator('#play').click();await page.locator('#drill').selectOption('movement');await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='movement'&&window.__FORZA_3D_TEST__.simTicks>3,{},{timeout:12000});
  assert.equal(await page.locator('#tactical-hud').isVisible(),false);
  await page.locator('#drill').selectOption('ball');await page.waitForFunction(()=>window.__FORZA_3D_TEST__.mode==='ball'&&window.__FORZA_3D_TEST__.simTicks>3,{},{timeout:12000});
  assert.equal(await page.locator('#tactical-hud').isVisible(),true);
  await page.locator('#reset').click();await page.waitForTimeout(300);assert.equal(await page.locator('#steals').textContent(),'0 : 0');assert.equal(loads,1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(errors.length,0,errors.join(';'));
  console.log('PASS '+name+' role AI, physical ball recovery, transition HUD, low-detail budget, pause/resume, mode switch, reset and no page errors.');
  await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
