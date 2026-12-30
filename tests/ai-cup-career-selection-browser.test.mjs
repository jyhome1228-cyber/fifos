import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.AI_CUP_QA_URL||'https://forzaeleven.com/game/';
assert(base==='https://forzaeleven.com/game/'||/^http:\/\/(localhost|127\.0\.0\.1):\d+\/game\/$/.test(base));
const proxy=process.env.AI_CUP_QA_PROXY,patchRoot=process.env.AI_CUP_QA_PATCH_ROOT;
const browser=await chromium.launch({headless:true,...(proxy?{proxy:{server:proxy}}:{}),...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
async function run(mobile){
 const label=mobile?'mobile':'desktop',page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,ignoreHTTPSErrors:!!proxy,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(patchRoot){for(const f of ['engine.js','game.js'])await page.route('**/game/'+f+'?*',r=>r.fulfill({path:resolve(patchRoot,'game',f),contentType:'application/javascript'}));}
 const click=sel=>page.locator(sel).first().click({timeout:45000});
 const log=(...args)=>console.log(label,...args);
 try{
  await page.addInitScript(()=>localStorage.setItem('forza.firstCareerCreated','1'));
  await page.goto(base+'?qa=ai-cup-'+Date.now(),{waitUntil:'domcontentloaded',timeout:120000});
  const local=page.locator('[data-account-action="local"]');
  await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:150000});
  if(await local.isVisible())await local.click();
  await click('[data-action="new"]');await page.locator('#manager').fill('AI 리그 선택 QA');await page.getByRole('button',{name:'프로필 선택',exact:true}).click();await page.getByRole('button',{name:/마커스 휘트필드/}).click();await click('[data-action="next"]');
  const ids=await page.locator('[data-orbit-kind="country"] [data-country]').evaluateAll(es=>es.map(e=>e.dataset.country));
  assert.deepEqual(ids,['ENG','GER','FRA','ITA']);assert.equal(await page.locator('[data-country="ESP"],[data-country="NED"]').count(),0);assert.equal(await page.locator('[data-orbit-kind="country"] [data-country]:enabled').count(),4);
  await page.screenshot({path:'/tmp/ai-cup-'+label+'-select.png'});log('country list',ids);
  await click('[data-orbit-kind="country"] [data-orbit-view="rail"]');assert.equal(await page.locator('[data-orbit-kind="country"] [data-country]').count(),4);
  await click('[data-orbit-kind="country"] [data-orbit-view="grid"]');
  const world=await page.evaluate(()=>{
   const prior={country:state.country,league:state.league,club:state.club};
   const all=leagues.map(l=>({id:l.id,clubs:l.teams.length,ready:l.ready,selectable:canStartLeague(l)}));
   const stale=['NED1','ESP1','ESP2'].map(id=>{state.country=id.slice(0,3);state.league=id;return {id,leagueChoices:draftOrbitItems('league').length,clubChoices:draftOrbitItems('club').length,allowed:canStartLeague(currentLeague())};});
   Object.assign(state,prior);
   // Verify actual qualification/draw over all six world nations with a complete deterministic QA table.
   const results=Object.fromEntries(leagues.filter(l=>l.id.endsWith('1')).map(l=>{const ids=l.teams.map(t=>t.id);return [l.id,core.schedule(ids).map(f=>({...f,homeGoals:ids.indexOf(f.home)<ids.indexOf(f.away)?1:0,awayGoals:ids.indexOf(f.home)>ids.indexOf(f.away)?1:0}))]}));
   const qualification=comp.qualifyEurope(leagues,results);
   const draw=Object.fromEntries(['CEC','CONF'].map(id=>{const groups=comp.europeanDraw(id,qualification[id],'2027/28').groups;return [id,{teams:qualification[id].length,spanish:qualification[id].filter(e=>e.country==='ESP').length,dutch:qualification[id].filter(e=>e.country==='NED').length,groups:groups.map(g=>g.teamIds.map(id=>id.slice(0,3)))}]}));
   return {all,stale,draw};
  });
  assert.equal(world.all.length,19);assert.equal(world.all.reduce((n,l)=>n+l.clubs,0),338);assert.equal(world.all.filter(l=>l.selectable).length,16);assert.equal(world.all.filter(l=>l.selectable).reduce((n,l)=>n+l.clubs,0),284);assert(world.stale.every(x=>!x.allowed&&x.leagueChoices===0&&x.clubChoices===0));for(const d of Object.values(world.draw)){assert.equal(d.teams,24);assert.equal(d.spanish,4);assert.equal(d.dutch,4);assert(d.groups.every(g=>g.includes('ESP')&&g.includes('NED')));}
  await click('[data-country="GER"]');await click('[data-action="next"]');assert.equal(await page.locator('[data-orbit-kind="league"] [data-league]').count(),4);
  await click('[data-league="GER4"]');await click('[data-action="next"]');assert.equal(await page.locator('[data-orbit-kind="club"] [data-club]').count(),16);
  await click('[data-club="GER4-A"]');await click('[data-action="next"]');await click('[data-action="start"]');await page.waitForFunction(()=>state.career?.leagueId==='GER4'&&state.career?.clubId==='GER4-A',null,{timeout:60000});
  const saved=await page.evaluate(()=>({valid:core.validSave(state.career),club:state.career.clubId,league:state.career.leagueId,cup:crown(state.career).count,award:managerAwards().find(x=>x[0]==='world')[2]}));
  assert.deepEqual(saved,{valid:true,club:'GER4-A',league:'GER4',cup:68,award:'4개국 정규 리그 16개 모두 우승하기'});
  assert.deepEqual(errors,[]);log('PASS',JSON.stringify({world:19,clubs:338,selectable:16,selectableClubs:284,draw:world.draw,saved,errors}));
 }catch(e){log('FAIL',String(e));await page.screenshot({path:'/tmp/ai-cup-'+label+'-failed.png'}).catch(()=>{});throw e;}
 finally{await page.close();}
}
try{await Promise.all([run(false),run(true)]);}finally{await browser.close();}
