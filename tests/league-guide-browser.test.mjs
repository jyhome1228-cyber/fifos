import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.LEAGUE_QA_URL||'http://127.0.0.1:8778';
const mode=process.env.LEAGUE_QA_ACCOUNT||'mock',device=process.argv[2]||'pc',mobile=device==='mobile';
const proxy=process.env.LEAGUE_QA_PROXY==='1'?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,proxy,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[];
page.on('pageerror',e=>errors.push(String(e)));page.on('crash',()=>errors.push('page crashed'));
if(mode==='mock')await page.route('**/game/account.js?*',r=>r.fulfill({contentType:'text/javascript',body:`
let listener=()=>{};let email=localStorage.getItem("qa-league-email")||"";
export function connect(fn){listener=fn;queueMicrotask(fn)}
export function view(){return {phase:email?"cloud":"guest",signedIn:!!email,email,uid:"qa-league",welcomePending:!localStorage.getItem("qa-league-save"),count:0};}
export function storage(){return {getItem:k=>localStorage.getItem("qa-league-"+k),setItem:(k,v)=>localStorage.setItem("qa-league-"+k,String(v))};}
export async function login(e,p,signup){if(!signup)throw Error("expected signup");email=e;localStorage.setItem("qa-league-email",e);listener();}
export function accountError(e){return e.message;}
`}));
const click=async selector=>{console.log(device,selector);await page.locator(selector).first().click({timeout:30000});};
const open=async selector=>{await click(selector);await page.locator('.league-guide-dialog[open]').waitFor();};
const layout=async()=>{
 const result=await page.locator('.league-guide-dialog').evaluate(d=>{
  const r=d.getBoundingClientRect(),content=d.querySelector('.lg-content');
  const out=[...d.querySelectorAll('button')].filter(b=>!b.closest('.lg-content')).map(b=>b.getBoundingClientRect());
  return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:innerWidth,h:innerHeight,scroll:content.scrollWidth,client:content.clientWidth,buttons:out.every(b=>b.width>=34&&b.height>=38&&b.left>=r.left-1&&b.right<=r.right+1)};
 });
 assert.ok(result.left>=-1&&result.right<=result.w+1&&result.top>=-1&&result.bottom<=result.h+1&&result.scroll<=result.client+2&&result.buttons,JSON.stringify(result));
};
try{
 await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state.page==='account'&&leagues.some(l=>l.id==='ENG3'&&l.ready),null,{timeout:120000});
 if(mode==='local'){await click('[data-account-action="local"]');}
 else{
  if(mode==='real')await page.waitForFunction(()=>typeof accountApi!=='undefined'&&accountInfo().phase==='signedout',null,{timeout:60000});
  await click('[data-account-action="toggle"]');
  await page.locator('#account-email').fill('forza-guide-qa-'+device+'-'+Date.now()+'@example.com');
  const pw='QA-Guide-'+Date.now()+'-X!';await page.locator('#account-password').fill(pw);await page.locator('#account-confirm').fill(pw);
  await click('#fifos-account-form button[type=submit]');
 }
 await page.waitForFunction(()=>state.page==='launch'&&accountMode!=='gate',null,{timeout:90000});
 console.log(device,'account',mode,'ready');
 await click('[data-action="new"]');await page.locator('#manager').fill('대회가이드 QA');await click('[data-action="next"]');
 await click('[data-coach="COACH001"]');await click('[data-action="next"]');
 await open('.wizard [data-league-guide]');await layout();
 assert.match(await page.locator('.lg-content').textContent(),/크라운 리그 원/);await click('.lg-close');
 await click('[data-club="ENG3-A"]');await click('[data-action="next"]');await click('[data-action="start"]');
 await page.waitForFunction(()=>state.page==='dashboard'&&state.career?.welcomeTour?.step===0,null,{timeout:120000});
 assert.equal(await page.evaluate(()=>state.career.leagueId),'ENG3');
 await open('.coach-guide [data-league-guide]');await layout();
 assert.equal(await page.locator('.lg-own h4').textContent(),'크라운 리그 원');
 await click('[data-lg-section="playoff"]');assert.match(await page.locator('.lg-pairs').textContent(),/22위/);await page.screenshot({path:'/tmp/lg-'+device+'-playoff.png'});await click('[data-lg-section="league"]');
 await page.screenshot({path:'/tmp/lg-'+device+'-league.png'});
 for(const code of ['GER','FRA','ITA','NED','ESP','ENG']){
  await click('[data-lg-country="'+code+'"]');await layout();
  assert.equal(await page.locator('[data-lg-country="'+code+'"]').getAttribute('aria-pressed'),'true');
  await click('[data-lg-section="playoff"]');await layout();
  if(code==='NED')assert.match(await page.locator('.lg-content').textContent(),/플레이오프가 없습니다/);
  await click('[data-lg-section="cup"]');await layout();
  assert.equal(await page.locator('.lg-stages li').filter({hasText:'홈·원정 2경기'}).count(),2);
  if(code==='ENG'){assert.match(await page.locator('.lg-comp-title').textContent(),/80팀/);await page.screenshot({path:'/tmp/lg-'+device+'-cup.png'});}
  await click('[data-lg-section="europe"]');await layout();
  assert.match(await page.locator('.lg-content').textContent(),/총 24팀/);
  assert.match(await page.locator('.lg-content').textContent(),/팀당 5경기/);
  if(code==='ENG')await page.screenshot({path:'/tmp/lg-'+device+'-europe.png'});
  await click('[data-lg-section="league"]');
 }
 await click('.lg-done');await page.waitForFunction(()=>state.career.welcomeTour.step===1&&state.tab==='club');
 assert.equal(await page.locator('dialog.league-guide-dialog').count(),0);
 await click('dialog.coach-tour-dialog[open] .coach-tour-inspect');
 await click('[data-open-menu]');await open('.career-map [data-league-guide]');await layout();await page.keyboard.press('Escape');
 await page.locator('.league-guide-dialog').waitFor({state:'detached'});
 for(const [tab,section] of [['standings','league'],['world','league'],['cups','cup'],['europe','europe']]){
  // Navigate using real menu buttons, including tabs nested in submenus.
  await click('[data-open-menu]');await click('.career-map [data-tab="'+tab+'"]');
  await open('.league-guide-entry [data-league-guide]');await layout();
  assert.equal(await page.locator('[data-lg-section="'+section+'"]').getAttribute('aria-pressed'),'true');await click('.lg-close');
 }
 assert.equal(await page.evaluate(()=>state.career.welcomeTour.step),1);
 await click('[data-open-menu]');await click('.career-map [data-tab="overview"]');
 if(!await page.locator('dialog.coach-tour-dialog[open]').count())await click('.coach-dock-open');
 await click('[data-onboard-tour="club"]');await click('[data-onboard-tour="squad"]');await click('[data-onboard-tour="lineup"]');await click('[data-onboard-tour="match"]');
 assert.equal(await page.evaluate(()=>state.career.welcomeTour.step),5);
 await page.locator('[data-guide-step="start"]').waitFor();
 assert.deepEqual(errors,[]);
 console.log(device,'PASS',JSON.stringify({mode,league:"ENG3",countryTabs:6,entries:5,errors}));
}catch(e){console.error(device,'FAIL',e.message,errors);await page.screenshot({path:'/tmp/lg-'+device+'-failure.png'}).catch(()=>{});throw e;}finally{await browser.close();}
