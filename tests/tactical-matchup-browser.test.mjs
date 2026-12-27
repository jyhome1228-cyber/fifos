import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[],httpErrors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()===503)httpErrors.push(r.url())});
const click=async selector=>page.locator(selector).first().click({timeout:60000});
const tab=async name=>page.locator('.career-nav [data-tab="'+name+'"]').evaluate(b=>b.click());
const target='.opposition-analysis';
try{
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='NED1'&&l.ready)&&!!window.FIFOSTactics?.scout,null,{timeout:120000});
 await click('[data-account-action="local"]');
 await page.waitForFunction(()=>accountMode==='local'&&state.page==='launch',null,{timeout:60000});
 await page.evaluate(()=>{
  const l=leagues.find(l=>l.id==='NED1'),c={...FIFOSCore.createCareer('Tactical Matchup QA',l,'NED1-P','matchup-qa'),quickLeft:2};
  core.write(careerStorage(),c);readSaves();render();
 });
 await click('[data-save="matchup-qa"]');await page.waitForFunction(()=>state.page==='dashboard');
 await tab('match');
 await page.locator(target+' .opposition-meter').first().waitFor();
 assert.equal(await page.locator(target+' .opposition-meter').count(),4);
 assert.ok(await page.locator(target).first().evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 const preset=await page.locator('[data-matchup-preset]').getAttribute('data-matchup-preset');
 await click('[data-matchup-preset]');assert.ok(await page.evaluate(id=>state.career.tactic===FIFOSTactics.PRESETS[id].tactic&&JSON.stringify(state.career.detailTactics)===JSON.stringify(FIFOSTactics.normalize(FIFOSTactics.PRESETS[id].detail)),preset));
 await page.locator(target).first().screenshot({path:'matchup-'+(mobile?'mobile':'pc')+'-prematch.png'});
 await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});
 await page.locator(target+' .opposition-meter').first().waitFor();
 await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
 await page.locator('[data-speed="4"]').waitFor({timeout:180000});await click('[data-speed="4"]');
 await page.waitForFunction(()=>liveSession?.minute>=12&&!liveSession.paused,null,{timeout:180000});
 const command=await page.evaluate(async()=>{
  const s=liveSession,key='pressing',val=s.detail[key]==='high'?'normal':'high',prior=s.frames[0],start=performance.now();
  const b=document.querySelector('[data-live-detail="'+key+'"][data-live-value="'+val+'"]');if(!b)throw Error('Missing live order');b.click();
  while(s.orderPending){await new Promise(r=>setTimeout(r,50));if(performance.now()-start>60000)throw Error('Order timeout');}
  if(s.detail[key]!==val||s.actionError||s.frames[0]!==prior)throw Error('Order failed: '+s.actionError);
  return {minute:s.changes.at(-1).minute,elapsedMs:Math.round(performance.now()-start),value:val};
 });
 console.log('LIVE ORDER',JSON.stringify(command));
 await page.waitForFunction(m=>liveSession?.minute>=m+5&&!!document.querySelector('#live-matchup .matchup-impact-grid'),command.minute,{timeout:180000});
 assert.equal(await page.locator('#live-matchup .matchup-impact-grid strong').count(),10);
 await page.locator('#postmatch-heading').waitFor({timeout:300000});
 const report=await page.evaluate(()=>{const f=state.career.fixtures.filter(f=>[f.home,f.away].includes(state.career.clubId)&&f.report).at(-1);return f&&{score:[f.homeGoals,f.awayGoals],changes:f.report.changes,impact:FIFOSTactics.impact(f.report,f.home===state.career.clubId?'home':'away',90)}});
 assert.ok(report?.changes?.some(c=>c.type==='tactics'&&!c.ai));assert.ok(report.impact?.before);
 console.log('DIRECT MATCH',JSON.stringify(report));
 await click('[data-action="postmatch-next"]');await page.waitForFunction(()=>state.page==='dashboard');
 await tab('match');
 // The second fixture is completed through the normal quick result path.
 if(await page.evaluate(()=>!!nextExtra(state.career))){
  await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');await page.locator('[data-speed="4"]').waitFor({timeout:180000});await click('[data-speed="4"]');
 }else await click('[data-action="quick-sim"]');
 await page.locator('#postmatch-heading').waitFor({timeout:300000});await click('[data-action="postmatch-next"]');await page.waitForFunction(()=>state.page==='dashboard');
 const matches=await page.evaluate(()=>state.career.fixtures.filter(f=>[f.home,f.away].includes(state.career.clubId)&&f.report).map(f=>[f.homeGoals,f.awayGoals]));
 assert.ok(matches.length>=2);assert.deepEqual(errors,[]);assert.deepEqual(httpErrors,[]);
 console.log('BROWSER MATCHUP QA',JSON.stringify({device:mobile?'mobile':'pc',matches,httpErrors,errors}));
}finally{
 if(errors.length||httpErrors.length)console.log('BROWSER ERRORS',JSON.stringify({errors,httpErrors}));
 await page.screenshot({path:'matchup-'+(mobile?'mobile':'pc')+'-last.png'}).catch(()=>{});await browser.close();
}
