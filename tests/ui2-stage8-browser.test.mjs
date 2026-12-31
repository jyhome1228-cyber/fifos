import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const errors=[];
try{
 // Fresh local careers per viewport, through the real roster and office engine.
 for(const width of [Number(process.argv[2]||1440)]){
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',isMobile:width<761,hasTouch:width<761});
  p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=500)errors.push('HTTP '+r.status()+' '+r.url())});
  try{
   await p.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
   const local=p.locator('[data-account-action="local"]');
   await local.or(p.locator('[data-action="new"]')).first().waitFor({timeout:45000});
   if(await local.isVisible())await local.click();
   await p.locator('[data-action="new"]').click({timeout:45000});
   await p.locator('#manager').fill('Stage 8 QA '+width);
   const btn=name=>p.getByRole('button',{name,exact:true});
   await btn('프로필 선택').click();
   await p.getByRole('button',{name:/마커스 휘트필드/}).click();
   await p.locator('.onboarding-step-1 [data-action=next]').click();
   await p.getByRole('button',{name:/애슈본 FC/}).click({timeout:45000});
   await btn('이 구단 선택').click();await btn('커리어 시작').click();
   await p.locator('.focus-home').waitFor({timeout:30000});
   const fits=async()=>{const g=await p.evaluate(()=>({view:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(g.scroll<=width+1,JSON.stringify(g));};
   const links=['.s8-office [data-tab="finance"]','.s8-office [data-tab="contracts"]','.s8-office [data-tab="club"]','.s8-table [data-tab="standings"]'];
   const home=p.locator('.focus-home');
   await fits();assert.ok(await p.locator('.s8-table .is-own').count());assert.equal(await p.locator('.s8-office-block').count(),2);
   await p.screenshot({path:'stage8-home-'+width+'.png',fullPage:true});
   for(const link of links){await p.locator(link).click();await fits();await btn('홈').click();await home.waitFor();}
   await btn('영입').click();
   const form=p.locator('.scout-query');
   await form.waitFor();
   await form.locator('[name="scope"]').selectOption('available');
   await form.locator('[name="order"]').selectOption('fee');
   await btn('예산 이내').click();await btn('검색하기').click();
   const candidates=p.locator('.scout-result:not(.scout-legend)');
   await candidates.first().waitFor({timeout:30000});
   let d,offer;
   for(let n=0;n<Math.min(12,await candidates.count());n++){
    await candidates.nth(n).click();d=p.locator('dialog.tm-market-dialog[open]');await d.waitFor();offer=d.locator('[data-bid="100"]');
    if(await offer.count()&&await offer.isEnabled())break;
    await d.getByRole('button',{name:'닫기',exact:true}).click();
   }
   assert.ok(await offer.isEnabled());
   const name=await d.locator('.tm-player-summary h3').innerText();
   await offer.click();
   const rejected=p.locator('dialog.fe-transfer-response[open]');
   if(await rejected.isVisible())await rejected.getByRole('button',{name:'협상 조건 확인'}).click();
   await d.locator('[data-contract-years]').selectOption('3');
   await d.locator('[data-bid="sign"]').click();
   const tx=p.locator('#player-transaction[open]');
   await tx.locator('[data-tx-confirm]').click();await tx.locator('[data-tx-ack]').waitFor();await tx.locator('[data-tx-ack]').click();
   await btn('선수단').click();
   const id=await p.evaluate(name=>byClub(state.career.clubId).players.find(x=>(x.nameKo||x.name)===name)?.id,name);
   assert.ok(id,'Signed player missing');
   const role=()=>p.evaluate(id=>{const l=state.career.lineup;return l.ids.includes(id)?'start':l.bench.includes(id)?'bench':'reserve'},id);
   const initial=await role(),move=p.locator('[data-squad-choose="'+id+'"]');
   const samples=[];
   for(const target of ['bench','start','reserve']){
    if(await role()===target)continue;
    await move.click();
    const dialog=p.locator('#squad-placement-dialog[open]');
    const dest=dialog.locator('[data-squad-destination="'+target+'"]');
    const before=performance.now();
    if(await dest.count()&&await dest.isEnabled()&&await dest.getAttribute('aria-pressed')!=='true')await dest.click();
    if(await dialog.isVisible())await dialog.locator('[data-squad-move]').first().click();
    await p.locator('.sq-updates').waitFor();
    samples.push({target,ms:Math.round(performance.now()-before)});
    assert.equal(await role(),target);
    assert.equal(await p.evaluate(()=>JSON.stringify(core.read(careerStorage()).find(c=>c.id===state.career.id).lineup)===JSON.stringify(state.career.lineup)),true);
    await fits();
   }
   console.log('STAGE8_PLACEMENT',JSON.stringify({width,name,initial,samples}));
   await p.screenshot({path:'stage8-roster-'+width+'.png',fullPage:true});
   await btn('되돌리기').click();assert.equal(await role(),'start');
   await btn('전술·선발').click();await p.locator('.tactic-workspace').waitFor();await fits();
   const oldFormation=await p.evaluate(()=>state.career.lineup.formation);const other=p.locator('[data-formation]:not([aria-pressed="true"])').first();const newFormation=await other.getAttribute('data-formation');if(!await other.isVisible())await p.locator('.plan-picker summary').click();await other.click();assert.equal(await p.evaluate(()=>state.career.lineup.formation),newFormation);assert.notEqual(oldFormation,newFormation);await p.locator('[data-restore-formation]').click();assert.equal(await p.evaluate(()=>state.career.lineup.formation),oldFormation);
   await p.screenshot({path:'stage8-lineup-'+width+'.png',fullPage:true});
   await p.reload({waitUntil:'domcontentloaded'});
   const resume=p.locator('.career-slot-open[data-save]').first();
   await local.or(resume).or(home).first().waitFor({timeout:45000});if(await local.isVisible())await local.click();
   await resume.or(home).first().waitFor({timeout:45000});if(await resume.isVisible())await resume.click();
   await home.waitFor();assert.equal(await role(),'start');
   console.log('STAGE8_QA',JSON.stringify({width,name,id,initial,samples,savedRole:await role(),errors}));
  }finally{await p.close();}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
