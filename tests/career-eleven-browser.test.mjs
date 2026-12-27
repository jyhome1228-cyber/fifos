import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile',device=mobile?'mobile':'pc';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[],httpErrors=[],played=[];page.on('crash',()=>errors.push('browser page crash'));page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()===503)httpErrors.push(r.url())});
const click=async selector=>page.locator(selector).first().click({timeout:60000});
const tab=async name=>page.locator('.career-nav [data-tab="'+name+'"]').evaluate(b=>b.click());
let result;
try{
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='ENG1'&&l.ready)&&!!window.FIFOSCareerDevelopment&&!!window.FIFOSJourney&&!!window.FIFOSLegacy,null,{timeout:120000});
 await click('[data-account-action="local"]');await page.waitForFunction(()=>accountMode==='local'&&state.page==='launch',null,{timeout:60000});
 await page.evaluate(()=>{const l=leagues.find(l=>l.id==='ENG1'),c={...FIFOSCore.createCareer('Career 11 QA',l,'ENG1-P','career11-qa0'),quickLeft:2};core.write(careerStorage(),c);readSaves();render()});
 await click('[data-save="career11-qa0"]');await page.waitForFunction(()=>state.page==='dashboard');
 await page.locator('.journey-panel').waitFor();
 await tab('training');await click('[data-training-section="youth"]');const initial=await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance);
 await click('[data-legacy-invest="scout"]');await click('dialog.ops-dialog .ops-ok');await page.waitForFunction(()=>FIFOSLegacy.club(state.career).scout===2);
 assert.equal(await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance),initial-500);
 await click('[data-career9="intake"]');await page.waitForFunction(()=>FIFOSCareerDevelopment.read(state.career).intakes[state.career.season]?.length===7);
 const ids=await page.evaluate(()=>{const d=FIFOSCareerDevelopment.read(state.career);return {youth:d.intakes[state.career.season][1].id};});
 assert.ok(await page.locator('.legacy-grid').first().evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 await page.locator('[aria-label="유소년 투자"]').screenshot({path:'career11-'+device+'-investment.png'});
 for(let i=0;i<5;i++){
  await tab('match');
  if(i===0||await page.evaluate(()=>!!nextExtra(state.career))||!await page.locator('[data-action="quick-sim"]').first().isEnabled()){
   await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});
   await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
   await page.locator('[data-speed="4"]').waitFor({timeout:180000});await click('[data-speed="4"]');
   if(i===0){
    await page.waitForFunction(()=>liveSession?.minute>=12&&!liveSession.paused,null,{timeout:180000});
    const command=await page.evaluate(async()=>{const s=liveSession,key='pressing',val=s.detail[key]==='high'?'normal':'high',b=document.querySelector('[data-live-detail="'+key+'"][data-live-value="'+val+'"]');if(!b)throw Error('Missing live order');const prior=s.frames[0],start=performance.now();b.click();while(s.orderPending){await new Promise(r=>setTimeout(r,50));if(performance.now()-start>60000)throw Error('Order timeout');}if(s.detail[key]!==val||s.actionError||s.frames[0]!==prior)throw Error('Order failed: '+s.actionError);return {minute:s.changes.at(-1).minute,value:val};});
    console.log('CAREER11 LIVE ORDER',JSON.stringify(command));
   }
   await page.waitForFunction(()=>liveSession?.halftimeBreak,null,{timeout:180000});await page.locator('[data-action="hold-halftime"]').click({timeout:7000});await click('[data-action="live-toggle"]');
  }else await click('[data-action="quick-sim"]');
  await page.locator('#postmatch-heading').waitFor({timeout:300000});
  played.push(await page.evaluate(()=>[postMatch.fixture.homeGoals,postMatch.fixture.awayGoals]));await page.locator('[data-action="postmatch-next"]').first().evaluate(b=>b.click());await page.waitForFunction(()=>state.page==='dashboard',null,{timeout:60000});
  if(i===0){
   await tab('training');await click('[data-training-section="youth"]');await click('[data-career9="promote"][data-career9-id="'+ids.youth+'"]');await page.waitForFunction(id=>byClub(state.career.clubId).players.some(p=>p.id===id),ids.youth);
   await click('[data-training-section="stats"]');await click('[data-growth-player="'+ids.youth+'"]');await page.locator('.career9-curve').waitFor();await page.locator('.career9-curve').screenshot({path:'career11-'+device+'-curve.png'});
  }
 }
 await tab('training');await click('[data-training-section="youth"]');
 const before=await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance);
 assert.ok(before>=700);
 await click('[data-legacy-invest="facility"]');await click('dialog.ops-dialog .ops-ok');await page.waitForFunction(()=>FIFOSLegacy.club(state.career).facility===2);
 assert.equal(await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance),before-700);
 await tab('match');await page.locator('[aria-label="전술별 승률"]').waitFor();
 await page.locator('[aria-label="전술별 승률"]').screenshot({path:'career11-'+device+'-tactics.png'});
 await tab('overview');await page.locator('.legacy-race').waitFor();await page.locator('.legacy-race').screenshot({path:'career11-'+device+'-race.png'});
 const evidence=await page.evaluate(id=>{const c=state.career,v=FIFOSLegacy.club(c),p=byClub(c.clubId).players.find(q=>q.id===id);return {scout:v.scout,facility:v.facility,spent:FIFOSLegacy.spent(c),tactics:v.tactics,players:Object.values(v.players).length,race:v.race,youth:p?.id,value:p&&FIFOSLegacy.history(c,p)}},ids.youth);
 assert.equal(evidence.youth,ids.youth);assert.equal(evidence.spent,1200);assert.ok(Object.values(evidence.tactics).reduce((n,r)=>n+r.p,0)>=5);assert.ok(evidence.players>=11);assert.ok(evidence.race);
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='ENG1'&&l.ready),null,{timeout:120000});await click('[data-account-action="local"]');await click('[data-save="career11-qa0"]');await page.waitForFunction(()=>state.page==='dashboard');
 const saved=await page.evaluate(()=>({scout:FIFOSLegacy.club(state.career).scout,facility:FIFOSLegacy.club(state.career).facility,spent:FIFOSLegacy.spent(state.career),tactics:FIFOSLegacy.club(state.career).tactics}));
 assert.deepEqual(saved,{scout:2,facility:2,spent:1200,tactics:evidence.tactics});
 assert.deepEqual(errors,[]);assert.deepEqual(httpErrors,[]);
 result={device,matches:played,evidence,saved,errors,httpErrors};console.log('CAREER11 BROWSER',JSON.stringify(result));
}finally{if(!result)console.log('CAREER11 BROWSER ERRORS',JSON.stringify({errors,httpErrors,played}));await page.screenshot({path:'career11-'+device+'-last.png'}).catch(()=>{});await browser.close();}
