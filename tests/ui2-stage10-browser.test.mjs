import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const width=Number(process.argv[2]||1440);
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width,height:900},isMobile:width<761,hasTouch:width<761,reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
const click=async s=>page.locator(s).click({timeout:30000});
const btn=name=>page.getByRole('button',{name,exact:true});
const wait=async(fn,arg=null,timeout=45000)=>page.waitForFunction(fn,arg,{timeout});
const fits=async label=>{const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(g.scroll<=g.width+1,label+' '+JSON.stringify(g));};
const shot=async name=>page.screenshot({path:'stage10-'+name+'-'+width+'.png'});
async function openReport(name){
 const panel=page.locator('.postmatch-shell details[data-lazy-section="'+name+'"]');
 await panel.locator(':scope > summary').click();await panel.locator('.match-lazy-body > *').first().waitFor();return panel;
}
async function menu(tab){
 await page.locator('.career-nav [data-open-menu]').click();
 await page.locator('dialog[open] [data-tab="'+tab+'"]').click();
 await page.locator('.menu-'+tab).waitFor();
}
try{
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]');await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:45000});if(await local.isVisible())await local.click();
 await click('[data-action="new"]');await page.locator('#manager').fill('Records QA '+width);
 await btn('프로필 선택').click();await page.getByRole('button',{name:/마커스 휘트필드/}).click();await click('.onboarding-step-1 [data-action=next]');
 await page.getByRole('button',{name:/애슈본 FC/}).click({timeout:45000});await btn('이 구단 선택').click();await btn('커리어 시작').click();
 await page.locator('.focus-home').waitFor({timeout:30000});
 await click('[data-action="simulate"]');await page.locator('.pm-shell').waitFor();await fits('preview');
 const orders=page.locator('.pm-shell .opposition-orders');await orders.locator('summary').click();await fits('opposition');await orders.scrollIntoViewIfNeeded();await shot('opposition');await orders.locator('summary').click();
 await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await fits('lineups');
 await click('[data-action="prematch-next"]');await fits('venue');await click('[data-action="prematch-kickoff"]');
 await page.locator('#live-broadcast').waitFor({timeout:60000});await wait(()=>liveSession.minute>=2&&!liveSession.firstKickoffDeadline&&!liveSession.paused);
 await click('[data-speed="4"]');await fits('live');

 await page.locator('#postmatch-heading').waitFor({timeout:240000});await fits('result');
 const stats=await openReport('stats');await stats.locator('.match-stat').first().waitFor();await stats.locator('.result-stat-teams').scrollIntoViewIfNeeded();await fits('stats');await shot('stats');
 const foul=stats.locator('.referee-foul-log > summary');if(await foul.count())await foul.click();
 await stats.locator(':scope > summary').click();await wait(()=>!document.querySelector('[data-lazy-section="stats"] .match-lazy-body').childElementCount);
 const ratings=await openReport('ratings');const sorting=ratings.locator('[data-rating-view="sequence"]');await sorting.click();assert.equal(await sorting.getAttribute('aria-pressed'),'true');
 const sorted=await ratings.locator('.result-rating-list').first().evaluate(e=>[...e.children].map(n=>Number(n.dataset.sequence)));assert.deepEqual(sorted,[...sorted].sort((a,b)=>a-b));
 if(width<=760){const other=ratings.locator('.rating-tools>div:first-child button[aria-pressed=false]');const side=await other.getAttribute('data-rating-view');await other.click();assert.equal(await ratings.locator('.result-rating-panel').getAttribute('data-side'),side);assert.ok(await ratings.locator('[data-rating-side="'+side+'"]').isVisible());}
 await ratings.locator('.rating-tools').scrollIntoViewIfNeeded();await fits('ratings');await shot('ratings');await ratings.locator(':scope > summary').click();
 const analysis=await openReport('analysis');await analysis.locator('.match-analysis-report').waitFor();const heat=analysis.locator('.fa-player-heat').first();if(await heat.count()&&await heat.locator('option').count()>1)await heat.selectOption({index:1});
 await analysis.locator('.match-analysis-report').scrollIntoViewIfNeeded();await fits('analysis');await shot('analysis');
 assert.ok(await page.evaluate(()=>state.career.fixtures.some(f=>Number.isInteger(f.homeGoals)&&[f.home,f.away].includes(state.career.clubId))));
 await click('[data-action="postmatch-next"]');await page.locator('.focus-home').waitFor({timeout:30000});
 await menu('records');await click('[data-stat-metric="appearances"]');await page.locator('.record-leader').waitFor();await click('[data-stat-club="own"]');await fits('season-rank');await shot('season-rank');
 await click('.record-leader');const dlg=page.locator('dialog.record-profile-dialog[open]');await dlg.waitFor();await dlg.locator('[data-profile-view="bio"]').click();await fits('record-popup');await shot('record-popup');await dlg.locator('[data-action="close-player"]').click();await dlg.waitFor({state:'detached'});
 await click('[data-stat-mode="round"]');await page.locator('.season-xi').waitFor();await fits('best-xi');await shot('best-xi');
 await click('[data-stat-mode="awards"]');await page.locator('.season-awards').waitFor();await fits('awards');await shot('awards');
 await click('[data-stat-mode="career"]');await page.locator('.club-book').waitFor();await page.locator('[data-career-sort]').selectOption('goals');await page.locator('.club-book>details>summary').first().click();await fits('career');await shot('career');
 await menu('world');await page.locator('.world-table').waitFor();await fits('world');await page.locator('.world-leagues button:not(.active)').first().click();await page.locator('.world-table').waitFor();await fits('league-change');
 const history=page.locator('.career-history');await history.locator(':scope > summary').click();await history.scrollIntoViewIfNeeded();await fits('history');await shot('history');
 await history.locator('[data-open-career]').click();await page.locator('.club-book').waitFor();
 assert.deepEqual(errors,[]);console.log('STAGE10_QA',JSON.stringify({width,matchComplete:true,stats:true,ratings:true,analysis:true,recordPopup:true,seasonTabs:true,worldAndHistory:true,errors}));
}finally{await browser.close();}
