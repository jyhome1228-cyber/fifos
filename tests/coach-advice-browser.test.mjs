import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile',device=mobile?'mobile':'pc',real=process.env.S5_QA_ACCOUNT==='real';
const live=real||process.env.S5_QA_MATCH==='1';
const url=process.env.S5_QA_URL||'http://127.0.0.1:8792';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,proxy:process.env.S5_QA_PROXY==='1'?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',ignoreHTTPSErrors:process.env.S5_QA_PROXY==='1'});
const errors=[],scores=[],checked=[];page.on('pageerror',e=>errors.push(String(e)));page.on('crash',()=>errors.push('crash'));
const click=async s=>{console.log(device,'click',s);await page.locator(s).first().click({timeout:60000});};
const coach=page.locator('.coach-advice');
const primary=coach.locator('.ca-primary');
async function fit(){
 await coach.waitFor({timeout:60000});await coach.scrollIntoViewIfNeeded();
 const size=await coach.evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,vw:innerWidth,scroll:e.scrollWidth,client:e.clientWidth,buttons:[...e.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.getBoundingClientRect().height)}});
 assert.ok(size.left>=-1&&size.right<=size.vw+1&&size.scroll<=size.client+2&&size.buttons.every(h=>h>=36),JSON.stringify(size));
}
async function expect(kind){await fit();assert.equal(await primary.getAttribute('data-advice-kind'),kind);checked.push(kind);}
async function home(){await click('[data-tab="overview"]');await page.waitForFunction(()=>state.tab==='overview');}
async function play(){
 await page.waitForFunction(()=>state.tab==='match');
 if(await page.locator('dialog.coach-tour-dialog').count()){await page.locator('dialog.coach-tour-dialog[open]').waitFor();await click('dialog.coach-tour-dialog[open] .coach-tour-inspect');}
 await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});
 await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
 await page.locator('[data-speed="4"]').waitFor({timeout:180000});await click('[data-speed="4"]');
 assert.equal(await coach.count(),0);
 await page.waitForFunction(()=>liveSession?.halftimeBreak||state.page==='postmatch',null,{timeout:240000});
 if(await page.evaluate(()=>!!liveSession?.halftimeBreak&&state.page==='live')){
  const hold=page.locator('[data-action="hold-halftime"]');
  if(await hold.count()&&await hold.isVisible())await hold.click({timeout:7000});
  if(await page.evaluate(()=>!!liveSession?.paused&&state.page==='live'))await click('[data-action="live-toggle"]');
 }
 await page.locator('#postmatch-heading').waitFor({timeout:300000});
 const score=await page.evaluate(()=>[postMatch.fixture.homeGoals,postMatch.fixture.awayGoals]);scores.push(score);console.log(device,'2D full-time',score);
 await click('[data-action="postmatch-next"]');await page.waitForFunction(()=>state.page==='dashboard',null,{timeout:120000});
}
async function start(){
 await page.goto(url+'/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(real){
  await page.waitForFunction(()=>accountInfo().phase==='signedout',null,{timeout:90000});
  await click('[data-account-action="toggle"]');await page.locator('#account-email').fill('forza-coach5-'+device+'-'+Date.now()+'@example.com');
  const pw='QA-S5-'+Date.now()+'-X!';await page.locator('#account-password').fill(pw);await page.locator('#account-confirm').fill(pw);await click('#fifos-account-form button[type=submit]');
  await page.waitForFunction(()=>state.page==='launch'&&accountMode==='cloud',null,{timeout:120000});
 }else{
  await click('[data-account-action="local"]');await page.waitForFunction(()=>state.page==='launch'&&accountMode==='local',null,{timeout:90000});
 }
 await click('[data-action="new"]');await page.locator('#manager').fill('수석 코치 QA');await click('[data-action="next"]');await click('[data-coach="COACH001"]');await click('[data-action="next"]');await click('[data-club="ENG3-A"]');await click('[data-action="next"]');await click('[data-action="start"]');
 await page.waitForFunction(()=>state.page==='dashboard'&&state.career?.welcomeTour?.step===0,null,{timeout:120000});
 assert.equal(await coach.count(),0);
 await click('[data-onboard-tour="club"]');await click('[data-onboard-tour="squad"]');await click('[data-onboard-tour="lineup"]');await click('[data-onboard-tour="match"]');
}
async function reload(id){
 if(real)await page.waitForFunction(()=>accountInfo().phase==='cloud'&&accountInfo().pending===0&&!accountInfo().saveError,null,{timeout:120000});
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof state!=='undefined'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(!real)await click('[data-account-action="local"]');
 await click('[data-save="'+id+'"]');await page.waitForFunction(()=>state.page==='dashboard'&&state.tab==='overview');
}
try{
 await start();const id=await page.evaluate(()=>state.career.id);
 if(live){
  await play();assert.equal(await coach.count(),0);
  await page.locator('.operations-guide').waitFor({timeout:60000});await click('[data-ops-tour="skip"]');
  assert.equal(await coach.count(),0);
  await click('[data-tab="match"]');await play();await page.locator('.season-plan').waitFor({timeout:90000});
  // No injected health, contract or league state in the online account.
  const expected=await page.evaluate(()=>{const c=state.career,l=careerLeague(c),t=byClub(c.clubId),r=FIFOSCompetitions.standings(l.teams.map(t=>t.id),c.fixtures),n=nextExtra(c)||c.fixtures.find(f=>f.round>=c.round&&[f.home,f.away].includes(c.clubId));return FIFOSCoachAdvice.model(c,t,savedLineup(c,t),r,n).map(x=>x.id);});
  console.log(device,'match advice',expected);
  if(expected.length){await expect(expected[0]);await coach.screenshot({path:'/tmp/s5-'+device+'-real.png'});}
  else assert.equal(await coach.count(),0);
  await reload(id);assert.equal(await page.evaluate(()=>FIFOSCoachAdvice.ownGames(state.career).length),2);await page.locator('.season-plan').waitFor();
  if(expected.length)await expect(expected[0]);
 }else{
  // Deterministic scenario setup exists only in a local test career. Exercise
  // real game screens and saved records without fabricating a cloud account.
  const data=await page.evaluate(()=>{
   const c=state.career,t=byClub(c.clubId),p=savedLineup(c,t),[expired,injured,tired]=p.ids.slice(1,4);
   let i=0;const fixtures=c.fixtures.map(f=>{if(![f.home,f.away].includes(c.clubId)||i++>=3)return f;return {...f,homeGoals:f.home===c.clubId?0:2,awayGoals:f.home===c.clubId?2:0};});
   const next={...c,round:4,fixtures,welcomeTour:{version:2,step:6},postMatchTour:{version:1,step:8},contracts:{...Object.fromEntries(t.players.map(p=>[p.id,{years:3,wage:500,renewedSeason:c.season}])),[expired]:{years:0,wage:500}},discipline:{[expired]:{contractExpired:true},[injured]:{injury:2}},fitness:{[tired]:48}};
   core.update(careerStorage(),c,next);state.career=next;readSaves();state.tab="overview";render();return {expired,injured,tired};
  });
  await expect('contract');await coach.screenshot({path:'/tmp/s5-'+device+'-advice.png'});await click('.ca-more summary');await fit();assert.equal(await coach.locator('.ca-more .ca-item').count(),3);
  await coach.screenshot({path:'/tmp/s5-'+device+'-expanded.png'});
  await click('.ca-primary .ca-go');assert.equal(await page.evaluate(()=>state.tab),'contracts');await home();
  await click('.ca-primary .ca-later');await expect('availability');await click('.ca-primary .ca-go');assert.equal(await page.evaluate(()=>state.tab),'news');await home();
  await click('.ca-primary .ca-later');await expect('fitness');await click('.ca-primary .ca-go');assert.equal(await page.evaluate(()=>state.tab),'training');assert.equal(await page.evaluate(()=>state.trainingSection),'condition');await page.locator('.training-condition').waitFor();await home();
  await click('.ca-primary .ca-later');await expect('form');await click('.ca-primary .ca-go');assert.equal(await page.evaluate(()=>state.tab),'lineup');await home();
  await click('.ca-primary .ca-later');await fit();assert.equal(await primary.count(),0);assert.match(await coach.innerText(),/나중에 확인할 조언 4개/);
  await reload(id);await fit();assert.equal(await primary.count(),0);
  await click('.coach-advice [data-coach-advice-reset]');await expect('contract');
  await click('.ca-primary .ca-later');
  // A changed/new condition reactivates its notice even while other notices are snoozed.
  await page.evaluate(({expired})=>{const c=state.career,t=byClub(c.clubId),other=t.players.find(p=>p.id!==expired&&!c.discipline?.[p.id]);const next={...c,contracts:{...c.contracts,[other.id]:{years:0,wage:500}},discipline:{...c.discipline,[other.id]:{contractExpired:true}}};core.update(careerStorage(),c,next);state.career=next;readSaves();render();},data);
  await expect('contract');assert.match(await primary.innerText(),/2명/);
  // Resolve all urgent issues and establish a real late-season table from saved local fixtures.
  await page.evaluate(()=>{const c=state.career,t=byClub(c.clubId);const rounds=Math.ceil((careerLeague(c).teams.length-1)*2/2);const fixtures=c.fixtures.map(f=>f.round<=rounds?{...f,homeGoals:f.home===c.clubId?3:f.away===c.clubId?0:1,awayGoals:f.away===c.clubId?3:f.home===c.clubId?0:1}:f);const next={...c,round:rounds+1,fixtures,fitness:{},discipline:{},contracts:Object.fromEntries(t.players.map(p=>[p.id,{years:3,wage:500,renewedSeason:c.season}]))};core.update(careerStorage(),c,next);state.career=next;readSaves();render();});
  await expect('promotion');await coach.screenshot({path:'/tmp/s5-'+device+'-promotion.png'});await click('.ca-primary .ca-go');assert.equal(await page.evaluate(()=>state.tab),'standings');await home();await expect('promotion');
 }
 assert.deepEqual(errors,[]);console.log(device,'PASS',JSON.stringify({real,live,scores,checked,errors}));
}catch(e){console.error(device,'FAIL',String(e),errors);await page.screenshot({path:'/tmp/s5-'+device+'-failure.png'}).catch(()=>{});throw e;}
finally{await browser.close();}
