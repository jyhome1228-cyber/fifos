import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.EVENT_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true});
try{
 for(const width of [1440,1280,1024,768,760,390,320]){
  const context=await browser.newContext({viewport:{width,height:width<=760?844:960},reducedMotion:'reduce',isMobile:width<=760,hasTouch:width<=760});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/events/',{waitUntil:'domcontentloaded'});
  const card=page.locator('#career-reward');await card.waitFor();
  assert.equal(await page.locator('.event-feature').count(),1);assert.equal(await card.locator('.reward-grid>div').count(),3);
  assert.match(await card.innerText(),/1,000/);assert.match(await card.innerText(),/300/);assert.match(await card.innerText(),/450/);
  assert.match(await page.locator('.event-help').innerText(),/종료/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+width);
  await card.locator('img').evaluate(img=>img.decode());assert.ok(await card.locator('img').evaluate(img=>img.naturalWidth>0));
  const cta=card.locator('a[data-game-launch]');assert.equal(await cta.getAttribute('target'),'forzaeleven-game');assert.equal(new URL(await cta.getAttribute('href'),page.url()).pathname,'/game/');
  assert.deepEqual(errors,[]);if([1440,390,320].includes(width))await page.screenshot({path:'event-qa-portal-'+width+'.png',fullPage:true});await context.close();
 }
 console.log('Career reward portal 320–1440px: responsive EP amounts, image, retired event notice and launch link passed.');
}finally{await browser.close()}
