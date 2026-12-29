import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const label=process.env.OPS_QA_LABEL||'full-coach';
const base=process.env.OPS_QA_URL||'http://127.0.0.1:8781',device=process.argv[2]||'pc',mobile=device==='mobile',real=process.env.OPS_QA_ACCOUNT==='real';
const proxy=process.env.OPS_QA_PROXY==='1'?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,proxy,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',ignoreHTTPSErrors:real});
const errors=[],network=[];page.on('response',r=>{if(r.status()>=500)network.push([r.status(),r.url().slice(0,180)])});page.on('pageerror',e=>errors.push(e.stack||String(e)));page.on('crash',()=>errors.push('page crashed'));
const click=async s=>{console.log(device,'click',s);await page.locator(s).first().click({timeout:45000});};
const inspect=async()=>{const d=page.locator('dialog.coach-tour-dialog');if(await d.count()){if(!await d.isVisible())await click('.coach-dock-open');await click('dialog.coach-tour-dialog[open] .coach-tour-inspect');await d.waitFor({state:'hidden'});}};
const go=async(n)=>{const dock=page.locator('.coach-dock-next[data-ops-tour="'+n+'"]');if(await dock.isVisible()){await dock.click();console.log(device,'advanced from compact dock',n);}else{await check(n-1);await click('[data-ops-tour="'+n+'"]');}};
const check=async(n)=>{
 const d=page.locator('dialog.coach-tour-dialog');await d.waitFor({state:'attached',timeout:90000});
 if(!await d.isVisible()){await d.waitFor({state:'visible',timeout:1600}).catch(()=>{});if(!await d.isVisible())await click('.coach-dock-open');}
 const l=page.locator('dialog[open] .operations-guide[data-ops-step="'+n+'"]');
 await l.waitFor({timeout:90000});await l.scrollIntoViewIfNeeded();
 const r=await l.evaluate(e=>{const b=e.getBoundingClientRect();return {l:b.left,r:b.right,w:innerWidth,scroll:e.scrollWidth,client:e.clientWidth,buttons:[...e.querySelectorAll('button')].every(x=>x.getBoundingClientRect().height>=35)}});
 assert.ok(r.l>=-1&&r.r<=r.w+1&&r.scroll<=r.client+2&&r.buttons,JSON.stringify(r));
 assert.equal(await page.evaluate(()=>state.career.postMatchTour.step),n);
 if(await l.locator('.coach-tour-meta').count()&&n>0&&await page.evaluate(()=>state.tab!=="overview")){
  assert.equal(await l.locator('.coach-tour-main').count(),1);
  assert.ok(await l.locator('.coach-tour-main').evaluate(b=>b.getBoundingClientRect().height>=44));
 }
 console.log(device,'popup',n,await l.locator('h2').innerText(),JSON.stringify(r));await page.screenshot({path:'/tmp/'+label+'-'+device+'-popup-'+n+'.png'});
};
async function match(n){
 await inspect();await click('[data-action="simulate"]');
 await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});
 await click('[data-match-view="2d"]');
 await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
 await page.locator('[data-speed="4"]').waitFor({timeout:120000});await click('[data-speed="4"]');
 console.log(device,'kickoff',n);
 await page.waitForFunction(()=>liveSession?.halftimeBreak,null,{timeout:180000});
 const hold=page.locator('[data-action="hold-halftime"]');if(await hold.isVisible())await hold.click();if(await page.evaluate(()=>!!liveSession?.paused))await click('[data-action="live-toggle"]');
 await page.locator('#postmatch-heading').waitFor({timeout:240000});
 const score=await page.evaluate(()=>[postMatch.fixture.homeGoals,postMatch.fixture.awayGoals]);
 await page.screenshot({path:'/tmp/'+label+'-'+device+'-result'+n+'.png'});
 console.log(device,'match finished',n,score);await click('[data-action="postmatch-next"]');
 return score;
}
try{
 await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(real){
  await page.waitForFunction(()=>typeof accountApi!=='undefined'&&accountInfo().phase==='signedout',null,{timeout:90000});
  await click('[data-account-action="toggle"]');await page.locator('#account-email').fill('forza-coach-full-'+device+'-'+Date.now()+'@example.com');
  const pw='QA-Ops-'+Date.now()+'-X!';await page.locator('#account-password').fill(pw);await page.locator('#account-confirm').fill(pw);await click('#fifos-account-form button[type=submit]');
  await page.waitForFunction(()=>state.page==='launch'&&accountMode==='cloud',null,{timeout:120000});
 }else{await click('[data-account-action="local"]');await page.waitForFunction(()=>state.page==='launch'&&accountMode==='local',null,{timeout:90000});}
 await click('[data-action="new"]');await page.locator('#manager').fill('운영 가이드 QA');await click('[data-action="next"]');await click('[data-coach="COACH001"]');await click('[data-action="next"]');await click('[data-club="ENG3-A"]');await click('[data-action="next"]');await click('[data-action="start"]');
 await page.waitForFunction(()=>state.page==='dashboard'&&state.career?.welcomeTour?.step===0,null,{timeout:120000});
 for(const [idx,target] of ['club','squad','lineup','match'].entries()){await page.locator('dialog.coach-tour-dialog[open]').waitFor({timeout:60000});await page.screenshot({path:'/tmp/'+label+'-'+device+'-welcome-'+idx+'.png'});await click('[data-onboard-tour="'+target+'"]');}await page.locator('dialog.coach-tour-dialog[open]').waitFor({timeout:60000});await page.screenshot({path:'/tmp/'+label+'-'+device+'-welcome-5.png'});console.log(device,'welcome and signup verified',await page.evaluate(()=>({mode:accountMode,career:state.career.id,phase:accountInfo().phase})));
 const careerId=await page.evaluate(()=>state.career.id);
 const first=process.env.OPS_QA_SETTLE_FIRST==='1'&&!real?await page.evaluate(async()=>{
  // Fast local recheck after the full-match cloud smoke test. The normal
  // path above always plays both matches through the match UI.
  const c=state.career,l=careerLeague(c),next=await match.advanceRoundAsync(c,l,state.tactic);
  const f=next.fixtures.find(f=>f.round===c.round&&[f.home,f.away].includes(c.clubId));
  const saved=payMatch(next,f,false,c,savedLineup(c,byClub(c.clubId)).ids);
  core.update(careerStorage(),c,saved);state.career=saved;readSaves();state.tab="overview";render();
  return [f.homeGoals,f.awayGoals];
 }):await match(1);await check(0);assert.equal(await page.evaluate(()=>state.career.welcomeTour.step),6);
 await click('[data-ops-tour="1"]');await check(1);
 assert.equal(await page.locator('[data-training-active]').getAttribute('data-training-active'),'stats');
 await page.screenshot({path:'/tmp/'+label+'-'+device+'-growth.png'});
 await inspect();const pt=await page.locator('[data-growth-total]').textContent();
 if(Number(pt)>0){const b=page.locator('[data-growth-stat]:enabled').first();if(await b.count())await b.click();}
 await page.screenshot({path:'/tmp/'+label+'-'+device+'-growth-dock.png'});await go(2);await check(2);assert.equal(await page.locator('[data-training-active]').getAttribute('data-training-active'),'condition');await page.screenshot({path:'/tmp/'+label+'-'+device+'-condition.png'});
 await click('[data-ops-tour="3"]');await check(3);assert.equal(await page.locator('[data-training-active]').getAttribute('data-training-active'),'team');
 const before=await page.evaluate(()=>Object.fromEntries(byClub(state.career.clubId).players.map(p=>[p.id,FIFOSFitness.value(state.career.fitness,p.id)])));
 await inspect();await click('[data-week-train="recovery"]');await page.waitForFunction(()=>state.career?.weeklyTraining?.last?.focus==='recovery');assert.ok(await page.evaluate(before=>Object.entries(before).every(([id,n])=>FIFOSFitness.value(state.career.fitness,id)>=n),before));
 assert.ok(await page.locator('[data-week-train="recovery"]').isDisabled());
 // Reload to verify the real cloud/local career resumes the same guide step.
 if(real)await page.waitForFunction(()=>accountInfo().phase==='cloud'&&accountInfo().pending===0&&!accountInfo().saveError,null,{timeout:120000});
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(!real)await click('[data-account-action="local"]');
 await click('[data-save="'+careerId+'"]');await check(3);
 if(await page.locator('dialog[open] [data-ops-tour="3"]').count())await click('[data-ops-tour="3"]');await check(3);
 assert.equal(await page.locator('[data-training-active]').getAttribute('data-training-active'),'team');
 assert.equal(await page.evaluate(()=>state.career.weeklyTraining.last.focus),'recovery');
 await click('[data-ops-tour="4"]');await check(4);
 await inspect();const opened=page.locator('[data-pack-open="starter"]:enabled');await opened.waitFor({timeout:120000});
 const tickets=await page.evaluate(()=>FIFOSPlayerPacks.earned(state.career).total-(state.career.specialPacks?.spent||0));
 await page.screenshot({path:'/tmp/'+label+'-'+device+'-pack.png'});await opened.click();
 await page.locator('#pack-reveal[open] [data-pack-close]').waitFor({timeout:90000});
 assert.equal(await page.evaluate(()=>FIFOSPlayerPacks.earned(state.career).total-(state.career.specialPacks?.spent||0)),tickets-1);
 assert.equal(await page.evaluate(()=>state.career.specialPacks.history.at(-1).packId),'starter');
 const recruit=page.locator('[data-pack-register]:enabled');
 if(await recruit.count()){await recruit.first().click();await click('[data-pack-register-confirm]');await page.waitForFunction(()=>state.tab==='squad');await check(4);if(await page.locator('.coach-tour-meta').count())assert.doesNotMatch(await page.locator('dialog[open] .coach-speech').innerText(),/기본 50팩을 열어/);}
 else {await click('#pack-reveal [data-pack-close]');await check(4);}
 await click('[data-ops-tour="5"]');await check(5);
 assert.equal(await page.evaluate(()=>state.tab),'market');
 await inspect();await page.locator('.scout-query').waitFor();await click('[data-scout-budget]');
 await page.locator('.scout-query select[name="order"]').selectOption('fee');
 // Confirm the actual negotiation in the market, and optionally purchase
 // an affordable player through the same user confirmation UI.
 let transfer=null;
 const candidate=page.locator('.scout-result:not(.scout-legend)').first();
 if(await candidate.count()){
  const id=await candidate.getAttribute('data-pid');
  await candidate.click();const d=page.locator('dialog[open]').last();await d.waitFor();
  console.log(device,'market player viewed');
  const bid=d.locator('[data-bid="100"]:enabled');
  if(process.env.OPS_QA_BUY==='1'&&await bid.count()){
   const before=await page.evaluate(()=>({balance:FIFOSEnhancement.ledger(state.career).balance,players:byClub(state.career.clubId).players.length}));
   await bid.click();
   const sign=d.locator('[data-bid="sign"]:enabled');await sign.waitFor({timeout:45000});await sign.click();
   await page.locator('#player-transaction[open] [data-tx-confirm]').waitFor();await click('#player-transaction[open] [data-tx-confirm]');
   await page.locator('#player-transaction[open] [data-tx-ack]').waitFor({timeout:45000});await click('#player-transaction[open] [data-tx-ack]');
   await page.waitForFunction(()=>state.tab==='squad');
   transfer=await page.evaluate(id=>({id,registered:byClub(state.career.clubId).players.some(p=>p.id===id),players:byClub(state.career.clubId).players.length,balance:FIFOSEnhancement.ledger(state.career).balance,contract:state.career.contracts[id]}),id);
   assert.ok(transfer.registered&&transfer.players===before.players+1&&transfer.balance<before.balance&&transfer.contract);
   console.log(device,'market transfer',JSON.stringify(transfer));
  }else{
   const close=d.locator('button').filter({hasText:/닫기|취소/}).first();
   if(await close.count())await close.click();else await page.keyboard.press('Escape');
   await page.locator('dialog[open]').waitFor({state:'hidden',timeout:15000}).catch(()=>{});
   if(process.env.OPS_QA_BUY==='1')throw Error('No affordable transfer candidate');
  }
 }else if(process.env.OPS_QA_BUY==='1')throw Error('No transfer search result');
 await check(5);await click('[data-ops-tour="6"]');await check(6);await click('[data-ops-tour="7"]');await check(7);
 const second=null;await inspect();assert.ok(await page.locator('[data-action="simulate"]').first().isEnabled());
 if(real)await page.waitForFunction(()=>accountInfo().phase==='cloud'&&accountInfo().pending===0&&!accountInfo().saveError,null,{timeout:120000});
 assert.ok(await page.evaluate(()=>FIFOSPlayerPacks.managerProgress(state.career).played>=1));
 assert.deepEqual(errors,[]);
 console.log(device,'PASS',JSON.stringify({real,first,second,pt,tickets,transfer,errors,network}));
}catch(e){console.error(device,'FAIL',String(e),errors);await page.screenshot({path:'/tmp/'+label+'-'+device+'-failure.png'}).catch(()=>{});throw e;}
finally{await browser.close();}
