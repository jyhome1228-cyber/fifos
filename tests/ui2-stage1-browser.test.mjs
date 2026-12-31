import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
const result=[],components=[],shell=[],errors=[];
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
 // Stage 3: navigate real career routes at all targeted viewport widths.
 const aligned=async(route,titleSelector)=>{
  const d=await page.evaluate(({route,titleSelector})=>{
   const nav=document.querySelector('.hub-nav'),content=document.querySelector('.career-content');
   const bar=document.querySelector('.focus-career-bar'),sub=document.querySelector('.focus-subnav');
   const target=document.querySelector(titleSelector),box=e=>e?.getBoundingClientRect().toJSON();
   const st=e=>e?getComputedStyle(e):null;
   return {route,viewport:innerWidth,nav:box(nav),bar:box(bar),content:box(content),gutter:parseFloat(st(content).paddingLeft),
    barGutter:parseFloat(st(bar).paddingLeft),subGutter:sub?parseFloat(st(sub).paddingLeft):null,sub:box(sub),
    tabs:[...nav.querySelectorAll('button')].map(e=>({label:e.innerText.trim(),rect:box(e),radius:st(e).borderRadius})),
    title:target?{text:target.textContent.trim(),font:st(target).fontSize,rect:box(target)}:null,
    selected:[...nav.querySelectorAll('.active')].length};
  },{route,titleSelector});
  assert.equal(d.tabs.length,5);assert.equal(d.selected,1);assert.ok(Math.abs(d.barGutter-d.gutter)<1);
  assert.ok(d.nav.left>=-1&&d.nav.right<=d.viewport+1);
  assert.ok(d.tabs.every(t=>t.rect.left>=-1&&t.rect.right<=d.viewport+1&&t.rect.height>=43&&t.radius==='4px'));
  assert.ok(Math.max(...d.tabs.map(t=>t.rect.width))-Math.min(...d.tabs.map(t=>t.rect.width))<2);
  if(d.sub)assert.ok(Math.abs(d.subGutter-d.gutter)<1);
  assert.ok(d.title&&d.title.text,'Missing actual page title: '+route);
  assert.equal(d.title.font,d.viewport<=800?'18px':'20px');
  assert.ok(d.title.rect.left>=-1&&d.title.rect.right<=d.viewport+1);
  shell.push(d);
 };
 for(const width of [1440,768,390,320]){
  await page.setViewportSize({width,height:900});
  await button('홈').click();
  await aligned('home','.focus-home .focus-match h1');
  await page.screenshot({path:'ui2-stage1-shell-home-'+width+'.png'});
  await button('선수단').click();
  await page.locator('.squad-menu-intro h1').waitFor();
  await aligned('squad','.squad-menu-intro h1');
  await page.screenshot({path:'ui2-stage1-shell-squad-'+width+'.png'});
  await page.locator('.focus-subnav [data-tab="training"]').click();
  await page.locator('.training-heading h1').waitFor();
  await aligned('training','.training-heading h1');
  await button('경기').click();
  await page.locator('.focus-subnav [data-tab="schedule"]').click();
  await aligned('schedule','.menu-intro h1');
  await page.locator('.focus-more').click();
  const menu=page.locator('dialog.focus-career-map[open]');
  await menu.waitFor();
  const rect=await menu.evaluate(e=>e.getBoundingClientRect().toJSON());
  assert.ok(rect.left>=-1&&rect.right<=width+1);
  await page.screenshot({path:'ui2-stage1-shell-menu-'+width+'.png'});
  await menu.locator('[data-tab="club"]').click();
  await page.locator('.club-heading h1').waitFor();
  await aligned('club','.club-heading h1');
  await button('영입').click();
  await page.locator('.market>h2').waitFor();
  await aligned('market','.market>h2');
  assert.equal(await page.locator('.focus-subnav').count(),0,'Single-route market should not duplicate page title');
  await page.screenshot({path:'ui2-stage1-shell-market-'+width+'.png'});
 }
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
  assert.equal(geometry.token,'4px');assert.equal(geometry.rowRadius,'4px');assert.equal(geometry.watchRadius,'4px');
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
   if(await offer.count()&&await offer.isEnabled()){
    await offer.click();
    if(await page.locator('dialog.fe-transfer-response[open]').count()){mode='80%';break;}
    // A below-threshold offer can now succeed. Withdraw it before testing rejection.
    await dialog.locator('[data-bid="cancel"]').click();
   }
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

 // Stage 4: fresh local careers per viewport, through the real transfer engine.
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',isMobile:width<761,hasTouch:width<761});
  p.on('pageerror',e=>errors.push(String(e)));
  try{
   await p.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
   const local=p.locator('[data-account-action="local"]');
   await local.or(p.locator('[data-action="new"]')).first().waitFor({timeout:45000});
   if(await local.isVisible())await local.click();
   await p.locator('[data-action="new"]').click({timeout:45000});
   await p.locator('#manager').fill('Transfer QA '+width);
   const btn=name=>p.getByRole('button',{name,exact:true});
   await btn('프로필 선택').click();
   await p.getByRole('button',{name:/마커스 휘트필드/}).click();
   await p.locator('.onboarding-step-1 [data-action=next]').click();
   await p.getByRole('button',{name:/애슈본 FC/}).click({timeout:45000});
   await btn('이 구단 선택').click();await btn('커리어 시작').click();
   await p.locator('.focus-home').waitFor({timeout:30000});
   await btn('영입').click();
   await p.locator('.scout-query [name="scope"]').selectOption('available');
   await p.locator('.scout-query [name="order"]').selectOption('fee');
   await btn('예산 이내').click();await btn('검색하기').click();
   const candidates=p.locator('.scout-result:not(.scout-legend)');
   await candidates.first().waitFor({timeout:30000});
   let d,offer;
   for(let n=0;n<Math.min(12,await candidates.count());n++){
    await candidates.nth(n).click();d=p.locator('dialog.tm-market-dialog[open]');
    await d.waitFor();offer=d.locator('[data-bid="100"]');
    if(await offer.count()&&await offer.isEnabled())break;
    await d.getByRole('button',{name:'닫기',exact:true}).click();
   }
   assert.ok(await offer.isEnabled(),'Affordable transfer not found');
   const name=await d.locator('.tm-player-summary h3').innerText();
   const before=Number((await d.locator('.bid-head').innerText()).match(/보유 ([\d,]+) EP/)[1].replaceAll(',',''));
   assert.equal(await d.locator('.tm-ability-preview>div').count(),3);
   const layout=await d.evaluate(e=>({rect:e.getBoundingClientRect().toJSON(),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,skills:e.querySelector('.tm-ability-preview').getBoundingClientRect().toJSON(),costs:e.querySelector('.bid-costs').getBoundingClientRect().toJSON()}));
   assert.ok(layout.rect.left>=-1&&layout.rect.right<=width+1&&layout.scrollWidth<=layout.clientWidth+1);
   assert.ok(layout.skills.top<layout.costs.top);
   await p.screenshot({path:'ui2-stage1-transfer-profile-'+width+'.png'});
   await d.locator('[data-market-profile]').click();
   const full=p.locator('dialog.squad-dialog[open]');
   await full.waitFor();
   assert.ok(await full.locator('.profile-card-stage .fe-card').count());
   assert.ok(await full.locator('.profile-abilities').evaluate(e=>e.nextElementSibling?.matches('.bid-box')));
   await p.screenshot({path:'ui2-stage1-transfer-full-'+width+'.png'});
   await full.locator('[data-action="close-player"]').click();
   if(!await d.isVisible()){await candidates.filter({hasText:name}).first().click();d=p.locator('dialog.tm-market-dialog[open]');}
   await d.locator('[data-offer-fee]').fill('1');await d.locator('[data-bid="offer"]').click();
   const rejected=p.locator('dialog.fe-transfer-response[open]');
   await rejected.waitFor({timeout:20000});
   assert.match(await rejected.innerText(),/영입 제안이 거절되었습니다/);
   await p.screenshot({path:'ui2-stage1-transfer-reject-'+width+'.png'});
   await rejected.getByRole('button',{name:'협상 조건 확인'}).click();
   assert.equal(Number((await d.locator('.bid-head').innerText()).match(/보유 ([\d,]+) EP/)[1].replaceAll(',','')),before);
   await d.locator('[data-bid="cancel"]').click();
   await d.locator('[data-bid="100"]').click();
   const possibleReject=p.locator('dialog.fe-transfer-response[open]');
   if(await possibleReject.isVisible())await possibleReject.getByRole('button',{name:'협상 조건 확인'}).click();
   await d.locator('[data-contract-years]').selectOption('3');
   assert.ok(await d.locator('[data-contract-wage]').inputValue());
   await p.screenshot({path:'ui2-stage1-transfer-terms-'+width+'.png'});
   await d.locator('[data-bid="sign"]').click();
   const tx=p.locator('#player-transaction[open]');
   await tx.waitFor();
   assert.match(await tx.innerText(),/선수 영입 확정/);
   const fee=Number((await tx.locator('.tx-facts>div').filter({has: p.locator('dt',{hasText:'이적료'})}).locator('dd').innerText()).replace(/[^0-9]/g,''));
   await p.screenshot({path:'ui2-stage1-transfer-confirm-'+width+'.png'});
   await tx.locator('[data-tx-confirm]').click();
   await p.locator('#player-transaction.tx-done[open]').waitFor({timeout:20000});
   assert.match(await tx.innerText(),/선수 영입 완료/);
   const after=Number((await tx.locator('.tx-balances .tx-balance').last().locator('b').innerText()).replace(/[^0-9]/g,''));
   assert.equal(after,before-fee);
   await p.screenshot({path:'ui2-stage1-transfer-success-'+width+'.png'});
   await tx.locator('[data-tx-ack]').click();
   assert.ok(await p.getByText(name,{exact:true}).count(),'New player absent from squad UI');
   console.log('UI 2.0 stage 4 transfer QA',JSON.stringify({width,name,fee,before,after,rejected:true,registered:true,layout}));
   // Stage 5: actual squad movement, pitch swap, formation, team and detailed tactics.
   await p.locator('.squad-board-grid').waitFor({timeout:30000});
   const rosterIds=()=>p.locator('.squad-board-row [data-squad-select]').evaluateAll(nodes=>nodes.map(n=>n.dataset.squadSelect));
   const roleIds=kind=>p.locator('[data-board-group="'+kind+'"] [data-squad-select]').evaluateAll(nodes=>nodes.map(n=>n.dataset.squadSelect));
   const total=await rosterIds();assert.equal(new Set(total).size,total.length);
   assert.equal((await roleIds('start')).length,11);
   assert.equal((await roleIds('bench')).length,7);
   assert.equal(await p.locator('.sq-group-metrics').count(),3);
   assert.ok(await p.locator('.sq-attributes').isVisible());
   await p.screenshot({path:'ui2-stage1-stage5-squad-'+width+'.png'});
   if(width<761)await p.locator('[data-board-drop="bench"]').click();
   const move=p.locator('[data-board-group="bench"] [data-squad-choose]:enabled').first();
   const incoming=await move.getAttribute('data-squad-choose');
   const initialStart=await roleIds('start');
   await move.click();
   const placement=p.locator('#squad-placement-dialog[open]');
   await placement.waitFor();
   assert.ok(await placement.locator('.s5-swap-source-portrait').isVisible());
   const option=placement.locator('[data-target^="start:"]').first();
   await option.waitFor();
   await p.screenshot({path:'ui2-stage1-stage5-placement-'+width+'.png'});
   await option.click();
   await p.locator('[data-board-group="start"] [data-squad-select="'+incoming+'"]').waitFor({state:'attached'});
   const postStart=await roleIds('start'),postBench=await roleIds('bench');
   assert.equal(postStart.length,11);assert.equal(postBench.length,7);
   assert.ok(postStart.includes(incoming)&&!postBench.includes(incoming));
   const outgoing=initialStart.find(id=>!postStart.includes(id));
   assert.ok(postBench.includes(outgoing),'Original starter not moved to bench');
   assert.deepEqual((await rosterIds()).sort(),total.sort());
   await p.screenshot({path:'ui2-stage1-stage5-squad-swapped-'+width+'.png'});
   await p.locator('.focus-subnav [data-tab="lineup"]').click();
   await p.locator('.tac-pitch-player').last().waitFor();
   assert.equal(await p.locator('.tac-pitch-player').count(),11);
   const initialFormation=await p.locator('.plan-picker summary b').innerText();
   await p.screenshot({path:'ui2-stage1-stage5-tactics-'+width+'.png'});
   const pitchBench=p.locator('.tac-bench-card').first();
   const pitchIncoming=await pitchBench.getAttribute('data-lineup-player');
   await pitchBench.click();
   const pitchTarget=p.locator('.tac-pitch-player.tac-swap-eligible').first();
   await pitchTarget.waitFor();
   const targetSlot=await pitchTarget.getAttribute('data-slot');
   const pitchOutgoing=await pitchTarget.getAttribute('data-drag-player');
   await pitchTarget.click();
   await p.locator('.tac-pitch-player[data-slot="'+targetSlot+'"][data-drag-player="'+pitchIncoming+'"]').waitFor();
   assert.ok(await p.locator('.tac-bench-card[data-lineup-player="'+pitchOutgoing+'"]').count());
   const formation=initialFormation==='4-4-2'?'4-3-3':'4-4-2';
   await p.locator('.plan-picker summary').click();
   await p.locator('.tac-formations [data-formation="'+formation+'"]').click();
   assert.equal(await p.locator('.plan-picker summary b').innerText(),formation);
   assert.equal(await p.locator('.tac-pitch-player').count(),11);
   await p.locator('[data-action="toggle-tactics"]').click();
   const mode=p.locator('.lf-modes [data-tactic][aria-pressed="false"]').first();
   const tactic=await mode.getAttribute('data-tactic');
   await mode.click();
   assert.equal(await p.locator('.lf-modes [data-tactic="'+tactic+'"]').getAttribute('aria-pressed'),'true');
   const detail=p.locator('.detail-options [data-detail][aria-pressed="false"]').first();
   const group=await detail.getAttribute('data-detail'),value=await detail.getAttribute('data-value');
   await detail.click();
   assert.equal(await p.locator('.detail-options [data-detail="'+group+'"][data-value="'+value+'"]').getAttribute('aria-pressed'),'true');
   await p.screenshot({path:'ui2-stage1-stage5-tactics-changed-'+width+'.png'});
   const savedLineup=await p.locator('.tac-pitch-player').evaluateAll(nodes=>nodes.map(n=>n.dataset.dragPlayer));
   // Navigate out of the workspace and re-enter; the previously saved selections must persist.
   await btn('홈').click();await btn('선수단').click();
   await p.locator('.focus-subnav [data-tab="lineup"]').click();
   assert.equal(await p.locator('.plan-picker summary b').innerText(),formation);
   assert.deepEqual(await p.locator('.tac-pitch-player').evaluateAll(nodes=>nodes.map(n=>n.dataset.dragPlayer)),savedLineup);
   if(!(await p.locator('.lf-modes').isVisible()))await p.locator('[data-action="toggle-tactics"]').click();
   assert.equal(await p.locator('.lf-modes [data-tactic="'+tactic+'"]').getAttribute('aria-pressed'),'true');
   assert.equal(await p.locator('.detail-options [data-detail="'+group+'"][data-value="'+value+'"]').getAttribute('aria-pressed'),'true');
   const geometry5=await p.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,pitch:document.querySelector('.tac-pitch').getBoundingClientRect().toJSON(),controls:document.querySelector('.tac-formation-section').getBoundingClientRect().toJSON()}));
   assert.ok(geometry5.scrollWidth<=width+1);assert.ok(geometry5.pitch.left>=-1&&geometry5.pitch.right<=width+1);
   console.log('UI 2.0 stage 5 squad tactics QA',JSON.stringify({width,incoming,outgoing,pitchIncoming,pitchOutgoing,formation,tactic,detail:{group,value},registered:total.length,start:11,bench:7,persisted:true,geometry:geometry5}));

  }finally{await p.close();}
 }
 assert.deepEqual(errors,[]);
 console.log('UI 2.0 shell QA',JSON.stringify(shell.map(({route,viewport,gutter,title,tabs})=>({route,viewport,gutter,title:title.font,tabs:tabs.map(t=>Math.round(t.rect.width))}))));
 console.log('UI 2.0 component QA',JSON.stringify(components));
 console.log('UI 2.0 responsive QA',JSON.stringify(result));
}finally{
 writeFileSync('ui2-stage1-qa.json',JSON.stringify({result,components,shell,errors},null,2));
 if(result.length!==3)await page.screenshot({path:'ui2-stage1-failed.png'}).catch(()=>{});
 await browser.close();
}
