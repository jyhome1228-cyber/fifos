import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const errors=[];
try{
 // Fresh local careers per viewport, through the real transfer engine.
 for(const width of [Number(process.argv[2]||1440)]){
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',isMobile:width<761,hasTouch:width<761});
  p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=500)errors.push('HTTP '+r.status()+' '+r.url())});
  try{
   await p.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
   const local=p.locator('[data-account-action="local"]');
   await local.or(p.locator('[data-action="new"]')).first().waitFor({timeout:45000});
   if(await local.isVisible())await local.click();
   await p.locator('[data-action="new"]').click({timeout:45000});
   await p.locator('#manager').fill('Stage 7 QA '+width);
   const btn=name=>p.getByRole('button',{name,exact:true});
   await btn('프로필 선택').click();
   await p.getByRole('button',{name:/마커스 휘트필드/}).click();
   await p.locator('.onboarding-step-1 [data-action=next]').click();
   await p.getByRole('button',{name:/애슈본 FC/}).click({timeout:45000});
   await btn('이 구단 선택').click();await btn('커리어 시작').click();
   await p.locator('.focus-home').waitFor({timeout:30000});
   await btn('영입').click();
   const form=p.locator('.scout-query'),rows=p.locator('.tm-result-row:has(.scout-result:not(.scout-legend))');
   await rows.first().waitFor({timeout:30000});
   const candidate=rows.first(),player=await candidate.locator('.tm-name strong').innerText(),club=(await candidate.locator('.tm-name small').innerText()).split(' · ')[0],position=(await candidate.locator('.tm-pos').innerText()).split(' · ')[0],id=await candidate.locator('[data-pid]').getAttribute('data-pid');
   const box=()=>rows.filter({has:p.locator('[data-pid="'+id+'"]')});
   const geometry=()=>p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,form:document.querySelector('.scout-query').getBoundingClientRect().toJSON()}));
   const fits=async()=>{const g=await geometry();assert.ok(g.scroll<=width+1&&g.form.left>=-1&&g.form.right<=width+1,JSON.stringify(g));};
   await fits();await p.screenshot({path:'stage7-market-'+width+'.png'});
   await form.locator('[name="query"]').fill(player);
   await btn('검색하기').click();
   assert.ok(await box().count(),'Name search missing known player');
   await form.locator('[name="teamQuery"]').fill(club);
   await form.locator('[name="pos"]').selectOption(position);
   assert.ok(await box().count(),'Club and position filtering missing known player');
   await form.locator('[data-scout-more]').click();
   await form.locator('[name="ovrMin"]').fill('90');
   await fits();await p.screenshot({path:'stage7-filters-'+width+'.png'});
   await form.locator('[name="ovrMin"]').fill('');
   await form.locator('[data-scout-more]').click();
   await box().locator('.tm-watch').click();
   assert.equal(await box().locator('.tm-watch').getAttribute('aria-pressed'),'true');
   await form.locator('[data-market-interest]').click();
   assert.equal(await rows.count(),1);
   assert.match(await p.locator('.tm-result-summary strong').innerText(),/관심 선수 1명/);
   await p.waitForFunction(()=>!document.querySelector('.tm-result-row img[data-scout-src]'));await p.screenshot({path:'stage7-shortlist-'+width+'.png'});
   await box().locator('.scout-result').click();
   const scoutDialog=p.locator('dialog.tm-market-dialog[open]');
   await scoutDialog.locator('[data-market-scout]').click();
   assert.equal(await scoutDialog.locator('[data-market-scout]').isDisabled(),true);
   await scoutDialog.getByRole('button',{name:'닫기',exact:true}).click();
   await form.locator('[data-market-scouting]').click();
   const report=p.locator('.tm-scout-report[data-pid="'+id+'"]');
   assert.match(await report.innerText(),/관찰 중/);
   const reportGeometry=await report.evaluate(e=>{const r=x=>x.getBoundingClientRect().toJSON();return {portrait:r(e.querySelector('.squad-portrait')),name:r(e.querySelector('.tm-report-name')),status:r(e.querySelector('.tm-report-status'))}});assert.ok(reportGeometry.portrait.right<=reportGeometry.name.left+1&&reportGeometry.name.right<=reportGeometry.status.left+1,JSON.stringify(reportGeometry));await p.screenshot({path:'stage7-scouting-'+width+'.png'});
   async function resumeCareer(){
    await p.reload({waitUntil:'domcontentloaded'});
    const local=p.locator('[data-account-action="local"]'),resume=p.locator('.career-slot-open[data-save]').first(),home=p.locator('.focus-home');
    await local.or(resume).or(home).first().waitFor({timeout:45000});
    if(await local.isVisible())await local.click();
    await resume.or(home).first().waitFor({timeout:45000});
    if(await resume.isVisible())await resume.click();
    await home.waitFor({timeout:45000});
    await btn('영입').click();await form.waitFor({timeout:45000});
   }
   await resumeCareer();
   await form.locator('[data-market-interest]').click();
   assert.equal(await box().locator('.tm-watch').getAttribute('aria-pressed'),'true');
   assert.match(await report.innerText(),/관찰 중/);
   await form.locator('[data-market-all]').click();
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
   await checkTerms(d);
   await p.screenshot({path:'ui2-stage1-transfer-terms-'+width+'.png'});
   await d.locator('[data-bid="sign"]').click();
   const tx=p.locator('#player-transaction[open]');
   await tx.waitFor();
   assert.match(await tx.innerText(),/선수 영입 확정/);
   const fee=Number((await tx.locator('.tx-facts>div').filter({has: p.locator('dt',{hasText:'이적료'})}).locator('dd').innerText()).replace(/[^0-9]/g,''));
   assert.equal(await tx.locator('.tx-total dt').innerText(),'최종 이적료');
   const highlight=()=>tx.evaluate(e=>{
    const total=e.querySelector('.tx-total'),balance=e.querySelector('.tx-balance:last-child');
    return {total:getComputedStyle(total).backgroundColor,totalColor:getComputedStyle(total.querySelector('dd')).color,balance:getComputedStyle(balance).backgroundColor};
   });
   assert.deepEqual(await highlight(),{total:'rgb(23, 56, 84)',totalColor:'rgb(255, 255, 255)',balance:'rgb(255, 255, 255)'});
   await p.screenshot({path:'ui2-stage1-transfer-confirm-'+width+'.png'});
   await tx.locator('[data-tx-confirm]').click();
   await p.locator('#player-transaction.tx-done[open]').waitFor({timeout:20000});
   assert.match(await tx.innerText(),/선수 영입 완료/);
   const after=Number((await tx.locator('.tx-balances .tx-balance').last().locator('b').innerText()).replace(/[^0-9]/g,''));
   assert.equal(after,before-fee);
   assert.deepEqual(await highlight(),{total:'rgb(23, 56, 84)',totalColor:'rgb(255, 255, 255)',balance:'rgb(255, 255, 255)'});
   await p.screenshot({path:'ui2-stage1-transfer-success-'+width+'.png'});
   await tx.locator('[data-tx-ack]').click();
   assert.ok(await p.getByText(name,{exact:true}).count(),'New player absent from squad UI');
   await resumeCareer();
   await form.locator('[data-market-interest]').click();
   assert.equal(await box().locator('.tm-watch').getAttribute('aria-pressed'),'true');
   const persisted=await p.evaluate(({name,id})=>({signed:byClub(state.career.clubId).players.some(p=>(p.nameKo||p.name)===name),watched:FIFOSDevelopment.read(state.career).shortlist.includes(id),scout:FIFOSDevelopment.read(state.career).reports[id]?.status,balance:FIFOSEnhancement.ledger(state.career).balance}),{name,id});
   assert.deepEqual(persisted,{signed:true,watched:true,scout:'pending',balance:after});
   await box().locator('.tm-watch').click();
   assert.match(await p.locator('.tm-empty').first().innerText(),/관심 선수가 없습니다/);
   await resumeCareer();await form.locator('[data-market-interest]').click();assert.equal(await rows.count(),0);
   console.log('STAGE7_QA',JSON.stringify({width,player,club,position,id,name,fee,before,after,persisted,removed:true,geometry:await geometry(),errors}));

   // Dutch league players from the original atlases can have a face but no pack
   // collection. Fund this disposable local save, then use ordinary controls.
   await p.waitForFunction(()=>leagues.some(l=>l.id==='NED1'&&l.ready));
   const budget=await p.evaluate(()=>{
    const c=state.career,next={...c,sponsorIncome:(c.sponsorIncome||0)+15000};
    core.update(careerStorage(),c,next);state.career=next;render();
    return FIFOSEnhancement.ledger(next).balance;
   });
   await form.locator('[data-market-all]').click();
   for(const [pid,query] of [['NED1-C-10','산더르 카위퍼르'],['NED1-P-11','마츠 더프리스'],['NED1-D-10','페라반티']]){
    await form.locator('[name=query]').fill(query);
    await btn('검색하기').click();
    const result=p.locator('.scout-result[data-pid="'+pid+'"]');
    await result.scrollIntoViewIfNeeded();
    await checkMarketPortrait(result,pid);
    await result.click();
    await checkMarketPortrait(d.locator('.tm-player-summary'),pid);
    if(pid!=='NED1-D-10')await d.locator('[data-action=close-player]').click();
   }
   await d.locator('[data-bid="100"]').click();
   if(await possibleReject.isVisible())await possibleReject.getByRole('button',{name:'협상 조건 확인'}).click();
   await d.locator('[data-contract-years]').selectOption('3');
   await checkTerms(d);
   await d.locator('[data-bid="sign"]').click();
   await tx.waitFor();
   await checkPortrait(tx);
   const agreed=await p.evaluate(()=>state.career.bids['NED1-D-10'].fee);
   await p.screenshot({path:'stage7-dutch-confirm-'+width+'.png'});
   await tx.locator('[data-tx-confirm]').click();
   await tx.locator('[data-tx-ack]').waitFor();
   await checkPortrait(tx);
   await tx.locator('[data-tx-ack]').click();
   assert.equal(await p.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance),budget-agreed);
   assert.ok(await p.evaluate(()=>byClub(state.career.clubId).players.some(x=>x.id==='NED1-D-10')));

  }finally{await p.close();}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}

async function checkTerms(dialog){
 const buttons=await dialog.locator('.bid-options button').evaluateAll(nodes=>nodes.map(b=>[b.offsetWidth,b.offsetHeight,b.scrollWidth-b.clientWidth]));
 assert.ok(buttons.length>=2&&buttons.every(([w,h,overflow])=>Math.abs(w-buttons[0][0])<=1&&h===buttons[0][1]&&h>=40&&overflow<=1),JSON.stringify(buttons));
}
async function checkMarketPortrait(panel,id){
 await panel.locator(".squad-portrait img[src]").waitFor({state:"visible"});
 const frame=await panel.locator('.squad-portrait').evaluate(async el=>{
  const img=el.querySelector('img');
  await img.decode();
  const css=getComputedStyle(el);
  return {width:img.naturalWidth,color:css.backgroundColor,background:css.backgroundImage,clip:css.clipPath};
 });
 assert.ok(frame.width>0&&frame.color==='rgba(0, 0, 0, 0)'&&frame.background==='none',id);
 if(id==='NED1-P-11')assert.match(frame.clip,/^polygon\(/,id);
}

async function checkPortrait(dialog){
 const card=dialog.locator('.tx-card .fe-card');
 await card.waitFor({state:'visible',timeout:5000});
 const sizes=await card.evaluate(async e=>{
  const img=e.querySelector('.card-portrait img');
  await img.decode();
  const face=e.querySelector('.card-portrait'),root=e.closest('dialog');
  await Promise.all(Array.from(root.querySelectorAll("img"),image=>image.decode()));
  return {card:e.offsetHeight,face:face.offsetHeight,pixels:img.naturalWidth,overflow:root.scrollWidth-root.clientWidth};
 });
 assert.ok(sizes.card>100&&sizes.face>60&&sizes.pixels>0&&sizes.overflow<=1,JSON.stringify(sizes));
}
