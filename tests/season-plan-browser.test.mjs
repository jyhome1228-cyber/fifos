import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.S4_QA_URL||'http://127.0.0.1:8791',device=process.argv[2]||'pc',real=process.env.S4_QA_ACCOUNT==='real',mobile=device==='mobile';
const proxy=process.env.S4_QA_PROXY==='1'?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,proxy,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(e.stack||String(e)));page.on('crash',()=>errors.push('page crash'));
const click=async s=>{console.log(device,'click',s);await page.locator(s).first().click({timeout:60000});};
const plan=page.locator('.season-plan');
async function check(){
 await plan.waitFor({timeout:90000});await plan.scrollIntoViewIfNeeded();
 const b=await plan.evaluate(el=>{const r=el.getBoundingClientRect();return [r.left,r.right,innerWidth,el.scrollWidth,el.clientWidth,[...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=36)]});
 assert.ok(b[0]>=-1&&b[1]<=b[2]+1&&b[3]<=b[4]+2&&b[5],JSON.stringify(b));
 assert.equal(await plan.locator('.sp-card').count(),4);assert.equal(await plan.locator('.sp-route li').count(),3);
}
async function settle(){
 return page.evaluate(async()=>{
  const c=state.career,l=careerLeague(c),next=await match.advanceRoundAsync(c,l,state.tactic);
  const f=next.fixtures.find(f=>f.round===c.round&&[f.home,f.away].includes(c.clubId)),t=byClub(c.clubId);
  let saved=payMatch(next,f,false,c,savedLineup(c,t).ids);
  saved=FIFOSOnboardingMissions.syncSeason(FIFOSOnboardingMissions.visit(saved),t.players);
  core.update(careerStorage(),c,saved);state.career=saved;readSaves();state.tab="overview";render();
  return [f.homeGoals,f.awayGoals];
 });
}
try{
 await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(real){
  await page.waitForFunction(()=>accountInfo().phase==='signedout',null,{timeout:90000});
  await click('[data-account-action="toggle"]');
  await page.locator('#account-email').fill('forza-season-qa-'+device+'-'+Date.now()+'@example.com');
  const pw='QA-S4-'+Date.now()+'-X!';await page.locator('#account-password').fill(pw);await page.locator('#account-confirm').fill(pw);await click('#fifos-account-form button[type=submit]');
  await page.waitForFunction(()=>state.page==='launch'&&accountMode==='cloud',null,{timeout:120000});
 }else{await click('[data-account-action="local"]');await page.waitForFunction(()=>state.page==='launch'&&accountMode==='local',null,{timeout:90000});}
 await click('[data-action="new"]');await page.locator('#manager').fill('시즌 계획 QA');await click('[data-action="next"]');await click('[data-coach="COACH001"]');await click('[data-action="next"]');await click('[data-club="ENG3-A"]');await click('[data-action="next"]');await click('[data-action="start"]');
 await page.waitForFunction(()=>state.page==='dashboard'&&state.career?.welcomeTour?.step===0,null,{timeout:120000});
 await click('[data-onboard-tour="club"]');await click('[data-onboard-tour="squad"]');await click('[data-onboard-tour="lineup"]');await click('[data-onboard-tour="match"]');
 const scores=[];scores.push(await settle());console.log(device,'first engine match settled',scores[0]);
 await page.locator('.operations-guide').waitFor();assert.equal(await plan.count(),0);
 await click('[data-ops-tour="skip"]');assert.equal(await plan.count(),0);
 scores.push(await settle());console.log(device,'second engine match settled',scores[1]);await check();
 const id=await page.evaluate(()=>state.career.id);
 await page.screenshot({path:'/tmp/s4-'+device+'-plan.png'});
 // Open existing mission list with genuine season facts and pending rewards.
 await click('.season-plan [data-season-plan="missions"]');
 await page.locator('dialog.mission-layer[open] #om-body-season').waitFor({timeout:30000});
 assert.equal(await page.locator('dialog.mission-layer[open] .om-row').count(),6);
 await click('dialog.mission-layer[open] header button');
 await click('.season-plan [data-tab="standings"]');await page.waitForFunction(()=>state.tab==='standings');
 await click('[data-tab="overview"]');await check();
 await click('.season-plan [data-growth-go],.season-plan [data-season-plan="growth"]');
 await page.waitForFunction(()=>state.tab==='training'&&state.trainingSection==='stats');
 await page.locator('.growth-page').waitFor();
 const growthBefore=await page.evaluate(()=>({id:state.growthPlayer,spent:FIFOSGrowth.info(state.career,state.growthPlayer).spent,points:FIFOSGrowth.info(state.career,state.growthPlayer).points}));
 const stat=page.locator('[data-growth-stat]:enabled').first();
 let growthSpent=false;
 if(growthBefore.points>0&&await stat.count()){
  await stat.click();await page.waitForFunction(({id,spent})=>FIFOSGrowth.info(state.career,id).spent===spent+1,growthBefore);
  assert.equal(await page.evaluate(({id})=>Object.values(state.career.growth.allocations[id]).reduce((a,b)=>a+b,0)>0,growthBefore),true);
  growthSpent=true;console.log(device,'actual youth PT allocated');
 }
 await click('[data-tab="overview"]');await check();
 await click('.season-plan [data-tab="achievements"]');await page.waitForFunction(()=>state.tab==='achievements');
 assert.match(await page.locator('.career-content').innerText(),/감독 커리어 업적/);
 await click('[data-tab="overview"]');await check();
 if(real)await page.waitForFunction(()=>accountInfo().phase==='cloud'&&accountInfo().pending===0&&!accountInfo().saveError,null,{timeout:120000});
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof state!=='undefined'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(!real)await click('[data-account-action="local"]');
 await click('[data-save="'+id+'"]');await check();
 assert.equal(await page.evaluate(()=>FIFOSPlayerPacks.managerProgress(state.career).played),2);
 assert.equal(await page.evaluate(()=>state.career.postMatchTour.step),8);
 if(growthSpent)assert.equal(await page.evaluate(({id,spent})=>FIFOSGrowth.info(state.career,id).spent===spent+1,growthBefore),true);
 // On local QA only, exercise the actual existing claim button with a
 // deterministic fixture scenario. Never insert synthetic results into cloud.
 if(!real){
  await page.evaluate(()=>{
   const c=state.career,t=byClub(c.clubId),picked=t.players.find(p=>p.age>=15&&p.age<=23),next={...c};
   let n=0;next.fixtures=c.fixtures.map(f=>{if(![f.home,f.away].includes(c.clubId)||n++>=5)return f;const home=f.home===c.clubId;return {...f,homeGoals:home?2:0,awayGoals:home?0:2,report:{ratings:{[home?'home':'away']:picked?[[picked.id,picked.position,90,7]]:[]}}};});
   next.round=6;const synced=FIFOSOnboardingMissions.syncSeason(next,t.players);core.update(careerStorage(),c,synced);state.career=synced;readSaves();render();
  });
  await check();const ep=await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance);await click('.season-plan [data-season-plan="missions"]');
  await click('dialog.mission-layer[open] [data-onboard-season="streak3"]');
  await page.waitForFunction(()=>state.career.fmMissionRewards?.["season/"+state.career.season+"/streak3"]===1000);
  assert.equal(await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance),ep+1000);
  assert.equal(await page.evaluate(()=>FIFOSOnboardingMissions.seasonRows(state.career).find(x=>x.id==="streak3").claimed),true);
  assert.ok(await page.evaluate(()=>{try{FIFOSOnboardingMissions.claimSeason(state.career,state.career.season,"streak3");return false}catch{return true}}));
 }
 assert.deepEqual(errors,[]);console.log(device,'PASS',JSON.stringify({real,scores,growthSpent,errors}));
}catch(e){console.error(device,'FAIL',String(e),errors);await page.screenshot({path:'/tmp/s4-'+device+'-failure.png'}).catch(()=>{});throw e;}
finally{await browser.close();}
