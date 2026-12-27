import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';

const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const period=process.argv[4];
const mobile=process.argv[2]==='mobile';
try{
if(process.argv[2]==='pc'&&period==='dusk'&&process.argv[3]==='rain'){
 const probe=await browser.newPage();
 const failed=new Set();
 await probe.route(/\/(legendary-league\.js|pack-award\.css)(\?|$)/,route=>{
  const file=new URL(route.request().url()).pathname;
  if(failed.has(file))return route.continue();
  failed.add(file);
  return route.fulfill({status:503,body:'temporary'});
 });
 await probe.goto('http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 await probe.waitForFunction(()=>performance.getEntriesByType('navigation')[0]?.type==='reload'&&
  !sessionStorage.getItem('forza:startup-retry')&&document.querySelector('link[href*="pack-award.css"]')?.sheet!=null);
 assert.equal(failed.size,2);
 await probe.close();
 console.log('local recovery OK');
}
for(const kind of process.argv[3]==='rain'?['rain','clear','downpour']:['snow','cloud','blizzard']){
if(process.env.FULL_MATCH_ONLY==='1'&&kind!=='rain'&&kind!=='snow')continue;
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
const errors=[],httpErrors=[];
page.on('response',r=>{if([429,503].includes(r.status())){httpErrors.push(r.status());console.log('HTTP failure',r.status(),new URL(r.url()).origin+new URL(r.url()).pathname)}});
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',msg=>{if(msg.text().includes('Shader Error'))errors.push(msg.text());if(msg.type()==='error'||msg.text().startsWith('race ')||msg.text().includes('Career 3D renderer'))console.log(msg.text().slice(0,320));});
const click=async selector=>page.locator(selector).click({timeout:30000});
const text=async name=>page.getByRole('button',{name,exact:true}).click({timeout:30000});
const host=page.locator('#broadcast-pitch3d');
const metrics=()=>host.evaluate(el=>({...el.dataset}));
const score=()=>page.locator('#broadcast-score').innerText();
const active=()=>page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:40000});
let result;
try {
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/?wx='+kind,{waitUntil:'domcontentloaded'});
 // The login gateway also offers an isolated, browser-local career.
 const local=page.locator('[data-account-action="local"]');
 await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click({timeout:30000});
 await page.locator('[data-action="new"]').click({timeout:45000});
 await page.locator('#manager').fill('입체경기 QA');
 await text('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await text('감독 선택 완료');
 await page.locator('[data-orbit-kind="club"],[data-orbit-kind="country"]').first().waitFor();
 if(await page.locator('[data-orbit-kind="country"]').count()){
  await click('[data-country="ENG"]');
  await text('국가 선택 완료');
  await page.locator('[data-league^="ENG"]:enabled').last().click();
  await text('리그 선택 완료');
 }
 await page.locator('.draft-orbit-card[data-club]:visible').first().click();
 await text('이 구단 선택');
 await text('커리어 시작');
 const rewardQA=kind==='rain'||kind==='snow';
 const wallet=()=>page.evaluate(()=>{
  const c=state.career;
  return [FIFOSEnhancement.ledger(c).balance,ticketBalance(c),FIFOSPlayerPacks.freeCount(c,'premium')];
 });
 const dismiss=async()=>{
  for(let i=0;i<6;i++){
   const btn=page.locator('dialog[open] button:visible,[role="dialog"] button:visible').filter({hasText:/^(확인|닫기|다음|계속|나중에|홈으로|건너뛰기|시작하기)$/}).last();
   if(!await btn.isVisible())break;
   await btn.click({timeout:4000});await page.waitForTimeout(240);
  }
 };
 const claim=async(id,slot,n)=>{
  const selector=id==='day1'?'[data-onboard-daily="day1"]':'[data-onboard-claim="'+id+'"]';
  await dismiss();
  const before=await wallet();
  await click(selector);
  await page.getByText('미션 보상 수령 완료',{exact:true}).first().waitFor({timeout:6000});
  const after=await wallet();
  console.log('receipt',kind,id,JSON.stringify(before),JSON.stringify(after));
  assert.equal(after[slot]-before[slot],n);
  await page.getByRole('button',{name:'확인',exact:true}).last().click();
  assert.equal(await page.locator(selector).count(),0);
 };
 if(rewardQA){
  await page.locator('.om-daily').waitFor();
  await page.waitForTimeout(700);await dismiss();
  for(const group of ['debut','daily']){
   const toggle=page.locator('[data-onboard-toggle="'+group+'"]');
   await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  }
  await page.locator('.onboarding-missions').first().screenshot({path:'weather-'+kind+'-debut.jpg'});
  await claim('appointment',0,500);
 }
 // Choose a date before the engine starts, keeping scoring, saves and movement untouched.
 await page.evaluate(([kind,period])=>{
  const real=ForzaWeather.forecast;
  ForzaWeather.forecast=(_,h,a,c)=>{
   for(let i=0;i<12000;i++){
    const w=real(Date.UTC(2027,0,1+i),h,a,c);
    if(w.kind===kind&&w.period===period)return w;
   }
   throw Error(kind);
  };
 },[kind,period]);
 // Snow fixtures are a targeted sample. Only vary the isolated career seed.
 // Do not change the ball, squads, events or results of any simulation.
 if(kind==='snow'&&process.env.FULL_MATCH_ONLY==='1')await page.evaluate(()=>{
  const create=live.create;
  live.create=async function(previous,...args){
   live.create=create;
   for(let i=0;i<48;i++){
    const candidate=await create({...previous,id:previous.id+'-race-'+i},...args);
    const frames=candidate.frames.flat();
    if(!frames.some((f,k)=>f.release?.secondEffort&&f.minute>3&&
     frames.slice(Math.max(0,k-14),k).filter(x=>x.phase==='골키퍼 쳐내기').length>=2))continue;
    candidate.previous=previous;
    candidate.next.id=previous.id;
    return candidate;
   }
   throw Error('No second effort in candidate fixtures');
  };
 });
 await click('[data-action="simulate"]');
 await page.locator('[data-match-view="3d"]').waitFor({timeout:240000});
 await click('[data-match-view="3d"]');
 const forecast=await page.evaluate(()=>{
  const s=liveSession,home=s.ownHome?s.team:s.opponent;
  if(s.weather.kind!==home.surfaceWeather)throw Error('simulation and venue mismatch');
  const frames=s.frames.flat();
  const falls=frames.filter(f=>f.challenge?.kind==='slip'&&f.challenge.age<.19999);
  if(falls.some(f=>f.ball.carrierId===f.challenge.victim))throw Error('skid retained ball');
  if(['clear','cloud'].includes(s.weather.kind)&&falls.length)throw Error('dry slip');
  console.log('race',s.weather.kind,falls.length,frames.filter(f=>f.phase==='세컨드볼 확보').length,
    s.fixture.report.timeline.filter(e=>e.type==='goal').length);
  const saves=s.fixture.report.timeline.filter(e=>e.type==='save'&&e.contact);
  const phases=frames.map(f=>f.phase);
  const runs=pattern=>phases.filter((p,i)=>pattern.test(p)&&(!i||!pattern.test(phases[i-1]))).length;
  return {...s.weather,breaks:runs(/드리블 돌파/),second:runs(/세컨드볼 · 재슈팅/),retries:frames.filter(f=>f.release?.secondEffort).map(f=>f.minute),score:[s.fixture.homeGoals,s.fixture.awayGoals],goals:s.fixture.report.timeline.filter(e=>e.type==="goal").length,saves:saves.length,parries:saves.filter(e=>e.contact.parry).length};
 });
 console.log('activity fixture',forecast.score,forecast.retries);
 assert.equal(forecast.goals,forecast.score[0]+forecast.score[1]);
 console.log('attack',kind,forecast.breaks,forecast.second,forecast.goals);
 console.log('keeper',kind,forecast.saves,forecast.parries);
 await click('[data-action="prematch-next"]');
 assert.equal(await page.locator('[data-match-view="3d"]').getAttribute('aria-pressed'),'true');
 await click('[data-action="prematch-next"]');
 const info=page.locator('.pm-forecast');
 assert.equal(await info.getAttribute('data-weather'),kind);
 assert.equal(await info.getAttribute('data-period'),period);assert.ok((await info.innerText()).includes(forecast.kickoff));
 assert.ok((await info.innerText()).includes(forecast.temp+'°C'));
 await info.scrollIntoViewIfNeeded();
 await page.screenshot({path:'weather-'+kind+'-venue.jpg'});
 await click('[data-action="prematch-kickoff"]');await active();
 await page.waitForFunction(()=>Number(document.querySelector("#broadcast-pitch3d")?.dataset.players)===22);const first=await metrics();
 assert.equal(first.period,period);assert.equal(first.kickoff,forecast.kickoff);assert.equal(first.weather,kind);assert.equal(Number(first.players),22);
 if(!['clear','cloud'].includes(kind))assert.ok(+first.precipitation>0);
 const seen=new Set(),shots=[];
 await page.exposeFunction('recordCelebration',pose=>{
  if(seen.has(pose))return;
  seen.add(pose);
  console.log('goal pose',kind,pose);
  shots.push(page.screenshot({path:'weather-'+kind+'-'+pose+'.jpg',timeout:6000}).catch(()=>{}));
 });
 await host.evaluate((el,retries)=>{
  window.raceQA={};
  let slow=false;
  const observer=new MutationObserver(()=>{
   const q=window.raceQA,clock=+el.dataset.clock;
   const near=retries.some(m=>clock>=m-1.5&&clock<=m+.4);
   if(near!==slow){
    slow=near;
    document.querySelector('[data-speed="'+(slow?'1.5':'4')+'"]')?.click();
   }
   if(el.dataset.markRead)q.marker=true;
   if(el.dataset.spillRace)q.race=+el.dataset.spillRace;
   if(el.dataset.spillShot){
    q.shot=+el.dataset.spillShot;
    if(q.shot>q.race&&q.shot-q.race<.9)q.linked=true;
   }
   for(const pose of ['spillRace','spillShot','kneeSlide','teamHug','carryTouch','spillChase'])if(el.dataset[pose]&&!observer[pose]){
    observer[pose]=true;window.recordCelebration(pose);
   }
  });
  observer.observe(el,{attributes:true,attributeFilter:['data-clock','data-spill-race','data-spill-shot','data-knee-slide','data-team-hug','data-carry-touch','data-spill-chase']});
 },forecast.retries);
 await click('[data-speed="4"]');
 await page.waitForFunction(v=>+document.querySelector('#broadcast-pitch3d')?.dataset.clock>v+4,Number(first.clock)||0,{timeout:80000});
 await host.screenshot({path:'weather-'+kind+'-a.jpg',timeout:25000});
 await page.waitForTimeout(1500);
 await host.screenshot({path:'weather-'+kind+'-b.jpg',timeout:25000});
 if(!['clear','cloud'].includes(kind)){
  await page.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.surfaceContacts)>0,null,{timeout:20000});
  const fx=await metrics();console.log('surface',kind,fx.surfaceContacts,fx.surfaceSlips||0);
 }
 console.log('weather sample',kind,JSON.stringify(await metrics()));
 if(kind==='rain'||kind==='snow'){
  await page.waitForFunction(()=>!document.querySelector('#live-broadcast')||document.querySelector('[data-action="live-save"]'),null,{timeout:340000});
  await page.locator('[data-action="live-save"]').click({timeout:2500}).catch(()=>{});
  await page.locator('#postmatch-heading').waitFor({timeout:30000});
  console.log('activity rendered',kind,JSON.stringify(await page.evaluate(()=>window.raceQA)));
  console.log('full time',kind,JSON.stringify({goals:forecast.goals,dribbles:forecast.breaks,parries:forecast.parries,followUps:forecast.second}));
  await click('[data-action="postmatch-next"]');
  await page.waitForTimeout(850);await dismiss();
  await claim('match',1,5);
  await claim('lineup',1,2);
  if(await page.locator('[data-onboard-claim="win"]').count())await claim('win',2,1);
  await page.locator('.om-daily').screenshot({path:'weather-'+kind+'-daily.jpg'});
  await claim('day1',2,1);
  const saved=await wallet();
  const id=await page.evaluate(()=>state.career.id);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof core!=='undefined'&&!!window.FIFOSPlayerPacks);
  const reloaded=await page.evaluate(id=>{
   const c=core.read(localStorage).find(c=>c.id===id);
   const M=FIFOSOnboardingMissions;
   for(const key of ['appointment','lineup','match','day1']){
    try{(key==='day1'?M.claimDaily:M.claim)(c,key);return null}catch{}
   }
   return [FIFOSEnhancement.ledger(c).balance,ticketBalance(c),FIFOSPlayerPacks.freeCount(c,'premium')];
  },id);
  assert.deepEqual(reloaded,saved);
  console.log('persisted',kind,JSON.stringify(saved));

 }
 await Promise.all(shots);
 console.log('network',kind,JSON.stringify(httpErrors));
 assert.deepEqual(errors,[]);
 }catch(e){
 console.log('blocked', (await page.locator('body').innerText()).slice(-480));throw e;
}finally{
 await page.screenshot({path:'weather-'+kind+'-end.jpg'}).catch(()=>{});
 await page.close();
}
}
}finally{await browser.close()}
