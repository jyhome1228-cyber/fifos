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
   await p.locator('#manager').fill('영입 검수 '+width);
   const btn=name=>p.getByRole('button',{name,exact:true});
   await btn('프로필 선택').click();
   await p.getByRole('button',{name:/마커스 휘트필드/}).click();
   await p.locator('.onboarding-step-1 [data-action=next]').click();
   await p.getByRole('button',{name:/애슈본 FC/}).click({timeout:45000});
   await btn('이 구단 선택').click();await btn('커리어 시작').click();
   await p.locator('.focus-home').waitFor({timeout:30000});
   // Find an actual offer week. Only the local test save receives extra funds.
   const {id,fee,balance}=await p.evaluate(()=>{
    const old=state.career,team=rawClub(old.clubId);
    let c={...old,sponsorIncome:50000},offer;
    for(let week=0;week<2000;week++){
     c={...c,market:{...c.market,week}};
     offer=FIFOSRoster.marketLegend(c,packPlayers,team);
     if(offer)break;
    }
    if(!offer)throw Error("No legend listing");
    c=FIFOSDevelopment.shortlist(c,byClub('NED1-I'),'NED1-I-10');
    saveCareerEdit(old,c);
    return {id:offer.player.id,fee:offer.fee,balance:FIFOSEnhancement.ledger(c).balance};
   });
   const form=p.locator('.scout-query'),quick=p.locator('dialog.tm-market-dialog[open]'),full=p.locator('dialog.record-profile-dialog[open]');
   const market=async()=>{
    await btn('영입').click();
    await form.waitFor();
    await p.locator('.scout-result').first().waitFor();
   };
   await market();
   const legend=p.locator('[data-market-legend="'+id+'"]');
   if(!await legend.count())await form.locator('input[name=query]').fill('레전드');
   await legend.click();
   await p.locator('[data-tx-cancel]').click();
   const confirm=async()=>{
    await p.locator('[data-tx-confirm]').click();
    await p.locator('[data-tx-ack]').click();
   };
   await legend.click();
   await confirm();
   const audit=()=>p.evaluate(id=>{
    const c=state.career;
    return [FIFOSEnhancement.ledger(c).balance,byClub(c.clubId).players.some(x=>x.id===id),
     FIFOSRoster.marketLegend(c,packPlayers,rawClub(c.clubId)),c.signings.length];
   },id);
   assert.deepEqual(await audit(),[balance-fee,true,null,1]);

   await market();
   await form.locator('[data-market-interest]').click();
   await p.locator('[data-pid="NED1-I-10"].scout-result').click();
   const dialog=await quick.elementHandle();
   const price=Number(await quick.locator('[data-offer-fee]').getAttribute('data-price'));
   await quick.locator('[data-offer-fee]').fill('3180');
   await quick.locator('[data-market-profile]').click();
   for(const kind of ['shortlist','shortlist','scout']){
    await full.locator('[data-development-action="'+kind+'"]').click();
    assert.equal(await dialog.evaluate(e=>e.isConnected&&e.open),true);
    assert.equal(await full.locator('[data-offer-fee]').inputValue(),'3180');
   }
   assert.ok(await full.locator('[data-development-action="scout"]').isDisabled());
   assert.equal(await p.locator('.development-kpis strong').first().textContent(),'1 / 3');
   await full.locator('[data-bid="100"]').click();
   await full.locator('[data-bid="sign"]').click();
   await confirm();

   await p.reload({waitUntil:'domcontentloaded'});
   const resume=p.locator('.career-slot-open[data-save]').first(),home=p.locator('.focus-home');
   await local.or(resume).or(home).first().waitFor({timeout:45000});
   if(await local.isVisible())await local.click();
   await resume.or(home).first().waitFor({timeout:45000});
   if(await resume.isVisible())await resume.click();
   await home.waitFor({timeout:45000});
   await market();
   assert.deepEqual(await audit(),[balance-fee-price,true,null,2]);
   assert.equal(await p.locator('.development-kpis strong').first().textContent(),'0 / 3');
   assert.equal(await p.locator('[data-watch-count]').textContent(),'0');
   assert.equal(await p.locator('[data-market-legend]').count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS legend signing, full profile, scouting and reload',width);
  }finally{await p.close()}
 }
}finally{await browser.close()}
