import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile',device=mobile?'mobile':'pc';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[],httpErrors=[],played=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()===503)httpErrors.push(r.url())});
const click=async selector=>page.locator(selector).first().click({timeout:60000});
const tab=async name=>page.locator('.career-nav [data-tab="'+name+'"]').evaluate(b=>b.click());
let result;
try{
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='ENG1'&&l.ready)&&!!window.FIFOSCareerDevelopment&&!!window.FIFOSJourney,null,{timeout:120000});
 await click('[data-account-action="local"]');await page.waitForFunction(()=>accountMode==='local'&&state.page==='launch',null,{timeout:60000});
 await page.evaluate(()=>{const l=leagues.find(l=>l.id==='ENG1'),c={...FIFOSCore.createCareer('Career 9 QA',l,'ENG1-P','career10-qa0'),quickLeft:2};core.write(careerStorage(),c);readSaves();render()});
 await click('[data-save="career10-qa0"]');await page.waitForFunction(()=>state.page==='dashboard');
 await page.locator('.journey-panel').waitFor();assert.ok(await page.locator('.journey-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+2));await page.locator('.journey-panel').screenshot({path:'career10-'+device+'-home.png'});await tab('training');await click('[data-career9="intake"]');await page.waitForFunction(()=>FIFOSCareerDevelopment.read(state.career).intakes[state.career.season]?.length===6);
 const ids=await page.evaluate(()=>{const c=state.career,t=byClub(c.clubId),A=FIFOSCareerDevelopment,d=A.read(c),captain=A.leadership(c,t).ranked[0],agent=t.players.filter(p=>!ClubDesk.terms(c,p).renewed).sort((a,b)=>ClubDesk.terms(c,a).demand-ClubDesk.terms(c,b).demand)[0];return {captain:captain.id,youth:d.intakes[c.season][1].id,agent:agent.id};});
 await click('[data-career9="captain"][data-career10-id="'+ids.captain+'"]');await page.waitForFunction(id=>FIFOSCareerDevelopment.read(state.career).leaders.captain===id,ids.captain);
 assert.ok(await page.locator('.career10-academy').evaluate(e=>e.scrollWidth<=e.clientWidth+2));await page.locator('.career10-panel[aria-label="유소년 아카데미"]').screenshot({path:'career10-'+device+'-academy.png'});
 await tab('club');await page.locator('.career-subnav [data-tab="contracts"]').evaluate(b=>b.click());const row=page.locator('.career10-agent').filter({has:page.locator('[data-career9="offer"][data-career10-id="'+ids.agent+'"]')});await row.locator('summary').click();await row.locator('[data-agent-wage]').fill('1');
 const before=await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance);await click('[data-career9="offer"][data-career10-id="'+ids.agent+'"]');await page.waitForFunction(id=>FIFOSCareerDevelopment.read(state.career).agents[id]?.status==='counter',ids.agent);
 assert.equal(await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance),before);await page.locator('.career10-counter').screenshot({path:'career10-'+device+'-agent.png'});await click('[data-career9="accept"][data-career10-id="'+ids.agent+'"]');await page.waitForFunction(id=>FIFOSCareerDevelopment.read(state.career).agents[id]?.status==='signed',ids.agent);
 const signed=await page.evaluate(id=>({contract:state.career.contracts[id],payment:state.career.contractPayments.at(-1),balance:FIFOSEnhancement.ledger(state.career).balance}),ids.agent);assert.equal(before-signed.balance,signed.payment.cost);
 for(let i=0;i<5;i++){
  await tab('match');
  if(i===0||await page.evaluate(()=>!!nextExtra(state.career))||!await page.locator('[data-action="quick-sim"]').first().isEnabled()){
   await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});
   await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
   await page.locator('[data-speed="4"]').waitFor({timeout:180000});await click('[data-speed="4"]');
   await page.waitForFunction(()=>liveSession?.halftimeBreak,null,{timeout:180000});await page.locator('[data-action="hold-halftime"]').click({timeout:7000});await click('[data-action="live-toggle"]');
  }else await click('[data-action="quick-sim"]');
  await page.locator('#postmatch-heading').waitFor({timeout:300000});
  played.push(await page.evaluate(()=>[postMatch.fixture.homeGoals,postMatch.fixture.awayGoals]));await page.locator('[data-action="postmatch-next"]').first().evaluate(b=>b.click());await page.waitForFunction(()=>state.page==='dashboard',null,{timeout:60000});
  if(i===1){
   await tab('training');await click('[data-career9="promote"][data-career10-id="'+ids.youth+'"]');await page.waitForFunction(id=>byClub(state.career.clubId).players.some(p=>p.id===id),ids.youth);
   await click('[data-growth-player="'+ids.youth+'"]');await page.locator('.career10-curve').waitFor();await page.locator('.career10-curve').screenshot({path:'career10-'+device+'-curve.png'});
  }
 }
 const journey=await page.evaluate(()=>FIFOSJourney.read(state.career));assert.ok(Object.keys(journey.receipts).length>=4);assert.ok(journey.form.length>=4);console.log('CAREER10 LIVE',JSON.stringify({board:journey.board,reputation:journey.reputation,form:journey.form,reaction:journey.reaction}));
 const evidence=await page.evaluate(x=>{const c=state.career,A=FIFOSCareerDevelopment,d=A.read(c),p=byClub(c.clubId).players.find(q=>q.id===x.youth);return {youth:p?.id,overall:p?.overall,age:p?.age,leaders:d.leaders,agent:d.agents[x.agent],contract:c.contracts[x.agent],payment:c.contractPayments.find(q=>q.id===x.agent),deals:(c.leagueDeals||[]).map(r=>({id:r.player.id,seller:r.seller,buyer:r.buyer,valid:byClub(r.buyer).players.some(p=>p.id===r.player.id)&&!byClub(r.seller).players.some(p=>p.id===r.player.id)}))}},ids);
 assert.equal(evidence.youth,ids.youth);assert.equal(evidence.leaders.captain,ids.captain);assert.equal(evidence.agent.status,'signed');assert.ok(evidence.deals.length>0&&evidence.deals.every(d=>d.valid));
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='ENG1'&&l.ready),null,{timeout:120000});await click('[data-account-action="local"]');await click('[data-save="career10-qa0"]');await page.waitForFunction(()=>state.page==='dashboard');
 const saved=await page.evaluate(x=>({youth:byClub(state.career.clubId).players.some(p=>p.id===x.youth),contract:state.career.contracts[x.agent],leader:FIFOSCareerDevelopment.read(state.career).leaders.captain,payments:state.career.contractPayments.filter(p=>p.id===x.agent).length}),ids);
 assert.deepEqual(saved,{youth:true,contract:evidence.contract,leader:ids.captain,payments:1});
 assert.deepEqual(errors,[]);assert.deepEqual(httpErrors,[]);
 result={device,matches:played,evidence,saved,errors,httpErrors};console.log('CAREER10 BROWSER',JSON.stringify(result));
}finally{if(!result)console.log('CAREER10 BROWSER ERRORS',JSON.stringify({errors,httpErrors,played}));await page.screenshot({path:'career10-'+device+'-last.png'}).catch(()=>{});await browser.close();}
