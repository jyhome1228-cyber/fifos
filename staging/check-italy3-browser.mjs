import assert from 'node:assert/strict';
import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import {writeFileSync} from 'node:fs';
const url=process.env.ITA3_QA_URL||'http://127.0.0.1:8767/game/';
if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(url))throw Error('Only an isolated local preview may open ITA3.');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const result=[];
const run=async mobile=>{
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce'});
 const errors=[],failed=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().includes('127.0.0.1'))failed.push([r.status(),new URL(r.url()).pathname]);});
 const label=mobile?'mobile':'desktop';const log=(msg,x='')=>console.log(label,msg,x);
 const click=async(sel)=>p.locator(sel).first().click({timeout:45000});
 const text=async name=>p.getByRole('button',{name,exact:true}).click({timeout:45000});
 try{
  // Local QA career intentionally bypasses the existing first-career ENG3 restriction.
  await p.addInitScript(()=>localStorage.setItem('forza.firstCareerCreated','1'));
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  const local=p.locator('[data-account-action="local"]');
  await local.or(p.locator('[data-action="new"]')).first().waitFor({timeout:120000});
  if(await local.isVisible())await local.click();
  await click('[data-action="new"]');await p.locator('#manager').fill('이탈리아 QA');await text('프로필 선택');await p.getByRole('button',{name:/마커스 휘트필드/}).click();await text('감독 선택 완료');
  await click('[data-country="ITA"]');await text('국가 선택 완료');
  await click('[data-league="ITA3"]');await text('리그 선택 완료');
  await click('[data-club="ITA3-A"]');await text('이 구단 선택');await text('커리어 시작');
  await p.waitForFunction(()=>state.career?.leagueId==='ITA3',null,{timeout:30000});
  const info=await p.evaluate(()=>({club:state.career.clubId,league:state.career.leagueId,teams:seasonLeagues(state.career).find(l=>l.id==='ITA3').teams.length,cup:crown(state.career).count,squad:rawClub(state.career.clubId).players.length,round:state.career.round}));
  assert.deepEqual(info,{club:'ITA3-A',league:'ITA3',teams:16,cup:52,squad:27,round:1});log('career',info);
  await p.screenshot({path:'/tmp/ita3-'+label+'-career.png'}).catch(()=>{});
  await click('[data-action="simulate"]');await click('[data-match-view="3d"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
  const host=p.locator('#broadcast-pitch3d');
  await p.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:150000});
  await p.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.fps)>0,null,{timeout:90000});
  const metrics=()=>host.evaluate(el=>({...el.dataset}));
  let first=await metrics();assert.equal(Number(first.players),22);assert.ok(Number(first.draws)>0);log('3D loaded',first);
  await click('[data-speed="4"]');
  await p.screenshot({path:'/tmp/ita3-'+label+'-3d.png'}).catch(()=>{});
  const samples=[first];let start=Date.now();
  while(Date.now()-start<240000){
   if(await p.locator('#postmatch-heading').count())break;
   const save=p.locator('[data-action="live-save"]:enabled');if(await save.count()){await save.first().click({timeout:1500}).catch(()=>{});}
   const half=p.locator('[data-action="live-toggle"]').filter({hasText:'후반전 시작'});if(await half.isVisible())await half.click().catch(()=>{});
   if(await host.count()){const s=await metrics();if(s.clock!==samples.at(-1).clock)samples.push(s);}
   await p.waitForTimeout(1500);
  }
  await p.locator('#postmatch-heading').waitFor({timeout:50000});
  const report=await p.evaluate(()=>({round:state.career.round,played:state.career.fixtures.filter(f=>[f.home,f.away].includes(state.career.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)).map(f=>({home:f.home,away:f.away,homeGoals:f.homeGoals,awayGoals:f.awayGoals})),cup:crown(state.career).count}));
  assert(report.played.length>=1);assert.equal(report.cup,52);assert(samples.some(s=>Number(s.clock)>Number(first.clock)+10));
  await p.screenshot({path:'/tmp/ita3-'+label+'-result.png'}).catch(()=>{});log('full match',report);
  const next=p.getByRole('button',{name:/다음으로.*홈/});if(await next.count())await next.click();
  const cupTab=p.locator('[data-tab="cups"]');if(await cupTab.count()){await cupTab.first().click();await p.locator('.cup-selector').waitFor({timeout:15000});await p.screenshot({path:'/tmp/ita3-'+label+'-cup.png'}).catch(()=>{});}
  assert.deepEqual(errors,[]);
  return {label,info,report,first,samples:samples.length,errors,failed};
 }catch(e){log('ERROR',String(e));log('page',await p.locator('body').innerText().catch(()=>''));await p.screenshot({path:'/tmp/ita3-'+label+'-failed.png'}).catch(()=>{});return {label,error:String(e),errors,failed};}
 finally{await p.close();}
};
try{
 for(const mobile of (process.env.ITA3_QA_DEVICE==='mobile'?[true]:process.env.ITA3_QA_DEVICE==='desktop'?[false]:[false,true])){result.push(await run(mobile));writeFileSync('/tmp/ita3-browser-'+(process.env.ITA3_QA_DEVICE||'both')+'-result.json',JSON.stringify(result,null,2));}
 assert(result.every(r=>!r.error));
}finally{await browser.close();}
