"use strict";
// Serve the project root on port 8765, then run node tests/career-loading-browser.test.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.FORZA_TEST_URL||'http://127.0.0.1:8765/game/';
async function check(browser,width){
 const mobile=width<600,errors=[];
 const p=await browser.newPage({viewport:{width,height:mobile?844:860},isMobile:mobile,hasTouch:mobile,
  reducedMotion:mobile?'reduce':'no-preference'});
 const click=s=>p.locator(s).first().click({timeout:30000});
 const next='[data-action=next]';
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 try{
  let resume;
  if(mobile){
   const gate=new Promise(resolve=>{resume=resolve});
   await p.route('**/data/england-division-3.json*',async route=>{await gate;await route.continue()});
  }
  await p.goto(base,{waitUntil:'domcontentloaded'});
  if(mobile){
   try{await p.locator('.career-boot-status').waitFor({state:'visible',timeout:9000});}
   finally{resume();}
  }
  await click('[data-account-action=local]');
  await click('[data-action=new]');
  await p.fill('#manager','구단 검수');
  await click(next);
  await p.getByRole('button',{name:/마커스 휘트필드/}).click();
  // Pause after the first paint so assertions do not rely on a slow CPU.
  await p.evaluate(()=>{
   const paint=careerPaint;window.resumePaint=()=>{careerPaint=paint};
   window.pendingPaint=[];
   careerPaint=async()=>{await paint();await new Promise(resolve=>pendingPaint.push(resolve));};
  });
  async function hold(selector){
   await p.waitForFunction(()=>pendingPaint.length>0);
   const status=p.locator(selector).first();
   await status.waitFor({state:'visible'});
   assert.ok(await status.evaluate(node=>{
    const r=node.getBoundingClientRect();
    return r.left>=0&&r.right<=innerWidth+1&&r.bottom>0&&r.top<innerHeight;
   }),selector+' visible in viewport');
   return status;
  }
  const release=()=>p.evaluate(()=>pendingPaint.shift()());
  await click('.onboarding-step-1 '+next);
  assert.match(await (await hold('.career-step-status')).innerText(),/구단 목록/);
  await release();
  const a='[data-club="ENG3-A"]',b='[data-club="ENG3-B"]';
  await click(a);
  await hold(a+'[aria-busy=true]');
  await click(b);
  await click(a);
  await p.waitForFunction(()=>pendingPaint.length===3);
  await release();await release();
  assert.equal(await p.locator(a).getAttribute('aria-busy'),'true');
  await release();
  await p.waitForFunction(()=>!document.querySelector('[data-club][aria-busy]'));
  assert.match(await p.locator('.select-club-identity').innerText(),/애슈본 FC/);
  await click(next);
  assert.match(await (await hold('.career-step-status')).innerText(),/부임 정보/);
  await release();
  const start='[data-action=start]';
  await p.waitForSelector(start);
  await p.evaluate(()=>{
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(key===FIFOSCore.SAVE_KEY){Storage.prototype.setItem=original;throw Error('저장 실패 검수');}
    return original.call(this,key,value);
   };
  });
  await click(start);
  assert.match(await (await hold('dialog.career-loading[open]')).innerText(),/새 커리어/);
  await release();
  await p.getByText('저장 실패 검수',{exact:true}).waitFor();
  assert.equal(await p.locator('.career-loading').count(),0);
  await p.locator(start).evaluate(node=>{node.click();node.click();});
  await hold('dialog.career-loading[open]');
  assert.equal(await p.locator('.career-loading').count(),1);
  await release();
  await p.waitForSelector('.focus-home');
  assert.equal(await p.evaluate(()=>FIFOSCore.read(localStorage).length),1);
  await p.evaluate(()=>document.querySelector('#game-logout').click());
  if(mobile)await click('[data-action=saves]');
  await click(mobile?'.career-save-sheet [data-save]':'[data-save]');
  const loading=await hold('.career-loading[open]');
  assert.match(await loading.innerText(),/애슈본 FC[\s\S]*저장된 커리어/);
  await release();
  await p.waitForSelector('.focus-home');
  assert.equal(await p.locator('.career-loading,.career-step-status').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'club selection, stale previews, storage retry, single start and resume');
  // Simulate five KST visits in this browser's isolated local career.
  await p.evaluate(()=>{
   const c=state.career,M=FIFOSOnboardingMissions;
   const visits=Array.from({length:5},(_,i)=>({date:M.dayKey(Date.now())-4+i,baseline:M.metrics(c)}));
   const next={...c,onboardingDays:{version:1,visits,claimed:['day1']},fmMissionRewards:{'daily/day1':1000},
    seasonCarry:{...c.seasonCarry,appearances:{qa:10}},growth:{...c.growth,allocations:{qa:{pace:1}}},fixtures:c.fixtures.map(f=>f.round<=2&&[f.home,f.away].includes(c.clubId)?
     {...f,homeGoals:f.home===c.clubId?2:0,awayGoals:f.away===c.clubId?2:0}:f)};
   FIFOSCore.update(localStorage,c,next);state.career=next;
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  });
  await click('[data-open-menu]');
  await click('dialog.career-map [data-tab=missions]');
  assert.match(await (await hold('.office-sync-status')).innerText(),/미션을 불러오는 중/);
  await release();
  await p.evaluate(()=>window.resumePaint());
  const header=await p.locator('.office-tabs').elementHandle();
  await click('[data-office-mission=season]');
  await click('[data-office-mission=daily]');
  assert.ok(await header.evaluate(node=>node.isConnected));
  const board=p.locator('.daily-board');
  assert.equal(await board.locator('.daily-task').count(),7);
  assert.equal(await board.locator('[data-onboard-daily]').count(),4);
  assert.match(await board.innerText(),/4,000 EP/);
  assert.match(await board.locator('.daily-task').last().innerText(),/2,000 EP/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const balance=()=>p.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance);
  const before=await balance();
  await p.locator('[data-onboard-daily=day2]').evaluate(node=>{node.click();node.click()});
  const notice=p.locator('dialog.fe-decision[open]');
  await notice.waitFor();
  assert.match(await notice.innerText(),/전술의 시작/);
  await click('dialog.fe-decision [data-decision=confirm]');
  assert.equal(await balance(),before+1000);
  assert.equal(await board.locator('[data-onboard-daily]').count(),3);
  assert.match(await board.innerText(),/3,000 EP/);
  assert.equal(await p.evaluate(()=>FIFOSCore.read(localStorage)[0].fmMissionRewards['daily/day2']),1000);
  assert.deepEqual(errors,[]);
  console.log('PASS missions',width);
 }finally{await p.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{for(const width of [1366,390])await check(browser,width);}
 finally{await browser.close();}
})();
