import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const width=Number(process.argv[2]||1440),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
const p=await browser.newPage({viewport:{width,height:900},isMobile:width<=760,hasTouch:width<=760,reducedMotion:'reduce'});
const errors=[],timings={};p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=500)errors.push('HTTP '+r.status())});
const click=s=>p.locator(s).first().click({timeout:45000});
const fit=async name=>{const g=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);assert.ok(g[1]<=g[0]+1,name+' '+g);};
const screenshot=name=>p.screenshot({path:'stage14-'+name+'-'+width+'.png'});
const go=async tab=>{if(await p.locator('dialog.office-popup[open]').count())await click('[data-office-popup-close]');await click('[data-open-menu]');await click('dialog.career-map[open] [data-tab="'+tab+'"]');await p.locator('.menu-'+tab).waitFor();await fit(tab);};
const ep=()=>p.evaluate(()=>FIFOSEnhancement.ledger(state.career).balance);
const toast=kind=>p.locator('.experience-signal[data-kind="'+kind+'"]');
const ack=()=>click('dialog.fe-decision[open] [data-decision=confirm]');
try{
 await p.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 const local=p.locator('[data-account-action="local"]');await local.or(p.locator('[data-action="new"]')).first().waitFor({timeout:60000});if(await local.isVisible())await local.click();
 await click('[data-action="new"]');await p.locator('#manager').fill('Experience QA '+width);
 await p.getByRole('button',{name:'프로필 선택',exact:true}).click();await p.getByRole('button',{name:/마커스 휘트필드/}).click();await click('.onboarding-step-1 [data-action=next]');await p.getByRole('button',{name:/애슈본 FC/}).click({timeout:60000});await p.getByRole('button',{name:'이 구단 선택',exact:true}).click();await p.getByRole('button',{name:'커리어 시작',exact:true}).click();await p.locator('.focus-home').waitFor({timeout:60000});
 await go('missions');await p.locator('.quest-card').first().waitFor();
 await screenshot('missions');
 for(const group of ['daily','season','debut']){
  const t=await p.evaluate(async group=>{const b=document.querySelector('[data-office-mission="'+group+'"]'),shell=document.querySelector('.career-shell'),start=performance.now();b.click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {ms:Math.round(performance.now()-start),same:shell===document.querySelector('.career-shell')};},group);
  assert.equal(t.same,true);timings[group]=t.ms;await p.locator('#office-om-body-'+group).waitFor();await fit(group);await screenshot(group);
 }
 const titleStyle=await p.locator('.quest-card .quest-copy strong').first().evaluate(e=>({color:getComputedStyle(e).color,opacity:getComputedStyle(e).opacity,size:getComputedStyle(e).fontSize}));assert.equal(titleStyle.opacity,'1');assert.equal(titleStyle.color,'rgb(20, 46, 71)');
 await click('.office-popup-bar [data-tab=rewards]');await p.locator('.reward-vault').waitFor();await screenshot('rewards');
 const before=await ep();await click('.reward-prize [data-onboard-claim=appointment]');await p.locator('dialog.fe-mission-reward[open]').waitFor();assert.match(await p.locator('dialog.fe-mission-reward').innerText(),/500\s*EP/);await screenshot('reward-pop');await ack();assert.equal(await ep(),before+500);assert.equal(await p.locator('.reward-prize [data-onboard-claim=appointment]').count(),0);
 await click("[data-office-popup-close]");
 // Boundary fixture: existing game save is used to put a real player just above a PT threshold.
 const player=await p.evaluate(()=>{const c=state.career,t=byClub(c.clubId),q=t.players.find(p=>p.stats?.pace<90),n={...c,seasonCarry:{...c.seasonCarry,appearances:{...c.seasonCarry?.appearances,[q.id]:28}}};core.update(careerStorage(),c,n);state.career=n;readSaves();render();return q.id;});
 await go('training');await click('[data-growth-player="'+player+'"]');
 const old=await p.evaluate(id=>({pace:byClub(state.career.clubId).players.find(x=>x.id===id).stats.pace,pt:FIFOSGrowth.info(state.career,id).points}),player);assert.ok(old.pt>0);
 await click('[data-growth-stat=pace]');await toast('growth').waitFor();const current=await p.evaluate(id=>({pace:byClub(state.career.clubId).players.find(x=>x.id===id).stats.pace,pt:FIFOSGrowth.info(state.career,id).points}),player);
 assert.deepEqual(current,{pace:old.pace+1,pt:old.pt-1});await screenshot('growth');await toast('growth').waitFor({state:'detached'});
 await click('[data-training-section=team]');await click('[data-week-train=roles]');await toast('training').waitFor();assert.equal(await p.evaluate(()=>details.trainingStatus(state.career).done),true);await screenshot('training');await toast('training').waitFor({state:'detached'});
 // Persisted threshold states exercise notification detection, not simulated UI announcements.
 const level=await p.evaluate(()=>{const c=state.career,prior=FIFOSPlayerPacks.managerProgress(c),next={...c,seasonCarry:{...c.seasonCarry,managerXP:(c.seasonCarry?.managerXP||0)+prior.required-prior.progress}};core.update(careerStorage(),c,next);state.career=next;readSaves();render();return FIFOSPlayerPacks.managerProgress(next).level;});
 await toast('level').waitFor();assert.match(await toast('level').innerText(),new RegExp('LV. '+level));await screenshot('level');await toast('level').waitFor({state:'detached'});
 await p.evaluate(()=>{const c=state.career,next={...c,earnedBadges:[...new Set([...(c.earnedBadges||[]),'first'])]};core.update(careerStorage(),c,next);state.career=next;readSaves();render();});
 await toast('achievement').waitFor();assert.match(await toast('achievement').innerText(),/챔피언/);await screenshot('achievement');await toast('achievement').waitFor({state:'detached'});
 await go('rewards');const saved=await ep();await p.reload({waitUntil:'domcontentloaded'});const resume=p.locator('.career-slot-open[data-save]').first(),home=p.locator('.focus-home');
 await local.or(resume).or(home).first().waitFor({timeout:60000});if(await local.isVisible())await local.click();await resume.or(home).first().waitFor({timeout:60000});if(await resume.isVisible())await resume.click();await home.waitFor({timeout:60000});
 assert.equal(await ep(),saved);assert.equal(await toast('achievement').count(),0);assert.equal(await toast('level').count(),0);assert.equal(await p.evaluate(()=>details.trainingStatus(state.career).done),true);assert.deepEqual(errors,[]);
 console.log('STAGE14_QA',JSON.stringify({width,timings,titleStyle,old,current,level,receipt:500,saved,errors}));
}finally{await browser.close();}
