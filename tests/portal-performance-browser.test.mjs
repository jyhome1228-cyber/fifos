import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true});
const corePath='/public/assets/fonts/ForzaPortalSans-core.woff2';
const fullPath='/public/assets/fonts/PretendardVariable.woff2';
const auditPath='/data/portrait-clips.json';
const tracked=page=>{const paths=[];page.on('request',r=>paths.push(new URL(r.url()).pathname));return paths};
const bytes=async(page,path)=>{const res=await page.request.get(base+path);assert.ok(res.ok(),path);return (await res.body()).length};
try{
 for(const [width,dpr] of [[1440,1],[390,2],[320,1]]){
  const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:dpr,isMobile:width<=390,hasTouch:width<=390,reducedMotion:'reduce'});
  const page=await context.newPage(),requests=tracked(page);
  await page.goto(base+'/',{waitUntil:'load'});
  await page.evaluate(async()=>{await document.fonts.load('400 15px "Forza Portal Sans"','포르자일레븐');await document.fonts.ready});
  const original=await bytes(page,fullPath),core=await bytes(page,corePath);
  assert.ok(core<320000&&core<original*.18,{core,original});
  assert.equal(requests.filter(p=>p===corePath).length,1,'core font requested once');
  assert.ok(!requests.includes(fullPath),'rare-glyph original font not needed on ordinary homepage');
  const slides=page.locator('.hero .visual img');
  assert.equal(await slides.count(),3);
  for(const i of [1,2]){assert.equal(await slides.nth(i).getAttribute('src'),null);assert.ok(await slides.nth(i).getAttribute('data-srcset'));}
  const first=await slides.first().evaluate(async el=>{await el.decode();return el.currentSrc});
  assert.ok(first.includes('/portal-optimized/campaign-manager-'),first);
  const side=await page.locator('.portal-aside img').evaluateAll(async es=>Promise.all(es.map(async e=>{await e.decode();return e.currentSrc})));
  const firstImages=[first,...side].map(u=>new URL(u).pathname);
  assert.ok(firstImages.every(p=>p.includes('/portal-optimized/')),JSON.stringify(firstImages));
  const initialHeroBytes=(await Promise.all(firstImages.map(p=>bytes(page,p)))).reduce((a,b)=>a+b,0);
  const originalHeroBytes=(await Promise.all(['/public/assets/brand/campaign-manager.webp','/public/assets/match-scenes/fans-arrival.webp','/public/assets/brand/campaign-welcome.webp'].map(p=>bytes(page,p)))).reduce((a,b)=>a+b,0);
  assert.ok(initialHeroBytes<originalHeroBytes*.6,{initialHeroBytes,originalHeroBytes});
  for(const i of [1,2]){
   await page.locator('.hero .bars button').nth(i).click();
   await page.locator('.hero[data-slide="'+i+'"]').waitFor();
   assert.ok(await slides.nth(i).evaluate(e=>e.naturalWidth>0&&e.complete));
   assert.ok(await slides.nth(i).getAttribute('src'));
  }
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(overflow<=1,overflow);
  // Rare glyph still resolves via the intact, original font rather than a missing character.
  await page.evaluate(async()=>{await document.fonts.load('400 15px "Forza Portal Sans"','힣');});
  assert.ok(requests.includes(fullPath),'rare glyph requests original WOFF2');
  console.log('Portal load budget:',width+'px @'+dpr+'x',JSON.stringify({fontBefore:original,fontAfter:core,heroBefore:originalHeroBytes,heroAfter:initialHeroBytes}));
  await context.close();
 }
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 const page=await context.newPage(),requests=tracked(page);
 await page.goto(base+'/database/#clubs/ENG3',{waitUntil:'domcontentloaded'});
 await page.locator('.club-card').first().waitFor();
 assert.ok(!requests.includes(auditPath),'club directory must not load portrait audit');
 const auditSize=await bytes(page,auditPath);assert.ok(auditSize>1000000);
 await page.locator('[data-nav=leagues]').click();await page.locator('.page-top h1').waitFor();
 assert.ok(!requests.includes(auditPath),'league list must not load portrait audit');
 await page.locator('[data-nav=players]').click();await page.locator('.player-card').first().waitFor();
 assert.equal(requests.filter(p=>p===auditPath).length,1);
 await page.locator('.player-card').first().click();await page.locator('#player-dialog[open]').waitFor();
 await page.locator('#close-player').click();
 await page.locator('[data-nav=clubs]').click();await page.locator('.club-card').first().waitFor();
 await page.locator('.club-card').first().click();await page.locator('.pitch-node').first().waitFor();
 assert.equal(requests.filter(p=>p===auditPath).length,1,'portrait audit reused');
 console.log('Directory:',JSON.stringify({initialAuditBefore:auditSize,initialAuditAfter:0,requestsOnPortraitNavigation:1}));
 await context.close();
 // A deep player route still renders even if the optional audit cannot load.
 const failure=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await failure.route('**/portrait-clips.json?*',r=>r.abort());
 await failure.goto(base+'/database/#players/ENG3');
 await failure.locator('.player-card').first().waitFor();
 await failure.locator('.player-card').first().click();
 await failure.locator('#player-dialog[open]').waitFor();
 await failure.close();
 console.log('Portal performance: responsive images, deferred slides, core/fallback font, lazy portrait metadata and failure fallback passed.');
}finally{await browser.close()}
