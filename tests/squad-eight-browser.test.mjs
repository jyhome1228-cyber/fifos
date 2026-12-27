import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.argv[2]==='mobile',device=mobile?'mobile':'pc';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[],httpErrors=[],played=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()===503)httpErrors.push(r.url())});
const click=async selector=>page.locator(selector).first().click({timeout:60000});
const tab=async name=>page.locator('.career-nav [data-tab="'+name+'"]').evaluate(b=>b.click());
let result;
try{
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='ENG1'&&l.ready)&&!!window.FIFOSSquadDevelopment,null,{timeout:120000});
 await click('[data-account-action="local"]');await page.waitForFunction(()=>accountMode==='local'&&state.page==='launch',null,{timeout:60000});
 await page.evaluate(()=>{const l=leagues.find(l=>l.id==='ENG1'),c={...FIFOSCore.createCareer('Squad 8 QA',l,'ENG1-P','squad8-qa'),quickLeft:2};core.write(careerStorage(),c);readSaves();render()});
 await click('[data-save="squad8-qa"]');await page.waitForFunction(()=>state.page==='dashboard');
 await tab('training');
 const ids=await page.evaluate(()=>{const c=state.career,t=byClub(c.clubId),S=FIFOSSquadDevelopment,D=FIFOSDevelopment,L=careerLeague(c);const p=t.players.find(p=>p.age<=23&&S.mentorOptions(c,t,p).length&&D.potential(p)>D.trainingRating(c,p)),q=t.players.find(q=>q.id!==p.id&&q.age<=23&&S.loanOptions(c,t,q,L).length&&!savedLineup(c,t).ids.includes(q.id));return {mentorYouth:p.id,loan:q.id,mentor:S.mentorOptions(c,t,p)[0].id,destination:S.loanOptions(c,t,q,L)[0].id};});
 await click('[data-growth-player="'+ids.mentorYouth+'"]');await click('[data-sd-action="mentor"][data-sd-value="'+ids.mentor+'"]');
 await page.waitForFunction(x=>FIFOSSquadDevelopment.read(state.career).mentors[x.mentorYouth]?.id===x.mentor,ids);
 await click('[data-development-action="plan:manual"]');
 await click('[data-sd-action="meeting"]');await click('[data-sd-action="talk"][data-sd-value="explain"]');
 await page.waitForFunction(x=>state.career.office?.history?.[0]?.id===x.mentorYouth,ids);
 assert.ok(await page.locator('.squad-dev-card').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 await page.locator('.squad-dev-card').screenshot({path:'squad8-'+device+'-management.png'});
 await click('[data-growth-player="'+ids.loan+'"]');await click('[data-sd-action="loan"][data-sd-value="'+ids.destination+'"]');
 await page.waitForFunction(x=>FIFOSSquadDevelopment.active(state.career,x.loan)?.clubId===x.destination,ids);
 const loanCheck=await page.evaluate(x=>({own:byClub(state.career.clubId).players.some(p=>p.id===x.loan),other:byClub(x.destination).players.some(p=>p.id===x.loan),lineup:state.career.lineup.ids.includes(x.loan)}),ids);
 assert.deepEqual(loanCheck,{own:false,other:true,lineup:false});
 await click('[data-training-section="youth"]');await page.locator('.sd-loan-panel').screenshot({path:'squad8-'+device+'-loan.png'});
 for(let i=0;i<3;i++){
  await tab('match');
  if(i===0||await page.evaluate(()=>!!nextExtra(state.career))||!await page.locator('[data-action="quick-sim"]').first().isEnabled()){
   await click('[data-action="simulate"]');await page.locator('[data-action="prematch-next"]').waitFor({timeout:180000});
   await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
   await page.locator('[data-speed="4"]').waitFor({timeout:180000});await click('[data-speed="4"]');
   await page.waitForFunction(()=>liveSession?.halftimeBreak,null,{timeout:180000});await page.locator('[data-action="hold-halftime"]').click({timeout:7000});await click('[data-action="live-toggle"]');
  }else await click('[data-action="quick-sim"]');
  await page.locator('#postmatch-heading').waitFor({timeout:300000});
  played.push(await page.evaluate(()=>[postMatch.fixture.homeGoals,postMatch.fixture.awayGoals]));
  await page.locator('.goal-cause-report').waitFor();await click('[data-action="postmatch-next"]');await page.waitForFunction(()=>state.page==='dashboard');
 }
 await tab('training');await click('[data-growth-player="'+ids.mentorYouth+'"]');
 const evidence=await page.evaluate(x=>{const c=state.career,d=FIFOSSquadDevelopment.read(c);return {minutes:d.minutes[x.mentorYouth],loan:d.loans[x.loan],mentor:d.mentors[x.mentorYouth],meeting:c.office.history.find(h=>h.id===x.mentorYouth),bonus:FIFOSDevelopment.bonus(c,x.loan)}},ids);
 assert.equal(evidence.minutes.length,3);assert.equal(evidence.loan.games,3);assert.equal(evidence.loan.remaining,3);assert.ok(evidence.mentor.sessions>0);assert.equal(evidence.meeting.title,'전술 설명');
 await click('[data-training-section="youth"]');assert.ok(await page.locator('.sd-loan-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 console.log('SQUAD ACTUAL',JSON.stringify({minutes:evidence.minutes,loan:evidence.loan.history,mentor:evidence.mentor,meeting:evidence.meeting,bonus:evidence.bonus}));
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.some(l=>l.id==='ENG1'&&l.ready),null,{timeout:120000});
 await click('[data-account-action="local"]');await click('[data-save="squad8-qa"]');await page.waitForFunction(()=>state.page==='dashboard');
 const saved=await page.evaluate(x=>FIFOSSquadDevelopment.read(state.career).loans[x.loan],ids);assert.deepEqual(saved,evidence.loan);
 await tab('training');await click('[data-training-section="youth"]');await click('[data-sd-action="recall"][data-sd-id="'+ids.loan+'"]');
 await page.waitForFunction(x=>!FIFOSSquadDevelopment.active(state.career,x.loan),ids);
 const returned=await page.evaluate(x=>({own:byClub(state.career.clubId).players.some(p=>p.id===x.loan),other:byClub(x.destination).players.some(p=>p.id===x.loan),bonus:FIFOSDevelopment.bonus(state.career,x.loan),record:FIFOSSquadDevelopment.read(state.career).returns[0].id}),ids);
 assert.deepEqual(returned,{own:true,other:false,bonus:evidence.bonus,record:ids.loan});
 assert.deepEqual(errors,[]);assert.deepEqual(httpErrors,[]);
 result={device,matches:played,loanGames:evidence.loan.games,loanMinutes:evidence.loan.minutes,loanPT:evidence.loan.points,mentorSessions:evidence.mentor.sessions,returned,errors,httpErrors};console.log('BROWSER SQUAD QA',JSON.stringify(result));
}finally{if(!result)console.log('BROWSER SQUAD ERRORS',JSON.stringify({errors,httpErrors,played}));await page.screenshot({path:'squad8-'+device+'-last.png'}).catch(()=>{});await browser.close();}
