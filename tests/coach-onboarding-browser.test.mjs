import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.COACH_QA_URL||'http://127.0.0.1:8765';
const device=process.argv[2]||'pc',mobile=device==='mobile';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[];
page.on('pageerror',e=>errors.push(String(e)));page.on('crash',()=>errors.push('page crashed'));
// Offline account adapter: only auth and cloud persistence are substituted, not game code.
if(process.env.COACH_QA_MOCK_ACCOUNT==='1')await page.route('**/game/account.js?*',r=>r.fulfill({contentType:'text/javascript',body:`
let listener=()=>{};let email=localStorage.getItem("qa-coach-email")||"";
export function connect(fn){listener=fn;queueMicrotask(fn)}
export function view(){return {phase:email?"cloud":"guest",signedIn:!!email,email,uid:"qa-coach",welcomePending:!localStorage.getItem("qa-coach-save"),count:0};}
export function storage(){return {getItem:k=>localStorage.getItem("qa-coach-"+k),setItem:(k,v)=>localStorage.setItem("qa-coach-"+k,String(v))};}
export async function login(e,p,signup){if(!signup)throw Error("expected signup");email=e;localStorage.setItem("qa-coach-email",e);listener();}
export function accountError(e){return e.message;}
export async function logout(){email="";localStorage.removeItem("qa-coach-email");listener();}
`}));
const click=async s=>{console.log(device,'click',s);await page.locator(s).first().click({timeout:25000});};
const guide=async(selector='.coach-guide')=>{
 const locator=page.locator(selector).first();
 await locator.waitFor({timeout:90000});
 await locator.scrollIntoViewIfNeeded();
 const check=await locator.evaluate(e=>{
  const rect=e.getBoundingClientRect();
  return {left:rect.left,right:rect.right,view:innerWidth,scroll:e.scrollWidth,client:e.clientWidth,buttons:[...e.querySelectorAll('button')].map(b=>({w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}))};
 });
 assert.ok(check.left>=-1&&check.right<=check.view+1&&check.scroll<=check.client+2,JSON.stringify(check));
 assert.ok(check.buttons.every(b=>b.w>=40&&b.h>=34),JSON.stringify(check));
};
const step=async n=>{console.log(device,'step',n);await page.waitForFunction(n=>state.career?.welcomeTour?.step===n,n,{timeout:25000});await guide();console.log(device,'step ready',n);};
try{
 console.log(device,'opening game');await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(process.env.COACH_QA_MOCK_ACCOUNT==='1'){
  await click('[data-account-action="toggle"]');await guide('.coach-entry-note');
  await page.locator('#account-email').fill('coach-'+device+'@example.test');
  await page.locator('#account-password').fill('Test-only-password-17');await page.locator('#account-confirm').fill('Test-only-password-17');
  await click('#fifos-account-form button[type=submit]');await page.waitForFunction(()=>state.page==='launch'&&accountMode==='cloud',null,{timeout:90000});
 }else{
  await click('[data-account-action="local"]');await page.waitForFunction(()=>state.page==='launch'&&accountMode==='local',null,{timeout:90000});
 }
 await guide('.coach-entry-note');await click('[data-action="new"]');await guide('.coach-entry-note');
 await page.locator('#manager').fill('가이드 QA');
 await click('[data-action="next"]');await guide('.coach-entry-note');
 await click('[data-coach="COACH001"]');await click('[data-action="next"]');await guide('.coach-entry-note');
 await page.locator('[data-club="ENG3-A"]').first().click({timeout:90000});await click('[data-action="next"]');await guide('.coach-entry-note');
 await click('[data-action="start"]');await step(0);
 assert.match(await page.locator('.coach-league').textContent(),/자동 승격/);
 assert.equal(await page.evaluate(()=>state.career.leagueId),'ENG3');
 const careerId=await page.evaluate(()=>state.career.id);
 console.log(device,'appointment',careerId);
 await click('[data-onboard-tour="club"]');await step(1);await click('[data-onboard-tour="squad"]');await step(2);
 await click('[data-onboard-tour="market"]');await step(3);
 await click('[data-onboard-tour="lineup"]');await step(4);
 const balance=await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance);
 // Reload mid-guide and ensure the persisted stage can be resumed from the home screen.
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(process.env.COACH_QA_MOCK_ACCOUNT!=='1')await click('[data-account-action="local"]');
 await click('[data-save="'+careerId+'"]');await step(4);
 assert.equal(await page.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance),balance);
 await click('[data-onboard-tour="done"]');await page.waitForFunction(()=>state.career.welcomeTour.step===6&&!document.querySelector('.coach-guide'));
 await click('#game-settings-open');await click('.first-match-replay');await step(0);
 await click('[data-onboard-tour="club"]');await click('[data-onboard-tour="squad"]');await click('[data-onboard-tour="lineup"]');await step(4);
 await page.screenshot({path:'/tmp/coach-'+device+'-lineup.png'});
 await click('[data-onboard-tour="match"]');await step(5);assert.equal(await page.evaluate(()=>FIFOSOnboardingMissions.facts(state.career).lineup),true);
 await click('dialog.coach-tour-dialog[open] .coach-tour-inspect');await guide('[data-guide-step="start"]');await click('[data-action="simulate"]');
 await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});
 await guide('[data-guide-step="preview"]');await click('[data-match-view="2d"]');
 await click('[data-action="prematch-next"]');await guide('[data-guide-step="lineup"]');await click('[data-action="prematch-next"]');
 await guide('[data-guide-step="venue"]');await page.screenshot({path:'/tmp/coach-'+device+'-kickoff.png'});await click('[data-action="prematch-kickoff"]');
 console.log(device,'kickoff');
 await page.locator('[data-speed="4"]').waitFor({timeout:120000});await click('[data-speed="4"]');
 await page.waitForFunction(()=>liveSession?.halftimeBreak,null,{timeout:180000});
 await click('[data-action="hold-halftime"]');await click('[data-action="live-toggle"]');
 await page.locator('#postmatch-heading').waitFor({timeout:240000});
 await guide('[data-guide-step="result"]');let result=await page.evaluate(()=>[postMatch.fixture.homeGoals,postMatch.fixture.awayGoals]);await click('[data-action="postmatch-next"]');
 await page.waitForFunction(()=>state.page==='dashboard'&&document.querySelector('.operations-guide[data-ops-step="0"]'));
 assert.equal(await page.evaluate(()=>FIFOSOnboardingMissions.facts(state.career).match),true);
 assert.equal(await page.evaluate(()=>state.career.postMatchTour.step),0);
 assert.deepEqual(errors,[]);
 console.log(device,'PASS',JSON.stringify({result,errors}));
}catch(e){console.log(device,'FAIL',String(e),JSON.stringify(errors));await page.screenshot({path:'/tmp/coach-'+device+'-failure.png'}).catch(()=>{});throw e;}
finally{await browser.close();}
