const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765';
const out=process.env.CAREER_QA_SCREENSHOTS||'/tmp';
const dims=process.env.CAREER_QA_WIDTH?[Number(process.env.CAREER_QA_WIDTH)]:[1363,390];
const timeout=60000;
const wait=(p,sel,t=timeout)=>p.locator(sel).waitFor({state:'visible',timeout:t});
async function ready(p){await wait(p,'[data-account-action="local"]'); await p.locator('[data-account-action="local"]').click();}
async function createCareer(p){
 await wait(p,'[data-action="new"]'); await p.locator('[data-action="new"]').click();
 await p.locator('#manager').fill('선수단 QA'); await p.locator('[data-action="next"]').click();
 await p.locator('.coach-carousel-card[aria-hidden="false"]').first().waitFor({timeout}); await p.locator('.coach-carousel-card[aria-hidden="false"]').first().click();
 await p.locator('[data-action="next"]').click(); await wait(p,'[data-club="ENG3-A"]');
 await p.locator('[data-club="ENG3-A"]').click(); await p.locator('[data-action="next"]').click();
 await p.locator('[data-action="start"]').click();
 await wait(p,'.focus-home');
}
async function screen(p,key,sel) {
 const w=p.viewportSize().width;
 await p.locator(sel).first().waitFor();
 await p.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0)});
 await p.waitForTimeout(300);
 const m=await p.evaluate(selector=>{
  const visible=[...document.querySelectorAll(selector)].filter(x=>x.getClientRects().length).map(x=>x.getBoundingClientRect());
  return {width:document.documentElement.scrollWidth,top:Math.round(visible[0].top),shown:visible.filter(b=>b.top>=0&&b.bottom<=innerHeight).length};
 },sel);
 console.log(w,key,m);
 await p.screenshot({path:out+'/management-'+key+'-'+w+'.png'});
 assert.ok(m.width<=w+1,key+' horizontal scroll');
 assert.ok(m.shown>0,key+' primary control below fold');
}
async function squad(p,w,click){
 await click('.career-nav [data-tab=squad]');
 const roster=p.locator('[data-squad-select]'),search=p.locator('[data-squad-query]');
 const starters=()=>p.locator('[data-board-group=start] [data-squad-select]').evaluateAll(rows=>rows.map(x=>x.dataset.squadSelect));
 const original=await starters();
 assert.equal(original.length,11);assert.equal(await roster.count(),27);
 assert.equal(await p.locator('.compare-entry').count(),0);
 await screen(p,'squad','.squad-board-row');
 if(w<=760){
  await click('[data-board-drop=reserve]');
  assert.equal(await p.locator('[data-squad-select]:visible').count(),9);
  await click('[data-board-drop=bench]');
  assert.equal(await p.locator('[data-squad-select]:visible').count(),7);
  await click('[data-board-drop=start]');
 }
 if(w<=1139){
  await click('[data-squad-tools]');
  await wait(p,'#sq-manage [data-hidden-player]');
  await click('[data-squad-tools]');
 }
 const first=await p.evaluate(()=>{const a=document.querySelector('[data-squad-select]').dataset.squadSelect;
  const player=byClub(state.career.clubId).players.find(x=>x.id===a);
  return {ko:player.nameKo,latin:player.name,number:player.shirtNumber};});
 for(const q of [first.ko.replace(/\s/g,''),first.latin.toUpperCase(),'#'+first.number]){
  await search.fill(q);assert.equal(await roster.count(),1,q);assert.equal(await roster.first().getAttribute('data-squad-select'),original[0]);
  if(w<=760){
   assert.equal(await p.locator('.sq-rosters [data-board-drop]:visible').count(),3,'Search keeps all three roster groups');
   assert.ok(await roster.first().isVisible(),'The matching group is selected');
  }
  assert.ok(await search.evaluate(x=>document.activeElement===x));
 }
 await search.fill('xxxxxx');assert.equal(await roster.count(),0);
 await click('[data-squad-reset]');assert.equal(await roster.count(),27);
 await click('[data-squad-filter=DEF]');assert.ok((await roster.count())>0&&(await roster.count())<27);
 await click('[data-squad-ready]');assert.equal(await roster.count(),0);
 await click('[data-squad-reset]');assert.equal(await roster.count(),27);
 await roster.nth(1).click();
 assert.equal(await p.locator('[data-squad-profile]').getAttribute('data-squad-profile'),original[1]);
 await click('[data-squad-profile]');
 const profile=p.locator('#squad-player-dialog[open]');
 await profile.locator('[data-profile-view=story]').click();
 await profile.locator('.fe-story-potential[data-potential-kind=own]').waitFor();
 await profile.locator('[data-profile-view=value]').click();
 await profile.locator('[data-compare-action=toggle]').click();
 await profile.locator('[data-action=close-player]').click();
 await click('.compare-entry [data-compare-action=open]');
 await click('#player-compare-dialog [data-compare-action=clear]');
 await click('#player-compare-dialog [data-compare-action=close]');
 assert.equal(await p.locator('.compare-entry').count(),0);
 await click('[data-board-group=start] [data-squad-choose]');
 await click('#squad-placement-dialog [data-squad-move]');
 assert.notDeepEqual(await starters(),original);
 await click('[data-squad-undo]');assert.deepEqual(await starters(),original);
 console.log(w,'squad search, profile, comparison, swap and undo OK');
}
async function more(p,w,click){
 const trigger='.career-nav [data-open-menu]',menu=p.getByRole('dialog',{name:'전체 메뉴'});
 const expanded=()=>p.locator(trigger).getAttribute('aria-expanded');
 assert.equal(await expanded(),'false');
 await click(trigger);await menu.waitFor();
 assert.equal(await expanded(),'true');
 const routes=await menu.locator('[data-tab]').evaluateAll(btns=>btns.map(b=>b.dataset.tab));
 assert.equal(routes.length,20);assert.equal(new Set(routes).size,20);assert.ok(!routes.includes("cards")&&!routes.includes("legend-catalog"),"Hidden collection routes must stay out of the directory");assert.ok(routes.includes("legendary")&&routes.includes("challenger"));
 assert.ok(routes.includes('overview'));assert.ok(await menu.locator('[data-league-guide]').isVisible());
 assert.equal(await menu.locator('[data-tab][aria-current=page]').getAttribute('data-tab'),'squad');
 await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
 await wait(p,trigger+'[aria-expanded=false]');
 await click(trigger);await menu.waitFor();await click('.career-map[open] [data-tab=finance]');
 await menu.waitFor({state:'hidden'});
 const nav=p.locator('.focus-subnav');
 for(const route of ['finance','news','club','contracts','achievements']){
  const target=nav.locator('[data-tab='+route+']');
  if(route!=='finance')await target.click();
  await wait(p,'.focus-subnav [data-tab='+route+'][aria-current=page]');
  assert.equal(await nav.locator('[data-tab]:visible').count(),5,route);
  assert.ok(await nav.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),route+' horizontal scroll');
  if(route==='contracts'){
   const panel=p.locator('details.contract-negotiation'),summary=panel.locator(':scope > summary');
   await summary.waitFor();assert.equal(await panel.evaluate(d=>d.open),false);
   await summary.click();await panel.locator('.career9-agent').first().waitFor();
   await summary.click();assert.equal(await panel.evaluate(d=>d.open),false);
  }
 }
 await click('.career-nav [data-tab=market]');await p.locator('.scout-result').first().waitFor();
 assert.equal(await p.locator('.focus-subnav').count(),0,'Single-route market has no redundant subnav');
 assert.equal(await p.locator('.career-nav [data-tab=cards],.focus-subnav [data-tab=cards],.focus-subnav [data-tab=legend-catalog]').count(),0);
 await click('.career-nav [data-tab=squad]');await wait(p,'.sq-banner');
 console.log(w,'More navigation, current route, Escape and contract disclosure OK');
}
async function lineup(p,w,click){
 const bounds=()=>p.locator('.career-menu-view').evaluate(x=>[x.offsetLeft,x.clientWidth]);
 const squadBounds=await bounds();
 await click('.sq-banner [data-tab=lineup]');
 await screen(p,'lineup','.tac-advanced-toggle');
 assert.deepEqual(await bounds(),squadBounds,'Lineup keeps the squad gutters');
 assert.equal(await p.locator('.tac-pitch-player').count(),11);
 const drawer=p.locator('.tac-roster'),closed=await drawer.evaluate(d=>!d.open);
 if(closed)await click('.tac-roster > summary');
 await click('[data-lineup-filter=reserve]');
 const layout=await drawer.evaluate(d=>{
  const g=d.querySelector('.tac-roster-grid'),cards=[...g.children],box=g.getBoundingClientRect();
  return {total:cards.length,visible:cards.filter(b=>b.getBoundingClientRect().bottom<=box.bottom+1).length,
   across:g.scrollWidth-g.clientWidth,unused:document.querySelector('.tac-pitch-panel').getBoundingClientRect().bottom-d.getBoundingClientRect().bottom};
 });
 assert.equal(layout.total,9);assert.ok(layout.across<=1);
 if(w>=1280||w>=390&&w<=760)assert.equal(layout.visible,layout.total,'The reserve squad fits the open drawer');
 if(w>850)assert.ok(layout.unused<2,'Right panel fills the space alongside the bench');
 await click('[data-lineup-filter=all]');
 if(closed)await click('.tac-roster > summary');
 const plan=()=>p.evaluate(()=>editorPlan(state.career,byClub(state.career.clubId)));
 const initial=await plan();
 await click('.tac-advanced-toggle');await click('.lf-modes [data-tactic=attacking]');
 assert.equal(await p.evaluate(()=>state.career.tactic),'attacking');
 await click('.tac-advanced-toggle');
 await click('.plan-picker summary');await click('[data-formation="4-4-2"]');
 assert.equal((await plan()).formation,"4-4-2");await click('[data-restore-formation]');assert.deepEqual((await plan()).ids,initial.ids);
 await click('.tac-bench-card');const chosen=await p.evaluate(()=>state.lineupSwapSource);assert.ok(chosen);
 await click('.tac-pitch-player.tac-swap-eligible');assert.ok((await plan()).ids.includes(chosen));
 await click('[data-restore-formation]');assert.deepEqual((await plan()).ids,initial.ids);
 await click('.tac-pitch-player[data-slot="1"]');await click('.lf-swap:visible');await wait(p,'.tac-swap-prompt');await click('[data-tac-swap-cancel]');
 await click('.lf-kickers>summary');await click('.fe-kickers details>summary');await click('.fe-kickers [data-kicker=penalty]:not([data-kicker-id=""])');
 const penalty=await p.evaluate(()=>state.career.setPieceTakers.penalty);assert.ok(penalty);
 console.log(w,'tactics, formation, bench and set pieces OK');
 return penalty;
}
async function train(p,w,click){
 await click('.career-subnav [data-tab=training]');
 await screen(p,'training','[data-training-jump=team]');
 for(const tab of ['team','condition','youth','leadership','stats']){
  await click('[data-training-section='+tab+']');
  await wait(p,'[data-training-active='+tab+']');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),tab);
 }
 await p.locator('[data-growth-player]').nth(3).click();
 await click('[data-growth-filter=ready]');await click('[data-growth-filter=all]');
 assert.equal(await p.locator('[data-growth-player]').count(),27);
 await click('[data-training-jump=team]');
 const values=async()=>[Number(await p.locator('.week-summary b').nth(1).innerText()),Number(await p.locator('.training-heading b').innerText())];
 const before=await values();
 await click('[data-week-train=shape]');await wait(p,'.week-history summary');
 const after=await values();
 assert.ok(after[0]>before[0]&&after[1]<before[1]);
 assert.equal(await p.locator('[data-week-train]:disabled').count(),5);
 console.log(w,'training',before,after);
 return after;
}
async function market(p,w,click){
 await click('.career-nav [data-tab=market]');
 await screen(p,'market','.scout-result');
 const form=p.locator('.scout-query'),field=n=>form.locator('[name='+n+']'),results=p.locator('.scout-result');
 assert.equal(await results.count(),12);
 const first=await results.first().getAttribute('data-pid');
 await click('[data-scout-page="1"]');assert.notEqual(await results.first().getAttribute('data-pid'),first);
 await click('[data-scout-page="0"]');assert.equal(await results.first().getAttribute('data-pid'),first);
 await click('[data-scout-budget]');assert.equal(await field('feeMax').inputValue(),String(await p.evaluate(()=>transferBudget(state.career).balance)));
 assert.equal(await form.locator('[data-scout-budget]').getAttribute('aria-pressed'),'true');
 const inside=await results.locator('.tm-fee[data-budget=inside]').count();
 assert.ok(inside>0,'Budget filter returns affordable players');
 // A transfer restriction is independent of the fee limit.
 assert.equal(inside+await results.locator('.tm-fee[data-budget=blocked]').count(),await results.count(),'No over-budget results');
 await click('[data-scout-budget]');assert.equal(await field('feeMax').inputValue(),'');
 assert.equal(await form.locator('[data-scout-budget]').getAttribute('aria-pressed'),'false');
 await click('[data-scout-more]');
 await field('ageMax').fill('23');await field('ovrMin').fill('65');await field('feeMax').fill('3800');
 assert.equal(await form.locator('[data-scout-more]').innerText(),'상세 검색 3');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await click('[data-scout-more]');await field('pos').selectOption('GK');await field('scope').selectOption('youth');
 assert.ok(await results.count());
 for(const s of await p.locator('.tm-pos').allInnerTexts()){assert.match(s,/GK/);assert.ok(Number(s.match(/(\d+)세/)[1])<=23)}
 await field('query').fill('zzzzzzzzz');assert.equal(await results.count(),0);
 await click('.scout-query [type=reset]');await results.first().waitFor();assert.equal(await results.count(),12);
 await p.waitForFunction(()=>document.querySelectorAll('.scout-result img[data-scout-src]').length===0);
 assert.equal(await results.first().getAttribute('data-pid'),first);
 await field('league').selectOption('ENG3');
 const target=await p.evaluate(()=>{const p=byClub('ENG3-B').players[0];return {name:p.nameKo,id:p.id};});
 await field('query').fill(target.name);
 const hit=p.locator('.scout-result[data-pid="'+target.id+'"]');
 await hit.locator('img.squad-sprite[src]').first().waitFor({state:'attached'});
 await hit.click();
 const quick=p.locator('dialog.tm-market-dialog[open]');
 await quick.locator('[data-market-profile="'+target.id+'"][data-market-team="ENG3-B"]').click();
 await quick.waitFor({state:'hidden'});
 const profile=p.locator('dialog.squad-dialog[open]');
 await profile.locator('[data-profile-view=story]').click();
 await profile.locator('.fe-story-potential[data-potential-kind=unknown]').waitFor();
 await profile.locator('[data-action=close-player]').click();
 console.log(w,'market pages, budget, filters, reset, unscouted profile OK');
}
async function run(browser,w){
 const p=await browser.newPage({viewport:{width:w,height:w<=800?844:936},isMobile:w<=760,hasTouch:w<=760,reducedMotion:'reduce'}),errors=[];
 const click=selector=>p.locator(selector).first().click();
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));p.on('crash',()=>errors.push('tab crashed'));
 await p.route('https://www.gstatic.com/**',r=>r.abort());
 try{
  await p.goto(base+'/game/',{waitUntil:'domcontentloaded',timeout});await ready(p);await createCareer(p);
  await squad(p,w,click);
  await more(p,w,click);
  const penalty=await lineup(p,w,click),trained=await train(p,w,click);
  await market(p,w,click);
  await p.reload({waitUntil:'domcontentloaded'});await ready(p);await click('[data-save]');await wait(p,'.focus-home');
  assert.equal(await p.evaluate(()=>state.career.tactic),'attacking');
  assert.equal(await p.evaluate(()=>state.career.setPieceTakers.penalty),penalty);
  await click('.focus-home [data-tab=training]');await click('[data-training-section=team]');
  assert.equal(await p.locator('[data-week-train]:disabled').count(),5);
  assert.deepEqual([Number(await p.locator('.week-summary b').nth(1).innerText()),Number(await p.locator('.training-heading b').innerText())],trained);
  assert.deepEqual(errors,[]);console.log(w,'reload OK');
 }catch(e){
  console.error(w,errors);await p.screenshot({path:out+'/management-error-'+w+'.png'}).catch(()=>{});throw e;
 }finally{await p.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--disable-dev-shm-usage']});
 try{for(const w of dims)await run(browser,w)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
