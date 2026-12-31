import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';

const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
const errors=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',msg=>{if(msg.type()==='error'||msg.text().includes('Career 3D renderer'))console.log(msg.text().slice(0,320));});
const click=async selector=>page.locator(selector).click({timeout:30000});
const text=async name=>page.getByRole('button',{name,exact:true}).click({timeout:30000});
const host=page.locator('#broadcast-pitch3d');
const metrics=()=>host.evaluate(el=>{
 const s=liveSession||{};
 const phase=s.goalScene?'goal':s.ruling?'review':s.medicalScene?'medical':s.orderPending?'command':s.paused?'paused':'play';
 return {...el.dataset,minute:s.minute,phase};
});
const score=()=>page.locator('#broadcast-score').innerText();
const active=()=>page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:40000});
let result;
try {
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 // The login gateway also offers an isolated, browser-local career.
 const local=page.locator('[data-account-action="local"]');
 await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click({timeout:30000});
 await page.locator('[data-action="new"]').click({timeout:45000});
 await page.locator('#manager').fill('입체경기 QA');
 await text('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await page.locator('.onboarding-step-1 [data-action=next]').click();
 await page.locator('[data-club]').first().waitFor({timeout:30000});
 assert.equal(await page.evaluate(()=>state.league),'ENG3');
 await page.getByRole('button',{name:/애슈본 FC/}).click();
 await text('이 구단 선택');
 await text('커리어 시작');
 await page.locator('.focus-home').waitFor({timeout:30000});
 assert.equal(await page.locator('dialog.coach-tour-dialog[open]').count(),0,'Onboarding must not block first kickoff');
 assert.equal(await page.locator('.career-nav button').count(),5);
 await click('[data-action="simulate"]');
 await click('[data-match-view="3d"]');
 await click('[data-action="prematch-next"]');
 assert.equal(await page.locator('[data-match-view="3d"]').getAttribute('aria-pressed'),'true');
 await click('[data-action="prematch-next"]');
 await click('[data-action="prematch-kickoff"]');
 await active();
 await page.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.fps)>0,null,{timeout:40000});
 const first=await metrics();
 assert.equal(Number(first.players),22);
 assert.ok(Number(first.draws)>0&&Number(first.triangles)>0);
 await page.locator('[data-action="live-toggle"]').filter({hasText:'일시정지'}).click({timeout:30000});
 const frozen=await score();
 const paused=await metrics();
 await click('[data-match-view="2d"]');
 assert.equal(await score(),frozen);
 await click('[data-match-view="3d"]');
 await active();
 assert.equal(await score(),frozen);
 assert.equal(await page.locator('[data-match-camera="broadcast"]').getAttribute('aria-pressed'),'true');
 await page.screenshot({path:'career-3d-qa.png'});
 await click('[data-match-zoom="15"]');
 assert.equal(await page.locator('.match-camera-zoom output').innerText(),'115%');
 await click('[data-match-zoom="-15"]');
 for(const mode of ['follow','goal','wide','broadcast']){
  await click('[data-match-camera="'+mode+'"]');
  assert.equal(await page.locator('[data-match-camera="'+mode+'"]').getAttribute('aria-pressed'),'true');
  assert.equal(await score(),frozen);
  assert.equal((await metrics()).active,'true');
  await page.screenshot({path:'career-3d-qa-live-'+mode+'.png'});
 }
 await text('경기 계속');
 await page.waitForFunction(clock=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.clock)>clock,Number(paused.clock),{timeout:30000});
 await click('[data-speed="4"]');
 // Exercise a running order with the production controls. Record both
 // the time to apply and the longest gap between browser frames.
 const command=await page.evaluate(async()=>{
  const s=liveSession,prev=s.frames[0],key="pressing",val=s.detail[key]==="high"?"normal":"high";
  const button=document.querySelector('[data-live-detail="pressing"][data-live-value="'+val+'"]');
  if(!button||s.paused)throw Error("Live control unavailable");
  const start=performance.now();
  button.click();
  let last=start,gap=0,frames=0;
  do{
   await new Promise(r=>requestAnimationFrame(r));
   const now=performance.now();gap=Math.max(gap,now-last);last=now;frames++;
   if(now-start>30000)throw Error("Live command timeout");
  }while(s.orderPending);
  if(s.detail[key]!==val||s.actionError||s.minute>1&&s.frames[0]!==prev)throw Error("Order changed prior play or failed");
  return {elapsedMs:Math.round(last-start),maxGapMs:Math.round(gap),frames};
 });
 const start=Date.now(),samples=[first];
 while(Date.now()-start<180000){
   if(await page.locator('#live-broadcast').count()===0)break;
   if(await page.locator('[data-action="live-save"]').count()>0)break;
   if(await host.count()){
    const sample=await metrics();assert.equal(sample.active,'true');
    if(sample.clock!==samples.at(-1).clock)samples.push(sample);
   }
   await new Promise(r=>setTimeout(r,2000));
 }
 // Match reaches the production save/result path instead of inventing a score.
 if(await page.locator('#live-broadcast').count()&&await page.locator('[data-action="live-save"]').count()) {
   await page.locator('[data-action="live-save"]').click({timeout:10000}).catch(()=>{});
 }
 await page.waitForFunction(()=>!document.querySelector('#live-broadcast'),null,{timeout:30000});
 await page.locator('#postmatch-heading').waitFor({timeout:20000});
 const valid=samples.filter(s=>Number(s.fps)>0);
 assert.ok(valid.length>0);
 assert.ok(samples.some(s=>Number(s.clock)>Number(first.clock)+10),'3D clock advanced');
 const fps=valid.map(s=>Number(s.fps)).sort((a,b)=>a-b);
 const slowest=valid.reduce((a,b)=>Number(a.fps)<=Number(b.fps)?a:b);
 // The FPS window precedes the sample. The three stage peaks are
 // cumulative, so log them as upper bounds rather than causes.
 const {minute,phase,clock,p95,draws,triangles,prepMaxMs,submitMaxMs,fenceMaxMs,resizeMaxMs}=slowest;
 console.log('Slowest sampled window',JSON.stringify({minute,phase,clock,p95,draws,triangles,prepMaxMs,submitMaxMs,fenceMaxMs,resizeMaxMs}));
 result={command,samples:valid.length,medianFps:fps[Math.floor(fps.length/2)],minFps:fps[0],maxP95:Math.max(...valid.map(s=>Number(s.p95))),maxDraws:Math.max(...valid.map(s=>Number(s.draws))),maxTriangles:Math.max(...valid.map(s=>Number(s.triangles))),displaySwitch:'same paused score',completed:true,errors};
 assert.deepEqual(errors,[]);
 console.log('Career 3D software WebGL QA',JSON.stringify(result));
}finally{
 if(result)writeFileSync('career-3d-qa.json',JSON.stringify(result,null,2));
 else await page.screenshot({path:'career-3d-qa-failed.png'}).catch(()=>{});
 await browser.close();
}

