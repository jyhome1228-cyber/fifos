import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
const base=process.env.EVENT_QA_URL||'http://127.0.0.1:8765';
const errors=[];
try{
 for(const [name,viewport] of [['pc',{width:1440,height:960}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce',isMobile:name==='mobile',hasTouch:name==='mobile'});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.clock.setFixedTime(new Date('2026-12-26T03:00:00Z'));
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.portal-event-links a').count(),4);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(base+'/events/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.event-cards .event-feature').count(),4);
  assert.equal(await page.locator('.event-jumps a').count(),4);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'event-qa-'+name+'-portal.png',fullPage:true});
  await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
  const local=page.locator('[data-account-action="local"]'),newCareer=page.locator('[data-action="new"]');
  await local.or(newCareer).first().waitFor({timeout:45000});
  if(await local.isVisible())await local.click();
  await newCareer.click({timeout:45000});
  await page.locator('#manager').fill('이벤트 QA');
  const button=label=>page.getByRole('button',{name:label,exact:true}).click({timeout:30000});
  await button('프로필 선택');
  await page.getByRole('button',{name:/마커스 휘트필드/}).click();
  await button('감독 선택 완료');
  await page.getByRole('button',{name:/잉글랜드 4개 리그/}).click();
  await button('국가 선택 완료');
  await page.getByRole('button',{name:/잉글랜드 3부 리그/}).click();
  await button('리그 선택 완료');
  await page.getByRole('button',{name:/애슈본 FC/}).click();
  await button('이 구단 선택');await button('커리어 시작');
  await page.locator('#desk-gift').click({timeout:30000});
  await page.locator('#gift-box .gift-weekend').getByText('오늘 지급 완료').waitFor({timeout:30000});
  assert.equal(await page.locator('#gift-box .gift-event').count(),3);
  assert.equal(await page.locator('#gift-box .gift-steps>div').count(),4);
  assert.ok(await page.locator('#gift-box').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().width<=innerWidth));
  await page.screenshot({path:'event-qa-'+name+'-game.png'});
  await page.getByRole('button',{name:'닫기',exact:true}).click();
  // Accelerated attendance fixture; production time progression is exercised by events-four.test.cjs.
  await page.evaluate(()=>{
   const c=state.career,r=ClubDesk.load(c);
   r.last=Date.now()-ClubDesk.step;
   ClubDesk.advance(r,Date.now(),ClubDesk.step,()=>.5);
   localStorage.setItem(ClubDesk.key(c),JSON.stringify(r));
  });
  await page.locator('#desk-gift').click();
  const claim=page.locator('#gift-box [data-claim]');
  await page.getByRole('button',{name:'티켓 6장 모두 받기',exact:true}).waitFor();
  await claim.click();
  await page.locator('#gift-box [role=status]').getByText('수령 완료').waitFor();
  const saved=await page.evaluate(()=>({gift:state.career.giftTickets,weekend:state.career.eventCampaigns.weekendTickets,total:FIFOSPlayerPacks.earned(state.career).total}));
  assert.deepEqual(saved,{gift:6,weekend:10,total:19});
  await page.reload({waitUntil:'domcontentloaded'});
  if(await local.isVisible().catch(()=>false))await local.click();
  await page.getByText('이벤트 QA',{exact:false}).first().waitFor({timeout:30000});
  if(!await page.locator('#desk-gift').isVisible())await page.getByText('이벤트 QA',{exact:false}).first().click();
  await page.locator('#desk-gift').click({timeout:30000});
  await page.locator('#gift-box .gift-weekend').getByText('오늘 지급 완료').waitFor();
  assert.ok(await page.locator('#gift-box [data-claim]').isDisabled());
  assert.deepEqual(await page.evaluate(()=>({gift:state.career.giftTickets,weekend:state.career.eventCampaigns.weekendTickets,total:FIFOSPlayerPacks.earned(state.career).total})),saved);
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PC/mobile event UI and local career reward persistence passed.');
}finally{await browser.close();}
