import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile', device=mobile?'mobile':'pc';
const base=process.env.OPS_QA_URL||'http://127.0.0.1:8830';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,proxy:process.env.OPS_QA_PROXY==='1'?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',ignoreHTTPSErrors:true});
const errors=[],network=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=500)network.push([r.status(),r.url()]);});page.on('crash',()=>errors.push('crash'));
const click=async s=>{console.log(device,s);await page.locator(s).first().click({timeout:30000});};
const shot=async name=>page.screenshot({path:'/tmp/fe-squad-'+(process.env.QA_LABEL||'after')+'-'+device+'-'+name+'.png'});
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
 await nav('squad');await page.locator('.sq-desk').waitFor();await shot('roster');
 assert.ok(await page.locator('.sq-desk').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 const initial=await page.evaluate(()=>({id:state.career.id,club:state.career.clubId,plan:editorPlan(state.career,byClub(state.career.clubId)),tactic:state.tactic}));
 if(mobile){await click('.mobile-play-nav [data-board-drop="bench"]');}
 await click('.squad-board-column.bench [data-squad-select]');
 await click('[data-squad-tools]');assert.ok(await page.locator('#sq-manage').isVisible());await click('[data-squad-tools]');assert.ok(!await page.locator('#sq-manage').isVisible());
 await click('[data-squad-profile]');
 await page.locator('dialog.squad-dialog[open]').waitFor();await shot('profile');
 await click('[data-profile-view="bio"]');await shot('bio');
 assert.ok(await page.locator('.profile-facts').isVisible());
 await click('[data-profile-view="season"]');assert.ok(await page.locator('.profile-season').isVisible());
 await click('[data-profile-view="skills"]');assert.ok(await page.locator('.profile-abilities').isVisible());
 assert.ok(!await page.locator('.profile-season').isVisible());
 await click('[data-action="close-player"]');
 if(process.env.QA_BASELINE!=='1'){
  const incoming=initial.plan.bench[0];
  await click('.squad-board-column.bench [data-squad-choose="'+incoming+'"]');
  await page.locator('#squad-placement-dialog[open]').waitFor();
  const tab=page.locator('#squad-placement-dialog [data-squad-destination="start"]');
  if(await tab.count()&&await tab.getAttribute('aria-pressed')!=='true')await tab.click();
  const option=page.locator('#squad-placement-dialog [data-target^="start:"]').first();
  await option.waitFor();const target=await option.getAttribute('data-target'),slot=Number(target.split(':')[1]),outgoing=initial.plan.ids[slot];
  await option.click();await page.waitForFunction(x=>editorPlan(state.career,byClub(state.career.clubId)).ids[x.slot]===x.incoming,{slot,incoming});
  if(await page.locator('[data-action="save-lineup"]').count())await click('[data-action="save-lineup"]');
  await page.waitForFunction(x=>state.career.lineup.ids[x.slot]===x.incoming,{slot,incoming});
  assert.ok(await page.evaluate(id=>state.career.lineup.bench.includes(id),outgoing));
  console.log(device,'substitution saved',incoming,outgoing,slot);
 }
 await page.locator('.sq-banner [data-tab="lineup"]').click();await page.locator('.tac-pitch').waitFor();await shot('lineup');
 assert.ok(await page.locator('.tac-pitch').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 if(process.env.QA_BASELINE!=='1'){
  // The in-pitch workflow is distinct from the roster's swap dialog.
  const pair=await page.evaluate(()=>{const c=state.career,t=byClub(c.clubId),plan=editorPlan(c,t),i=lineup.slots(plan.formation).findIndex(s=>s.position==='GK'),id=plan.bench.find(id=>t.players.find(p=>p.id===id)?.position==='GK');return {i,id,old:plan.ids[i]};});
  assert.ok(pair.i>=0&&pair.id);
  await click('.tac-bench-grid [data-lineup-player="'+pair.id+'"]');
  await page.waitForFunction(id=>state.lineupSwapSource===id,pair.id);
  await click('.tac-pitch [data-slot="'+pair.i+'"]');
  await page.waitForFunction(({i,id})=>editorPlan(state.career,byClub(state.career.clubId)).ids[i]===id,pair);
  if(await page.locator('[data-action="save-lineup"]').count())await click('[data-action="save-lineup"]');
  await page.waitForFunction(({i,id})=>state.career.lineup.ids[i]===id,pair);
  assert.ok(await page.evaluate(id=>state.career.lineup.bench.includes(id),pair.old));
  console.log(device,'pitch swap saved',pair);
 }
 await click('.plan-picker summary');await shot('formations');
 if(process.env.QA_BASELINE!=='1'){
  const formation=await page.locator('.tac-formation:not(.active)').first().getAttribute('data-formation');
  await click('[data-formation="'+formation+'"]');
  await page.waitForFunction(f=>editorPlan(state.career,byClub(state.career.clubId)).formation===f,formation);
  if(await page.locator('[data-action="save-lineup"]').count())await click('[data-action="save-lineup"]');
  await page.waitForFunction(f=>state.career.lineup.formation===f,formation);
  await click('[data-action="toggle-tactics"]');const tactic=await page.locator('[data-tactic][aria-pressed="false"]').first().getAttribute('data-tactic');await click('[data-tactic="'+tactic+'"]');await page.waitForFunction(t=>state.tactic===t,tactic);
  const detail=page.locator('[data-detail][aria-pressed="false"]').first();
  const detailKey=await detail.getAttribute('data-detail'),detailValue=await detail.getAttribute('data-value');
  await detail.click();await page.waitForFunction(({k,v})=>detailPlan(state.career)[k]===v,{k:detailKey,v:detailValue});
  await shot('tactics');
  const saved=await page.evaluate(()=>({lineup:state.career.lineup,tactic:state.tactic,details:detailPlan(state.career)}));
  await page.reload({waitUntil:'domcontentloaded'});await wait(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready));
  await click('[data-account-action="local"]');await click('[data-save="'+initial.id+'"]');await wait(()=>state.page==='dashboard');
  assert.deepEqual(await page.evaluate(()=>({lineup:state.career.lineup,tactic:state.tactic,details:detailPlan(state.career)})),saved);
  console.log(device,'saved + reloaded',JSON.stringify({formation,tactic,detailKey,detailValue,club:initial.club,starterCount:saved.lineup.ids.length}));
 }
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
}finally{console.log(device,JSON.stringify({errors,network}));await shot('last').catch(()=>{});await browser.close();}
