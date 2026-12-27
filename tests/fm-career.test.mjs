import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try {
 for(const mobile of [false,true]){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='NED1'&&l.ready),null,{timeout:120000});
  const local=page.locator('[data-account-action="local"]');
  if(await local.isVisible())await local.click();
  await page.waitForFunction(()=>typeof state!=='undefined'&&state.page!=='account',null,{timeout:60000});
  const data=await page.evaluate(()=>{
   const l=leagues.find(l=>l.id==='NED1'),old=leagues.find(l=>l.id==='ENG3');
   const c=FIFOSCore.createCareer('Career QA',old,old.teams[0].id,'old-test');
   const existing={...c,onboardingMissions:{version:1,claimed:['pack']},managerProfileId:'',worldMembership:Object.fromEntries(leagues.filter(x=>x.id!=='NED1').map(x=>[x.id,x.teams.map(t=>t.id)]))};
   const restored=FIFOSCore.decode(FIFOSCore.encode([existing]));
   if(JSON.stringify(JSON.parse(restored)[0])!==JSON.stringify(existing))throw Error('legacy save changed');
   if(!FIFOSWorldSeason.leagues(existing,leagues).some(x=>x.id==='NED1'))throw Error('legacy world missing NED1');
   const fresh=FIFOSCore.createCareer('Dutch QA',l,l.teams[0].id,'ned-test');
   state.career=fresh;state.page='dashboard';state.tab='overview';render();
   return {clubs:l.teams.length,players:l.teams.flatMap(t=>t.players).length,matches:fresh.fixtures.filter(f=>[f.home,f.away].includes(fresh.clubId)).length};
  });
  assert.deepEqual(data,{clubs:16,players:288,matches:30});
  assert.equal(await page.locator('.career-nav [data-tab="packs"],.career-nav [data-tab="star-up"],.frame-tickets,.sp-hub').count(),0);
  await page.locator('.career-nav [data-tab="archive"]').click();
  await page.getByRole('heading',{name:'특별 대회 기록',exact:true}).waitFor();
  await page.locator('.career-nav [data-tab="players"],.career-nav [data-tab="squad"]').first().click();
  await page.locator('.squad-roster-row').first().waitFor();
  await page.locator('.career-nav [data-tab="market"]').click();
  await page.locator('select[name="league"] option[value="NED1"]').waitFor({state:'attached'});
  assert.equal(await page.locator('select[name="league"] option[value="legend-market"]').count(),0);
  assert.deepEqual(errors,[]);
  console.log(mobile?'MOBILE PASS':'PC PASS',data);
  await page.close();
 }
} finally {await browser.close();}
