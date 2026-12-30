import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const mobile=process.argv[2]==='mobile',label=mobile?'mobile':'desktop',dir='/tmp/ger-promotion-'+label;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),...(process.env.GER_QA_PROXY?{proxy:{server:process.env.GER_QA_PROXY}}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
// Run Germany promotion QA first with GER_QA_SAVE_BROWSER_STATE=1.
const context=await browser.newContext({storageState:dir+'/browser-state.json',viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,ignoreHTTPSErrors:!!process.env.GER_QA_PROXY,deviceScaleFactor:1});
const page=await context.newPage(),report={label,errors:[],failed:[]};
const log=(x,o)=>console.log(label,x,JSON.stringify(o??''));
const checkpoint=()=>writeFileSync(dir+'/special-live-report.json',JSON.stringify(report,null,2));
page.on('pageerror',e=>report.errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin==='https://forzaeleven.com')report.failed.push([r.status(),new URL(r.url()).pathname])});
const click=s=>page.locator(s).first().click({timeout:45000});
async function dismiss(){for(let i=0;i<8;i++){const d=page.locator('dialog[open]').last();if(!await d.count())break;const b=d.locator('[data-onboard-tour="done"],.coach-tour-close,[data-dismiss],button[value="cancel"],button[value="ok"],[data-action="dismiss"]').first();if(await b.isVisible())await b.click({timeout:4000}).catch(()=>{});else await d.evaluate(e=>e.close()).catch(()=>{});await page.waitForTimeout(150)}}
async function reopen(){await page.goto('https://forzaeleven.com/game/?qa=gerpromotion-'+Date.now(),{waitUntil:'domcontentloaded',timeout:120000});const local=page.locator('[data-account-action="local"]');await local.or(page.locator('.career-slot-open[data-save]')).first().waitFor({timeout:120000});if(await local.isVisible())await local.click();await click('.career-slot-open[data-save]');await page.waitForFunction(()=>state.career?.leagueId==='GER3',null,{timeout:45000});await dismiss()}
try{
 await reopen();assert(await page.evaluate(()=>[...document.scripts].some(s=>s.src.includes('gerpromotion'))),'deployment marker absent');
 const q=await page.evaluate(()=>{const c=state.career;return {id:c.id,season:c.season,round:c.round,club:c.clubId,cl:FIFOSStarChallengerLeague.eligibility(c),leg:FIFOSLegendaryLeague.eligibility(c),free:FIFOSPlayerPacks.freeCount(c,'star-challenger'),history:c.specialPacks?.history?.length||0}});
 assert(q.cl.canEnter&&q.cl.rank===2);assert(!q.leg.canEnter);report.qualification=q;log('qualification',q);
 // View the actual world overview so the missing NED trophy fallback is requested normally.
 await page.evaluate(()=>{state.page='dashboard';state.tab='world';state.worldLeague=state.career.leagueId;render()});await page.waitForTimeout(1500);
 await page.evaluate(()=>{state.page='dashboard';state.tab='overview';render()});await click('.sp-hub-card[data-tab="challenger"]');
 await click('[data-challenger="enter"]');await click('[data-challenger="play"]');
 await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');await click('[data-speed="4"]');log('kickoff');
 for(let i=0;i<160&&!await page.locator('#postmatch-heading').count();i++){
  const save=page.locator('[data-action="live-save"]:enabled');if(await save.count())await save.first().click({timeout:2000}).catch(()=>{});
  const half=page.locator('[data-action="live-toggle"]').filter({hasText:'후반전 시작'});if(await half.isVisible())await half.click().catch(()=>{});
  await page.waitForTimeout(750);
 }
 await page.locator('#postmatch-heading').waitFor({timeout:45000});await page.locator('.sp-match-receipt').waitFor({timeout:10000});
 report.match=await page.evaluate(()=>{const c=state.career,f=postMatch.fixture,key=c.season+"|cup|"+f.id+"|"+f.home+"|"+f.away;return {round:c.round,score:{home:f.home,away:f.away,h:f.homeGoals,a:f.awayGoals},key,receipt:c.matchRewards[key],free:FIFOSPlayerPacks.freeCount(c,'star-challenger')}});
 assert.equal(report.match.round,q.round);assert.equal(report.match.free,q.free+1);assert(report.match.receipt.specialBonus);log('match',report.match);checkpoint();await page.screenshot({path:dir+'/special-receipt.png'});
 await page.evaluate(()=>finishPostmatch('challenger'));await dismiss();await click('.sp-page [data-special-view="rewards"]');await click('.sp-page [data-tab="cards"]');await dismiss();
 const reward=page.locator('.reward-pack-vault [data-pack-open="star-challenger"]');await reward.waitFor({timeout:120000});await page.screenshot({path:dir+'/reward-vault.png'});await reward.click();await page.locator('#pack-reveal').waitFor({timeout:30000});
 if(await page.locator('[data-pack-skip]').isVisible())await click('[data-pack-skip]');
 await page.locator('[data-pack-close]').waitFor({timeout:20000});await page.screenshot({path:dir+'/reward-reveal.png'});
 report.draw=await page.evaluate(()=>{const c=state.career,h=c.specialPacks.history.at(-1);return {record:h,free:FIFOSPlayerPacks.freeCount(c,'star-challenger'),history:c.specialPacks.history.length,player:packPlayers.find(p=>p.id===h.playerId)?.collection}});
 assert.equal(report.draw.record.cost,0);assert.equal(report.draw.free,q.free);assert.equal(report.draw.history,q.history+1);assert.equal(report.draw.player,'star-challenger');log('draw',report.draw);checkpoint();
 await click('[data-pack-close]');await reopen();
 const persisted=await page.evaluate(({key})=>{const c=state.career;return {round:c.round,receipt:c.matchRewards[key],free:FIFOSPlayerPacks.freeCount(c,'star-challenger'),history:c.specialPacks?.history?.length,record:c.specialPacks?.history?.at(-1)};},{key:report.match.key});
 assert.equal(persisted.round,q.round);assert.deepEqual(persisted.receipt,report.match.receipt);assert.deepEqual(persisted.record,report.draw.record);assert.equal(persisted.history,q.history+1);assert.equal(persisted.free,q.free);assert.equal(report.errors.length,0);report.persisted=persisted;report.success=true;log('PASS',persisted);
}catch(e){report.error=String(e);log('ERROR',report.error);await page.screenshot({path:dir+'/special-error.png'}).catch(()=>{});process.exitCode=1}
finally{checkpoint();await browser.close()}
