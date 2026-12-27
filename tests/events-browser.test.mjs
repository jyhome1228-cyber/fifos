import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
const base=process.env.EVENT_QA_URL||'http://127.0.0.1:8765';
try{
 for(const [name,viewport] of [['pc',{width:1440,height:960}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce',isMobile:name==='mobile',hasTouch:name==='mobile'}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.portal-event-links a').count(),4);assert.doesNotMatch(await page.locator('.portal-aside').innerText(),/티켓|선수팩/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.locator('.portal-event-links a').first().click();await page.locator('#career-reward').waitFor();
  assert.match(await page.locator('.event-help').innerText(),/종료/);
  await page.screenshot({path:'event-qa-'+name+'-portal.png',fullPage:true});
  await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
  await page.locator('[data-account-action="local"]').first().click();
  await page.waitForFunction(()=>accountMode==='local'&&state.page==='launch');
  await page.evaluate(()=>{const l=leagues.find(l=>l.id==='ENG3'),c=FIFOSCore.createCareer('Career reward QA',l,l.teams[0].id,'events6-qa');core.write(careerStorage(),c);readSaves();render();});
  await page.locator('[data-save="events6-qa"]').click();await page.waitForFunction(()=>state.page==='dashboard');
  const data=await page.evaluate(()=>{const c=state.career,r=ClubDesk.load(c),before=FIFOSPlayerPacks.earned(c).total;ClubDesk.advance(r,Date.now(),ClubDesk.step,()=>.5);return {claimSame:ClubDesk.claim(c,r)===c,welcome:ClubDesk.welcomeAvailable(c,"local",[c]),before,after:FIFOSPlayerPacks.earned(c).total,packTab:!!document.querySelector('.career-nav [data-tab="packs"]'),giftBtn:!!document.querySelector('#desk-gift')};});
  assert.equal(data.claimSame,true);assert.equal(data.welcome,false);assert.equal(data.before,data.after);assert.equal(data.packTab,false);assert.equal(data.giftBtn,false);
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});await page.locator('[data-account-action="local"]').first().click();await page.locator('[data-save="events6-qa"]').click();await page.waitForFunction(()=>state.page==='dashboard');
  assert.equal(await page.evaluate(()=>FIFOSPlayerPacks.earned(state.career).total),data.before);assert.deepEqual(errors,[]);
  console.log('CAREER REWARD QA',JSON.stringify({name,...data}));await page.close();
 }
}finally{await browser.close()}
