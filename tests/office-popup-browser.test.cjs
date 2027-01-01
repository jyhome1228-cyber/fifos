const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const width=Number(process.argv[2]||1440);
const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width,height:900},isMobile:width<=760,hasTouch:width<=760,reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const click=sel=>p.locator(sel).first().click({timeout:45000});
 const popup=p.locator('dialog.office-popup[open]');
 const go=async route=>{await click('[data-open-menu]');await click('dialog.career-map[open] [data-tab="'+route+'"]');};
 const ep=()=>p.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance);
 const fit=async label=>{
  const g=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,modal:document.querySelector('.office-popup[open]')?.getBoundingClientRect().toJSON(),body:document.querySelector('.office-popup[open] .office-popup-body')?.scrollWidth,client:document.querySelector('.office-popup[open] .office-popup-body')?.clientWidth}));
  assert.ok(g.scroll<=g.width+1,label+' page '+JSON.stringify(g));
  if(g.modal){assert.ok(g.modal.left>=-1&&g.modal.right<=g.width+1,label+' modal bounds');assert.ok(g.body<=g.client+1,label+' modal overflow '+JSON.stringify(g));}
 };
 try{
  await p.goto(base,{waitUntil:'domcontentloaded'});
  const local=p.locator('[data-account-action="local"]');await local.or(p.locator('[data-action="new"]')).first().waitFor({timeout:60000});if(await local.isVisible())await local.click();
  await click('[data-action="new"]');await p.locator('#manager').fill('Office Popup QA '+width);
  await p.getByRole('button',{name:'프로필 선택',exact:true}).click();await p.getByRole('button',{name:/마커스 휘트필드/}).click();await click('.onboarding-step-1 [data-action=next]');
  await p.getByRole('button',{name:/애슈본 FC/}).click({timeout:60000});await p.getByRole('button',{name:'이 구단 선택',exact:true}).click();await p.getByRole('button',{name:'커리어 시작',exact:true}).click();await p.locator('.focus-home').waitFor({timeout:60000});
  await go('news');await p.locator('.menu-news').waitFor();
  let standard;
  for(const route of ['news','club','finance','contracts','achievements']){
   if(route!=='news')await click('.career-subnav [data-tab="'+route+'"]');
   await p.locator('.career-content .menu-'+route).waitFor();
   await fit(route);
   const box=await p.locator('.career-content .career-menu-view').evaluate(e=>{const b=e.getBoundingClientRect(),c=e.parentElement;return [Math.round(b.left),Math.round(b.width),getComputedStyle(c).paddingInlineStart,getComputedStyle(c).paddingInlineEnd]});
   if(standard)assert.deepEqual(box,standard,'shared gutter '+route);else standard=box;
   console.log(width,route,box);
  }
  await p.screenshot({path:'office-achievements-'+width+'.png'});
  // Opening a popup from an office route preserves its underlying DOM and route.
  await p.evaluate(()=>{window.__officeUnderlay=document.querySelector('.career-content');window.scrollTo(0,100)});
  // Playwright may scroll the non-sticky subnav into view before clicking. Measure the position at actual opening.
  await p.locator('.career-subnav [data-tab=missions]').scrollIntoViewIfNeeded();
  await click('.career-subnav [data-tab=missions]');await popup.waitFor();
  const beforeScroll=await popup.evaluate(d=>d._scroll.y);
  assert.equal(await p.evaluate(()=>state.tab),'achievements');
  assert.ok(await p.evaluate(()=>window.__officeUnderlay===document.querySelector('.career-content')));
  for(const group of ['daily','season','debut']){
   await popup.locator('[data-office-mission="'+group+'"]').click();await popup.locator('#office-om-body-'+group).waitFor();await fit(group);
  }
  await p.screenshot({path:'office-mission-'+width+'.png'});
  await popup.locator('.office-popup-bar [data-tab=rewards]').click();await popup.locator('.reward-vault').waitFor();await fit('rewards');
  await p.screenshot({path:'office-reward-'+width+'.png'});
  await p.keyboard.press('Escape');await popup.waitFor({state:'detached'});assert.equal(await p.evaluate(()=>state.tab),'achievements');
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const afterScroll=await p.evaluate(()=>scrollY);
  assert.ok(Math.abs(beforeScroll-afterScroll)<=2,'restore page scroll on close: '+beforeScroll+' -> '+afterScroll);
  await click('.career-subnav [data-tab=rewards]');await popup.waitFor();
  // A real appointment claim must increase EP once and remain recorded.
  const before=await ep();await popup.locator('[data-onboard-claim=appointment]').click();const receipt=p.locator('dialog.fe-mission-reward[open]');await receipt.waitFor();
  await receipt.locator('[data-decision=confirm]').click();await receipt.waitFor({state:'detached'});
  assert.equal(await ep(),before+500);assert.equal(await popup.locator('[data-onboard-claim=appointment]').count(),0);
  await popup.locator('.reward-shortcuts [data-office-mission=season]').click();await popup.locator('#office-om-body-season').waitFor();
  // Action buttons lead to the matching management page and close the popup.
  const action=popup.locator('.quest-card .om-go[data-tab]').first();await action.waitFor();const dest=await action.getAttribute('data-tab');await action.click();await popup.waitFor({state:'detached'});assert.equal(await p.evaluate(()=>state.tab),dest);
  await go('rewards');await popup.waitFor();assert.equal(await popup.locator('[data-onboard-claim=appointment]').count(),0);await popup.locator('[data-office-popup-close]').click();await popup.waitFor({state:'detached'});
  await p.reload({waitUntil:'domcontentloaded'});const resume=p.locator('.career-slot-open[data-save]').first(),home=p.locator('.focus-home');
  await local.or(resume).or(home).first().waitFor({timeout:60000});if(await local.isVisible())await local.click();await resume.or(home).first().waitFor({timeout:60000});if(await resume.isVisible())await resume.click();await home.waitFor({timeout:60000});
  assert.equal(await ep(),before+500);await go('rewards');await popup.waitFor();assert.equal(await popup.locator('[data-onboard-claim=appointment]').count(),0);
  assert.deepEqual(errors,[]);console.log(width,'PASS',JSON.stringify({standard,claim:500,errors}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
