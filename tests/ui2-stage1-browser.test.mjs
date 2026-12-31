import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
const result=[],components=[],errors=[];
page.on('pageerror',e=>errors.push(String(e)));
const button=name=>page.getByRole('button',{name,exact:true});
try{
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]');
 await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click({timeout:30000});
 await page.locator('[data-action="new"]').click({timeout:45000});
 await page.locator('#manager').fill('UI 2.0 QA');
 await button('프로필 선택').click();
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await page.locator('.onboarding-step-1 [data-action=next]').click();
 await page.getByRole('button',{name:/애슈본 FC/}).click({timeout:45000});
 await button('이 구단 선택').click();
 await button('커리어 시작').click();
 await page.locator('.focus-home').waitFor({timeout:30000});
 await button('영입').click();
 await page.locator('.scout-result').first().waitFor({timeout:30000});
 await button('예산 이내').click();
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});
  const geometry=await page.evaluate(()=>{
   const row=document.querySelector('.tm-result-row'),watch=row?.querySelector('.tm-watch'),form=document.querySelector('.scout-query');
   const style=e=>e?getComputedStyle(e):null;
   return {token:style(document.body).getPropertyValue('--fe-ui-radius').trim(),rowRadius:style(row)?.borderRadius,watchRadius:style(watch)?.borderRadius,form:form?.getBoundingClientRect().toJSON(),wide:document.documentElement.scrollWidth};
  });
  assert.equal(geometry.token,'4px');assert.equal(geometry.rowRadius,'0px');assert.equal(geometry.watchRadius,'4px');
  assert.ok(geometry.form.left>=-1 && geometry.form.right<=width+1,'Search form outside viewport');
  const inspect=async(selector)=>page.locator(selector).first().evaluate(e=>{
   const s=getComputedStyle(e),r=e.getBoundingClientRect();
   return {radius:s.borderRadius,font:s.fontSize,height:r.height,background:s.backgroundColor,border:[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth],left:r.left,right:r.right};
  });
  const search=await inspect('.tm-search-submit'),select=await inspect('.scout-query select'),field=await inspect('.scout-query input[type=search]');
  const tab=await inspect('.hub-nav button.active');
  for(const c of [search,select,field]){assert.equal(c.radius,'4px');assert.equal(new Set(c.border).size,1);assert.ok(c.height>=(width<761?43:39));assert.ok(c.left>=-1&&c.right<=width+1);}
  assert.equal(search.background,'rgb(23, 56, 84)');assert.equal(search.font,'14px');
  assert.equal(select.font,width<761?'16px':'14px');assert.equal(tab.radius,'4px');
  await button('상세 검색').click();
  await page.locator('#tm-limits').waitFor({state:'visible'});
  const advanced=await inspect('#tm-limits');
  assert.equal(advanced.radius,'4px');assert.equal(new Set(advanced.border).size,1);
  assert.ok(advanced.left>=-1&&advanced.right<=width+1);
  await page.screenshot({path:'ui2-stage1-components-'+width+'.png'});
  await button('상세 검색').click();
  components.push({width,search,select,field,tab,advanced});
  let mode=null;
  const candidates=page.locator('.scout-result:not(.scout-legend)');
  for(let n=0;n<Math.min(await candidates.count(),12);n++){
   await candidates.nth(n).click();
   const dialog=page.locator('dialog.tm-market-dialog[open]');
   await dialog.waitFor();
   const offer=dialog.locator('[data-bid="80"]').filter({hasText:'협상'});
   if(await offer.count()&&await offer.isEnabled()){await offer.click();mode='80%';break;}
   await dialog.getByRole('button',{name:'닫기',exact:true}).click();
  }
  if(!mode){
   await candidates.first().click();
   const dialog=page.locator('dialog.tm-market-dialog[open]');
   await dialog.locator('[data-offer-fee]').fill('1');
   await dialog.locator('[data-bid="offer"]').click();
   mode='custom low offer';
  }
  const notice=page.locator('dialog.fe-transfer-response[open]');
  await notice.waitFor({timeout:20000});
  assert.match(await notice.innerText(),/영입 제안이 거절되었습니다/);
  assert.match(await notice.innerText(),/구단 역제안/);
  const modal=await notice.evaluate(e=>{
   const b=e.querySelector('.fe-decision-primary'),s=getComputedStyle(e),c=getComputedStyle(b);
   return {rect:e.getBoundingClientRect().toJSON(),radius:s.borderRadius,border:[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth],button:{color:c.backgroundColor,font:c.fontSize,height:b.getBoundingClientRect().height}};
  });
  assert.ok(modal.rect.left>=-1&&modal.rect.right<=width+1,'Dialog outside viewport');
  assert.equal(modal.radius,'4px');assert.equal(new Set(modal.border).size,1);assert.equal(modal.button.font,'14px');assert.ok(modal.button.height>=43);
  assert.equal(modal.button.color,'rgb(23, 56, 84)');
  await page.screenshot({path:'ui2-stage1-'+width+'.png'});
  await notice.getByRole('button',{name:'협상 조건 확인'}).click();
  const marketDialog=page.locator('dialog.tm-market-dialog[open]');
  const balance=(await marketDialog.locator('.bid-box').innerText()).match(/보유 ([\d,]+) EP/)?.[1];
  await marketDialog.getByRole('button',{name:'철회',exact:true}).click();
  assert.equal((await marketDialog.locator('.bid-box').innerText()).match(/보유 ([\d,]+) EP/)?.[1],balance);
  await marketDialog.getByRole('button',{name:'닫기',exact:true}).click();
  result.push({width,mode,geometry,modal,balance});
 }
 // Real league table screen; avoid altering any career state.
 await button('홈').click();
 await page.locator('[data-tab="standings"]').filter({hasText:'리그 순위'}).first().click();
 await page.locator('table.standing-table').first().waitFor();
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});
  const table=await page.locator('table.standing-table').first().evaluate(e=>{
   const th=e.querySelector('th'),td=e.querySelector('td');
   return {headerFont:getComputedStyle(th).fontSize,bodyFont:getComputedStyle(td).fontSize,radius:getComputedStyle(td).borderRadius,container:e.parentElement.getBoundingClientRect().toJSON()};
  });
  assert.equal(table.headerFont,'12px');assert.equal(table.bodyFont,width<761?'12px':'14px');assert.equal(table.radius,'0px');
  assert.ok(table.container.left>=-1&&table.container.right<=width+1);
  components.find(c=>c.width===width).table=table;
  await page.screenshot({path:'ui2-stage1-table-'+width+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log('UI 2.0 component QA',JSON.stringify(components));
 console.log('UI 2.0 responsive QA',JSON.stringify(result));
}finally{
 writeFileSync('ui2-stage1-qa.json',JSON.stringify({result,components,errors},null,2));
 if(result.length!==3)await page.screenshot({path:'ui2-stage1-failed.png'}).catch(()=>{});
 await browser.close();
}
