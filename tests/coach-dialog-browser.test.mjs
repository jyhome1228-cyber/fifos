import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile',device=mobile?'mobile':'pc',base=process.env.COACH_POPUP_QA_URL||'http://127.0.0.1:8797',real=process.env.COACH_POPUP_QA_ACCOUNT==='real';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,proxy:real?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',ignoreHTTPSErrors:real});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('crash',()=>errors.push('crash'));
const click=async s=>{console.log(device,s);await page.locator(s).first().click({timeout:60000});};
const dialog=page.locator('dialog.coach-tour-dialog[open]');
async function check(title){
 await dialog.waitFor({timeout:60000});
 assert.match(await dialog.locator('h2').innerText(),title);
 const size=await dialog.evaluate(d=>{const r=d.getBoundingClientRect(),p=d.querySelector('.assistant-face'),b=d.querySelector('.coach-tour-main,.coach-next-primary')||d.querySelector('.coach-guide-next'),c=getComputedStyle(p);return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight,sw:d.scrollWidth,cw:d.clientWidth,avatar:p.getBoundingClientRect().width,img:c.backgroundImage,corner:getComputedStyle(b).borderRadius,button:b.getBoundingClientRect().height,border:getComputedStyle(d.querySelector('.coach-guide')).borderLeftWidth};});
 assert.ok(size.left>=-1&&size.top>=-1&&size.right<=size.w+1&&size.bottom<=size.h+1&&size.sw<=size.cw+1&&size.avatar>=48&&size.img.includes('coach-set')&&size.corner==='4px'&&size.button>=44&&size.border==='0px',JSON.stringify(size));
}
async function close(){await click('dialog.coach-tour-dialog[open] .coach-tour-inspect');await dialog.waitFor({state:'hidden'});}
async function reopen(){await click('.coach-dock-open');await dialog.waitFor();}
try{
 await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(real){await page.waitForFunction(()=>accountInfo().phase==='signedout',null,{timeout:90000});await click('[data-account-action="toggle"]');await page.locator('#account-email').fill('forza-coach-popup-'+device+'-'+Date.now()+'@example.com');const pw='QA-Popup-'+Date.now()+'-X!';await page.locator('#account-password').fill(pw);await page.locator('#account-confirm').fill(pw);await click('#fifos-account-form button[type=submit]');await page.waitForFunction(()=>state.page==='launch'&&accountMode==='cloud',null,{timeout:120000});}
 else{await click('[data-account-action="local"]');await page.waitForFunction(()=>state.page==='launch'&&accountMode==='local');}
 await click('[data-action="new"]');await page.locator('#manager').fill('수석 코치 UI QA');await click('[data-action="next"]');await click('[data-coach-move="-1"]');await click('[data-coach="COACH027"]');await click('[data-action="next"]');await click('[data-club="ENG3-A"]');
 assert.equal(await page.locator('.wizard .coach-entry-note .assistant-face').count(),1);
 const style=await page.locator('.wizard .onboarding-actions .primary').evaluate(e=>({radius:getComputedStyle(e).borderRadius,height:e.getBoundingClientRect().height}));assert.equal(style.radius,'4px');assert.ok(style.height>=43);
 await page.screenshot({path:'/tmp/coach-popup-'+device+'-wizard.png'});await click('[data-action="next"]');await click('[data-action="start"]');await page.waitForFunction(()=>state.page==='dashboard');
 await check(/부임을 환영/);
 await page.screenshot({path:'/tmp/coach-popup-'+device+'-welcome.png'});
 assert.equal(await page.locator('.contract-review-banner').count(),0);
 assert.equal(await page.evaluate(()=>{const a=document.querySelector('.coach-tour-person .assistant-face'),b=document.querySelector('.hub-coach');return b?getComputedStyle(a).backgroundPosition!==getComputedStyle(b).backgroundPosition||getComputedStyle(a).backgroundImage!==getComputedStyle(b).backgroundImage:true;}),true);
 // League detail temporarily replaces the coach popup, not stacked over it.
 await click('dialog.coach-tour-dialog[open] [data-league-guide]');await page.locator('dialog.league-guide-dialog[open]').waitFor();assert.equal(await dialog.count(),0);await click('.lg-close');await reopen();await check(/부임을 환영/);
 // Closing is not skipping; re-rendering cannot pop the same step back up.
 await close();assert.equal(await page.evaluate(()=>state.career.welcomeTour.step),0);await page.evaluate(()=>render());await page.waitForTimeout(250);assert.equal(await dialog.count(),0);await reopen();
 await click('[data-onboard-tour="club"]');await check(/우리 구단/);
 await click('[data-onboard-tour="squad"]');await check(/선수단/);await close();await page.locator('.coach-tour-dock').waitFor();await reopen();
 await click('[data-onboard-tour="lineup"]');await check(/선발 11명/);await click('[data-onboard-tour="match"]');await check(/첫 경기/);
 await close();assert.equal(await page.evaluate(()=>document.activeElement?.dataset.action),'simulate');await page.screenshot({path:'/tmp/coach-popup-'+device+'-match.png'});
 const id=await page.evaluate(()=>state.career.id);
 // Actual full match UI, not a fabricated result.
 await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:120000});await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await page.screenshot({path:'/tmp/coach-popup-'+device+'-prematch.png'});await click('[data-action="prematch-kickoff"]');await page.locator('[data-speed="4"]').waitFor({timeout:120000});await click('[data-speed="4"]');
 assert.equal(await dialog.count(),0);
 if(process.env.COACH_POPUP_QA_QUICK==='1'){assert.deepEqual(errors,[]);console.log(device,'PASS — first kickoff',JSON.stringify({real,errors}));process.exitCode=0;}else{
 await page.waitForFunction(()=>liveSession?.halftimeBreak,null,{timeout:240000});const hold=page.locator('[data-action="hold-halftime"]');if(await hold.isVisible())await hold.click();if(await page.evaluate(()=>!!liveSession?.paused))await click('[data-action="live-toggle"]');
 await page.locator('#postmatch-heading').waitFor({timeout:300000});
 const score=await page.evaluate(()=>[postMatch.fixture.homeGoals,postMatch.fixture.awayGoals]);console.log(device,'full time',score);
 await click('[data-action="postmatch-next"]');await check(/첫 경기를 마쳤/);await page.screenshot({path:'/tmp/coach-popup-'+device+'-postmatch.png'});
 await click('[data-ops-tour="1"]');await check(/성장 가능성/);await close();assert.equal(await page.evaluate(()=>state.trainingSection),'stats');await page.locator('.growth-page').waitFor();await reopen();await click('[data-ops-tour="2"]');await check(/지친 선수/);
 // Progress remains in the real career record. Reload opens the current step, not step 0.
 if(real)await page.waitForFunction(()=>accountInfo().phase==='cloud'&&accountInfo().pending===0&&!accountInfo().saveError,null,{timeout:90000});
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof state!=='undefined'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(!real)await click('[data-account-action="local"]');await click('[data-save="'+id+'"]');await check(/지친 선수/);assert.equal(await page.evaluate(()=>state.career.postMatchTour.step),2);
 await click('[data-ops-tour="skip"]');assert.equal(await dialog.count(),0);assert.equal(await page.evaluate(()=>state.career.postMatchTour.step),8);
 assert.deepEqual(errors,[]);console.log(device,'PASS',JSON.stringify({real,score,errors}));}
}catch(e){console.error(device,'FAIL',String(e),errors);await page.screenshot({path:'/tmp/coach-popup-'+device+'-failure.png'}).catch(()=>{});throw e;}
finally{await browser.close();}
