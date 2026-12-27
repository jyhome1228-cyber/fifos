import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=(process.env.HS_QA_URL||'http://127.0.0.1:8765').replace(/\/$/,'');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const modes=[['pc',{width:1440,height:960}],['mobile',{width:390,height:844}]];
const currency=text=>Number(text.replace(/[^\d-]/g,''));
try{
 for(const [name,viewport] of modes){
  const page=await browser.newPage({viewport,isMobile:name==='mobile',hasTouch:name==='mobile',reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const btn=label=>page.getByRole('button',{name:label,exact:true});
  const local=page.locator('[data-account-action="local"]'),resume=page.locator('.career-slot-open[data-save]').filter({hasText:'히든스킬 QA'}),newCareer=page.locator('[data-action="new"]').first();
  async function start(){
   await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
   const marker=process.env.HS_QA_VERSION;
   if(marker){
    let ok=false;
    for(let i=0;i<18;i++){
     ok=await page.evaluate(tag=>Array.from(document.querySelectorAll('script[src]')).some(n=>n.getAttribute('src').includes('hidden-skills.js')&&n.getAttribute('src').includes(tag)),marker);
     if(ok)break;
     await new Promise(r=>setTimeout(r,10000));await page.reload({waitUntil:'domcontentloaded'});
    }
    assert.ok(ok,'Deployed hidden-skills asset version did not reach '+marker);
   }
   await local.or(newCareer).first().waitFor({timeout:45000});
   if(await local.isVisible())await local.click({timeout:45000});
   await newCareer.click({timeout:45000});
   await page.locator('#manager').fill('히든스킬 QA');
   await btn('프로필 선택').click({timeout:30000});
   await page.getByRole('button',{name:/마커스 휘트필드/}).click();
   await btn('감독 선택 완료').click({timeout:30000});
   await page.getByRole('button',{name:/애슈본 FC/}).click({timeout:30000});
   await btn('이 구단 선택').click();await btn('커리어 시작').click();
   await page.locator('.career-nav [data-tab="squad"]').waitFor({timeout:45000});
  }
  async function menu(){
   await page.locator('.career-nav [data-tab="squad"]').click({timeout:30000});
   const tab=page.locator('.career-subnav [data-tab="hidden-skills"]');
   await tab.waitFor();assert.equal(await tab.innerText(),'히든 스킬');
   await tab.click();
   await page.locator('.hs-management').waitFor();
   assert.ok(await page.locator('.hs-roster-row').count()>=11);
  }
  async function resumeCareer(){
   await page.reload({waitUntil:'domcontentloaded'});
   const home=page.locator('.career-nav [data-tab="squad"]');
   await local.or(resume).or(home).first().waitFor({timeout:45000});
   if(await local.isVisible())await local.click({timeout:45000});
   await resume.or(home).first().waitFor({timeout:45000});
   if(await resume.isVisible())await resume.click({timeout:45000});
   await home.waitFor({timeout:45000});
   await menu();
  }
  async function checkFits(){
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow');
   const panel=page.locator('.hs-management');
   assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'roster overflow');
   const dialog=page.locator('.hs-dialog[open]');
   if(await dialog.count()){
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().width<=innerWidth+1),'dialog overflow');
    assert.ok(await dialog.locator('.hs-choices').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'candidate overflow');
   }
  }
  await start();await menu();await checkFits();
  const target=page.locator('.hs-roster-row').filter({hasText:/ST · OVR/}).first().locator('[data-hidden-player]');
  const id=await target.getAttribute('data-hidden-player');
  assert.ok(id);
  await target.click();
  const dialog=page.locator('.hs-dialog[open]');
  const ep=async()=>currency(await dialog.locator('.hs-wallet > div:last-child b').innerText());
  const tickets=async()=>await dialog.locator('.hs-wallet > div:first-child b').innerText();
  const headerEP=async()=>currency(await page.locator('.frame-ep').innerText());
  const choices=async()=>dialog.locator('[data-equip]').evaluateAll(ns=>ns.map(n=>n.dataset.equip));
  const firstEP=await ep(),firstTickets=await tickets();
  assert.ok(firstEP>=500);
  await dialog.locator('[data-draw]').first().click();
  const first=await choices();assert.equal(new Set(first).size,3);assert.equal(await ep(),firstEP);
  await dialog.locator('[data-reroll]').click();
  await dialog.locator('[data-reroll-cancel]').click();
  assert.deepEqual(await choices(),first);assert.equal(await ep(),firstEP);
  await dialog.locator('[data-reroll]').click();await dialog.locator('[data-reroll-confirm]').click();
  const second=await choices();assert.equal(new Set(second).size,3);assert.ok(second.every(k=>!first.includes(k)));
  assert.equal(await ep(),firstEP-500);assert.equal(await tickets(),firstTickets);assert.equal(await headerEP(),firstEP-500);
  assert.match(await dialog.locator('output').innerText(),/500 EP 차감/);await checkFits();
  await page.screenshot({path:'hidden-skills-qa-'+name+'-reroll.png'});
  if(name==='mobile'){
   await page.setViewportSize({width:320,height:760});await checkFits();
   await page.screenshot({path:'hidden-skills-qa-mobile-320.png'});
   await page.setViewportSize(viewport);
  }
  await dialog.locator('[data-close]').click();
  await page.locator('#game-logout').click();
  await resumeCareer();
  const reopen=page.locator('.hs-roster-row [data-hidden-player='+JSON.stringify(id)+']');
  await reopen.click();assert.deepEqual(await choices(),second);assert.equal(await ep(),firstEP-500);assert.equal(await tickets(),firstTickets);
  let spent=500;
  if(firstEP===1000){
   await dialog.locator('[data-reroll]').click();await dialog.locator('[data-reroll-confirm]').click();
   const third=await choices();assert.equal(new Set(third).size,3);assert.ok(third.every(k=>!second.includes(k)));
   assert.equal(await ep(),0);assert.equal(await dialog.locator('[data-reroll]').isDisabled(),true);assert.equal(await tickets(),firstTickets);
   spent=1000;
  }
  const selected=await dialog.locator('[data-equip]').first().locator('strong').innerText();
  await dialog.locator('[data-equip]').first().click();assert.equal(await dialog.locator('[data-equip]').count(),0);
  assert.equal(await ep(),firstEP-spent);
  await dialog.locator('[data-close]').click();
  assert.ok((await reopen.innerText()).includes(selected));
  await resumeCareer();await page.locator('.hs-roster-row [data-hidden-player='+JSON.stringify(id)+']').click();
  assert.equal(await ep(),firstEP-spent);assert.ok((await dialog.locator('.hs-slot').first().innerText()).includes(selected));
  await dialog.locator('[data-close]').click();await page.locator('.career-nav [data-tab="training"]').click();
  assert.equal(await page.locator('.growth-detail > .hs-open').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS '+name+' '+viewport.width+'px '+base+': EP '+firstEP+' -> '+(firstEP-spent)+'; 3 candidates rerolled, cancel safe, reload preserves choices and equipped skill; responsive width verified');
  await page.close();
 }
}finally{await browser.close();}
