import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.GER_QA_URL||'https://forzaeleven.com/game/';
assert(url==='https://forzaeleven.com/game/'||/^http:\/\/(127\.0\.0\.1|localhost):\d+\/game\/$/.test(url));
const mobile=process.env.GER_QA_DEVICE==='mobile',label=mobile?'mobile':'desktop',proxy=process.env.GER_QA_PROXY;
const club=process.env.GER_QA_CLUB||'GER4-J',maxSeasons=Number(process.env.GER_QA_MAX_SEASONS||10);
const dir='/tmp/ger-promotion-'+label;mkdirSync(dir,{recursive:true});const report={label,club,url,seasonRuns:[],matches:[],errors:[],failed:[]};
const checkpoint=()=>writeFileSync(dir+'/report.json',JSON.stringify(report,null,2));
// Raw browser state is optional, local QA output only; do not commit it.
const saveBrowserState=async()=>{if(process.env.GER_QA_SAVE_BROWSER_STATE==='1')await page.context().storageState({path:dir+'/browser-state.json'});};
const browser=await chromium.launch({headless:true,...(proxy?{proxy:{server:proxy}}:{}),...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,ignoreHTTPSErrors:!!proxy,reducedMotion:'no-preference'});
page.on('pageerror',e=>report.errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin===new URL(url).origin)report.failed.push([r.status(),new URL(r.url()).pathname])});
const log=(m,v='')=>console.log(label,m,JSON.stringify(v));
const click=s=>page.locator(s).first().click({timeout:45000});
const text=name=>page.getByRole('button',{name,exact:true}).click({timeout:45000});
const selectOrbit=async(kind,id)=>{const t=page.locator('[data-'+kind+'="'+id+'"]');for(let n=0;n<50;n++){if(await t.getAttribute('aria-pressed')==='true')return;if(await t.isVisible()){await t.click({timeout:5000}).catch(()=>{});if(await t.getAttribute('aria-pressed')==='true')return;}await click('[data-orbit-kind="'+kind+'"] [data-orbit-move="1"]')}throw Error('selection '+id)};
async function dismiss(){
 for(let i=0;i<8;i++){const d=page.locator('dialog[open]').last();if(!await d.count())break;
  const btn=d.locator('[data-onboard-tour="done"],.coach-tour-close,[data-dismiss],button[value="cancel"],button[value="ok"],[data-action="dismiss"]').first();
  if(await btn.count()&&await btn.isVisible()){await btn.click({timeout:4000}).catch(()=>{});await page.waitForTimeout(250)}
  else{await d.evaluate(e=>e.close()).catch(()=>{});await page.waitForTimeout(150)}
 }
}
const screen=async name=>{await page.screenshot({path:dir+'/'+name+'.png'}).catch(()=>{})};
async function renewDue(){
 return page.evaluate(()=>{
  const prev=state.career,t=byClub(prev.clubId),r=ClubDesk.contractReview(prev,t);let c=prev,renewed=[],unaffordable=[];
  // Ordinary paid negotiations; never add EP or change a player's skill.
  const rows=[...r.expired,...r.due].sort((a,b)=>Number(prev.lineup.ids.includes(b.player.id))-Number(prev.lineup.ids.includes(a.player.id))||b.player.overall-a.player.overall);
  for(const {player:p} of rows){try{c=ClubDesk.renew(c,t,p.id,3,ClubDesk.terms(c,p).demand);renewed.push(p.id)}catch(e){unaffordable.push([p.id,e.message])}}
  if(c!==prev){core.update(careerStorage(),prev,c);state.career=c;readSaves()}
  return {renewed:renewed.length,unaffordable,balance:FIFOSEnhancement.ledger(c).balance,registered:byClub(c.clubId).players.length};
 });
}
async function advanceOne(){
 return page.evaluate(async()=>{
  const prev=state.career,l=careerLeague(prev),due=nextExtra(prev),W=FIFOSWorldSeason;
  if(prev.completedSeason&&!due)return {done:true,round:prev.round,rank:seasonVerdict(prev).record.rank};
  const own=prev.fixtures.find(f=>f.round===prev.round&&[f.home,f.away].includes(prev.clubId));
  let session,fixture,saved;
  if(due){
   session=await cupMatch(prev,due);live.finish(session);
   if(due.competition){const stored=W.storeExtra(prev,leagues,session.fixture);fixture=stored.extraMatches[session.fixture.id];saved=payMatch({...stored,fitness:session.next?.fitness?{...prev.fitness,...session.next.fitness}:prev.fitness},fixture,true,prev,session.initialPlan.ids)}
   else{const c=crown(prev,session.fixture),last=c.rounds.at(-1);fixture=last.fixtures.find(g=>[g.home,g.away].includes(prev.clubId));saved=payMatch(cupSave(prev,c),fixture,true,prev,session.initialPlan.ids)}
   saved.quickLeft=2;
  }else{
   // Use the normal quick-match calculation, including all league fixtures and
   // normal AI/fitness/discipline/finance/development. No preset scores.
   // Only the isolated test skips the UI quick-match quota/animation.
   validateContractLineup(prev,l.teams.find(t=>t.id===prev.clubId));
   session=await live.create(prev,l,prev.tactic||state.tactic,true,false,kickoffWeather(prev,own),{traceOnly:false});
   live.finish(session);
   fixture=session.fixture;const tournament=crown(prev);
   saved=payMatch(cupSave(live.forStorage(session),tournament),fixture,false,prev,session.initialPlan.ids);
   const M=window.FIFOSOnboardingMissions;if(M&&session.team?.players?.length)saved=M.syncSeason(M.visit(saved),session.team.players);
   saved.quickLeft=Math.max(0,quickLeft(prev)-1);
  }
  if(!Number.isInteger(fixture.homeGoals)||!Number.isInteger(fixture.awayGoals))throw Error('Engine produced incomplete result');
  core.update(careerStorage(),prev,saved);state.career=saved;readSaves();session.frames=[];
  const t=W.table(saved,careerLeague(saved),false).find(x=>x.id===saved.clubId);
  return {done:false,season:prev.season,round:saved.round,kind:due?due.competition||'CUP':'league',fixture:{id:fixture.id,home:fixture.home,away:fixture.away,h:fixture.homeGoals,a:fixture.awayGoals,winner:fixture.winner||fixture.tieWinner||fixture.penaltyWinner||null},rank:t?.rank,points:t?.points,complete:saved.completedSeason,fired:!!window.FIFOSJourney?.read(saved).fired};
 });
}
async function seasonTransition(index){
 await dismiss();
 await page.evaluate(()=>{state.page='dashboard';state.tab='world';state.error='';state.worldSeason=null;state.worldLeague=state.career.leagueId;render()});
 await dismiss();
 const snap=await page.evaluate(()=>{const s=state.career,l=careerLeague(s),v=seasonVerdict(s);return {id:s.clubId,from:s.leagueId,season:s.season,verdict:v,played:s.fixtures.filter(match.played).length,total:s.fixtures.length,cup:crown(s).count,cupChampion:crown(s).champion,extra:nextExtra(s),rank:FIFOSWorldSeason.table(s,l,true).find(x=>x.id===s.clubId),balance:FIFOSEnhancement.ledger(s).balance}});
 assert.equal(snap.played,snap.total);assert.equal(snap.total,240);assert.equal(snap.extra,null);assert.equal(snap.cup,68);assert(snap.cupChampion);
 log('season complete',snap);await screen('season-'+index+'-conclusion');
 const renew=await renewDue();log('renewals',renew);
 await page.evaluate(()=>{state.page='dashboard';state.tab='world';state.worldLeague=state.career.leagueId;render()});await dismiss();
 await click('[data-action="next-season"]');
 const review=page.locator('dialog.season-review[open]');await review.waitFor({timeout:30000});
 const geometry=async dialog=>dialog.evaluate(d=>{const r=d.getBoundingClientRect(),header=d.querySelector('header')?.getBoundingClientRect(),foot=d.querySelector('footer')?.getBoundingClientRect(),route=d.querySelector('.promotion-route')?.getBoundingClientRect();return {visible:r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1,header:{width:header?.width,height:header?.height},route:route?{width:route.width,height:route.height,y:route.y}:null,footer:{top:foot?.top,bottom:foot?.bottom},horizontalOverflow:d.scrollWidth>d.clientWidth+2}});
 const reviewUI=await geometry(review);
 if(snap.verdict.promoted){await review.locator('.promotion-route[data-from="GER4"][data-to="GER3"]').waitFor();assert.match(await review.innerText(),/승격/);assert.deepEqual(await review.locator(".promotion-tier").allTextContents(),["이전 · 4부","승격 · 3부"]);if(snap.verdict.detail)assert.match(await review.locator(".review-playoff").innerText(),/플레이오프/);await page.waitForTimeout(900);await screen('promotion-review');}
 await review.locator('button[value="ok"]').click();
 await page.waitForFunction(old=>state.career.season!==old,snap.season,{timeout:60000});
 const opening=page.locator('dialog.league-launch[open]:not(.season-review)');await opening.waitFor({timeout:30000});const openingUI=await geometry(opening);
 if(snap.verdict.promoted){assert.equal(await opening.locator('.promotion-route[data-from="GER4"][data-to="GER3"]').count(),1);await page.waitForTimeout(900);await screen('promotion-opening')}
 await opening.locator('[data-save-goal]').click();await dismiss();
 const after=await page.evaluate(()=>{const s=state.career,l=careerLeague(s),old=s.seasonHistory.at(-1),opener=s.fixtures.find(f=>f.round===1&&[f.home,f.away].includes(s.clubId));return {season:s.season,league:s.leagueId,club:s.clubId,round:s.round,membership:([1,2,3,4].map(i=>s.worldMembership['GER'+i].length)),ownPresence:l.teams.some(t=>t.id===s.clubId),cup:crown(s).count,opener:{home:opener.home,away:opener.away},history:{season:old.season,ownLeague:old.ownLeague,newLeague:old.newLeague,domesticChampion:old.domesticChampion},ready:l.ready,contracts:ClubDesk.contractReview(s,byClub(s.clubId)).expired.length}});
 assert.equal(after.league,snap.verdict.nextLeague);assert.equal(after.club,club);assert.equal(after.round,1);assert.deepEqual(after.membership,[18,18,16,16]);assert(after.ownPresence);assert.equal(after.cup,68);assert(reviewUI.visible);assert(openingUI.visible);
 log('rollover',after);return {snap,renew,reviewUI,openingUI,after}
}
async function actualMatch(mode){
 await dismiss();
 await page.evaluate(()=>{state.page='dashboard';state.tab='match';render()});await dismiss();
 const before=await page.evaluate(()=>{const s=state.career,d=nextExtra(s),f=d||s.fixtures.find(f=>f.round===s.round&&[f.home,f.away].includes(s.clubId));return {league:s.leagueId,round:s.round,fixture:{id:f.id,home:f.home,away:f.away,cup:f.cup},due:!!d,season:s.season}});
 assert.equal(before.league,'GER3');assert.equal(before.due,mode==='cup');
 await click('[data-action="simulate"]');await click('[data-match-view="3d"]');
 await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
 await page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:150000});
 await page.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.fps)>0,null,{timeout:90000});
 const host=page.locator('#broadcast-pitch3d'),metrics=()=>host.evaluate(e=>({...e.dataset}));
 const first=await metrics();assert.equal(Number(first.players),22);log('actual 3d '+mode,first);await click('[data-speed="4"]');
 await screen('ger3-'+mode+'-3d');const samples=[first];let until=Date.now()+300000;
 while(Date.now()<until&&!await page.locator('#postmatch-heading').count()){
  const save=page.locator('[data-action="live-save"]:enabled');if(await save.count())await save.first().click({timeout:2000}).catch(()=>{});
  const half=page.locator('[data-action="live-toggle"]').filter({hasText:'후반전 시작'});if(await half.isVisible())await half.click().catch(()=>{});
  if(await host.count()){const m=await metrics();if(m.clock!==samples.at(-1).clock)samples.push(m)}
  await page.waitForTimeout(1200)
 }
 await page.locator('#postmatch-heading').waitFor({timeout:50000});
 const after=await page.evaluate(()=>{const s=state.career,f=postMatch.fixture;return {league:s.leagueId,season:s.season,round:s.round,score:{id:f.id,home:f.home,away:f.away,h:f.homeGoals,a:f.awayGoals,cup:f.cup,winner:f.tieWinner||f.penaltyWinner||f.winner||null},cup:crown(s).count,stored:f.cup?s.crownCup?.rounds.flatMap(r=>r.fixtures).some(g=>g.id===f.id&&match.played(g)):s.fixtures.some(g=>g.round===s.round-1&&g.home===f.home&&g.away===f.away&&match.played(g))}});
 assert(after.stored);assert.equal(after.cup,68);assert.equal(after.league,'GER3');assert.equal(after.round,before.round+(mode==='league'?1:0));
 const fps=samples.map(s=>Number(s.fps)).filter(n=>n>0).sort((a,b)=>a-b);const result={mode,before,after,first,samples:samples.length,fps:{min:fps[0],median:fps[Math.floor(fps.length/2)],max:fps.at(-1)}};log('actual result',result);await screen('ger3-'+mode+'-result');
 await dismiss();await page.evaluate(()=>{if(state.page==='postmatch')finishPostmatch('match')});await dismiss();return result;
}
try{
 await page.addInitScript(()=>localStorage.setItem('forza.firstCareerCreated','1'));
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});const local=page.locator('[data-account-action="local"]');await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:150000});if(await local.isVisible())await local.click();
 await click('[data-action="new"]');await page.locator('#manager').fill('독일 승격 QA');await text('프로필 선택');await page.getByRole('button',{name:/마커스 휘트필드/}).click();await click('[data-action=next]');await selectOrbit('country','GER');await click('[data-action=next]');await selectOrbit('league','GER4');await click('[data-action=next]');await selectOrbit('club',club);await click('[data-action=next]');await click('[data-action=start]');
 await page.waitForFunction(id=>state.career?.clubId===id&&state.career?.leagueId==='GER4',club,{timeout:45000});await dismiss();
 log('career created',await page.evaluate(()=>({season:state.career.season,league:state.career.leagueId,id:state.career.clubId,fixtures:state.career.fixtures.length,cup:crown(state.career).count})));
 for(let i=1;i<=maxSeasons;i++){
  const run={index:i,rounds:[]};report.seasonRuns.push(run);
  for(let j=0;j<65;j++){const r=await advanceOne();if(r.done){run.completed=true;break}run.rounds.push(r);log('engine result',r);checkpoint()}
  assert(run.completed,'season did not complete');run.transition=await seasonTransition(i);checkpoint();await saveBrowserState();
  if(run.transition.after.league==='GER3'){report.promoted=true;break}
 }
 assert(report.promoted,'No promotion within '+maxSeasons+' successive seasons');
 const ren=await renewDue();report.nextSeasonRenew=ren;log('next season renewals',ren);
 // A preliminary Cup fixture may happen before the first league round.
 // Respect the actual calendar rather than assuming Cup is always later.
 const cupFirst=await page.evaluate(()=>!!crown(state.career)?.due);
 if(cupFirst){report.matches.push(await actualMatch('cup'));checkpoint();await saveBrowserState()}
 report.matches.push(await actualMatch('league'));checkpoint();await saveBrowserState();
 if(!cupFirst){
  for(let j=0;j<30;j++){if(await page.evaluate(()=>!!nextExtra(state.career)))break;const r=await advanceOne();log('cup lead-in',r);report.cupLeadIn=(report.cupLeadIn||[]).concat(r)}
  assert(await page.evaluate(()=>!!crown(state.career)?.due));report.matches.push(await actualMatch('cup'));checkpoint();await saveBrowserState();
 }
 // Real saved career after reopening the browser page.
 const expected=await page.evaluate(()=>({id:state.career.id,league:state.career.leagueId,season:state.career.season,round:state.career.round,history:state.career.seasonHistory.length,cupSaved:state.career.crownCup?.rounds.flatMap(r=>r.fixtures).filter(f=>[f.home,f.away].includes(state.career.clubId)&&match.played(f)).length}));
 await page.reload({waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(id=>typeof core!=='undefined'&&core.read(localStorage).some(s=>s.id===id),expected.id,{timeout:120000});
 const persisted=await page.evaluate(id=>{const s=core.read(localStorage).find(s=>s.id===id);return {id:s.id,league:s.leagueId,season:s.season,round:s.round,history:s.seasonHistory.length,cupSaved:s.crownCup?.rounds.flatMap(r=>r.fixtures).filter(f=>[f.home,f.away].includes(s.clubId)&&match.played(f)).length}},expected.id);assert.deepEqual(persisted,expected);report.persisted=persisted;report.success=true;checkpoint();log('PASS',persisted);
}catch(e){report.error=String(e);log('ERROR',report.error);await screen('error');checkpoint();await saveBrowserState().catch(()=>{});process.exitCode=1}finally{await browser.close()}
