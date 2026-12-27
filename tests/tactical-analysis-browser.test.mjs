import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[],httpErrors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()===503)httpErrors.push(r.url())});
const click=async selector=>page.locator(selector).first().click({timeout:60000});
const tab=async name=>page.locator('.career-nav [data-tab="'+name+'"]').evaluate(b=>b.click());
let result;
try{
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='NED1'&&l.ready)&&!!window.FIFOSTactics?.heatmap,null,{timeout:120000});
 await click('[data-account-action="local"]');
 await page.waitForFunction(()=>accountMode==='local'&&state.page==='launch',null,{timeout:60000});
 await page.evaluate(()=>{
  const l=leagues.find(l=>l.id==='NED1'),c={...FIFOSCore.createCareer('Analysis 5 QA',l,'NED1-P','analysis5-qa'),quickLeft:2};
  core.write(careerStorage(),c);readSaves();render();
 });
 await click('[data-save="analysis5-qa"]');await page.waitForFunction(()=>state.page==='dashboard');
 await tab('match');await page.locator('.opposition-analysis .opposition-meter').first().waitFor();
 assert.equal(await page.locator('.opposition-analysis .opposition-meter').count(),4);
 assert.ok(await page.locator('.tactical-progress').first().evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 await click('.opposition-orders summary');
 const id=await page.locator('[data-opp-id][data-opp-key="mark"]').last().getAttribute('data-opp-id');
 for(const k of ['mark','press','foot']){const b=page.locator('[data-opp-id="'+id+'"][data-opp-key="'+k+'"]');if(await b.isEnabled())await b.click();}
 assert.ok(await page.evaluate(id=>state.career.detailTactics.opposition[id].mark&&state.career.detailTactics.opposition[id].press,id));
 await click('[data-matchup-preset]');assert.ok(await page.evaluate(id=>state.career.detailTactics.opposition[id].mark,id));
 if(!await page.locator('.opposition-orders').evaluate(e=>e.open))await click('.opposition-orders summary');
 assert.ok(await page.locator('.opposition-orders').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 await page.locator('.opposition-orders').screenshot({path:'analysis5-'+(mobile?'mobile':'pc')+'-orders.png'});
 await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});
 await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
 await page.locator('[data-speed="4"]').waitFor({timeout:180000});await click('[data-speed="4"]');
 await page.waitForFunction(()=>liveSession?.minute>=12&&!liveSession.paused,null,{timeout:180000});
 const change=await page.evaluate(async()=>{
  const s=liveSession,old=s.frames[0],start=performance.now(),b=document.querySelector('[data-live-opp][data-opp-key="press"]:not([aria-pressed="true"])');
  if(!b)throw Error('Missing live individual order');
  const target=b.dataset.liveOpp;b.click();
  while(s.orderPending){await new Promise(r=>setTimeout(r,50));if(performance.now()-start>60000)throw Error('Order timeout');}
  if(!s.detail.opposition[target]?.press||s.actionError||s.frames[0]!==old)throw Error('Order not applied: '+s.actionError);
  return {minute:s.changes.at(-1).minute,target,elapsedMs:Math.round(performance.now()-start)};
 });
 console.log('LIVE INDIVIDUAL ORDER',JSON.stringify(change));
 await page.waitForFunction(()=>liveSession?.halftimeBreak,null,{timeout:180000});
 await page.locator('[data-action="hold-halftime"]').click({timeout:7000});
 await page.locator('.halftime-adviser').waitFor({timeout:10000});
 assert.ok(await page.locator('.halftime-adviser').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 await page.locator('.halftime-adviser').screenshot({path:'analysis5-'+(mobile?'mobile':'pc')+'-halftime.png'});
 const choice=page.locator('[data-live-advice]').first();
 if(await choice.count()){
  const key=await choice.getAttribute('data-live-advice'),value=await choice.getAttribute('data-live-value');
  await choice.click();await page.waitForFunction(({key,value})=>!liveSession.orderPending&&liveSession.detail[key]===value,{key,value},{timeout:60000});
  console.log('HALFTIME ADVICE APPLIED',key,value);
 }else console.log('HALFTIME ADVICE: maintain');
 await click('[data-action="live-toggle"]');
 await page.locator('#postmatch-heading').waitFor({timeout:300000});
 await page.locator('.match-analysis-report').first().waitFor();
 assert.equal(await page.locator('.match-heat-grid').count(),2);
 assert.ok(await page.locator('.match-analysis-report').first().evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 await page.locator('.match-analysis-report').first().screenshot({path:'analysis5-'+(mobile?'mobile':'pc')+'-heatmap.png'});
 const first=await page.evaluate(()=>{const f=state.career.fixtures.filter(f=>[f.home,f.away].includes(state.career.clubId)&&f.report).at(-1),side=f.home===state.career.clubId?'home':'away';return {goals:[f.homeGoals,f.awayGoals],heat:FIFOSTactics.heatmap(f.report,side).count,changes:f.report.changes,progress:FIFOSTactics.progress(state.career),orders:f.report.spatialMetrics.reduce((n,m)=>n+(m.orders?.[side]?.press||0),0)};});
 assert.ok(first.heat>0&&first.orders>0&&first.changes.some(c=>c.type==='tactics'&&!c.ai));assert.ok(first.progress.cohesion>45&&first.progress.receipts.length===1);
 console.log('DIRECT QA',JSON.stringify(first));
 await click('[data-action="postmatch-next"]');await page.waitForFunction(()=>state.page==='dashboard');
 await tab('match');
 if(await page.evaluate(()=>!!nextExtra(state.career))){
  await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');await page.locator('[data-speed="4"]').waitFor({timeout:180000});await click('[data-speed="4"]');
 }else await click('[data-action="quick-sim"]');
 await page.locator('#postmatch-heading').waitFor({timeout:300000});await page.locator('.match-heat-grid').first().waitFor();
 await click('[data-action="postmatch-next"]');await page.waitForFunction(()=>state.page==='dashboard');
 const before=await page.evaluate(()=>{const p=FIFOSTactics.progress(state.career);return {p,matches:state.career.fixtures.filter(f=>[f.home,f.away].includes(state.career.clubId)&&f.report).map(f=>[f.homeGoals,f.awayGoals])};});
 assert.ok(before.p.receipts.length===2);assert.ok(before.matches.length>=2);
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='NED1'&&l.ready),null,{timeout:120000});
 await click('[data-account-action="local"]');await click('[data-save="analysis5-qa"]');await page.waitForFunction(()=>state.page==='dashboard');
 assert.deepEqual(await page.evaluate(()=>FIFOSTactics.progress(state.career)),before.p);
 assert.deepEqual(errors,[]);assert.deepEqual(httpErrors,[]);
 result={device:mobile?'mobile':'pc',matches:before.matches,progress:before.p,errors,httpErrors};console.log('BROWSER ANALYSIS QA',JSON.stringify(result));
}finally{
 if(!result)console.log('BROWSER ANALYSIS ERRORS',JSON.stringify({errors,httpErrors}));
 await page.screenshot({path:'analysis5-'+(mobile?'mobile':'pc')+'-last.png'}).catch(()=>{});await browser.close();
}
