import assert from 'node:assert/strict';
import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import {writeFileSync} from 'node:fs';
const url=process.env.GER4_QA_URL||'http://127.0.0.1:8785/game/';
if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(url))throw Error('Only an isolated local preview may open GER4.');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const result=[],mode=['cup','crest'].includes(process.env.GER4_QA_MATCH)?process.env.GER4_QA_MATCH:'league';
const run=async mobile=>{
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce'});
 const errors=[],failed=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().includes('127.0.0.1'))failed.push([r.status(),new URL(r.url()).pathname]);});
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
  await click('[data-action="new"]');await p.locator('#manager').fill('독일 QA');await text('프로필 선택');await p.getByRole('button',{name:/마커스 휘트필드/}).click();await click('[data-action=next]');log('coach selected');
  await selectOrbit('country','GER');await click('[data-action=next]');log('country selected');
  await selectOrbit('league','GER4');await click('[data-action=next]');log('league selected');
  await selectOrbit('club','GER4-A');await click('[data-action=next]');await click('[data-action=start]');log('club selected');
  await p.waitForFunction(()=>state.career?.leagueId==='GER4',null,{timeout:30000});
  const info=await p.evaluate(()=>({club:state.career.clubId,league:state.career.leagueId,teams:seasonLeagues(state.career).find(l=>l.id==='GER4').teams.length,cup:crown(state.career).count,squad:rawClub(state.career.clubId).players.length,round:state.career.round}));
  assert.deepEqual(info,{club:'GER4-A',league:'GER4',teams:16,cup:68,squad:27,round:1});log('career',info);
  await p.screenshot({path:'/tmp/ger4-'+label+'-career.png'}).catch(()=>{});
  await p.waitForTimeout(1200); const skip=p.locator('dialog[open] [data-onboard-tour="done"]');if(await skip.isVisible()){await skip.click();await p.waitForTimeout(300);}const close=p.locator('dialog[open] .coach-tour-close');if(await close.isVisible())await close.click(); let cupSetup=null;
  // Inspect the actual standings page, not an isolated asset thumbnail.
  await p.evaluate(()=>{state.tab='standings';render();});
  const trophy=p.locator('img.league-display-trophy[src*="GER4-3D.webp"]').first();
  await trophy.waitFor({timeout:20000});
  await p.waitForFunction(()=>{const e=document.querySelector('img.league-display-trophy[src*="GER4-3D.webp"]');return e?.complete&&e.naturalWidth>0;},null,{timeout:20000});
  await p.screenshot({path:'/tmp/ger4-'+label+'-'+mode+'-trophy.png'}).catch(()=>{});
  await p.evaluate(()=>{state.tab='match';render();});
  if(mode==='crest'){
   const fixture=await p.evaluate(()=>{
    // Locate a genuine drawn simulation and exercise production shootout rendering.
    const h=state.career.clubId,a='GER4-P';let f;
    for(let i=0;i<80;i++){const r=match.simulate(rawClub(h),rawClub(a),{seed:'ger4-crest-'+i});if(r.homeGoals===r.awayGoals){f={...r,home:h,away:a,cup:'64강',competition:'GER-CUP',knockout:true};break;}}
    if(!f)throw Error('No natural draw for shootout visual test');
    playPens(f,Math.random);state.tab='cups';state.cupCode='GER';render();crownShow(f);
    return {home:f.home,away:f.away,homeGoals:f.homeGoals,awayGoals:f.awayGoals,shootout:f.shootout,winner:f.penaltyWinner};
   });
   const crest=p.locator('#crown-show[open] .cup-night-mark').first();
   await crest.waitFor({timeout:20000});
   await p.waitForFunction(()=>{const e=document.querySelector('#crown-show[open] .cup-night-mark');return e?.complete&&e.naturalWidth>0;},null,{timeout:20000});
   const marks=await p.locator('#crown-show[open] .cup-night-mark').evaluateAll(es=>es.map(e=>({src:e.src,filter:getComputedStyle(e).filter,loaded:e.complete&&e.naturalWidth>0})));
   assert.equal(marks.length,2);assert(marks.every(x=>x.filter==='none'&&x.loaded));assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
   await p.screenshot({path:'/tmp/ger4-'+label+'-crest-fixed.png'});return {label,mode,fixture,marks,errors,failed};
  }

  if(mode==='cup'){
   cupSetup=await p.evaluate(()=>{
    const previous=state.career;let s=previous,rounds=0;
    // Test-only lead-in: played league rounds use unmodified match-engine outcomes, never predetermined goals.
    while(!crown(s)?.due&&s.round<=30){
     s=cupSave(s,crown(s));
     s={...s,fixtures:s.fixtures.map(f=>f.round===s.round?{...f,...match.simulate(rawClub(f.home),rawClub(f.away),{seed:'ger4-live-cup-'+s.round+'-'+f.home+'-'+f.away})}:f),round:s.round+1};rounds++;
    }
    const due=crown(s)?.due;if(!due)throw Error('No own cup fixture due');
    core.update(careerStorage(),previous,s);state.career=s;readSaves();state.tab='cups';state.cupCode='GER';render();return {rounds,due:{id:due.id,home:due.home,away:due.away,cup:due.cup},round:s.round,count:crown(s).count};
   });
   assert.equal(cupSetup.count,68);assert.ok(cupSetup.rounds>0);log('cup lead-in',cupSetup);
   await p.locator('.cup-selector').waitFor({timeout:15000});await p.screenshot({path:'/tmp/ger4-'+label+'-cup.png'});if(await close.isVisible())await close.click();
   await click('[data-tab="match"]');if(await close.isVisible())await close.click();
  } else if(!await p.locator('[data-action="simulate"]').first().isVisible())await click('[data-tab="match"]');if(await close.isVisible())await close.click(); await click('[data-action="simulate"]');log('match opened');await click('[data-match-view="3d"]');log('3D selected');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');log('kickoff requested');
  const host=p.locator('#broadcast-pitch3d');
  await p.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:150000});
  await p.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.fps)>0,null,{timeout:90000});
  const metrics=()=>host.evaluate(el=>({...el.dataset}));
  let first=await metrics();assert.equal(Number(first.players),22);assert.ok(Number(first.draws)>0);log('3D loaded',first);
  await click('[data-speed="4"]');
  const leagueMark=await p.locator('.broadcast-topbar .competition-mark').first().evaluate(e=>({src:e.getAttribute('src'),filter:getComputedStyle(e).filter,display:getComputedStyle(e).display})).catch(()=>null);log('competition mark',leagueMark);if(mode==='league'){assert(leagueMark?.src.includes('GER4.svg'));assert.equal(leagueMark.display,'block');assert.equal(leagueMark.filter,'none');}
  await p.screenshot({path:'/tmp/ger4-'+label+'-3d.png'}).catch(()=>{});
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
  await p.screenshot({path:'/tmp/ger4-'+label+'-'+mode+'-result.png'}).catch(()=>{});log('full match',report);
  if(mode==='league'){const next=p.getByRole('button',{name:/다음으로.*홈/});if(await next.count())await next.click();
  const cupTab=p.locator('[data-tab="cups"]');if(await cupTab.count()){await cupTab.first().click();await p.locator('.cup-selector').waitFor({timeout:15000});await p.screenshot({path:'/tmp/ger4-'+label+'-cup.png'}).catch(()=>{});}
  }
  const uniqueFailed=[...new Map(failed.map(x=>[x.join(':'),x])).values()];
  const retried=await Promise.all(uniqueFailed.map(async ([status,path])=>({status,path,retry:(await p.request.get(new URL(path,url).href)).status()})));
  // A full checkout must have no missing first-load assets. Keep transient failures visible.
  writeFileSync('/tmp/ger4-'+label+'-'+mode+'-match-evidence.json',JSON.stringify({label,mode,info,cupSetup,report,first,samples:samples.length,leagueMark,errors,failed:uniqueFailed,retried},null,2));
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
  return {label,mode,info,cupSetup,report,first,samples:samples.length,leagueMark,errors,failed};
 }catch(e){log('ERROR',String(e));log('page',await p.locator('body').innerText().catch(()=>''));await p.screenshot({path:'/tmp/ger4-'+label+'-failed.png'}).catch(()=>{});return {label,error:String(e),errors,failed};}
 finally{await p.close();}
};
try{
 for(const mobile of (process.env.GER4_QA_DEVICE==='mobile'?[true]:process.env.GER4_QA_DEVICE==='desktop'?[false]:[false,true])){result.push(await run(mobile));writeFileSync('/tmp/ger4-browser-'+(process.env.GER4_QA_DEVICE||'both')+'-'+mode+'-result.json',JSON.stringify(result,null,2));}
 assert(result.every(r=>!r.error));
}finally{await browser.close();}

