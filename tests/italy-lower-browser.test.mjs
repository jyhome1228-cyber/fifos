import assert from 'node:assert/strict';
import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import {writeFileSync} from 'node:fs';
const url=process.env.ITA4_QA_URL||'http://127.0.0.1:8767/game/';
const tier=process.env.ITA_QA_TIER||'ITA4',club=tier+'-A';assert(['ITA3','ITA4'].includes(tier));
if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)&&url!=='https://forzaeleven.com/game/')throw Error('Use loopback or the released production game.');
const proxy=process.env.ITA_QA_PROXY;
const browser=await chromium.launch({headless:true,...(proxy?{proxy:{server:proxy}}:{}),...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const result=[],mode=process.env.ITA4_QA_MATCH==='cup'?'cup':'league';
const run=async mobile=>{
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce',ignoreHTTPSErrors:!!proxy});
 const errors=[],failed=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin===new URL(url).origin)failed.push([r.status(),new URL(r.url()).pathname]);});
 const label=mobile?'mobile':'desktop';const log=(msg,x='')=>console.log(label,msg,x);
 const click=async(sel)=>p.locator(sel).first().click({timeout:45000});
 const selectOrbit=async(kind,id)=>{const target=p.locator('[data-'+kind+'="'+id+'"]');for(let i=0;i<40;i++){if(await target.getAttribute('aria-pressed')==='true')return;const v=await target.getAttribute('data-visible');if(await target.isVisible()){await target.click({timeout:5000}).catch(()=>{});if(await target.getAttribute('aria-pressed')==='true')return;}await p.locator('[data-orbit-kind="'+kind+'"] [data-orbit-move="1"]').click({timeout:5000});}throw Error('Orbit could not select '+id);};
 const text=async name=>p.getByRole('button',{name,exact:true}).click({timeout:45000});
 try{
  // Local QA career intentionally bypasses the existing first-career ENG3 restriction.
  await p.addInitScript(()=>localStorage.setItem('forza.firstCareerCreated','1'));
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  const local=p.locator('[data-account-action="local"]');
  await local.or(p.locator('[data-action="new"]')).first().waitFor({timeout:120000});
  if(await local.isVisible())await local.click();
  await click('[data-action="new"]');await p.locator('#manager').fill('이탈리아 QA');await text('프로필 선택');await p.getByRole('button',{name:/마커스 휘트필드/}).click();await click('[data-action=next]');log('coach selected');
  await selectOrbit('country','ITA');await click('[data-action=next]');log('country selected');
  await selectOrbit('league',tier);await click('[data-action=next]');log('league selected');
  await selectOrbit('club',club);await click('[data-action=next]');await click('[data-action=start]');log('club selected');
  await p.waitForFunction(tier=>state.career?.leagueId===tier,tier,{timeout:30000});
  const info=await p.evaluate(()=>({club:state.career.clubId,league:state.career.leagueId,teams:seasonLeagues(state.career).find(l=>l.id===state.career.leagueId).teams.length,cup:crown(state.career).count,squad:rawClub(state.career.clubId).players.length,round:state.career.round}));
  assert.deepEqual(info,{club,league:tier,teams:16,cup:68,squad:27,round:1});log('career',info);
  await p.screenshot({path:'/tmp/ita4-'+label+'-career.png'}).catch(()=>{});
  await p.waitForTimeout(1200); const skip=p.locator('dialog[open] [data-onboard-tour="done"]');if(await skip.isVisible()){await skip.click();await p.waitForTimeout(300);}const close=p.locator('dialog[open] .coach-tour-close');if(await close.isVisible())await close.click(); let cupSetup=null;
  if(mode==='cup'){
   cupSetup=await p.evaluate(()=>{
    const previous=state.career;let s=previous,rounds=0;
    // Test-only lead-in: played league rounds use unmodified match-engine outcomes, never predetermined goals.
    while(!crown(s)?.due&&s.round<=30){
     s=cupSave(s,crown(s));
     s={...s,fixtures:s.fixtures.map(f=>f.round===s.round?{...f,...match.simulate(rawClub(f.home),rawClub(f.away),{seed:'ita4-live-cup-'+s.round+'-'+f.home+'-'+f.away})}:f),round:s.round+1};rounds++;
    }
    const due=crown(s)?.due;if(!due)throw Error('No own cup fixture due');
    core.update(careerStorage(),previous,s);state.career=s;readSaves();state.tab='cups';state.cupCode='ITA';render();return {rounds,due:{id:due.id,home:due.home,away:due.away,cup:due.cup},round:s.round,count:crown(s).count};
   });
   assert.equal(cupSetup.count,68);assert.ok(cupSetup.rounds>0);log('cup lead-in',cupSetup);
   await p.locator('.cup-selector').waitFor({timeout:15000});await p.screenshot({path:'/tmp/ita4-'+label+'-cup.png'});if(await close.isVisible())await close.click();
   await click('[data-tab="match"]');if(await close.isVisible())await close.click();
  } else if(!await p.locator('[data-action="simulate"]').first().isVisible())await click('[data-tab="match"]');if(await close.isVisible())await close.click(); await click('[data-action="simulate"]');log('match opened');await click('[data-match-view="3d"]');log('3D selected');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');log('kickoff requested');
  const host=p.locator('#broadcast-pitch3d');
  await p.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:150000});
  await p.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.fps)>0,null,{timeout:90000});
  const metrics=()=>host.evaluate(el=>({...el.dataset}));
  let first=await metrics();assert.equal(Number(first.players),22);assert.ok(Number(first.draws)>0);log('3D loaded',first);
  await click('[data-speed="4"]');
  const leagueMark=await p.locator('.broadcast-topbar .competition-mark').first().evaluate(e=>({src:e.getAttribute('src'),filter:getComputedStyle(e).filter,display:getComputedStyle(e).display})).catch(()=>null);log('competition mark',leagueMark);
  await p.screenshot({path:'/tmp/ita4-'+label+'-3d.png'}).catch(()=>{});
  const samples=[first];let start=Date.now();
  while(Date.now()-start<240000){
   if(await p.locator('#postmatch-heading').count())break;
   const save=p.locator('[data-action="live-save"]:enabled');if(await save.count()){await save.first().click({timeout:1500}).catch(()=>{});}
   const half=p.locator('[data-action="live-toggle"]').filter({hasText:'후반전 시작'});if(await half.isVisible())await half.click().catch(()=>{});
   if(await host.count()){const s=await metrics();if(s.clock!==samples.at(-1).clock)samples.push(s);}
   await p.waitForTimeout(1500);
  }
  await p.locator('#postmatch-heading').waitFor({timeout:50000});
  const report=await p.evaluate(()=>({round:state.career.round,played:state.career.fixtures.filter(f=>[f.home,f.away].includes(state.career.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)).map(f=>({home:f.home,away:f.away,homeGoals:f.homeGoals,awayGoals:f.awayGoals})),cup:crown(state.career).count,result:postMatch?.fixture?{id:postMatch.fixture.id,home:postMatch.fixture.home,away:postMatch.fixture.away,homeGoals:postMatch.fixture.homeGoals,awayGoals:postMatch.fixture.awayGoals,cup:postMatch.fixture.cup}:null,cupSaved:state.career.crownCup?.rounds?.at(-1)?.fixtures?.some(f=>[f.home,f.away].includes(state.career.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals))||false}));
  assert(report.played.length>=1);assert.equal(report.cup,68);if(mode==='cup'){assert.equal(report.round,cupSetup.round);assert.equal(report.result.id,cupSetup.due.id);assert(report.result.cup);assert.equal(report.cupSaved,true);}else assert.equal(report.round,2);assert(samples.some(s=>Number(s.clock)>Number(first.clock)+10));
  await p.screenshot({path:'/tmp/ita4-'+label+'-'+mode+'-result.png'}).catch(()=>{});log('full match',report);
  if(mode==='league'){const next=p.getByRole('button',{name:/다음으로.*홈/});if(await next.count())await next.click();
  const cupTab=p.locator('[data-tab="cups"]');if(await cupTab.count()){await cupTab.first().click();await p.locator('.cup-selector').waitFor({timeout:15000});await p.screenshot({path:'/tmp/ita4-'+label+'-cup.png'}).catch(()=>{});}
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
  const fps=samples.map(s=>Number(s.fps)).filter(n=>n>0).sort((a,b)=>a-b);return {label,tier,mode,info,cupSetup,report,first,samples:samples.length,fps:{median:fps[Math.floor(fps.length/2)],min:fps[0],max:fps.at(-1)},leagueMark,errors,failed};
 }catch(e){log('ERROR',String(e));log('page',await p.locator('body').innerText().catch(()=>''));await p.screenshot({path:'/tmp/ita4-'+label+'-failed.png'}).catch(()=>{});return {label,tier,mode,error:String(e),errors,failed};}
 finally{await p.close();}
};
try{
 for(const mobile of (process.env.ITA4_QA_DEVICE==='mobile'?[true]:process.env.ITA4_QA_DEVICE==='desktop'?[false]:[false,true])){result.push(await run(mobile));writeFileSync('/tmp/ita-release-'+tier+'-'+(process.env.ITA4_QA_DEVICE||'both')+'-'+mode+'-result.json',JSON.stringify(result,null,2));}
 assert(result.every(r=>!r.error));
}finally{await browser.close();}
