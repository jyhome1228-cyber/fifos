import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.EVENT_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true});
const ids=['welcome-reward','daily-login','weekend','play-burning'];
try{
 for(const width of [1440,1280,1024,768,760,390,320]){
  const context=await browser.newContext({viewport:{width,height:width<=760?844:960},reducedMotion:'reduce',isMobile:width<=760,hasTouch:width<=760});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.clock.setFixedTime(new Date('2026-12-25T14:59:59Z'));
  await page.goto(base+'/events/',{waitUntil:'domcontentloaded'});
  await page.locator('.event-cards .event-feature').last().waitFor();
  assert.equal(await page.locator('.event-feature').count(),4);
  assert.equal(await page.locator('.event-jumps a').count(),4);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+width);
  assert.match(await page.locator('[data-event-calendar=weekend]').textContent(),/다음 주말 12\.26–12\.27/);
  assert.match(await page.locator('[data-event-calendar=burning]').textContent(),/12\.21–12\.27/);
  for(const id of ids){
   const card=page.locator('#'+id),a=page.locator('.event-jumps a[href="#'+id+'"]');
   await a.click();
   assert.equal(new URL(page.url()).hash,'#'+id);
   await page.waitForFunction(id=>document.querySelector('.event-jumps a[href="#'+id+'"]')?.getAttribute('aria-current')==='location',id);
   assert.equal(await a.getAttribute('aria-current'),'location');
   assert.ok(await card.evaluate(el=>{const r=el.getBoundingClientRect(),header=document.querySelector('.fe-site-header').getBoundingClientRect();return r.top>=header.bottom-2&&r.top<innerHeight}),'anchor obscured '+width+' '+id);
   await card.locator('img').scrollIntoViewIfNeeded();
   await card.locator('img').evaluate(img=>img.decode());
   assert.ok(await card.locator('img').evaluate(img=>img.naturalWidth>0),'image failed '+id);
   const sizes=await card.evaluate(el=>{
     const r=el.getBoundingClientRect(),art=el.querySelector('.event-art').getBoundingClientRect(),content=el.querySelector('.event-content').getBoundingClientRect(),cta=el.querySelector('.info-actions a').getBoundingClientRect();
     const cells=[...el.querySelectorAll('.reward-grid>div')].map(c=>({width:c.clientWidth,scroll:c.scrollWidth}));
     return {width:r.width,scroll:el.scrollWidth,client:el.clientWidth,ratio:art.width/art.height,artBottom:art.bottom,contentTop:content.top,cta:cta.height,cells};
   });
   assert.ok(sizes.scroll<=sizes.client+1 && sizes.artBottom<=sizes.contentTop+1 && sizes.cta>=44 && sizes.cells.every(c=>c.scroll<=c.width+1),JSON.stringify({width,id,sizes}));
   assert.ok(Math.abs(sizes.ratio-(width<=760?16/9:2.35))<.05,'image ratio '+width);
   const cta=card.locator('a[data-game-launch]');
   assert.equal(await cta.getAttribute('target'),'forzaeleven-game');
   assert.equal(new URL(await cta.getAttribute('href'),page.url()).pathname,'/game/');
  }
  await page.clock.setFixedTime(new Date('2026-12-25T15:00:00Z'));
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.match(await page.locator('[data-event-calendar=weekend]').textContent(),/오늘 토요일/);
  await page.clock.setFixedTime(new Date('2026-12-27T15:00:00Z'));
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.match(await page.locator('[data-event-calendar=weekend]').textContent(),/01\.02–01\.03/);
  assert.match(await page.locator('[data-event-calendar=burning]').textContent(),/12\.28–01\.03/);
  assert.deepEqual(errors,[]);
  await page.evaluate(()=>{history.replaceState(null,'',location.pathname);window.scrollTo(0,0)});
  if([1440,390,320].includes(width))await page.screenshot({path:'event-qa-portal-'+width+'.png',fullPage:true});
  await context.close();
 }
 console.log('Event portal 320–1440px: four cards, images, rewards, anchor links, launch targets and KST calendar passed.');
}finally{await browser.close()}
