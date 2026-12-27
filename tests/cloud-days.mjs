import {chromium} from 'playwright';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const email='qa-days-'+randomUUID()+'@example.com',password=randomUUID()+'Z7!';
const device=process.argv[2],network=[];
const open=async(mobile,signup)=>{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
 page.on('response',r=>{if([503,429].includes(r.status())){network.push(r.status());console.log('HTTP failure',r.status(),new URL(r.url()).pathname)}});
 page.on('crash',()=>console.log('page crash'));
 await page.goto('https://forzaeleven.com/game/?dayqa='+process.env.GITHUB_RUN_ID,{waitUntil:'domcontentloaded'});
 if(signup)await page.click('[data-account-action="toggle"]');
 await page.locator('#fifos-account-form').evaluate((form,{email,password,signup})=>{
  form.querySelector('#account-email').value=email;
  form.querySelector('#account-password').value=password;
  if(signup)form.querySelector('#account-confirm').value=password;
  if(!form.checkValidity())throw Error('Invalid account form');
  form.requestSubmit();
 },{email,password,signup});
 await page.waitForFunction(()=>accountMode==='cloud'||!!accountFeedback||accountInfo().phase==='error',null,{timeout:60000});
 if(!await page.evaluate(()=>accountMode==='cloud'))throw Error(await page.evaluate(()=>accountFeedback||accountInfo().error));
 await page.evaluate(()=>{
  window.readDays=c=>[FIFOSEnhancement.ledger(c).balance,ticketBalance(c),...['premium','sc60','sc70','legendary','special85'].map(id=>FIFOSPlayerPacks.freeCount(c,id))];
 });
 return page;
};
const settled=async page=>{
 await page.waitForFunction(()=>!accountApi.view().pending,null,{timeout:45000});
 assert.equal(await page.evaluate(()=>!!accountApi.view().saveError),false);
};
const dismiss=async page=>{
 for(let i=0;i<8;i++){
  if(await page.locator('dialog[open]').count()){
   await page.keyboard.press('Escape');await page.waitForTimeout(180);continue;
  }
  const btn=page.locator('dialog[open] button:visible,[role="dialog"] button:visible').filter({hasText:/^(확인|닫기|다음|계속|나중에|홈으로|건너뛰기|시작하기|수령하기|모두 받기)$/}).last();
  if(!await btn.isVisible())break;
  await btn.click({timeout:4000});await page.waitForTimeout(220);
 }
};
try{
 const probe=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
 let tries=0;
 await probe.route('**/game/mobile-play.css*',r=>++tries<=2?r.fulfill({status:503}):r.continue());
 await probe.goto('http://127.0.0.1:8765/game/',{waitUntil:'commit'});
 await probe.waitForFunction(()=>Array.from(document.styleSheets).some(s=>s.href?.includes('mobile-play.css')&&s.href.includes('styleRetry=2')&&s.cssRules.length>0));
 assert.equal(tries,3);
 console.log('activity local CSS recovered after two simulated 503s');
 await probe.close();
 const page=await open(device==='mobile',true);
 const click=s=>page.click(s),text=name=>page.getByRole('button',{name,exact:true}).click();
 await page.locator('[data-action="new"]').click({timeout:45000});
 await page.locator('#manager').fill('미션 QA');
 await text('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await text('감독 선택 완료');
 await page.locator('[data-orbit-kind="club"],[data-orbit-kind="country"]').first().waitFor();
 if(await page.locator('[data-orbit-kind="country"]').count()){
  await click('[data-country="ENG"]');
  await text('국가 선택 완료');
  await page.locator('[data-league^="ENG"]:enabled').last().click();
  await text('리그 선택 완료');
 }
 await page.locator('.draft-orbit-card[data-club]:visible').first().click();
 await text('이 구단 선택');
 await text('커리어 시작');
 await page.locator('.om-daily').waitFor();await page.waitForTimeout(1200);
 await dismiss(page);await settled(page);
 const epoch=await page.evaluate(()=>state.career.onboardingDays.visits[0].date);
 console.log('cloud career',device);
 for(let day=1;day<=7;day++){
  const id='day'+day;
  // Advance the visit argument only for this isolated QA career. No clock,
  // score, grant, wallet or eligibility override.
  await page.evaluate(({day,epoch})=>{
   const M=FIFOSOnboardingMissions,c=state.career;
   const next=M.visit(c,(epoch+day-1)*86400000);
   if(next!==c){core.update(careerStorage(),c,next);state.career=next;readSaves()}
   state.tab='overview';render();
   if(M.dailyStatus(state.career).day!==day)throw Error('visit mismatch');
  },{day,epoch});
  for(let n=0;n<18;n++){
   if(await page.evaluate(d=>FIFOSOnboardingMissions.dailyStatus(state.career).rows[d-1].done,day))break;
   const result=await page.evaluate(async d=>{
    const c=state.career;
    if(d===3){
     const t=rawClub(c.clubId),G=FIFOSGrowth;
     const p=t.players.find(p=>G.info(c,p.id).points>0&&Number.isFinite(p.stats.pace)&&p.stats.pace<99);
     if(p){commitGrowth(c,G.spend(c,t,p.id,'pace'),p.id);render();return 'growth'}
    }
    if(d===4){
     await loadSpecialPacks();
     const draw=FIFOSPlayerPacks.open(c,packPlayers,'premium');savePackDraw(c,draw.next);render();return 'pack';
    }
    await beginLive(false);
    if(!liveSession)throw Error('match start '+state.error);
    const f=liveSession.fixture;
    live.finish(liveSession);commitLive();
    if(state.page!=='postmatch')throw Error('match save '+liveSession?.saveError);
    finishPostmatch('overview');
    return [f.homeGoals,f.awayGoals];
   },day);
   console.log('activity',day,result);await settled(page);await page.waitForTimeout(450);await dismiss(page);
  }
  await dismiss(page);
  const before=await page.evaluate(()=>readDays(state.career));
  await page.locator('[data-onboard-day="'+id+'"]').click();
  await page.locator('[data-onboard-daily="'+id+'"]').click();
  await page.getByText('미션 보상 수령 완료',{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'확인',exact:true}).last().click();
  await settled(page);
  const after=await page.evaluate(()=>readDays(state.career));
  const delta=after.map((v,i)=>v-before[i]);
  console.log('receipt',day,JSON.stringify(delta));
  assert.deepEqual(delta,[[0,0,1,0,0,0,0],[0,10,0,0,0,0,0],[0,0,0,1,0,0,0],[1000,0,0,0,0,0,0],[0,0,0,0,1,0,0],[0,0,0,0,0,1,0],[0,10,0,0,0,0,1]][day-1]);
  await page.locator('.om-daily').screenshot({path:'days-'+day+'.jpg'});
  assert.equal(await page.locator('[data-onboard-daily="'+id+'"]').count(),0);
 }
 const final=await page.evaluate(()=>readDays(state.career));
 for(const mobile of [device==='mobile',device!=='mobile']){
  // First restore the original device. A separate storage partition then
  // proves that neither local state nor IndexedDB is needed on the peer.
  const restore=mobile===(device==='mobile');
  const fresh=restore?page:await open(mobile,false);
  if(restore){
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>accountMode==='cloud',null,{timeout:60000});
  }
  const result=await fresh.evaluate(()=>{
   const c=core.read(careerStorage())[0],M=FIFOSOnboardingMissions;
   const rows=M.dailyStatus(c).rows;
   if(!rows.every(x=>x.claimed))throw Error('missing receipt');
   for(const r of rows){let refused=false;try{M.claimDaily(c,r.id)}catch(e){refused=e.message.includes('이미')}if(!refused)throw Error('duplicate allowed')}
   return [FIFOSEnhancement.ledger(c).balance,ticketBalance(c),...['premium','sc60','sc70','legendary','special85'].map(id=>FIFOSPlayerPacks.freeCount(c,id))];
  });
  assert.deepEqual(result,final);
  console.log('persisted',mobile?'mobile':'pc',JSON.stringify(result),'7 duplicates blocked');
  await fresh.close();
 }
}finally{console.log('network',network);await browser.close()}
