import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const base=(process.env.HS_QA_URL||'http://127.0.0.1:8765').replace(/\/$/,'');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const modes=[['pc',{width:1440,height:960}],['mobile',{width:390,height:844}]];
const currency=text=>Number(text.replace(/[^\d-]/g,''));
try{
 for(const [name,viewport] of modes){
  const page=await browser.newPage({viewport,isMobile:name==='mobile',hasTouch:name==='mobile',reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const local=page.locator('[data-account-action="local"]'),resume=page.locator('.career-slot-open[data-save]').first(),newCareer=page.locator('[data-action="new"]').first();
  async function start(){
   await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
   const marker=process.env.HS_QA_VERSION;
   if(marker){
    const html=readFileSync(new URL('../game/index.html',import.meta.url),'utf8');
    const engine=html.match(/spatial-engine\.js\?v=[^"]+/)?.[0];
    assert.ok(engine,'Expected a versioned match engine in the game entry page');
    let ok=false;
    for(let i=0;i<18;i++){
     ok=await page.evaluate(({marker,engine})=>{
      const src=Array.from(document.scripts,n=>n.getAttribute('src')||'');
      return !!window.FIFOSSpatial&&src.some(s=>s.endsWith(engine))&&src.some(s=>s.endsWith('hidden-skills.js?v='+marker));
     },{marker,engine});
     if(ok)break;
     await new Promise(r=>setTimeout(r,10000));await page.reload({waitUntil:'domcontentloaded'});
    }
    assert.ok(ok,'Deployment did not reach hidden-skills '+marker+' and '+engine);
    console.log(name,'loaded',engine);
   }
   await local.or(newCareer).first().waitFor({timeout:45000});
   if(await local.isVisible())await local.click({timeout:45000});
   await newCareer.click({timeout:45000});
   await page.locator('#manager').fill('히든스킬 QA');
   await page.locator('[data-action="next"]').click();
   await page.locator('[data-coach="COACH001"]').click();
   await page.locator('[data-action="next"]').click();
   await page.locator('[data-club="ENG3-A"]').click();
   await page.locator('[data-action="next"]').click();
   await page.locator('[data-action="start"]').click();
   await page.locator('.coach-guide [data-onboard-tour="done"]').click({timeout:60000});
   await page.locator('.career-nav [data-tab="squad"]').waitFor({timeout:45000});
  }
  async function menu(){
   await page.locator('.career-nav [data-tab="squad"]').click({timeout:30000});
   await page.locator('[data-board-group="start"]').waitFor({state:'attached'});
   const expected=await page.locator('[data-board-group]').evaluateAll(groups=>Object.fromEntries(groups.map(g=>[
    g.dataset.boardGroup,Array.from(g.querySelectorAll('[data-squad-select]'),p=>p.dataset.squadSelect)
   ])));
   const tab=page.locator('.career-subnav [data-tab="hidden-skills"]');
   await tab.waitFor();assert.equal(await tab.innerText(),'히든 스킬');
   await tab.click();
   await page.locator('.hs-management').waitFor();
   const ids=await page.locator('[data-hs-group]').evaluateAll(groups=>Object.fromEntries(groups.map(g=>[
    g.dataset.hsGroup,Array.from(g.querySelectorAll('[data-hidden-player]'),p=>p.dataset.hiddenPlayer)
   ])));
   assert.deepEqual(ids,expected,'skills match the current squad list');
   assert.equal(ids.start.length,11);
   const all=Object.values(ids).flat();
   assert.equal(new Set(all).size,all.length);
   for(const key of ['start','bench','reserve','all']){
    const button=page.locator('[data-hs-filter="'+key+'"]');
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    const visible=await page.locator('.hs-roster-row:visible [data-hidden-player]').evaluateAll(nodes=>nodes.map(n=>n.dataset.hiddenPlayer));
    assert.deepEqual(visible,key==='all'?all:ids[key]);
    assert.equal(currency(await button.innerText()),visible.length);
   }
   const search=page.locator('[data-hs-search]');
   await search.fill('gk');
   const positions=await page.locator('.hs-roster-row:visible small b').allInnerTexts();
   assert.ok(positions.length&&positions.every(p=>p==='GK'));
   await search.fill('없는선수이름');
   assert.ok(await page.locator('[data-hs-result]').isVisible());
   await search.clear();
   assert.equal(await page.locator('.hs-roster-row:visible').count(),all.length);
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
  const keeper=page.locator('.hs-roster-row').filter({hasText:/GK · OVR/}).first().locator('[data-hidden-player]');
  await keeper.click();
  const keeperGuide=page.locator('.hs-dialog[open] .hs-guide');
  await keeperGuide.locator('summary').click();
  assert.equal(await keeperGuide.locator('div').count(),8);
  assert.match(await keeperGuide.innerText(),/골키퍼 돌격/);
  assert.match(await keeperGuide.innerText(),/90분/);
  assert.ok(await keeperGuide.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.locator('.hs-dialog[open] [data-close]').click();
  const target=page.locator('.hs-roster-row').filter({hasText:/ST · OVR/}).first().locator('[data-hidden-player]');
  const id=await target.getAttribute('data-hidden-player');
  assert.ok(id);
  await target.click();
  const dialog=page.locator('.hs-dialog[open]');
  const guide=dialog.locator('.hs-guide');
  await guide.locator('summary').click();
  for(const title of ['파워 헤더','시저스 킥','플립플랩'])assert.ok((await guide.innerText()).includes(title));
  assert.ok(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await guide.locator('summary').click();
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
  await dialog.locator('[data-close]').click();await page.locator('.career-subnav [data-tab="training"]').click();
  assert.equal(await page.locator('.growth-detail > .hs-open').count(),0);
  // Check the same club in the opening league table before closing this career.
  await page.locator('[data-open-menu]').click();
  await page.locator('dialog[open] [data-tab="standings"]').click();
  const table=page.locator('#rank-table');
  await table.waitFor();
  assert.equal(await table.locator('tr.my-club[data-book="ENG3-A"]').count(),1);
  assert.ok(await page.locator('.league-focus').getByText('개막 전').isVisible());
  const detail=page.locator('.rank-board [data-stats-columns]');
  const columns=table.locator('tbody tr:first-child td:visible');
  assert.equal(await columns.count(),name==='mobile'?5:11);
  if(name==='mobile'){
   await detail.click();
   assert.equal(await columns.count(),11);
   assert.ok(await table.evaluate(t=>t.parentElement.scrollWidth<=t.parentElement.clientWidth+1));
   await detail.click();
   assert.equal(await columns.count(),5);
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('PASS '+name+' '+viewport.width+'px '+base+': EP '+firstEP+' -> '+(firstEP-spent)+'; 3 candidates rerolled, cancel safe, reload preserves choices and equipped skill; squad filters, search and league table verified');
  await page.close();
 }
}finally{await browser.close();}
