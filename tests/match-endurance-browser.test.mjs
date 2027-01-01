// Fresh local career on the deployed site. One match tab for the whole run.
// ENDURANCE_COMPANION=1 also reloads the game menu in a second tab during the last fixture.
// ENDURANCE_DEVICE=pc|mobile ENDURANCE_MATCHES=5 ENDURANCE_URL=https://forzaeleven.com/game/
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');

const device=process.env.ENDURANCE_DEVICE||'pc',mobile=device==='mobile';
const count=Number(process.env.ENDURANCE_MATCHES||5),timeout=Number(process.env.ENDURANCE_TIMEOUT_MS||600000);
const url=new URL(process.env.ENDURANCE_URL||'https://forzaeleven.com/game/');
assert.ok(mobile||device==='pc');
assert.ok(Number.isInteger(count)&&count>0&&timeout>0);
const prefix='endurance-'+device,viewport=mobile?{width:390,height:844}:{width:1440,height:960};
const errors=[],crashes=[],serverErrors=[],matches=[],loaded=new Set();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader',
 '--enable-unsafe-swiftshader','--enable-precise-memory-info']});
const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'no-preference'});
const title=process.env.ENDURANCE_COMPANION==='1'?await context.newPage():null;
const page=await context.newPage();
await page.bringToFront();
page.setDefaultTimeout(90000);
page.on('pageerror',e=>errors.push(String(e)));
page.on('crash',()=>crashes.push('page crashed'));
page.on('response',response=>{
 const u=new URL(response.url());
 if(u.origin!==url.origin)return;
 if(response.status()>=500)serverErrors.push([response.status(),u.pathname]);
 if(response.ok())loaded.add(u.pathname.split('/').pop()+u.search);
});
const click=selector=>page.locator(selector).filter({visible:true}).first().click();
const action=name=>click('[data-action="'+name+'"]');
const log=(type,data)=>console.log('ENDURANCE_'+type+' '+JSON.stringify(data));
const versions=(filename,names)=>{
 const source=readFileSync(new URL('../game/'+filename,import.meta.url),'utf8');
 return names.map(name=>{
  const start=source.indexOf(name+'?v=');
  assert.ok(start>=0,'missing version for '+name);
  return source.slice(start).split(/["'\s]/,1)[0];
 });
};
const entry=versions('index.html',['match-display.js','game.js','ai.js','spatial-engine.js','match-view.js','engine.js','touchline.js']);
if(title)entry.push(...versions('index.html',['welcome-motion.js','welcome-motion.css']));
const required=entry.concat(versions('match-display.js',['match-3d.mjs']));
const report={url:url.href,device,viewport,count,graphics:'Chromium software WebGL (SwiftShader)',required,matches,errors,crashes,serverErrors};
const save=()=>writeFileSync(prefix+'.json',JSON.stringify(report,null,2));
// Pages can coalesce pushes. A successor can prepend a cache tag, but it
// must still include every version under test, including the renderer.
function compatible(name,actual){
 const [file,revision]=name.split('?v=');
 return actual===name||actual.startsWith(file+'?v=')&&actual.endsWith('-'+revision);
}
async function openBuild(){
 const checkout=process.env.ENDURANCE_CHECKOUT==='1';
 for(let attempt=0;attempt<(checkout?17:110);attempt++){
  if(checkout&&attempt===16){
   url.href='http://127.0.0.1:8765/game/';
   report.url=url.href;
  }
  const target=new URL(url);
  target.searchParams.set('endurance-qa',String(Date.now()));
  const res=await page.request.get(target.href,{timeout:20000, maxRetries:2});
  const html=res.ok()?await res.text():'';
  await res.dispose();
  const urls=Array.from(html.matchAll(/(?:src|href)="\.\/([^"]+\?v=[^"]+)"/g),m=>m[1]);
  if((!title||html.includes("data-other-pitch"))&&entry.every(name=>urls.some(u=>compatible(name,u)))){
   log('ORIGIN',{url:url.href,commit:process.env.GITHUB_SHA});
   await page.goto(target.href,{waitUntil:'domcontentloaded'});
   return;
  }
  await page.waitForTimeout(8000);
 }
 throw Error('Waiting for the deployed game revision timed out');
}
async function startCareer(){
 // A reward, upcoming cup tie or post-match notice may arrive asynchronously.
 for(const selector of ['dialog.manager-prize[open] [data-later]','dialog.fe-notice[open] button',
  'dialog.league-launch[open] [data-dismiss]','dialog.coach-tour-dialog[open] .coach-tour-inspect',
  '#crown-show[open] [data-end-show]','dialog.ops-dialog[open]:not(:has([value="cancel"])) .ops-ok']){
  const button=page.locator(selector).first();
  await page.addLocatorHandler(button,async()=>{await button.click();},{noWaitAfter:true});
 }
 const local=page.locator('[data-account-action="local"]');
 await local.or(page.locator('[data-action="new"]')).first().waitFor();
 if(await local.isVisible())await local.click();
 await action('new');
 await page.locator('#manager').fill('연속 경기 QA');
 await action('next');
 await click('[data-coach="COACH001"]');
 await action('next');
 const england=page.getByRole('button',{name:/잉글랜드 4개 리그/});
 if(await england.isVisible()){
  await england.click();await action('next');await click('[data-league="ENG3"]');await action('next');
 }
 await click('[data-club="ENG3-A"]');
 await action('next');await action('start');
 await page.locator('.focus-home').waitFor();
 assert.equal(await page.evaluate(()=>accountMode),'local');
 return page.evaluate(()=>state.career.id);
}
// Sample each actual renderer FPS window once, even when successive values
// are identical. Track browser animation gaps separately from GPU waits and
// from game-clock holds, including stoppage time and the final whistle.
function watchMatch(){
 const host=document.querySelector('#broadcast-pitch3d'),data=host.dataset;
 const state={samples:[],losses:0,fallbacks:0,frames:0,maxGapMs:0,lateGapMs:0,gaps250:0,gaps1000:0,
  maxClock:0,identityPlayers:0,identityFaces:0,heapPeakMB:0,hiddenFrames:0};
 const heap=()=>Math.round((performance.memory?.usedJSHeapSize||0)/1048576);
 // Time trusted taps from the actual click to the committed order. A
 // celebration may continue after that point, including its VAR review.
 const orders=state.goalOrders=[];
 const tactics=s=>s.changes.filter(x=>!x.ai&&x.type==='tactics');
 let pendingOrder;
 function recordTap(event){
  const s=liveSession,b=event.target.closest?.('[data-live-plan]');
  if(!event.isTrusted||!b||!s?.goalScene||s.orderPending)return;
  const row={minute:s.minute,plan:b.dataset.livePlan,sceneMs:Math.round(s.goalScene.elapsedMs)};
  orders.push(row);
  pendingOrder={row,start:performance.now(),prior:tactics(s).length};
 }
 document.addEventListener('click',recordTap,true);
 const lost=e=>{if(host.contains(e.target)&&host.isConnected)state.losses++;};
 document.addEventListener('webglcontextlost',lost,true);
 const observer=new MutationObserver(records=>{
  if(!host.isConnected)return;
  if(data.active!=='true'){state.fallbacks++;return;}
  if(!records.some(r=>r.attributeName==='data-fps')||!(+data.fps>0))return;
  const c=host.querySelector('canvas');
  state.heapPeakMB=Math.max(state.heapPeakMB,heap());
  state.samples.push({minute:liveSession?.minute,clock:+data.clock,fps:+data.fps,p95Ms:+data.p95,gpuMs:+data.gpuWaitMaxMs||0,
   triangles:+data.triangles,draws:+data.draws,costs:data.frameCosts,buffer:c?c.width+'x'+c.height:null});
 });
 observer.observe(host,{attributeFilter:['data-active','data-fps']});
 let raf,last;
 function tick(now){
  if(!host.isConnected)return;
  const clock=+data.clock||0;
  if(pendingOrder&&liveSession&&!liveSession.orderPending){
   const changes=tactics(liveSession);
   if(changes.length>pendingOrder.prior){
    pendingOrder.row.doneMs=Math.round(performance.now()-pendingOrder.start);
    pendingOrder.row.effective=changes.at(-1).minute;
    pendingOrder=null;
   }
  }
  if(document.hidden)state.hiddenFrames++;
  if(last!==undefined){
   const gap=Math.round(now-last);
   if(gap>=250)state.gaps250++;
   if(gap>=1000)state.gaps1000++;
   if(gap>state.maxGapMs){state.maxGapMs=gap;state.gapClock=clock;}
   if(liveSession?.minute>=85)state.lateGapMs=Math.max(state.lateGapMs,gap);
  }
  state.maxClock=Math.max(state.maxClock,clock);
  state.identityPlayers=Math.max(state.identityPlayers,+data.identityPlayers||0);
  state.identityFaces=Math.max(state.identityFaces,+data.celebrationIdentityFaces||0,+data.identityFaces||0);
  state.frames++;last=now;raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick);
 window.enduranceStop=()=>{
  document.removeEventListener('click',recordTap,true);
  cancelAnimationFrame(raf);observer.disconnect();document.removeEventListener('webglcontextlost',lost,true);
  delete window.enduranceStop;
  return {...state,heapEndMB:heap()};
 };
}
function stats(samples){
 const sorted=samples.slice().sort((a,b)=>a.fps-b.fps);
 if(!sorted.length)return {samples:0};
 return {samples:sorted.length,medianFps:sorted[Math.floor(sorted.length/2)].fps,minFps:sorted[0].fps,
  minClock:sorted[0].clock,below10:sorted.filter(w=>w.fps<10).length,
  slowestCosts:sorted[0].costs,maxP95Ms:Math.max(...sorted.map(w=>w.p95Ms)),maxGPUWaitMs:Math.max(...sorted.map(w=>w.gpuMs))};
}
// Never enter the save in the companion tab. Let the real login and roster
// loading compete for resources, including at 85' and in stoppage time.
const targets=[1,15,30,44,48,60,75,85,89],reloads=report.reloads=[];
let pending;
if(title){
 title.setDefaultTimeout(30000);
 title.on('pageerror',e=>errors.push('menu: '+e));
 title.on('crash',()=>crashes.push('menu crashed'));
 title.on('response',r=>{
  const u=new URL(r.url());
  if(u.origin===url.origin&&r.status()>=500)serverErrors.push([r.status(),u.pathname]);
 });
}
async function reloadMenu(target,minute){
 const start=Date.now();
 if(title.url()==='about:blank')await title.goto(page.url(),{waitUntil:'domcontentloaded'});
 else await title.reload({waitUntil:'domcontentloaded'});
 await title.locator('[data-account-action="local"]').click();
 await title.locator('.career-launch-scene .career-slot-open[data-save]').first().waitFor();
 const status=await title.evaluate(async id=>{
  const stage=document.querySelector('.career-launch-scene .welcome-image');
  const busy=(await navigator.locks.query()).held.some(l=>l.name==='forza.pitch.0');
  return {busy,quietIntro:document.querySelector('#forza-intro')?.hasAttribute('data-other-pitch'),
   paused:stage?.dataset.welcomePaused==='true',deferred:!!menuClubs&&!leagues.length,
   menu:accountMode==='local'&&!state.career&&
   [...document.querySelectorAll('.career-slot-open[data-save]')].some(el=>el.dataset.save===id)};
 },report.career);
 const row={target,minute,ms:Date.now()-start,...status};
 reloads.push(row);log('MENU',row);
 assert.ok(row.menu&&(!row.busy||row.quietIntro&&row.paused&&row.deferred),'companion should leave the active pitch alone');
}
async function runMatch(match){
 await action('simulate');
 await click('[data-match-view="3d"]');
 await action('prematch-next');await action('prematch-next');await action('prematch-kickoff');
 await page.waitForFunction(()=>{
  const h=document.querySelector('#broadcast-pitch3d');
  return h?.dataset.active==='true'&&+h.dataset.triangles>0&&!!h.querySelector('canvas');
 },null,{timeout:120000});
 report.deployed=required.map(name=>[...loaded].find(u=>compatible(name,u)));
 assert.deepEqual(required.filter((_,i)=>!report.deployed[i]),[],'expected production revision');
 if(match===1)log('BUILD',report.deployed.map(name=>name.slice(0,75)));
 const start=Date.now();
 await page.evaluate(watchMatch);
 await click('[data-speed="4"]');
 log('KICKOFF',{device,match});
 const done=page.locator('#postmatch-heading'),saveButton=page.locator('[data-action="live-save"]:enabled');
 let lastTap;
 while(Date.now()-start<timeout){
  if(await done.count())break;
  if(mobile){
   const tap=await page.evaluate(last=>{
    const s=liveSession;
    if(!s?.goalScene||s.goalScene.review||s.orderPending||s.paused||s.minute>=89||s.minute===last)return;
    const b=document.querySelector('#touchline [data-live-plan][aria-pressed="false"]:enabled');
    if(!b)return;
    const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    if(!b.contains(document.elementFromPoint(x,y)))return;
    return {x,y,minute:s.minute};
   },lastTap);
   if(tap){lastTap=tap.minute;await page.touchscreen.tap(tap.x,tap.y);}
  }
  if(title&&match===count&&!pending&&targets.length){
   const minute=await page.evaluate(()=>liveSession?.minute||0);
   if(minute>=targets[0]){
    pending=reloadMenu(targets.shift(),minute)
     .catch(e=>errors.push(String(e))).finally(()=>{pending=null;});
   }
  }
  if(await saveButton.isVisible())await saveButton.click({timeout:2000}).catch(()=>{});
  await page.waitForTimeout(400);
 }
 await done.waitFor({timeout:10000});
 const {samples,...metrics}=await page.evaluate(()=>{
  const f=postMatch.fixture;
  const released=!liveSession&&!pitchController&&!document.querySelector('#broadcast-pitch3d canvas');
  return {...window.enduranceStop(),score:[f.homeGoals,f.awayGoals],teams:[f.home,f.away],round:f.round,released};
 });
 const late=stats(samples.filter(s=>s.minute>=85));
 const lastWhistle=stats(samples.filter(s=>s.minute>=90));
 const summary={device,match,completed:true,elapsedSec:Math.round((Date.now()-start)/1000),
  ...stats(samples),late,lastWhistle,...metrics,buffers:[...new Set(samples.map(s=>s.buffer))],
  maxTriangles:Math.max(0,...samples.map(s=>s.triangles))};
 matches.push({...summary,windows:samples});save();log('MATCH',summary);
 assert.ok(metrics.score.every(Number.isFinite),'confirmed game result');
 assert.ok(metrics.released,'match state and pitch released before returning to the career');
 for(const order of metrics.goalOrders)assert.ok(Number.isFinite(order.doneMs),'tactical change committed during or after goal');
 assert.ok(metrics.maxClock>=89&&late.samples>0&&samples.some(s=>s.clock<45),'both halves in 3D');
 assert.ok(summary.maxTriangles>0&&metrics.identityPlayers>0,'geometry and card identity');
 assert.ok(summary.buffers.every(b=>b&&/^\d+x\d+$/.test(b)),'3D drawing buffer');
 await action('postmatch-next');
 await page.waitForFunction(()=>state.page==='dashboard');
 assert.equal(await page.evaluate(()=>state.career.id),report.career,'same career');
 // Natural return to the menu. Never force GC or reload the match tab.
 await page.waitForTimeout(1500);
 const idle=await page.evaluate(()=>({heapMB:Math.round(performance.memory.usedJSHeapSize/1048576),
  nodes:document.getElementsByTagName('*').length,canvases:document.querySelectorAll('#broadcast-pitch3d canvas').length}));
 idle.workers=page.workers().length;
 matches.at(-1).idle=idle;save();log('IDLE',{device,match,...idle});
}
try{
 await openBuild();report.career=await startCareer();
 for(let match=1;match<=count;match++)await runMatch(match);
 if(title){
  await pending;
  assert.ok(reloads.some(r=>r.target===85)&&reloads.filter(r=>r.busy&&r.paused).length>=5,
   'companion loads must overlap active rendering and include at least the 85th minute');
  await title.locator('.welcome-image[data-welcome-paused="false"]').waitFor({timeout:15000});
 }
 assert.equal(matches.length,count);
 assert.deepEqual({errors,crashes,serverErrors},{errors:[],crashes:[],serverErrors:[]});
 for(const m of matches){
  assert.equal(m.losses,0,'WebGL context lost');
  assert.equal(m.fallbacks,0,'unexpected 3D fallback');
  assert.equal(m.hiddenFrames,0,'background tab');
  assert.ok(m.maxGapMs<7000,'browser stalled for seven seconds or more');
 }
 report.passed=true;
}catch(error){
 report.passed=false;report.failure=String(error);
 report.partial=await page.evaluate(()=>window.enduranceStop?.()).catch(()=>null);
 throw error;
}finally{
 save();log('RESULT',{device,passed:report.passed,completed:matches.length,count,errors,crashes,serverErrors,
  losses:matches.reduce((n,m)=>n+m.losses,0),fallbacks:matches.reduce((n,m)=>n+m.fallbacks,0),failure:report.failure});
 await page.screenshot({path:prefix+'-last.png',timeout:10000}).catch(()=>{});
 await browser.close();
}
