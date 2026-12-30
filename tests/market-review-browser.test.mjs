import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile', device=mobile?'mobile':'pc';
const base=process.env.OPS_QA_URL||'http://127.0.0.1:8831';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,proxy:process.env.OPS_QA_PROXY==='1'?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?'reduce':'no-preference',ignoreHTTPSErrors:true});
const errors=[],network=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=500)network.push([r.status(),r.url()]);});page.on('crash',()=>errors.push('crash'));
const click=async s=>{console.log(device,s);await page.locator(s).first().click({timeout:30000});};
const shot=async name=>page.screenshot({path:'/tmp/fe-market-'+(process.env.QA_LABEL||'after')+'-'+device+'-'+name+'.png'});
const nav=async tab=>{await click('.hub-nav button[data-tab="'+tab+'"]');};
const wait=async fn=>page.waitForFunction(fn,null,{timeout:90000});
try{
 await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 await wait(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready));
 await click('[data-account-action="local"]');await wait(()=>state.page==='launch');
 await click('[data-action="new"]');await page.locator('#manager').fill('디자인 검수');await click('[data-action="next"]');await click('[data-coach="COACH001"]');await click('[data-action="next"]');await click('[data-club="'+(mobile?'ENG3-C':'ENG3-A')+'"]');await click('[data-action="next"]');await click('[data-action="start"]');
 await wait(()=>state.page==='dashboard');
 if(await page.locator('dialog.coach-tour-dialog[open]').isVisible()){
  const skip=page.locator('dialog.coach-tour-dialog[open] [data-onboard-tour="done"]');if(await skip.isVisible())await skip.click();
 }

 const baseline=process.env.QA_BASELINE==='1';
 const careerId=await page.evaluate(()=>state.career.id);
 const market=async()=>{await nav('market');await page.locator('.scout-query').waitFor();await page.locator('.scout-result').first().waitFor({timeout:90000});};
 const within=async s=>{const box=page.locator(s).first();assert.ok(await box.evaluate(e=>e.scrollWidth<=e.clientWidth+2),s+' has horizontal overflow');};
 await market();await page.waitForTimeout(700);await shot('market');await within('.scout-query');
 await page.locator('.scout-query [name=pos]').selectOption('GK');
 assert.ok(await page.locator('.scout-result').count());
 assert.ok((await page.locator('.scout-result .tm-pos').allTextContents()).every(t=>t.startsWith('GK')));
 await page.locator('.scout-query [name=query]').fill('zzzzzzzz');
 await page.locator('.scout-list').getByText('조건에 맞는 선수가 없습니다.').waitFor();
 await click('.scout-query [type=reset]');await page.locator('.scout-result').first().waitFor();
 assert.equal(await page.locator('.scout-query [name=pos]').inputValue(),'');
 await click('[data-scout-more]');await within('.tm-limits');await shot('filters');
 await click('[data-scout-more]');await click('[data-scout-budget]');await page.locator('.scout-query [name=order]').selectOption('fee');
 const candidate=page.locator('.scout-result:not(.scout-legend)').first();await candidate.waitFor();
 const target=await candidate.getAttribute('data-pid'),name=await candidate.locator('.tm-name strong').innerText();
 await page.locator('.scout-query [name=query]').fill(name);await candidate.waitFor();
 assert.ok(await page.locator('.scout-result[data-pid="'+target+'"]').count());
 await page.locator('.scout-result[data-pid="'+target+'"]').click();await page.locator('dialog.squad-dialog[open] .bid-box').waitFor();await shot('offer');
 if(baseline){await click('dialog.squad-dialog[open] [data-action="close-player"]');}
 else{
  const before=await page.evaluate(()=>({balance:FIFOSEnhancement.ledger(state.career).balance,players:byClub(state.career.clubId).players.length}));
  await click('dialog.squad-dialog[open] [data-bid="100"]:enabled');
  await page.locator('dialog.squad-dialog[open] [data-bid="sign"]:enabled').waitFor({timeout:45000});await shot('contract');
  await click('dialog.squad-dialog[open] [data-bid="sign"]');await click('#player-transaction[open] [data-tx-confirm]');
  await click('#player-transaction[open] [data-tx-ack]');await wait(()=>state.tab==='squad');
  const after=await page.evaluate(id=>({registered:byClub(state.career.clubId).players.some(p=>p.id===id),balance:FIFOSEnhancement.ledger(state.career).balance,players:byClub(state.career.clubId).players.length,contract:state.career.contracts[id]}),target);
  assert.ok(after.registered&&after.balance<before.balance&&after.players===before.players+1&&after.contract);console.log(device,'signed',JSON.stringify({target,before,after}));
 }
 // The opening is a first-match entitlement in the current game, not an
 // unrestricted pack shop. Settle the first match with the real engine.
 await page.evaluate(async()=>{
  const c=state.career,l=careerLeague(c),next=await match.advanceRoundAsync(c,l,state.tactic);
  const f=next.fixtures.find(f=>f.round===c.round&&[f.home,f.away].includes(c.clubId));
  const saved=payMatch(next,f,false,c,savedLineup(c,byClub(c.clubId)).ids);
  core.update(careerStorage(),c,saved);state.career=saved;readSaves();state.tab="overview";render();
 });
 await wait(()=>state.career.postMatchTour?.step===0);
 for(let i=1;i<=4;i++){await click('[data-ops-tour="'+i+'"]');await page.waitForFunction(n=>state.career.postMatchTour.step===n,i);}
 await page.locator('[data-pack-open="starter"]:enabled').waitFor({timeout:90000});await page.waitForTimeout(700);await shot('packs');await within('.pack-workspace');
 if(!baseline){
  const tickets=await page.evaluate(()=>FIFOSPlayerPacks.earned(state.career).total-(state.career.specialPacks?.spent||0));
  await click('[data-pack-open="starter"]:enabled');await page.locator('#pack-reveal[open] [data-pack-close]').waitFor({timeout:90000});
  const draw=await page.evaluate(()=>({tickets:FIFOSPlayerPacks.earned(state.career).total-(state.career.specialPacks?.spent||0),history:state.career.specialPacks.history.at(-1),opened:state.career.postMatchTour.packOpened}));
  assert.equal(draw.tickets,tickets-1);assert.equal(draw.history.packId,'starter');assert.ok(draw.opened);await page.waitForTimeout(650);
  if(!mobile){
   assert.ok(await page.locator('#pack-reveal .pack-result-card').evaluate(e=>{const card=e.getBoundingClientRect(),area=e.closest('.pack-profile-layout').getBoundingClientRect();return card.top>=area.top-2&&card.bottom<=area.bottom+2;}),'desktop reveal card must remain completely visible');
  }
  await shot('revealed');
  await click('#pack-reveal[open] [data-pack-close]');await page.locator('[data-pack-open="starter"]:disabled').waitFor();
  await click('.pack-collection-link [data-tab="cards"]');await page.locator('.pack-collection-grid').waitFor();await shot('collection');
  const card=page.locator('.pack-collection-grid [data-pack-player]').first();await card.waitFor();const cardId=await card.getAttribute('data-pack-player');
  const search=page.locator('.ct-search input');if(await search.count()){await search.fill('zzzzzzzz');assert.equal(await page.locator('.pack-collection-grid [data-pack-player]:not([data-ct-hide])').count(),0);await search.fill('');}
  await card.click();await page.locator('#pack-reveal[open]').waitFor();await shot('card');
  if(mobile){
   const spans=await page.locator('#pack-reveal .pack-profile-main > :not(.pack-profile-name)').evaluateAll(nodes=>nodes.map(e=>getComputedStyle(e).gridColumn));
   assert.ok(spans.every(x=>x==='1 / -1'),JSON.stringify(spans));
  }
  const register=page.locator('#pack-reveal[open] [data-pack-register]:enabled');
  if(await register.count()){await register.click();await click('[data-pack-register-confirm]');await wait(()=>state.tab==='squad');assert.ok(await page.evaluate(id=>byClub(state.career.clubId).players.some(p=>p.id===id),cardId));}
  else await click('#pack-reveal [data-pack-close]');
  const saved=await page.evaluate(()=>({balance:FIFOSEnhancement.ledger(state.career).balance,signings:state.career.signings,history:state.career.specialPacks.history,spent:state.career.specialPacks.spent,opened:state.career.postMatchTour.packOpened,players:byClub(state.career.clubId).players.map(p=>p.id)}));
  await page.reload({waitUntil:'domcontentloaded'});await wait(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready));
  await click('[data-account-action="local"]');await click('[data-save="'+careerId+'"]');await wait(()=>state.page==='dashboard');
  assert.deepEqual(await page.evaluate(()=>({balance:FIFOSEnhancement.ledger(state.career).balance,signings:state.career.signings,history:state.career.specialPacks.history,spent:state.career.specialPacks.spent,opened:state.career.postMatchTour.packOpened,players:byClub(state.career.clubId).players.map(p=>p.id)})),saved);
  console.log(device,'pack + transfer persisted',JSON.stringify({draw,target,cardId,players:saved.players.length}));
 }
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
}finally{console.log(device,JSON.stringify({errors,network}));await shot('last').catch(()=>{});await browser.close();}
