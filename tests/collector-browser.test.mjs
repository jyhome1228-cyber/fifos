import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.env.COLLECTOR_QA_DEVICE==='mobile',base=(process.env.COLLECTOR_QA_URL||'http://127.0.0.1:8765').replace(/\/$/,'');
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
const click=s=>page.locator(s).click({timeout:30000}),button=s=>page.getByRole('button',{name:s,exact:true}).click({timeout:30000});
const photo=s=>page.screenshot({path:'collector-'+(mobile?'mobile':'pc')+'-'+s+'.png'});
const width=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow');
const menu=async()=>{await button('전체 메뉴');await click('dialog.career-map [data-tab="legend-catalog"]');await page.locator('.legend-catalog-grid').waitFor({timeout:45000});};
const checkCard=async(kind, name)=>{
 const cards=page.locator('.legend-catalog-grid .fe-card[data-edition="'+kind+'"]');
 const card=(name?cards.filter({hasText:name}):cards).first();
 await card.waitFor();await card.scrollIntoViewIfNeeded();
 assert.ok(await card.evaluate(async e=>{const images=[...e.querySelectorAll('img')];for(const i of images)await i.decode();return images.length===2&&images.every(i=>i.naturalWidth>0)&&getComputedStyle(e).getPropertyValue('--collector-edge').trim().length>0&&e.getBoundingClientRect().width>90;}));
 const visual=await card.evaluate(e=>{
  const w=e.getBoundingClientRect().width, art=e.querySelector('.card-frame'), rating=e.querySelector('.card-rating strong'), badge=e.querySelector('.card-edition-mark'), portrait=e.querySelector('.card-portrait');
  return {frame:getComputedStyle(art).display,rating:parseFloat(getComputedStyle(rating).fontSize)/w,badge:badge.getBoundingClientRect().width/w,mask:getComputedStyle(portrait).maskImage,series:e.dataset.series,portrait:portrait.getBoundingClientRect().width/w,asset:badge.getAttribute("src"),filter:getComputedStyle(portrait).filter};
 });
 assert.equal(visual.frame,'none','premium card must not show the duplicate generic frame');
 assert.ok(visual.rating>=.15&&visual.rating<=.20,'rating should leave the portrait space');
 assert.ok(visual.badge>=.18&&visual.badge<=.21,'edition badge should remain compact');
 assert.ok(visual.asset.endsWith('/collector-'+visual.series+'.svg'),'each series uses its own cast badge');
 assert.ok(visual.portrait>=.86&&visual.portrait<=.93,'portrait must have room above the head');
 assert.equal(visual.filter,'none','do not erase hair or white shirts with a global luminance filter');
 if(visual.series==='pioneers')assert.ok(visual.mask.includes('3%')&&visual.mask.includes('13%'),'sepia edges only receive narrow feathering');
 else if(kind==='legend')await card.locator('canvas.collector-matte-canvas').waitFor({timeout:20000});
};
try{
 await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]'),start=page.locator('[data-action="new"]').first();
 await local.or(start).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click();
 await start.click({timeout:45000});await page.locator('#manager').fill('컬렉터 QA');
 await button('프로필 선택');await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await button('감독 선택 완료');await page.getByRole('button',{name:/잉글랜드 4개 리그/}).click();
 await button('국가 선택 완료');await click('[data-league="ENG3"]');await button('리그 선택 완료');
 await page.getByRole('button',{name:/애슈본 FC/}).click();await button('이 구단 선택');await button('커리어 시작');
 await page.locator('.sp-hub-grid').waitFor({timeout:45000});
 await menu();assert.match(await page.locator('.legend-catalog-head').innerText(),/0 \/ 418/);
 assert.match(await page.locator('.legend-catalog-summary').innerText(),/148명/);
 assert.match(await page.locator('.legend-catalog-summary').innerText(),/270명/);
 await click('[data-legend-series="ballon"]');await checkCard('legend');await width();await photo('legend');
 await page.locator('.legend-catalog-card').first().click();await page.locator('.legend-profile-dialog[open] .fe-card[data-edition="legend"]').waitFor();await photo('legend-profile');await click('[data-legend-close]');
 for(const series of ['legend','red','lost-nations','moment']){
  await click('[data-legend-series="'+series+'"]');await checkCard('legend');await width();await photo(series);
 }
 await click('[data-legend-series="pioneers"]');await checkCard('legend','윌리엄 애시퍼드');await photo('pioneers-feathered');
 await click('[data-legend-series="star-challenger"]');await checkCard('challenger');
 assert.match(await page.locator('.legend-catalog-result').innerText(),/270명/);await width();await photo('star');
 assert.equal(await page.locator('[data-legend-club] option').count(),16);
 await page.locator('[data-legend-club]').selectOption('SC-01');assert.equal(await page.locator('.legend-catalog-card').count(),18);
 await page.locator('.legend-catalog-card').first().click();await page.locator('.legend-profile-dialog[open] .fe-card[data-edition="challenger"]').waitFor();
 assert.match(await page.locator('.legend-profile-meta').innerText(),/소속 구단/);await photo('star-profile');await click('[data-legend-close]');
 await page.locator('[data-legend-owned]').check();assert.equal(await page.locator('.legend-catalog-card').count(),0);await page.locator('[data-legend-owned]').uncheck();
 await page.locator('[data-legend-club]').selectOption('all');
 await button('선수팩');await page.locator('[data-pack-open="star-challenger"]').waitFor({timeout:45000});
 await click('[data-pack-open="star-challenger"]');await page.locator('#pack-reveal[open] .fe-card[data-edition="challenger"]').first().waitFor({timeout:30000});
 await page.locator('#pack-reveal[open] [data-pack-close]').last().waitFor({timeout:30000});await photo('reward');
 await page.locator('#pack-reveal[open] [data-pack-close]').last().click();
 await menu();await click('[data-legend-series="star-challenger"]');
 if(!await page.locator('[data-legend-owned]').isChecked())await page.locator('[data-legend-owned]').check();
 assert.equal(await page.locator('.legend-catalog-card').count(),1);
 assert.match(await page.locator('.legend-card-status').innerText(),/보유 중/);
 assert.match(await page.locator('.legend-catalog-head').innerText(),/1 \/ 418/);
 await checkCard('challenger');await width();await photo('owned');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({base,device:mobile?'mobile':'pc',total:418,legend:148,challenger:270,clubFilters:15,openedAndOwned:1,passed:true}));
}finally{await photo('final').catch(()=>{});await browser.close();}
