import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const width=Number(process.argv[2]||1440);
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}: {})});
const page=await browser.newPage({viewport:{width,height:900},isMobile:width<=760,hasTouch:width<=760,reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
const click=async s=>page.locator(s).first().click({timeout:45000});
const btn=name=>page.getByRole('button',{name,exact:true});
const fits=async label=>{const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(g.scroll<=g.width+1,label+' '+JSON.stringify(g));};
const shot=async name=>page.screenshot({path:'stage11-'+name+'-'+width+'.png'});
async function menu(tab){await click('.career-nav [data-open-menu]');await click('dialog[open] [data-tab="'+tab+'"]');await page.locator('.menu-'+tab).waitFor();}
async function club(selector){await click(selector);const d=page.locator('dialog.cb-dialog[open]');await d.waitFor();await fits('club-dialog');await shot('club-popup');await d.locator('form button').first().click();await d.waitFor({state:'detached'});}
async function guide(){await btn('리그·대회 안내').first().click();const d=page.locator('dialog.league-guide-dialog[open]');await d.waitFor();await d.locator('[data-lg-section="cup"]').click();await d.locator('[data-lg-section="europe"]').click();await fits('guide-dialog');await shot('guide-popup');await d.locator('[data-lg-close]').first().click();await d.waitFor({state:'detached'});}
try{
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]');await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:60000});if(await local.isVisible())await local.click();
 await click('[data-action="new"]');await page.locator('#manager').fill('Competition QA '+width);
 await btn('프로필 선택').click();await page.getByRole('button',{name:/마커스 휘트필드/}).click();await click('.onboarding-step-1 [data-action=next]');
 await page.getByRole('button',{name:/애슈본 FC/}).click({timeout:60000});await btn('이 구단 선택').click();await btn('커리어 시작').click();
 await page.locator('.focus-home').waitFor({timeout:45000});
 await menu('standings');await page.locator('.standing-table tbody tr').first().waitFor();await fits('standings');await shot('standings');
 if(width<=760){await click('.rank-board .stats-columns');assert.equal(await page.locator('.rank-board .stats-columns').getAttribute('aria-expanded'),'true');await fits('expanded-standings');await shot('standings-expanded');}
 await club('.rank-board .cb-link');await guide();
 await menu('schedule');await page.locator('.diary').waitFor();assert.equal(await page.locator('.diary').getAttribute('data-diary-layout'),width<=760?'agenda':'calendar');await fits('schedule');await shot('schedule');
 await click('[data-diary-view="agenda"]');await page.locator('.agenda-fixture').first().waitFor();await fits('agenda');await shot('agenda');await club('.agenda-match .cb-link');
 await click('[data-month]:not([disabled]):not([data-month="next"])[aria-pressed="false"]');await fits('month');await click('[data-month="next"]');
 await click('[data-diary-view="calendar"]');await page.locator('.week').waitFor();await fits('calendar');const upcoming=page.locator('.week .day.upcoming');if(await upcoming.count()){const bg=await upcoming.first().evaluate(e=>getComputedStyle(e).backgroundColor);assert.equal(bg,'rgb(23, 51, 76)');}await shot('calendar');await click('[data-diary-view="agenda"]');
 await menu('cups');await page.locator('.ko-tree').waitFor();await fits('domestic-cup');const cols=await page.locator('.cup-selector').first().evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);assert.equal(cols,width<=760?2:6);await shot('domestic-cup');
 const others=page.locator('.cup-selector button[aria-pressed=false]');await others.first().click();await page.locator('.ko-toolbar [data-preview]').first().waitFor();await click('.ko-toolbar [data-preview][aria-pressed=false]');await fits('foreign-bracket');await shot('foreign-bracket');
 const bye=page.locator('.bye-list>summary');if(await bye.count()){await bye.first().click();await fits('byes');}
 await menu('europe');await page.locator('.europe-selector').waitFor();await fits('europe');await shot('europe');
 const euOther=page.locator('[data-europe-view][aria-pressed=false]');const key=await euOther.getAttribute('data-europe-view');await euOther.click();assert.equal(await page.locator('[data-europe-view="'+key+'"]').getAttribute('aria-pressed'),'true');await fits('europe-switch');await shot('europe-other');
 await guide();
 // Exercise populated groups and knockout cards using a separate simulated prior season.
 // No test fixture is written to career storage or the live account.
 const scenario=await page.evaluate(()=>{
  const current=state.career,W=window.FIFOSWorldSeason,top=leagues.filter(l=>l.id.endsWith("1"));
  const tables=Object.fromEntries(top.map(l=>[l.id,W.table(current,l,true)]));
  const europe={CEC:top.flatMap(l=>tables[l.id].slice(0,4).map(r=>r.id)),CONF:top.flatMap(l=>tables[l.id].slice(4,8).map(r=>r.id))};
  const fake={...current,round:38,season:W.yearAfter(current.season),seasonHistory:[{season:current.season,tables,europe}],extraMatches:{}};
  const data=W.europe(fake,leagues),selected=state.europeView;
  document.querySelector('.menu-europe').innerHTML=europePanel(fake);
  return {groups:data[selected]?.groups.length||0,rounds:data[selected]?.rounds.length||0};
 });
 assert.ok(scenario.groups>0&&scenario.rounds>0,JSON.stringify(scenario));
 const groups=page.locator('.europe-group-card');await groups.first().waitFor();
 if(await groups.first().getAttribute('open')===null)await groups.first().locator(':scope > summary').click();
 await groups.first().locator(':scope > details > summary').click();await fits('europe-groups');await shot('europe-groups');await club('.europe-group-card[open] .cb-link:visible');
 await page.locator('.europe-knockout-round[open] .euro-knock-card').first().waitFor();await page.locator('.europe-knockout-round[open]').scrollIntoViewIfNeeded();await fits('europe-knockout');await shot('europe-knockout');
 await club('.euro-knock-card .cb-link:visible');
 
 await menu('world');await page.locator('.world-table').waitFor();await fits('world');await click('.world-leagues button:not(.active)');await page.locator('.world-table').waitFor();await fits('world-change');await shot('world');
 assert.deepEqual(errors,[]);console.log('STAGE11_QA',JSON.stringify({width,standings:true,calendar:true,agenda:true,cup:true,foreignBracket:true,europeTabs:true,europeGroups:scenario.groups,europeRounds:scenario.rounds,world:true,clubPopup:true,guidePopup:true,errors}));
}finally{await browser.close();}
