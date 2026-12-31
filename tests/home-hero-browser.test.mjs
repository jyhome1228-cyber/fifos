import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const paths=['/guide/','/guide/#season','/guide/#start'];
const titles=['당신의 선택이','하부 리그에서','첫 시즌,'];
const errors=[];
async function open(page){
 page.on('pageerror',error=>errors.push(String(error)));
 const res=await page.goto(base+'/',{waitUntil:'domcontentloaded'});assert.ok(res.ok());
 await page.locator('.hero .visual img.on').evaluate(el=>el.decode().catch(()=>{}));
}
async function state(page,i){
 await page.locator('.hero[data-slide="'+i+'"]').waitFor({state:'visible'});
 assert.equal(await page.locator('.hero .bars button[aria-pressed=true]').count(),1);
 assert.equal(await page.locator('.hero .visual img.on').count(),1);
 const controls=await page.locator('.hero .controls button').evaluateAll(buttons=>buttons.map(b=>{
  const s=getComputedStyle(b),r=b.getBoundingClientRect();
  return {edges:[s.borderTop,s.borderRight,s.borderBottom,s.borderLeft],radius:parseFloat(s.borderRadius),
   left:r.left,right:r.right,height:r.height,overflow:b.scrollWidth-b.clientWidth};
 }));
 assert.equal(controls.length,4);
 for(const [index,b] of controls.entries()){
  assert.ok(b.height>=44&&b.radius===4&&b.overflow<=1,JSON.stringify(b));
  assert.equal(new Set(b.edges).size,1,'A slide button has an open or mismatched edge');
  assert.match(b.edges[0],/^1px solid/);
  if(index)assert.ok(b.left-controls[index-1].right>=3.9,'Keep adjacent targets separate');
 }
 assert.ok((await page.locator('.hero .story strong').textContent()).startsWith(titles[i]));
 if(i===2)assert.match(await page.locator('.hero-desc').innerText(),/잉글랜드 3부 18개 구단/);
 const secondary=await page.locator('#hero-secondary').getAttribute('href');
 assert.equal(new URL(secondary,base+'/').href,base+paths[i]);
 const events=await page.locator('.hero-events').getAttribute('href');
 assert.equal(new URL(events,base+'/').pathname,'/events/');
 const game=page.locator('.hero .play[data-game-launch]');
 assert.equal(new URL(await game.getAttribute('href'),base+'/').pathname,'/game/');
 assert.equal(await game.getAttribute('target'),'forzaeleven-game');
 assert.ok(await page.locator('.hero .visual img.on').evaluate(el=>el.naturalWidth>0));
}
async function layout(page,w){
 const result=await page.locator('.portal-hero-grid').evaluate(g=>{
  const h=g.querySelector('.hero'),c=h.querySelector('.copy'),v=h.querySelector('.visual'),controls=h.querySelector('.controls'),actions=h.querySelector('.actions');
  const r=h.getBoundingClientRect(),cr=c.getBoundingClientRect(),vr=v.getBoundingClientRect(),ct=controls.getBoundingClientRect(),ar=actions.getBoundingClientRect();
  return {overflow:document.documentElement.scrollWidth-innerWidth,heroOverflow:h.scrollWidth-h.clientWidth,copyBottom:cr.bottom,controlTop:ct.top,actionBottom:ar.bottom,heroBottom:r.bottom,visualBottom:vr.bottom,copyTop:cr.top,controlBottom:ct.bottom,buttonHeight:Math.min(...[...h.querySelectorAll('.controls button,.actions a')].map(e=>e.getBoundingClientRect().height)),activeFit:getComputedStyle(v.querySelector('img.on')).objectFit};
 });
 assert.ok(result.overflow<=1 && result.heroOverflow<=1 && result.copyBottom<=result.controlTop+1 && result.actionBottom<=result.controlTop+1 && result.controlBottom<=result.heroBottom+1 && result.buttonHeight>=43,JSON.stringify({w,...result}));
 if(w<=760)assert.ok(result.visualBottom<=result.copyTop+1 && result.activeFit==='contain',JSON.stringify(result));
 assert.equal(await page.locator('.portal-aside .event-teaser').count(),2);
 assert.equal(await page.locator('.portal-event-links a').count(),4);
}
try{
 for(const w of [1440,1280,1024,768,760,390,320]){
  const page=await browser.newPage({viewport:{width:w,height:900},reducedMotion:'reduce',isMobile:w<=390,hasTouch:w<=390});
  await open(page);
  assert.equal(await page.locator('.hero .pause').getAttribute('aria-label'),'자동 전환 재생');
  for(let i=0;i<3;i++){
   await page.locator('.hero .bars button').nth(i).click();
   await state(page,i);await layout(page,w);
   if(w===1440||w===390||w===320)await page.screenshot({path:'home-hero-qa-'+w+'-slide-'+i+'.png'});
  }
  if(w===390){
   await page.locator('.hero .visual').evaluate(el=>{
    el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[new Touch({identifier:1,target:el,clientX:250,clientY:50})]}));
    el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[new Touch({identifier:1,target:el,clientX:100,clientY:55})]}));
   });
   await state(page,0);
  }
  if(w===1440||w===390){
   const popupPromise=page.waitForEvent('popup');
   await page.locator('.hero .play').click();
   const popup=await popupPromise;await popup.waitForURL('**/game/');
   await popup.close();
  }
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 await page.clock.install();
 await open(page);
 await page.mouse.move(0,0);
 await page.clock.runFor(8100);await state(page,1);
 await page.locator('.hero .pause').click();await page.mouse.move(0,0);
 assert.equal(await page.locator('.hero .pause').getAttribute('aria-label'),'자동 전환 재생');
 await page.clock.runFor(16000);await state(page,1);
 await page.locator('.hero .pause').click();await page.mouse.move(0,0);
 await page.clock.runFor(8100);await state(page,2);
 // Hover suspends rotation, even when playback is enabled.
 await page.locator('.hero .copy').hover();await page.clock.runFor(16000);await state(page,2);
 await page.locator('.hero .bars button').nth(2).focus();
 await page.keyboard.press('ArrowRight');await state(page,0);
 await page.clock.runFor(16000);await state(page,0);
 await page.close();
 assert.deepEqual(errors,[]);
 console.log('Home hero: 320–1440px, all three slides, persistent launch/event links, touch, keyboard, autoplay and pause passed.');
}finally{await browser.close();}
