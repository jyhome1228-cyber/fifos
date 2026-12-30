import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.COACH_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const [width,height] of [[320,640],[390,844],[1440,900]]){
  const phone=width<600;
  const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  // Exercise the real form without creating accounts or sending email.
  await page.route('**/game/account.js?*',r=>r.fulfill({contentType:'text/javascript',body:`
   export const connect=fn=>queueMicrotask(fn),view=()=>({phase:'signedout',signedIn:false});
   export const accountError=e=>e.message;
   export async function reset(email){window.resetTo=email;}
   export async function login(email,p,signup){window.triedSignup=signup;throw Error('테스트 로그인 오류');}
  `}));
  await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
  const tap=selector=>phone?page.locator(selector).first().tap():page.locator(selector).first().click();
  const toggle='[data-account-action=toggle]',email=page.locator('#account-email'),password=page.locator('#account-password');
  const label='test+forza@example.invalid';
  await email.waitFor();
  await tap('[data-account-action=reset]');
  assert.equal(await email.getAttribute('aria-invalid'),'true');
  await email.fill(label);await tap('[data-account-action=reset]');
  await page.waitForFunction(e=>window.resetTo===e,label);
  await password.fill('temporary');
  await tap(toggle);
  assert.equal(await email.inputValue(),label);
  assert.equal(await password.inputValue(),'');
  const check=async()=>{
   const problems=await page.evaluate(()=>{
    const selector='.account-shell :is(button,input),.onboarding-actions button,.game-utility-actions button,.welcome-actions button,.welcome-save-footer button,.career-slots button,.hub-nav button,.focus-subnav button';
    return [...document.querySelectorAll(selector)].filter(el=>{
     const r=el.getBoundingClientRect(),s=getComputedStyle(el);
     return r.width>0&&r.height>0&&(s.borderRadius==='0px'||r.height<40||r.width<40||r.right>innerWidth+1||r.left< -1);
    }).map(el=>el.outerHTML.slice(0,110));
   });
   assert.deepEqual(problems,[]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await check();
  const local=page.locator('[data-account-action=local]');
  assert.ok(await local.evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
  const reveal='[aria-controls=account-password]';
  await password.fill('temporary');
  await tap(reveal);
  assert.equal(await password.getAttribute('type'),'text');
  assert.equal(await page.locator('#account-confirm').getAttribute('type'),'password');
  await tap(reveal);assert.equal(await password.getAttribute('type'),'password');
  await page.locator('#account-confirm').fill('mismatch');
  await tap('.account-primary');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'account-confirm');
  assert.equal(await page.evaluate(()=>window.triedSignup),undefined);
  await page.locator('#account-confirm').fill('temporary');
  await tap('.account-primary');
  await page.getByText('테스트 로그인 오류').waitFor();
  assert.equal(await page.evaluate(()=>window.triedSignup),true);
  assert.equal(await email.inputValue(),label);
  assert.equal(await password.inputValue(),'');
  await tap(toggle);await tap('[data-account-action=local]');await check();
  await tap('[data-action=new]');await page.locator('#manager').fill('커리어 검수');
  await tap('[data-action=next]');await tap('[data-coach=COACH001]');await tap('[data-action=next]');
  await tap('[data-club=ENG3-A]');await check();
  const next=page.locator('.onboarding-actions [data-action=next]');
  if(phone)assert.ok(await next.evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight+1));
  await tap('[data-action=next]');await tap('[data-action=start]');
  await page.locator('.focus-home').waitFor();await check();
  await tap('.hub-nav [data-tab=match]');await page.locator('.focus-subnav').waitFor();await check();
  if(phone){
   const sizes=await page.locator('.focus-subnav button').evaluateAll(items=>items.map(b=>b.offsetWidth));
   assert.equal(sizes.length,3);assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1&&Math.min(...sizes)>80);
  }
  await page.reload({waitUntil:'domcontentloaded'});await tap('[data-account-action=local]');await page.locator('.resume-club').waitFor();await check();
  assert.equal(await page.locator('.launch-saves [data-save]').count(),1);
  assert.equal(await page.locator('.welcome-menu-panel').evaluate(e=>getComputedStyle(e).borderWidth),'0px');
  assert.equal(await page.locator('.career-slot-delete').count(),0);
  const slot=page.locator('.launch-saves [data-save]');
  const before=await slot.boundingBox();
  await tap('[data-action=saves]');await page.locator('dialog.career-save-sheet:modal').waitFor();
  assert.deepEqual(await slot.boundingBox(),before);
  assert.equal(await page.locator('dialog .save-card').getAttribute('data-save'),await slot.getAttribute('data-save'));
  await page.keyboard.press('Escape');
  await page.locator('dialog.career-save-sheet').waitFor({state:'detached'});
  assert.equal(await page.locator('[data-action=saves]:focus').count(),1);
  await tap('[data-action=saves]');await page.locator('.career-slot-delete').waitFor();await check();
  await tap('.career-slot-delete');await page.locator('.ops-dialog[open]').waitFor();
  const buttons=await page.locator('.ops-dialog footer button').evaluateAll(items=>items.map(b=>b.offsetHeight));
  assert.equal(buttons.length,2);assert.ok(buttons.every(h=>h>=44));
  await tap('.ops-dialog [value=cancel]');
  await tap('[data-action=launch]');await tap('.resume-club');
  await page.locator('.focus-home').waitFor();
  assert.deepEqual(errors,[]);
  console.log(width,'account validation, toggles, local save and match navigation passed');
  await page.close();
 }
}finally{await browser.close()}
