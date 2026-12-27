import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const base=process.env.SPAIN_QA_URL||'http://127.0.0.1:8873';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const run=async device=>{
 const page=await browser.newPage({viewport:device==='mobile'?{width:390,height:844}:{width:1440,height:960},isMobile:device==='mobile',hasTouch:device==='mobile',reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const trophy=async id=>{const img=page.locator('img[src*="/trophies/'+id+'-3D.webp"]').first();assert(await img.evaluate(async e=>{await e.decode();return e.naturalWidth===768&&e.getBoundingClientRect().width>40}));};
 const click=s=>page.locator(s).click({timeout:25000}),button=n=>page.getByRole('button',{name:n,exact:true}).click({timeout:25000});
 const width=async stage=>{const v=await page.evaluate(()=>({w:innerWidth,doc:document.documentElement.scrollWidth}));assert(v.doc<=v.w+2,stage+' '+JSON.stringify(v))};
 const shot=async stage=>{if(process.env.SPAIN_QA_SCREENSHOTS)await page.screenshot({path:process.env.SPAIN_QA_SCREENSHOTS+'/'+device+'-'+stage+'.png'});};
 try{
  // A disposable browser intercepts scripts ONLY on the local QA server.
  assert.match(base,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
  await page.route('**/game/engine.js?*',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(new URL('../game/engine.js',import.meta.url),'utf8').replace('const SPAIN_ENABLED=false','const SPAIN_ENABLED=true')}));
  await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
  const local=page.locator('[data-account-action="local"]'),newCareer=page.locator('[data-action="new"]').first();
  await local.or(newCareer).first().waitFor({timeout:40000});if(await local.isVisible())await local.click();
  await newCareer.click();await page.locator('#manager').fill('스페인 QA');await button('프로필 선택');await page.getByRole('button',{name:/마커스 휘트필드/}).click();await button('감독 선택 완료');
  await click('button[data-orbit-view="grid"]');await page.getByRole('button',{name:/스페인 2개 리그/}).click();await button('국가 선택 완료');await click('[data-league="ESP2"]');await button('리그 선택 완료');
  await click('button[data-orbit-view="grid"]');await page.locator('[data-club="ESP2-R"]').click();await button('이 구단 선택');await button('커리어 시작');
  await page.waitForFunction(()=>state.career?.clubId==="ESP2-R",{timeout:30000});await width('home');await shot('home');
  await button('경기');await button('리그 순위');assert.equal(await page.locator('.standing-table tbody tr').count(),18);await width('rank');await trophy('ESP2');await shot('rank');
  await button('전체 리그 · 승강제');await click('[data-world-league="ESP1"]');assert.equal(await page.locator('.world-table tbody tr').count(),20);await width('tier1');await trophy('ESP1');await shot('tier1');
  await click('[data-world-league="ESP2"]');assert.equal(await page.locator('.world-table tbody tr').count(),18);await width('tier2');await shot('tier2');
  await button('국내 컵');await click('[data-cup="ESP"]');assert.match(await page.locator('.crown').innerText(),/38팀/);await width('cup');await trophy('ESP-CUP');await shot('cup');const cols=await page.locator('.cup-selector').evaluate(x=>getComputedStyle(x).gridTemplateColumns.split(' ').length);assert.equal(cols,device==='mobile'?2:5);
  const cup=await page.evaluate(()=>{const c=state.career;let stages=[];for(let round=1;round<=35;round++){const s={...c,round},v=crown(s);for(const r of v.rounds)if(!stages.some(z=>z.label===r.label))stages.push({label:r.label,leg:r.leg,fixtures:r.fixtures.length});}const final=crown({...c,round:100});return {stages,champion:final.champion,count:final.count,rounds:final.rounds.length};});
  assert.equal(cup.count,38);assert.equal(cup.rounds,8);assert(cup.champion);assert(cup.stages.some(r=>r.label==='8강 1차전'));assert(cup.stages.some(r=>r.label==='4강 2차전'));
  const promotion=await page.evaluate(()=>{const c=state.career,l=seasonLeagues(c).find(l=>l.id===c.leagueId),order=l.teams.map(t=>t.id).filter(id=>id!==c.clubId);order.splice(2,0,c.clubId);let s={...c,completedSeason:true,round:35,fixtures:c.fixtures.map(f=>({...f,homeGoals:order.indexOf(f.home)<order.indexOf(f.away)?2:0,awayGoals:order.indexOf(f.home)>order.indexOf(f.away)?2:0}))};const f=FIFOSWorldSeason.extraDue(s,leagues);s=FIFOSWorldSeason.storeExtra(s,leagues,{...f,homeGoals:0,awayGoals:2});const next=FIFOSWorldSeason.advance(s,leagues);return {from:s.leagueId,to:next.leagueId,fixture:f.cup,season:next.season,clubs:FIFOSWorldSeason.leagues(next,leagues).filter(l=>l.id.startsWith("ESP")).map(l=>l.teams.length)};});
  assert.deepEqual(promotion,{from:'ESP2',to:'ESP1',fixture:'단판 결정전',season:'2027/28',clubs:[20,18]});
  // Render a qualified Spanish club's actual European group page in the same isolated context.
  await page.evaluate(()=>{const l=leagues.find(l=>l.id==="ESP1"),c=core.createCareer("Europe QA",l,l.teams[0].id,"preview-europe"),order=l.teams.map(t=>t.id);let s={...c,completedSeason:true,round:39,fixtures:c.fixtures.map(f=>({...f,homeGoals:order.indexOf(f.home)<order.indexOf(f.away)?2:0,awayGoals:order.indexOf(f.home)>order.indexOf(f.away)?2:0}))};state.career=FIFOSWorldSeason.advance(s,leagues);});
  await button('유럽 대항전');await page.locator('.europe-group').first().waitFor();assert.equal(await page.locator('.europe-group table tbody tr').count(),40);await width('europe');await shot('europe');
  console.log(device,JSON.stringify({cup,promotion,errors}));assert.deepEqual(errors,[]);
 }finally{await page.close();}
};
try{await Promise.all(['pc','mobile'].map(run));}finally{await browser.close();}
