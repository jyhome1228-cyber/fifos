import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const width=Number(process.argv[2]||1440);
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width,height:900},isMobile:width<761,hasTouch:width<761,reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
const click=async s=>page.locator(s).click({timeout:30000});
const btn=name=>page.getByRole('button',{name,exact:true});
try{
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]');await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:45000});if(await local.isVisible())await local.click();
 await click('[data-action="new"]');await page.locator('#manager').fill('Honours QA '+width);
 await btn('프로필 선택').click();await page.getByRole('button',{name:/마커스 휘트필드/}).click();await click('.onboarding-step-1 [data-action=next]');
 await page.getByRole('button',{name:/애슈본 FC/}).click({timeout:45000});await btn('이 구단 선택').click();await btn('커리어 시작').click();
 await page.locator('.focus-home').waitFor({timeout:30000});

 await click('.s8-office [data-tab="club"]');
 await page.locator('.manager-hall').waitFor({timeout:30000});
 // A synthetic earned badge in the isolated local QA career exercises real equip/save handlers.
 await page.evaluate(()=>{const c=state.career,next={...c,earnedBadges:['first']};core.update(careerStorage(),c,next);state.career=next;readSaves();render();});
 const hall=page.locator('.manager-hall'); await hall.locator('.award-panel>summary').click();
 const data=await hall.evaluate(e=>{
  const cards=[...e.querySelectorAll('.hall-podium>.hall-category')],rows=[...e.querySelectorAll('.award-row')];
  const rects=cards.map(n=>({x:n.offsetLeft,y:n.offsetTop,w:n.offsetWidth,h:n.offsetHeight}));
  return {cards:cards.length,columns:getComputedStyle(e.querySelector('.hall-podium')).gridTemplateColumns.split(' ').length,rects,awardRows:rows.length,awardColumns:getComputedStyle(e.querySelector('.award-grid')).gridTemplateColumns.split(' ').length,overflow:document.documentElement.scrollWidth-innerWidth};
 });
 assert.equal(data.cards,4);assert.equal(data.columns,width<=680?2:4);assert.equal(data.awardRows,6);assert.equal(data.awardColumns,width<=900?1:2);assert.ok(data.overflow<=1,JSON.stringify(data));
 assert.equal(new Set(data.rects.map(r=>r.h)).size,1);assert.equal(new Set(data.rects.map(r=>r.y)).size,width<=680?2:1);
 await hall.locator('.hall-overview').screenshot({path:'honours-overview-'+width+'.png'});
 await hall.locator('.award-panel').screenshot({path:'honours-awards-'+width+'.png'});
 const equip=hall.locator('[data-manager-award="first"]');await equip.click();assert.equal(await equip.getAttribute('aria-pressed'),'true');assert.equal(await page.evaluate(()=>core.read(careerStorage()).find(x=>x.id===state.career.id).managerBadge),'first');
 await equip.click();assert.equal(await equip.getAttribute('aria-pressed'),'false');
 await hall.locator('.league-cabinet:not(.award-panel):not(.cup-cabinet)>summary').click();
 await hall.locator('.cup-cabinet>summary').click();
 assert.ok(await hall.locator('.title-grid').first().isVisible());assert.ok(await hall.locator('.cup-cabinet .title-grid').isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);console.log('HONOURS_QA',JSON.stringify({width,...data,equipSaved:true,cabinetsOpened:true,errors}));
}finally{await browser.close();}
