import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const device=process.env.SPECIAL_QA_DEVICE||'pc',kind=process.env.SPECIAL_QA_KIND||'legendary';
assert.ok(['pc','mobile'].includes(device));
assert.ok(['legendary','challenger'].includes(kind));
const star=kind==='challenger',competition=star?'STAR-CHALLENGER':'LEGENDARY',viewport=device==='mobile'?{width:390,height:844}:{width:1440,height:960};
const base=(process.env.SPECIAL_QA_URL||'http://127.0.0.1:8765').replace(/\/$/,'');
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const page=await browser.newPage({viewport,isMobile:device==='mobile',hasTouch:device==='mobile',reducedMotion:'reduce'});
const prefix='special-qa-'+device+'-'+kind,errors=[];
page.on('pageerror',e=>errors.push(String(e)));
const button=label=>page.getByRole('button',{name:label,exact:true}).click({timeout:30000});
const click=selector=>page.locator(selector).click({timeout:30000});
const enter=page.locator('[data-'+kind+'="enter"]'),play=page.locator('[data-'+kind+'="play"]');
const panel=page.locator('.sp-page');
const tab=name=>panel.getByRole('tab',{name,exact:true}).click({timeout:30000});
const checkWidth=async stage=>{
 const data=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,view:innerWidth,outer:document.body.scrollWidth}));
 assert.ok(data.doc<=data.view+2,stage+' page overflow '+JSON.stringify(data));
};
const photo=stage=>page.screenshot({path:prefix+'-'+stage+'.png'});
const dismissManagerPrize=async()=>{
 const later=page.locator('dialog.manager-prize[open] [data-later]');
 await later.waitFor({state:'visible',timeout:1500}).catch(()=>{});
 if(await later.isVisible())await later.click({timeout:10000});
};
const setFinalRank=rank=>page.evaluate(rank=>{
 const c=state.career;if(accountMode!=="local")throw Error("QA requires local career");
 const ids=[...new Set(c.fixtures.flatMap(f=>[f.home,f.away]))].filter(id=>id!==c.clubId);
 ids.splice(rank-1,0,c.clubId);const scores=(a,b)=>ids.indexOf(a)<ids.indexOf(b)?2:0;
 const next={...c,completedSeason:true,round:Math.max(...c.fixtures.map(f=>f.round))+1,fixtures:c.fixtures.map(f=>({...f,homeGoals:scores(f.home,f.away),awayGoals:scores(f.away,f.home)}))};
 core.update(careerStorage(),c,next);state.career=next;readSaves();render();
},rank);
const reopen=async manager=>{
 await page.reload({waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]'),resume=page.locator('.career-slot-open[data-save]').filter({hasText:manager}),hub=page.locator('.sp-hub-grid');
 await local.or(resume).or(hub).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click();
 await resume.or(hub).first().waitFor({timeout:45000});
 if(await resume.isVisible())await resume.click();
 await hub.waitFor({timeout:45000});
 await dismissManagerPrize();
};
// Read the production reward API and save ledger without mutating any records.
const snapshot=()=>page.evaluate(comp=>{
 const c=state.career;
 const special=Object.entries(c.matchRewards||{}).filter(([key,r])=>key.split('|')[0]===c.season&&r.specialBonus?.competition===comp);
 return {id:c.id,clubId:c.clubId,round:c.round,season:c.season,leagueMatches:JSON.stringify(c.fixtures),
  count:special.length,rewards:special.map(([key,r])=>({key,ticket:r.ticket,ep:r.ep,bonus:r.specialBonus})),
  free:FIFOSPlayerPacks.freeCount(c,'star-challenger'),
  played:c.starChallengerLeague?.played||0,legendary:c.legendaryLeague?.status||null,
  saved:core.read(careerStorage()).some(x=>x.id===c.id&&JSON.stringify(x.matchRewards||{})===JSON.stringify(c.matchRewards||{}))};
},competition);
try{
 await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]'),newCareer=page.locator('[data-action="new"]').first();
 await local.or(newCareer).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click();
 await newCareer.click({timeout:45000});
 await page.locator('#manager').fill('스페셜 대회 QA');
 await button('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await click('[data-action="next"]');
 await page.locator('[data-club]').first().waitFor({timeout:30000});
 assert.equal(await page.evaluate(()=>state.league),'ENG3');
 const club=page.locator('[data-club]').filter({hasText:'애슈본 FC'});
 for(let i=0;i<30&&await club.getAttribute('aria-pressed')!=='true';i++){
  if(await club.isVisible())await club.click({timeout:3000}).catch(()=>{});
  if(await club.getAttribute('aria-pressed')==='true')break;
  await page.locator('[data-orbit-kind="club"] [data-orbit-move="1"]').click();
 }
 assert.equal(await club.getAttribute('aria-pressed'),'true');
 await click('[data-action="next"]');
 await click('[data-action="start"]');
 await page.locator('.sp-hub-grid .sp-hub-card').first().waitFor({timeout:45000});
 assert.equal(await page.locator('.sp-hub-grid .sp-hub-card').count(),2);
 const trophies=await page.locator('.sp-hub-trophy').evaluateAll(async images=>Promise.all(images.map(async image=>{await image.decode();const r=image.getBoundingClientRect();return {src:image.src,width:r.width,height:r.height,natural:image.naturalWidth};})));
 assert.equal(trophies.length,2);
 assert(trophies.some(t=>t.src.includes("LEGENDARY-3D.webp"))&&trophies.some(t=>t.src.includes("STAR-CHALLENGER-3D.webp")));
 assert(trophies.every(t=>t.natural>0&&t.width>60&&t.height>70),"both trophies are visible in the home campaign");
 await checkWidth('home');
 await photo('home');
 await click('.sp-hub-card[data-tab="'+kind+'"]');
 await panel.locator('.sp-entry-locked').waitFor({timeout:45000});
 assert.equal(await enter.count(),0,'an unfinished regular season must not grant entry');
 assert.match(await panel.locator('.sp-entry-locked').innerText(),/정규 리그 종료 후/);
 // Set deterministic final standings only in this disposable LOCAL browser QA career.
 // Do not fast-forward live games or mutate any cloud account. The normal competition
 // start and subsequent match still exercise the production UI and engine.
 const eligibleRank=star?4:1,blockedRank=eligibleRank+1;
 await setFinalRank(blockedRank);
 assert.equal(await enter.count(),0);
 assert.match(await panel.locator('.sp-entry-locked').innerText(),new RegExp('최종 '+blockedRank+'위 · 참가 조건 미달'));
 await photo('rank-blocked');
 await setFinalRank(eligibleRank);
 await enter.waitFor({timeout:45000});
 const qualifiedSave=await page.evaluate(()=>structuredClone(state.career));
 // A dedicated local career guarantees withdrawal QA even if a later tournament
 // match ends in elimination. Keep its persisted withdrawn record intact.
 await enter.click();
 await play.waitFor({timeout:30000});
 await click('[data-'+kind+'="withdraw"]');
 await page.getByRole('dialog').getByRole('button',{name:'취소',exact:true}).click();
 await play.waitFor({timeout:10000});
 await click('[data-'+kind+'="withdraw"]');
 await page.getByRole('dialog').getByRole('button',{name:'대회 포기',exact:true}).click();
 await panel.getByText(/중도 포기 · 재참가 불가/).waitFor();
 assert.equal(await play.count(),0);assert.equal(await enter.count(),0);
 await checkWidth('withdrawn');await photo('withdrawn');
 await reopen('스페셜 대회 QA');
 assert.match(await page.locator('.sp-hub-card[data-tab="'+kind+'"]').innerText(),/중도 포기/);
 await click('.sp-hub-card[data-tab="'+kind+'"]');
 await panel.getByText(/중도 포기 · 재참가 불가/).waitFor();
 assert.equal(await play.count(),0);assert.equal(await enter.count(),0);
 assert.equal(await page.evaluate(kind=>{
  const c=state.career,api=kind==='legendary'?FIFOSLegendaryLeague:FIFOSStarChallengerLeague;
  return api.current(c)?.status==='withdrawn'&&!api.eligibility(c).canEnter&&core.read(careerStorage()).some(x=>x.id===c.id&&api.current(x)?.status==='withdrawn');
 },kind),true);
 await photo('withdrawn-reload');
 console.log(JSON.stringify({url:base,device,kind,test:'final rank cutoff, withdrawal cancellation, confirmed withdrawal, reload, no reentry',eligibleRank,blockedRank,passed:true}));
 if(process.env.SPECIAL_QA_ENTRY_ONLY!=='1'){
 // Separate disposable save for match/reward verification; never restore a
 // withdrawn career or change a user's existing data.
 await page.evaluate(qualified=>{
  if(accountMode!=="local")throw Error("QA requires local career");
  const next={...qualified,id:crypto.randomUUID(),manager:"스페셜 대회 경기 QA"};
  core.write(careerStorage(),next);state.career=next;readSaves();render();
 },qualifiedSave);
 const before=await snapshot();
 await enter.waitFor({timeout:45000});
 assert.equal(await panel.locator('img.sp-brand').evaluate(async img=>{await img.decode();return img.naturalWidth>0}),true);
 assert.equal(await panel.locator('img.sp-trophy').evaluate(async img=>{await img.decode();return img.naturalWidth>0&&img.src.includes("-3D.webp")}),true);
 await checkWidth('entry');
 await photo('entry');
 await tab('보상');
 assert.ok((await panel.locator('[data-special-panel="rewards"]').innerText()).includes(star?'최종 순위 추가 보상':'참가 · 탈락 시'));
 await tab('대회 안내');
 await enter.click();
 await play.waitFor({timeout:30000});
 assert.equal(await enter.count(),0);
 await click('[data-'+kind+'="withdraw"]');
 await page.getByRole('dialog').getByRole('button',{name:'취소',exact:true}).click();
 await play.waitFor({timeout:10000});
 if(star){
  assert.equal(await panel.locator('.sc-table-scroll tbody tr').count(),16);
  const contrast=await panel.locator('.sc-table-scroll tbody td').first().evaluate(el=>({color:getComputedStyle(el).color,bg:getComputedStyle(el).backgroundColor}));
  const light=s=>s.match(/\d+/g).slice(0,3).map(Number).reduce((a,b)=>a+b,0)/3;
  assert.ok(light(contrast.color)-light(contrast.bg)>75,'standings contrast '+JSON.stringify(contrast));
  await tab('내 일정');assert.equal(await panel.locator('.sc-fixture').count(),30);await tab('순위표');
 }else{
  assert.equal(await panel.locator('.ll-node').count(),15);
  assert.equal(await panel.locator('.ll-next-node').count(),1);
 }
 await checkWidth('active');
 await photo('active');
 // This still goes through the genuine UI, match timer, spatial simulation and commit path.
 await play.click();
 await page.locator('[data-action="prematch-next"]').waitFor({timeout:45000});
 await click('[data-match-view="2d"]');
 await click('[data-action="prematch-next"]');
 await click('[data-action="prematch-next"]');

 const stadium=page.locator('.pm-venue img.pm-venue-photo');
 await stadium.waitFor({state:'visible',timeout:20000});
 assert.ok(await stadium.evaluate(async img=>{await img.decode();return img.naturalWidth>0&&img.getBoundingClientRect().width>0}));
 const assignments=await page.evaluate(()=>Array.from({length:15},(_,i)=>String(i+1).padStart(2,"0")).flatMap(i=>["LEG-"+i,"SC-"+i]).map(id=>[id,FORZAStadiums.resolve({id})?.image]));
 assert.equal(assignments.length,30);assert.ok(assignments.every(([,image])=>image?.includes("public/assets/stadiums/")));
 assert.match(assignments.find(([id])=>id==="SC-02")[1],/burgundy-gold_elite/);
 await photo('stadium');
 await click('[data-action="prematch-kickoff"]');
 await page.locator('[data-speed="4"]').waitFor({timeout:45000});
 await click('[data-speed="4"]');
 await checkWidth('live');
 await photo('live');
 await page.locator('#postmatch-heading').waitFor({timeout:260000});
 // If reduced-motion still opens a shootout result, acknowledge it via the actual modal.
 const ceremony=page.locator('#crown-show[open] [data-end-show]');
 for(let i=0;i<3&&await ceremony.isVisible();i++)await ceremony.click();
 await page.locator('.sp-match-receipt').waitFor({timeout:15000});
 const after=await snapshot();
 assert.equal(after.count,before.count+1);
 assert.ok(after.saved,'reward and result must persist in the career store');
 assert.equal(after.round,before.round);
 assert.equal(after.leagueMatches,before.leagueMatches);
 const actual=after.rewards.at(-1),receipt=await page.locator('.sp-match-receipt').innerText();
 if(star){
  assert.equal(after.played,1);
  assert.equal(after.free,before.free+1);
  assert.equal(actual.bonus.packs,1);
  assert.ok([3,4].includes(actual.ticket+actual.bonus.ticket));
  assert.ok([800,900,1200].includes(actual.ep+actual.bonus.ep));
  assert.match(receipt,/전용팩 1개/);
 }else{
  assert.ok([8,11].includes(actual.ticket+actual.bonus.ticket));
  assert.ok([2100,3050].includes(actual.ep+actual.bonus.ep));
 }
 const layout=await page.locator('.sp-match-receipt').evaluate(el=>({receipt:el.getBoundingClientRect().width,report:el.parentElement.getBoundingClientRect().width}));
 assert.ok(layout.receipt/layout.report>.87,'special receipt should span full result row');
 await checkWidth('postmatch');
 await photo('receipt');
 await click('[data-action="postmatch-next"]');
 await panel.waitFor({timeout:45000});
 await dismissManagerPrize();
 assert.equal(await enter.count(),0);
 await checkWidth('return');
 await reopen('스페셜 대회 경기 QA');
 const reopened=await snapshot();
 assert.deepEqual(reopened.rewards,after.rewards,'reload must not duplicate reward');
 assert.equal(reopened.free,after.free);
 assert.equal(reopened.round,before.round);
 await click('.sp-hub-card[data-tab="'+kind+'"]');
 await panel.waitFor({timeout:45000});
 assert.equal(await enter.count(),0,'cannot enter the same competition twice');
 if(star)assert.match(await panel.locator('.sc-stats').innerText(),/1 \/ 30/);
 await checkWidth('reload');
 await photo('saved');
 const withdrawal=page.locator('[data-'+kind+'="withdraw"]');
 if(await withdrawal.isVisible()){
  await withdrawal.click();
  await page.getByRole('dialog').getByRole('button',{name:'대회 포기',exact:true}).click();
  await panel.getByText(/중도 포기 · 재참가 불가/).waitFor();
  assert.equal(await play.count(),0);assert.equal(await enter.count(),0);
  assert.deepEqual((await snapshot()).rewards,after.rewards,'withdrawal must not revoke or duplicate payouts');
  await checkWidth('withdrawn');await photo('withdrawn');
 }
 console.log(JSON.stringify({url:base,device,kind,test:'entry, match, payout, return, reload, no duplicate',result:actual,freePackDelta:after.free-before.free,passed:true}));
 }
 // Browser errors are checked separately from console warnings (e.g. optional resource loading).
 assert.deepEqual(errors,[]);
}finally{
 await page.screenshot({path:prefix+'-final.png'}).catch(()=>{});
 await browser.close();
}

