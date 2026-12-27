import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[],httpErrors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()===503)httpErrors.push(r.url())});
const click=async selector=>page.locator(selector).first().click({timeout:45000});
const tab=async name=>{await page.locator('.career-nav [data-tab="'+name+'"]').evaluate(b=>b.click());};
const ownId='NED1-P-01';
let roleSlot=0,chosenRole;
try{
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='NED1'&&l.ready)&&!!window.FIFOSDevelopment,null,{timeout:120000});
 await click('[data-account-action="local"]');
 await page.waitForFunction(()=>accountMode==='local'&&state.page==='launch',null,{timeout:60000});
 await page.evaluate(()=>{
  const l=leagues.find(l=>l.id==='NED1'),c={...FIFOSCore.createCareer('Development QA',l,'NED1-P','development-qa'),quickLeft:2};
  core.write(careerStorage(),c);readSaves();render();
 });
 await click('[data-save="development-qa"]');
 await page.waitForFunction(()=>state.page==='dashboard'&&state.career.id==='development-qa');
 await tab('squad');
 await page.locator('.squad-board-row').first().waitFor();
 const count=await page.evaluate(async()=>{
  const imgs=[...document.querySelectorAll('.squad-board-row img.squad-sprite')];for(const i of imgs)i.loading='eager';await Promise.all(imgs.map(i=>i.decode()));
  return imgs.filter(i=>i.src.includes('/ned1/')).length;
 });
 assert.equal(count,18);
 console.log('18 portraits decoded');
 await page.locator('[data-tab="lineup"]').first().evaluate(b=>b.click());
 await page.locator('.team-tactical-fit').waitFor();
 assert.ok(await page.locator('.team-tactical-fit').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 roleSlot=await page.evaluate(()=>FIFOSLineup.slots(state.career.lineup?.formation||byClub(state.career.clubId).formation).findIndex(s=>s.position==='ST'));
 assert.ok(roleSlot>=0);await click('[data-slot="'+roleSlot+'"]');
 const selected=page.locator('.role-fit-options [data-role="target"]');await selected.waitFor();
 assert.ok(Number((await selected.locator('b').innerText()))>=0);
 await selected.click();chosenRole='target';
 await page.waitForFunction(i=>FIFOSLineup.roleAt(state.career.lineup,i)==='target',roleSlot);
 if(!await page.locator('[data-detail="pressing"][data-value="high"]').isVisible())await click('[data-action="toggle-tactics"]');
 await click('[data-detail="pressing"][data-value="high"]');
 await page.waitForFunction(()=>state.career.detailTactics?.pressing==='high');
 console.log('role and pressing saved');

 await tab('training');await click('[data-growth-player="'+ownId+'"]');
 const pa=await page.locator('.development-target[data-potential]').getAttribute('data-potential');assert.ok(+pa>=84);
 await click('[data-development-action="focus"]');
 assert.ok(await page.evaluate(id=>FIFOSDevelopment.read(state.career).focus.includes(id),ownId));
 assert.ok(await page.locator('.development-card').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 await tab('market');await page.locator('select[name="league"]').selectOption('NED1');await page.locator('select[name="scope"]').selectOption('youth');
 const row=page.locator('.scout-result[data-pid]').first();await row.waitFor();
 const target=await row.getAttribute('data-pid');console.log('Dutch scout results visible',target);assert.ok(target&&target!==ownId);await row.click();
 await page.locator('dialog[open] .profile-data .development-card').waitFor();
 assert.ok(await page.locator('dialog[open] .profile-data .development-card').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 await click('dialog[open] [data-development-action="shortlist"]');
 await click('dialog[open] [data-development-action="scout"]');
 await page.waitForFunction(id=>FIFOSDevelopment.read(state.career).reports[id]?.status==='pending',target);
 await page.locator('dialog.squad-dialog[open]').evaluate(d=>d.close());
 assert.ok(await page.locator('.development-desk').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 // Run two actual quick match simulations and let the normal result-save path
 // settle training minutes and scout reports; test career has 2 quick matches available.
 for(let n=0;n<2;n++){
  await tab('match');
  if(await page.evaluate(()=>!!nextExtra(state.career))){
   await click('[data-action="simulate"]');
   await page.locator('[data-action="prematch-next"]').waitFor({timeout:120000});
   await click('[data-match-view="2d"]');
   await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
   await page.locator('[data-speed="4"]').click({timeout:45000});
  } else {
   await click('[data-action="quick-sim"]');
  }
  await page.locator('#postmatch-heading').waitFor({timeout:240000});
  await click('[data-action="postmatch-next"]');
  await page.waitForFunction(()=>state.page==='dashboard');
 }
 const saved=await page.evaluate(({target,ownId})=>{
  const c=core.read(careerStorage()).find(x=>x.id==='development-qa'),d=FIFOSDevelopment.read(c),g=FIFOSGrowth.info(c,ownId);
  return {report:d.reports[target],focus:d.focus,shortlist:d.shortlist,bonus:g.developmentBonus,apps:g.seasonAppearances,receipts:Object.keys(d.receipts).length,points:g.points};
 },{target,ownId});
 assert.equal(saved.report.status,'complete');assert.equal(saved.report.progress,2);assert.ok(saved.shortlist.includes(target));assert.ok(saved.focus.includes(ownId));assert.ok(saved.bonus>=1);assert.ok(saved.apps>=1);assert.equal(saved.receipts,2);
 console.log('2 completed matches and development rewards',JSON.stringify(saved));
 const fixture=await page.evaluate(()=>state.career.fixtures.find(f=>[f.home,f.away].includes(state.career.clubId)&&f.report?.tacticalFit));assert.ok(fixture?.report?.tacticalFit);const side=fixture.home==='NED1-P'?'home':'away';assert.ok(fixture.report[side+'XI'].some(p=>p.role==='target'&&Number.isFinite(p.roleFit)));
 await tab('training');await click('[data-growth-player="'+ownId+'"]');
 const before=await page.evaluate(id=>FIFOSGrowth.info(state.career,id).points,ownId);
 await page.locator('[data-growth-stat]:enabled').first().click();
 assert.equal(await page.evaluate(id=>FIFOSGrowth.info(state.career,id).points,ownId),before-1);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='NED1'&&l.ready),null,{timeout:120000});
 await click('[data-account-action="local"]');await click('[data-save="development-qa"]');
 await page.waitForFunction(()=>state.page==='dashboard'&&state.career.id==='development-qa');
 assert.equal(await page.evaluate(id=>FIFOSDevelopment.read(state.career).reports[id]?.status,target),'complete');
 assert.equal(await page.evaluate(i=>FIFOSLineup.roleAt(state.career.lineup,i),roleSlot),chosenRole);
 assert.deepEqual(errors,[]);assert.deepEqual(httpErrors,[]);
 console.log(mobile?'MOBILE PASS':'PC PASS',JSON.stringify(saved));
} catch(e){console.log('failure context',await page.locator('body').innerText().then(t=>t.slice(-800)).catch(()=>''));throw e;} finally{await page.screenshot({path:'development-'+(mobile?'mobile':'pc')+'.png'}).catch(()=>{});await browser.close()}
