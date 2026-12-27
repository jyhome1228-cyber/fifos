import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const device=process.env.TROPHY_QA_DEVICE||'pc';
const base=(process.env.TROPHY_QA_URL||'https://forzaeleven.com').replace(/\/$/,'');
const viewport=device==='mobile'?{width:390,height:844}:{width:1440,height:960};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport,isMobile:device==='mobile',hasTouch:device==='mobile',reducedMotion:'reduce'});
const button=name=>page.getByRole('button',{name,exact:true}).click({timeout:30000});
const click=sel=>page.locator(sel).click({timeout:30000});
const ids=['ENG1','ENG2','ENG3','ENG4','GER1','GER2','FRA1','FRA2','ITA1','ITA2'];
const cups=['ENG-CUP','GER-CUP','FRA-CUP','ITA-CUP','CEC','CONF'];
const errors=[];
page.on('pageerror',e=>errors.push(String(e)));
const photo=stage=>page.screenshot({path:'trophy-qa-'+device+'-'+stage+'.png'});
async function inspect(locator,id){
 await locator.waitFor({state:'visible',timeout:30000});
 const value=await locator.evaluate(async img=>{
  await img.decode();
  const box=img.getBoundingClientRect(),head=img.closest('.league-trophy-header,.cup-art-banner'),h=head?.getBoundingClientRect();
  const copy=head?.querySelector('.league-trophy-copy,.cup-art-copy')?.getBoundingClientRect();
  return {src:img.currentSrc,natural:img.naturalWidth,w:box.width,h:box.height,contained:!h||(box.left>=h.left-1&&box.right<=h.right+1),separated:!copy||copy.right<=box.left+2};
 });
 assert.ok(value.src.includes('/trophies/'+id+'-3D.webp'),id+' source '+value.src);
 assert.ok(value.natural>=640&&value.w>=60&&value.h>=70,id+' visible '+JSON.stringify(value));
 assert.ok(value.contained&&value.separated,id+' layout '+JSON.stringify(value));
 console.log(device,id,value);
}
try{
 await page.goto(base+'/game/?trophy-qa=1',{waitUntil:'domcontentloaded'});
 await page.locator('link[href*="cup-trophy-art.css?v=2-league3d1"]').waitFor({state:'attached'});
 const local=page.locator('[data-account-action="local"]'),newCareer=page.locator('[data-action="new"]').first();
 await local.or(newCareer).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click();
 await newCareer.click({timeout:45000});
 await page.locator('#manager').fill('트로피 QA');
 await button('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await button('감독 선택 완료');
 await page.getByRole('button',{name:/잉글랜드 4개 리그/}).click();
 await button('국가 선택 완료');
 await click('[data-league="ENG3"]');
 await button('리그 선택 완료');
 await page.getByRole('button',{name:/애슈본 FC/}).click();
 await button('이 구단 선택');
 await button('커리어 시작');
 await page.locator('.sp-hub-grid .sp-hub-card').first().waitFor({timeout:45000});
 await inspect(page.locator('.sp-hub-trophy[src*="LEGENDARY-3D.webp"]'),'LEGENDARY');
 await inspect(page.locator('.sp-hub-trophy[src*="STAR-CHALLENGER-3D.webp"]'),'STAR-CHALLENGER');
 await button('경기');
 await button('리그 순위');
 await inspect(page.locator('.league-display-trophy'),'ENG3');
 await photo('rank');
 await button('전체 리그 · 승강제');
 for(const id of ids){
  await click('[data-world-league="'+id+'"]');
  await inspect(page.locator('.world-table .league-display-trophy'),id);
 }
 await photo('world');
 const reg=page.locator('.league-cabinet:not(.cup-cabinet)');
 await reg.locator('> summary').click();
 const leagueArt=reg.locator('.league-cabinet-art');
 assert.equal(await leagueArt.count(),10);
 const owned=await leagueArt.evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{await img.decode();return {src:img.currentSrc,w:img.naturalWidth};})));
 assert.ok(ids.every(id=>owned.some(x=>x.src.includes('/'+id+'-3D.webp')&&x.w===768)));
 await photo('cabinet');
 const cupCabinet=page.locator('.cup-cabinet');
 await cupCabinet.locator('> summary').click();
 assert.equal(await cupCabinet.locator('.cup-cabinet-art').count(),8);
 assert.match(await cupCabinet.locator('> summary').innerText(),/8대회/);
 await button('국내 컵');
 for(const id of cups.slice(0,4)){
  await click('[data-cup="'+id.slice(0,3)+'"]');
  await inspect(page.locator('.cup-display-trophy'),id);
 }
 await photo('domestic');
 await button('유럽 대항전');
 for(const id of cups.slice(4))await inspect(page.locator('.cup-display-trophy[src*="/'+id+'-3D.webp"]'),id);
 await photo('europe');
 assert.deepEqual(errors,[]);
 console.log('PASS: all 18 trophy assets, standings, domestic and European screens, 10 league and 8 cup cabinet entries.');
}finally{await browser.close();}
