import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';

const device=process.env.FACE_QA_DEVICE||'pc',mobile=device==='mobile';
assert.ok(mobile||device==='pc');
const url=process.env.FACE_QA_URL||'https://forzaeleven.com/game/';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'no-preference'});
const prefix='face-qa-'+device,errors=[],crashes=[],serverErrors=[],matches=[],captures=[];
// Pages publishes independently of the browser job. The previous release
// can still contain every historical face and audio marker.
const entry=['match-display.css','season-weather.js','match-display.js','match-view.js','spatial-engine.js'];
const expected=new Map(),received=new Set();
for(const [file,names] of [
 ['index.html',entry],
 ['match-display.js',['match-3d.mjs']],
 ['match-3d.mjs',['shoulder-rig.mjs','kit-finish.mjs','player-look.mjs','approved-head.mjs','celebration-pose.mjs','player-shape.mjs','hair-models.mjs','keeper-save.mjs','duel-pose.mjs','dribble-pose.mjs','receive-pose.mjs','pitch-details.mjs','spare-balls.mjs']],
 ['shoulder-rig.mjs',['hand-rig.mjs']],
 ['hand-rig.mjs',['hand-back.mjs','hand-detail.mjs']],
 ['pitch-details.mjs',['grandstand.mjs']]
]){
 const source=readFileSync(new URL('../game/'+file,import.meta.url),'utf8');
 for(const name of names){
  const literal=name+'?v=',start=source.indexOf(literal);
  assert.ok(start>=0,'missing version for '+name);
  expected.set(name,source.slice(start).split(/["'\s]/,1)[0]);
 }
}
page.on('response',response=>{
 const resource=new URL(response.url());
 if(!response.ok()||resource.origin!==new URL(url).origin)return;
 const name=resource.pathname.split('/').pop();
 if(expected.get(name)===name+resource.search)received.add(name);
});
async function openCurrentBuild(){
 const target=new URL(url);
 for(let i=0;i<30;i++){
  target.searchParams.set('match-qa',String(Date.now()));
  const res=await page.request.get(target.href,{timeout:15000});
  const html=res.ok()?await res.text():'';
  await res.dispose();
  if(entry.every(name=>html.includes(expected.get(name)+'"'))){
   await page.goto(target.href,{waitUntil:'domcontentloaded'});
   return;
  }
  await page.waitForTimeout(8000);
 }
 throw Error('Timed out waiting for deployed game scripts from this revision');
}
page.on('pageerror',e=>errors.push(String(e)));
page.on('crash',()=>crashes.push('page crash'));
page.on('response',r=>{if(r.status()>=500&&r.url().startsWith(new URL(url).origin))serverErrors.push({status:r.status(),url:r.url()});});
const click=async selector=>page.locator(selector).first().click({timeout:30000});
const text=async name=>page.getByRole('button',{name,exact:true}).click({timeout:30000});
const host=page.locator('#broadcast-pitch3d');
const active=()=>page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:60000});
async function dismissPrize(){
 const later=page.locator('dialog.manager-prize[open] [data-later]');
 await later.waitFor({state:'visible',timeout:1000}).catch(()=>{});
 if(await later.isVisible())await later.click();
}
try{
 await openCurrentBuild();
 // Public deployed game, fresh isolated local browser storage. Never use
 // or edit a real member's cloud save. The game generates all match events.
 const version=await page.locator('script[src*="match-display.js?v="]').getAttribute('src');
 assert.match(version,/identity3b-motionface7b/,'matching deployed face revision');
 for(const module of ['spatial-engine.js','stadium-audio.js']){
  const loaded=await page.locator('script[src*="'+module+'?v="]').getAttribute('src');
  assert.match(loaded,module==='spatial-engine.js'?/rhythm2/:/flowhuman2/,'matching deployed simulation and audio revision');
 }
 const local=page.locator('[data-account-action="local"]');
 await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:60000});
 if(await local.isVisible())await local.click();
 await click('[data-action="new"]');
 await page.locator('#manager').fill('얼굴 구조 QA');
 await text('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await page.locator('.onboarding-step-1 [data-action=next]').click();
 // Some revisions allow country selection; the current first career is ENG3.
 if(await page.getByRole('button',{name:/잉글랜드 4개 리그/}).isVisible()){
  await page.getByRole('button',{name:/잉글랜드 4개 리그/}).click();await text('국가 선택 완료');
  await click('[data-league="ENG3"]');await text('리그 선택 완료');
 }
 await page.locator('[data-club]').first().waitFor({timeout:45000});
 await page.locator('[data-club]').first().click();
 await text('이 구단 선택');await text('커리어 시작');
 // The current first-career dashboard provides non-blocking guidance.
 await page.locator('.focus-home').waitFor({timeout:60000});
 assert.equal(await page.locator('dialog.coach-tour-dialog[open]').count(),0,'Onboarding must not block first kickoff');
 assert.equal(await page.evaluate(()=>state.career?.leagueId),'ENG3');
 await page.locator('[data-action="simulate"]').first().waitFor({timeout:60000});
 assert.equal(await page.evaluate(()=>accountMode),'local');
 // Verify the live browser uses the same versioned artwork record for
 // both mini cards and the 3D face, without relying on a synthetic avatar.
 const portraitCheck=await page.evaluate(()=>{
  const portrait={path:'public/assets/players/eng3/A-01.webp',column:0,row:1,sheetWidth:1254,sheetHeight:1254,crop:{x:0,y:418,width:418,height:418},assetVersion:'f7b315ce77bc'};
  const hint=globalThis.FEPortraitIdentity?.get(portrait.path,0,1,portrait.assetVersion);
  const frame=globalThis.FIFOSPlayerCards?.portraitFrame(portrait,'ENG3-A-04',new URL('../',location.href));
  return {hint,guard:frame?.guard,cropY:frame?.cropY};
 });
 assert.ok(portraitCheck.hint?.headroom&&portraitCheck.hint?.confidence);
 assert.equal(portraitCheck.cropY,418);
 assert.ok(portraitCheck.guard.includes(portraitCheck.hint.headroom===2?'--seam-top:0%':'--seam-top:0.5%'));
 console.log('PORTRAIT_QA '+JSON.stringify(portraitCheck));
 await page.screenshot({path:prefix+'-career-portraits.png'});
 // Capture unplanned graphics loss (intentional disposal removes the canvas).
 await page.evaluate(()=>{
  const data=window.__faceQa={losses:[],gaps:[],maxGap:0,frames:0};
  let last=null;
  document.addEventListener('webglcontextlost',e=>{
   if(e.target.isConnected&&e.target.closest('#broadcast-pitch3d[data-active="true"]'))data.losses.push(performance.now());
  },true);
  function monitor(now){
   const h=document.querySelector('#broadcast-pitch3d[data-active="true"]');
   if(h&&!document.hidden){
    if(last!==null){const gap=now-last;data.frames++;data.maxGap=Math.max(data.maxGap,gap);if(gap>=250)data.gaps.push(Math.round(gap));}
    last=now;
   }else last=null;
   requestAnimationFrame(monitor);
  }requestAnimationFrame(monitor);
 });
 for(let match=1;match<=2;match++){
  await dismissPrize();
  await click('[data-action="simulate"]');
  await click('[data-match-view="3d"]');
  await click('[data-action="prematch-next"]');
  await click('[data-action="prematch-next"]');
  await click('[data-action="prematch-kickoff"]');
  await active();
  if(match===1){
   assert.deepEqual([...expected.keys()].filter(name=>!received.has(name)),[],'live engine and animation revisions');
   console.log('MATCH_BUILD '+JSON.stringify(Object.fromEntries(expected)));
  }
  await page.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.fps)>0,null,{timeout:60000});
  const first=await host.evaluate(e=>({...e.dataset}));
  assert.ok(Number(first.draws)>0&&Number(first.triangles)>0);
  assert.ok(Number(first.identityPlayers)>0,'actual opening XI has photo-informed players');
  console.log('LINEUP_IDENTITY '+JSON.stringify({match,device,identityPlayers:Number(first.identityPlayers)}));
  // Reuse the same live score after switching the rendering surface.
  if(match===1){
   await page.locator('[data-action="live-toggle"]').filter({hasText:'일시정지'}).click({timeout:30000});
   const score=await page.locator('#broadcast-score').innerText();
   const onPitch=page.locator('.broadcast-pitch-wrap .fe-tv');
   assert.equal(await onPitch.count(),1);
   const pausedClock=await onPitch.locator('time').textContent();
   assert.match(pausedClock,/^\d{2}:\d{2}(?: \+\d+)?$/);
   await click('[data-match-view="2d"]');assert.equal(await page.locator('#broadcast-score').innerText(),score);
   assert.equal(await onPitch.locator('time').textContent(),pausedClock);
   await click('[data-match-view="3d"]');await active();assert.equal(await page.locator('#broadcast-score').innerText(),score);
   assert.equal(await onPitch.locator('time').textContent(),pausedClock);
   await text('경기 계속');
  }
  // Observe the deployed skin at the point Three uploads the real poses.
  // This runs only in Playwright. No fixture injection or game-side telemetry.
  if(match===1)await page.evaluate(async()=>{
   const {THREE:T}=await import(new URL('3d-test/vendor/three-runtime.mjs',location.href).href);
   const original=T.Skeleton.prototype.update;
   const stats=window.__faceQa.arms={samples:0,maxFlex:0,maxWrist:0,activeHands:0,maxCurl:0,shoulders:0,maxLiftMm:0,maxReachMm:0,invalid:0};
   const bend=q=>Math.acos(Math.max(-1,Math.min(1,1-2*(q.x*q.x+q.z*q.z))))*180/Math.PI;
   T.Skeleton.prototype.update=function(){
    const result=original.call(this);
    if(this.bones[19]?.name!=='elbowR'||this.bones[20]?.name!=='elbowL')return result;
    const goal=typeof liveSession!=='undefined'&&liveSession?.goalScene;
    if(!goal||goal.elapsedMs<250)return result;
    for(let side=0;side<2;side++){
     const cap=this.bones[17+side],arm=this.bones[side?8:5];
     const lift=1000*(cap.position.y-arm.position.y);
     const reach=1000*Math.abs(cap.position.z-arm.position.z);
     if(!Number.isFinite(lift+reach+cap.quaternion.lengthSq())){stats.invalid++;continue;}
     stats.shoulders++;
     stats.maxLiftMm=Math.max(stats.maxLiftMm,lift);
     stats.maxReachMm=Math.max(stats.maxReachMm,reach);
    }
    for(const j of [21,26]){
     const q=this.bones[j]?.quaternion;
     if(!q||!Number.isFinite(q.w)){stats.invalid++;continue;}
     const angle=2*Math.acos(Math.min(1,Math.abs(q.w)))*180/Math.PI;
     if(angle>1)stats.activeHands++;
     stats.maxCurl=Math.max(stats.maxCurl,angle);
    }
    if(goal.elapsedMs<1400)return result;
    for(const i of [6,9]){
     const elbow=bend(this.bones[i].quaternion),wrist=bend(this.bones[i+1].quaternion);
     if(!Number.isFinite(elbow+wrist)){stats.invalid++;continue;}
     stats.samples++;
     stats.maxFlex=Math.max(stats.maxFlex,elbow);
     stats.maxWrist=Math.max(stats.maxWrist,wrist);
    }
    return result;
   };
  });
  await click('[data-speed="4"]');
  // Inspect the same packets used by the live 3D view. Deduplicate
  // releases that span two samples. Never force a chance into a fixture.
  const plays=await page.evaluate(()=>{
   const seen=new Set(),runs=[],cutbacks=[],deliveries=[],evades=[];
   let run=null;
   for(const packet of liveSession.frames){
    for(const f of packet||[]){
     if(!f.step)continue;
     const carrier=f.ball.carrierId,r=f.release;
     if(carrier!==run?.id||f.restart)run=null;
     if(carrier&&!f.restart&&f.phase?.includes('돌파')&&!run)
      run={id:carrier,x:f.ball.x,minute:f.minute,dir:(f.ball.side==='home'?1:-1)*(f.minute>45?-1:1)};
     if(run&&!run.counted&&(f.ball.x-run.x)*run.dir*105>=5){
      runs.push(run.minute);run.counted=true;
     }
     if(f.challenge?.evade&&carrier===f.challenge.victim&&!seen.has('evade'+f.challenge.time)){
      seen.add('evade'+f.challenge.time);evades.push(f.minute);
     }
     if(!r||r.kind!=='pass'||seen.has(r.time))continue;
     seen.add(r.time);
     if(r.restart==='freekick'&&r.cross){
      const pairs=f.trail?.pairs||[];
      deliveries.push({minute:f.minute,runners:new Set(pairs.map(p=>p.runnerId)).size,
       markers:new Set(pairs.map(p=>p.markerId)).size});
     }
     if(f.phase?.includes('컷백')&&f.trail?.receiver)cutbacks.push(f.minute);
    }
   }
   return {runs,cutbacks,deliveries,evades};
  });
  console.log('ATTACK_QA '+JSON.stringify({device,match,...plays}));
  const samples=[],start=Date.now();let captureCount=0,maxIdentityFaces=0,maxContactHands=0,maxGazePlayers=0;const fieldModes=new Set();
  while(Date.now()-start<300000){
   if(await page.locator('#postmatch-heading').count())break;
   const save=page.locator('[data-action="live-save"]');
   if(await save.isVisible()){
    // The disabled "경기 결과 준비" button is shown while finalisation is
    // asynchronous, then the game may navigate automatically. Never wait
    // for a button that can disappear before it becomes enabled.
    if(await save.isEnabled())await save.click({timeout:3000}).catch(()=>{});
    await page.waitForTimeout(180);
    continue;
   }
   const frame=await page.evaluate(()=>{
    const h=document.querySelector('#broadcast-pitch3d'),s=typeof liveSession!=='undefined'?liveSession:null;
    // Both scores are sampled in the same task, including during VAR.
    const tally=[...document.querySelectorAll('.fe-tv .fe-tally b')].map(n=>n.textContent).join(':');
    const revealed=document.querySelector('.broadcast-score-center>strong')?.textContent;
    return h?{...h.dataset,tally,revealed,goal:s?.goalScene?.elapsedMs??null,goalMinute:s?.goalScene?.event?.minute??null,score:document.querySelector('#broadcast-score')?.textContent}:null;
   });
   if(frame){
    assert.equal(frame.tally,frame.revealed,'pitch matches the confirmed score');
    assert.equal(frame.active,'true','unexpected 3D fallback during actual match');
    // Goal scenes can hold the clock steady for seconds. Do not discard
    // face-pool telemetry just because the underlying simulation is paused.
    maxIdentityFaces=Math.max(maxIdentityFaces,Number(frame.identityFaces)||0,Number(frame.celebrationIdentityFaces)||0);
    maxContactHands=Math.max(maxContactHands,Number(frame.contactHands)||0);
    maxGazePlayers=Math.max(maxGazePlayers,Number(frame.gazePlayers)||0);
    for(const mode of ['Dribble','Pass','Shot','Receive'])if(frame['field'+mode]==='1')fieldModes.add(mode);
    if(Number(frame.fps)>0&&frame.clock!==samples.at(-1)?.clock)samples.push(frame);
    // A real goal from the simulation must invoke the close face pool.
    // Take a viewport screenshot while at least the scorer and a teammate
    // are both using the detailed mesh, not a staged or synthetic avatar.
    const cheerMs=Number(frame.celebrationMs);
    const phase=cheerMs<2420?'pat':cheerMs>=2680?'reply':null;
    if(Number(frame.portraitFaces)>=2&&cheerMs>=2100&&phase&&frame.goalMinute!=null&&captureCount<2&&!captures.some(c=>c.match===match&&c.minute===frame.goalMinute&&c.phase===phase)){
     const filename=prefix+'-match'+match+'-goal'+frame.goalMinute+'-'+phase+'.png';
     await host.screenshot({path:filename});
     captures.push({match,minute:frame.goalMinute,phase,faces:Number(frame.portraitFaces),identityFaces:Number(frame.identityFaces)||0,contactHands:Number(frame.currentContactHands)||0,peakContactHands:Number(frame.contactHands)||0,gazePlayers:Number(frame.gazePlayers)||0,elapsedMs:Number(frame.celebrationMs),score:frame.score,file:filename});
     captureCount++;
    }
   }
   await page.waitForTimeout(180);
  }
  await page.locator('#postmatch-heading').waitFor({timeout:45000});
  assert.ok(samples.some(s=>Number(s.clock)>Number(first.clock)+10),'actual 3D clock advanced');
  const fps=samples.map(s=>Number(s.fps)).filter(n=>n>0).sort((a,b)=>a-b);
  const p95=samples.map(s=>Number(s.p95)).filter(Number.isFinite);
  const fit=samples.map(s=>Number(s.portraitFitMaxMs)).filter(Number.isFinite);
  const triangles=samples.map(s=>Number(s.triangles)).filter(n=>n>0).sort((a,b)=>a-b);
  assert.ok(triangles.length>0,'rendered geometry during play');
  // Keep the first scene that hit the low point. A match-wide GPU maximum
  // can come from a different play, or from immediately after kickoff.
  const low=samples.find(s=>Number(s.fps)===fps[0]);
  const lowestWindow=low&&{clock:Number(low.clock),p95Ms:Number(low.p95),triangles:Number(low.triangles),
   players:Number(low.visible),goal:low.goal!=null,gpuPeakToDateMs:Number(low.gpuWaitMaxMs)||0};
  matches.push({match,completed:true,plays,samples:fps.length,lowestWindow,
   medianTriangles:triangles[Math.floor(triangles.length/2)],
   below10Fps:fps.filter(n=>n<10).length,
   medianFps:fps[Math.floor(fps.length/2)],minFps:fps[0],maxFrameP95Ms:Math.max(0,...p95),gpuWaitMaxMs:Math.max(0,...samples.map(s=>Number(s.gpuWaitMaxMs)||0)),maxPortraitFitMs:Math.max(0,...fit),maxPortraitPaintMs:Math.max(0,...samples.map(s=>Number(s.portraitPaintMaxMs)||0)),portraitCacheHits:Math.max(0,...samples.map(s=>Number(s.portraitCacheHits)||0)),prepMaxMs:Math.max(0,...samples.map(s=>Number(s.prepMaxMs)||0)),submitMaxMs:Math.max(0,...samples.map(s=>Number(s.submitMaxMs)||0)),fenceMaxMs:Math.max(0,...samples.map(s=>Number(s.fenceMaxMs)||0)),resizeMaxMs:Math.max(0,...samples.map(s=>Number(s.resizeMaxMs)||0)),maxDraws:Math.max(...samples.map(s=>Number(s.draws))),maxTriangles:Math.max(...samples.map(s=>Number(s.triangles))),maxCelebrationFaces:Math.max(0,...samples.map(s=>Number(s.celebrationFaces)||0)),maxIdentityFaces,maxContactHands,maxGazePlayers,fieldModes:[...fieldModes]});
  console.log('FACE_QA_MATCH '+JSON.stringify({device,...matches.at(-1),captures:captures.filter(c=>c.match===match)}));
  await page.screenshot({path:prefix+'-result'+match+'.png'});
  const ceremony=page.locator('#crown-show[open] [data-end-show]');
  for(let i=0;i<3&&await ceremony.isVisible();i++)await ceremony.click();
  await click('[data-action="postmatch-next"]');
  await page.locator('[data-action="simulate"]').first().waitFor({timeout:45000});
 }
 const monitor=await page.evaluate(()=>window.__faceQa);
 const result={url,device,version,graphics:'Chromium software WebGL (SwiftShader)',matches,captures,monitor:{...monitor,gaps:monitor.gaps.slice(0,50),longGaps:monitor.gaps.length},errors,crashes,serverErrors};
 writeFileSync(prefix+'.json',JSON.stringify(result,null,2));
 console.log('FACE_QA_RESULT '+JSON.stringify(result));
 assert.ok(captures.length>0,'at least one genuine goal celebration with multiple detailed faces across two games');
 assert.equal(matches.length,2);
 for(const mode of ['Dribble','Pass','Shot'])assert.ok(matches.some(m=>m.fieldModes.includes(mode)),'actual match exercises field balance: '+mode);
 assert.ok(matches.some(m=>m.maxIdentityFaces>0),'at least one real 3D close-up uses the card-derived identity');
 assert.ok(matches.some(m=>m.maxContactHands>0),'actual goal animation reaches towards a teammate shoulder');
 assert.ok(matches.some(m=>m.maxGazePlayers>0),'actual goal animation tracks a teammate with the head');
 assert.ok(monitor.arms.samples>0,'measured both elbows and wrists in a real goal scene');
 assert.ok(monitor.arms.activeHands>0,'finger joints animated on the deployed goal scene');
 assert.ok(monitor.arms.shoulders>0&&monitor.arms.maxLiftMm>0,'clavicles follow the final arm pose');
 assert.equal(monitor.arms.invalid,0);
 assert.deepEqual(crashes,[]);
 assert.deepEqual(monitor.losses,[]);
 assert.deepEqual(errors,[]);
 assert.deepEqual(serverErrors,[]);
 assert.ok(monitor.maxGap<7000,'no seven-second browser stall');
}finally{
 const monitor=await page.evaluate(()=>window.__faceQa).catch(()=>null);
 writeFileSync(prefix+'-partial.json',JSON.stringify({device,matches,captures,monitor,errors,crashes,serverErrors},null,2));
 await page.screenshot({path:prefix+'-final.png'}).catch(()=>{});
 await browser.close();
}
