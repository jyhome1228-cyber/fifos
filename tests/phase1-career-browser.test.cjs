const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765';
const out=process.env.CAREER_QA_SCREENSHOTS||'/tmp';
const dims=process.env.CAREER_QA_WIDTH?[Number(process.env.CAREER_QA_WIDTH)]:[1363,390];
const timeout=60000;
const wait=(p,sel,t=timeout)=>p.locator(sel).waitFor({state:'visible',timeout:t});
async function ready(p){
 const local=p.locator('[data-account-action="local"]'),launch=p.locator('[data-action="new"], .career-slot-open[data-save]').first();
 await local.or(launch).first().waitFor({timeout});
 if(await local.isVisible())await local.click();
 await launch.waitFor({timeout});
}
async function createCareer(p){
 const button=name=>p.getByRole('button',{name,exact:true});
 await p.locator('[data-action="new"]').click();
 await p.locator('#manager').fill('Phase 1 QA');
 await button('프로필 선택').click();
 await p.getByRole('button',{name:/마커스 휘트필드/}).click();
 await p.locator('.onboarding-step-1 [data-action=next]').click();
 await p.getByRole('button',{name:/애슈본 FC/}).click({timeout});
 await button('이 구단 선택').click();
 await button('커리어 시작').click();
 await wait(p,'.focus-home');
 assert.equal(await p.evaluate(()=>state.career.clubId),'ENG3-A');
}
async function metrics(p){
 return p.evaluate(()=>({buttons:[...document.querySelectorAll('main button')].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden').length,
  headings:[...document.querySelectorAll('main h1,main h2,main h3')].filter(x=>x.getClientRects().length).map(x=>x.innerText),
  height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth,viewport:innerWidth,
  dialogs:document.querySelectorAll('dialog[open]').length,
  nav:[...document.querySelectorAll('.career-nav button')].map(x=>x.innerText.trim()),
  start:(()=>{const b=document.querySelector('.focus-home [data-action="simulate"]');if(!b)return null;const r=b.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height}})()
 }));
}
async function openDirect(p,mode='2d',prefix='phase1'){
 const btn=p.locator('.focus-home [data-action="simulate"], .career-content [data-action="simulate"]').filter({visible:true}).first();
 await btn.click(); await wait(p,'.pm-shell [data-action="prematch-next"]');
 const view=p.locator('.pm-shell [data-match-view="'+mode+'"]').first(); if(await view.isVisible())await view.click();
 await p.locator('.pm-shell [data-action="prematch-next"]').click();
 await wait(p,'.pm-shell [data-pm-stage="1"]');
 await p.screenshot({path:out+'/'+prefix+'-lineup-'+(p.viewportSize()?.width||0)+'.png'});
 const xi=await p.evaluate(()=>['home','away'].map(side=>{
  const team=document.querySelector('.pm-lineups [data-lineup-side="'+side+'"]');
  const r=team.getBoundingClientRect(),slots=[...team.querySelectorAll('.pm-player-slot[data-player-id]')];
  const report=liveSession.fixture.report;
  return {
   left:r.left,right:r.right,top:r.top,
   visible:slots.filter(el=>{
    const b=el.getBoundingClientRect();
    return b.width>0&&b.height>0&&b.left>=r.left-1&&b.right<=r.right+1&&b.bottom<=r.bottom+1&&
     b.bottom<=document.querySelector('.pm-actions').getBoundingClientRect().top+1;
   }).length,
   actual:slots.map(el=>el.dataset.playerId+'|'+el.dataset.position).sort(),
   expected:report[side+'XI'].map(x=>x.id+'|'+x.position).sort(),
   formation:team.querySelector('.pm-formation b').textContent,
   expectedFormation:report[side+'Formation']
  };
 }));
 for(const team of xi){
  assert.equal(team.visible,11,'Each side has eleven unobscured starters');
  assert.deepEqual(team.actual,team.expected,'Players and positions match the kickoff report');
  assert.equal(team.formation,team.expectedFormation);
 }
 assert.equal(xi[0].top,xi[1].top,'Team headers align');
 assert.ok(xi[0].left>=0&&xi[0].right<=xi[1].left&&xi[1].right<=p.viewportSize().width,'Both sides fit horizontally');
 await p.locator('.pm-shell [data-action="prematch-next"]').click(); await wait(p,'.pm-shell [data-action="prematch-kickoff"]');
}
async function match(p){
 await openDirect(p);
 await p.locator('.pm-shell [data-action="prematch-kickoff"]').click();
 await p.waitForFunction(()=>state.page==='live',null,{timeout:120000});
 // Use the real playback UI without short-circuiting simulation or setting a result.
 const speed=p.locator('[data-speed="4"]').filter({visible:true}).first();
 await speed.waitFor({state:'visible',timeout:30000}); await speed.click();
 await p.waitForFunction(()=>state.page==='live'&&liveSession.minute>=2,null,{timeout:30000});
 await p.screenshot({path:out+'/phase1-live-'+(p.viewportSize()?.width||0)+'.png'});
 await p.waitForFunction(()=>state.page==='postmatch',null,{timeout:210000});
 const completed=await p.evaluate(()=>({round:state.career.round,id:state.career.id,fixture:state.career.fixtures.find(f=>[f.home,f.away].includes(state.career.clubId)&&FIFOSMatch.played(f)),result:document.querySelector('.postmatch-shell')?.innerText.slice(0,400)}));
 assert.ok(completed.round>=2); assert.ok(completed.fixture);
 console.log('MATCH_RESULT',p.viewportSize().width,completed.result,completed.round);
 await p.screenshot({path:out+'/phase1-result-'+p.viewportSize().width+'.png'});
 const resultHeight=await p.evaluate(()=>document.documentElement.scrollHeight);
 const lazy=p.locator('.match-lazy');
 assert.equal(await lazy.count(),3,'Detailed reviews deferred');
 for(const d of await lazy.all()){
  assert.equal(await d.locator('.match-lazy-body').locator('*').count(),0,'No hidden detail DOM');
  await d.locator(':scope > summary').click();
  await d.locator('.match-lazy-body').locator('*').first().waitFor({state:'attached'});
  if(await d.getAttribute('data-lazy-section')==='stats'){
   for(const side of ['home','away'])await d.locator('.result-stat-team.'+side).waitFor({state:'visible'});
   await d.locator('.result-highlights').waitFor({state:'visible'});
  }
  await d.locator(':scope > summary').click();
  // Native <details> dispatches its toggle event asynchronously. Wait for the
  // real cleanup rather than racing the browser's event loop.
  await d.locator('.match-lazy-body').locator('*').first().waitFor({state:'detached',timeout:10000});
  assert.equal(await d.locator('.match-lazy-body').locator('*').count(),0,'Collapsed details release DOM');
  assert.equal(await d.evaluate(el=>el.open),false);
 }
 await p.locator('[data-action="postmatch-next"]').click();
 await p.waitForFunction(()=>state.page==='dashboard',null,{timeout:30000});
 // A competition alert may legitimately appear between fixtures; take its normal action.
 const alert=p.getByRole('button',{name:'경기 준비로',exact:true});
 if(await alert.isVisible())await alert.click();
 const nav=p.locator('.career-nav [data-tab="overview"]'); if(await nav.isVisible())await nav.click();
 await wait(p,'.focus-home');
 const post=await metrics(p);
 const last=p.locator('.focus-last-result'); assert.equal(await last.count(),1);
 const fixture=completed.fixture,op=await p.evaluate(f=>byClub(f.home===state.career.clubId?f.away:f.home).nameKo,fixture);
 assert.ok((await last.innerText()).includes(op),'Previous fixture labels actual opponent');
 // Reload the page after settlement, and resume the same saved slot through UI.
 await p.reload({waitUntil:'domcontentloaded'});await ready(p);await p.locator('[data-save="'+completed.id+'"]').click();await wait(p,'.focus-home');
 const saved=await p.evaluate(()=>({round:state.career.round,id:state.career.id,league:state.career.leagueId}));
 assert.equal(saved.round,completed.round);assert.equal(saved.id,completed.id);assert.equal(saved.league,'ENG3');
 return {resultHeight,post,saved,score:completed.fixture.homeGoals+':'+completed.fixture.awayGoals};
}
async function run(browser,w){
 const p=await browser.newPage({viewport:{width:w,height:936},isMobile:w===390,hasTouch:w===390,reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('crash',()=>errors.push('RENDERER CRASH'));
 await p.route('https://www.gstatic.com/**',r=>r.abort()); // Isolate the local-career path from authentication, not gameplay.
 try{
  await p.goto(base+'/game/',{waitUntil:'domcontentloaded',timeout});
  await ready(p);await createCareer(p);await p.waitForTimeout(500);
  const m=await metrics(p);console.log('NEW_HOME',w,JSON.stringify(m));
  assert.equal(m.nav.length,5,'Five primary navigation choices');
  assert.equal(m.dialogs,0,'No blocking onboarding modal');
  assert.ok(m.buttons<=35,'Home has limited visible buttons');
  assert.ok(m.start&&m.start.bottom<=936,'Start match is in opening viewport');
  assert.ok(m.width<=m.viewport+2,'No horizontal page overflow');
  assert.equal(await p.evaluate(()=>state.career.leagueId),'ENG3');
  await p.screenshot({path:out+'/phase1-home-'+w+'.png'});
  // The same fixture must occupy the same horizontal space on Home and Match.
  const bounds=()=>p.locator('.match-prep .prep-fixture').boundingBox();
  const home=await bounds();
  await p.locator('.career-nav [data-tab="match"]').click();
  await wait(p,'.match-prep .prep-fixture');
  const prep=await bounds();
  assert.ok(Math.abs(home.x-prep.x)<1&&Math.abs(home.width-prep.width)<1,'Home and Match share side margins');
  await p.locator('.career-nav [data-tab="overview"]').click();
  await wait(p,'.focus-home');
  // Verify all current routes exactly once, including both special competitions.
  await p.locator('[data-open-menu]').click();await wait(p,'dialog.career-map[open]');
  const route=p.locator('dialog.career-map');
  const expected=['overview','news','match','schedule','standings','world','records','cups','europe','legendary','challenger','club','finance','contracts','achievements','squad','lineup','training','hidden-skills','market','missions','rewards'];
  const routes=await route.locator('[data-tab]').evaluateAll(links=>links.map(link=>link.dataset.tab));
  assert.deepEqual(routes.sort(),expected.sort(),'Full menu excludes retired collection links and keeps every current destination');
  await route.locator('[data-menu-close]').click();
  // Optional onboarding should not block first result.
  const result=await match(p);
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS',w,JSON.stringify({result,errors}));
  return {w,m,result,errors};
 }catch(e){console.error('FAIL',w,e.stack); console.error('PAGE ERRORS',errors); try{await p.screenshot({path:out+'/phase1-error-'+w+'.png'});console.error((await p.locator('body').innerText()).slice(0,2000))}catch{} throw e}
 finally{await p.close()}
}
module.exports={ready,createCareer,openDirect};
if(require.main===module)(async()=>{const opt={headless:true,args:['--no-sandbox','--disable-dev-shm-usage']};if(process.env.CHROMIUM_EXECUTABLE)opt.executablePath=process.env.CHROMIUM_EXECUTABLE;
 for(const w of dims){const browser=await chromium.launch(opt);try{await run(browser,w)}catch(e){process.exitCode=1}finally{await browser.close()}}
})().catch(e=>{console.error(e);process.exitCode=1});
