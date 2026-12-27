import assert from 'node:assert/strict';
import {chromium} from 'playwright';


const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const mobile=process.argv[2]==='mobile';
try{
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
const errors=[],httpErrors=[];
page.on('response',r=>{if([429,503].includes(r.status())){httpErrors.push(r.status());console.log('HTTP failure',r.status(),new URL(r.url()).origin+new URL(r.url()).pathname)}});
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',msg=>{if(msg.text().includes('Shader Error'))errors.push(msg.text());if(msg.type()==='error'||msg.text().startsWith('race ')||msg.text().includes('Career 3D renderer'))console.log(msg.text().slice(0,320));});
const click=async selector=>page.locator(selector).click({timeout:30000});
const text=async name=>page.getByRole('button',{name,exact:true}).click({timeout:30000});
const host=page.locator('#broadcast-pitch3d');

const active=()=>page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:40000});

try {
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/',{waitUntil:'domcontentloaded'});
 // The login gateway also offers an isolated, browser-local career.
 const local=page.locator('[data-account-action="local"]');
 await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click({timeout:30000});
 await page.locator('[data-action="new"]').click({timeout:45000});
 await page.locator('#manager').fill('입체경기 QA');
 await text('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await text('감독 선택 완료');
 await page.locator('[data-orbit-kind="club"],[data-orbit-kind="country"]').first().waitFor();
 if(await page.locator('[data-orbit-kind="country"]').count()){
  await click('[data-country="ENG"]');
  await text('국가 선택 완료');
  await page.locator('[data-league^="ENG"]:enabled').last().click();
  await text('리그 선택 완료');
 }
 await page.locator('.draft-orbit-card[data-club]:visible').first().click();
 await text('이 구단 선택');
 await text('커리어 시작');
 await page.waitForFunction(()=>state.page==='dashboard');
 const career=await page.evaluate(()=>state.career.id);
 async function dismiss(){
  await page.waitForTimeout(800);
  for(let i=0;i<10;i++){
   const modal=page.locator('dialog[open], [role=dialog]:visible').last();
   if(!await modal.isVisible())break;
   const ok=modal.locator('button:visible').filter({hasText:/^(닫기|나중에|다음|확인|계속|모두 받기|건너뛰기|홈으로)$/}).last();
   if(await ok.isVisible())await ok.click();else await page.keyboard.press('Escape');
   await page.waitForTimeout(350);
  }
 }
 for(let n=1;n<=5;n++){
  await dismiss();
  const start=page.locator('[data-action="simulate"]:visible').first();
  if(!await start.isVisible()||await start.isDisabled()){
   await page.locator('[data-tab="match"]:visible').first().click();
   await dismiss();
  }
  await start.click();
  await page.locator('[data-match-view="3d"]').waitFor({timeout:90000});
  await click('[data-match-view="3d"]');
  const info=await page.evaluate(()=>{
   const s=liveSession,f=s.fixture,t=f.report.timeline;
   return {round:f.round,teams:[f.home,f.away],weather:s.weather.kind,score:[f.homeGoals,f.awayGoals],
    goals:t.filter(e=>e.type==='goal').map(e=>[e.minute,e.side,e.restart||e.chance,!!e.secondEffort]),
    shots:t.length,parries:t.filter(e=>e.contact?.parry).length,returns:t.filter(e=>e.secondEffort).map(e=>e.type)};
  });
  assert.equal(info.goals.length,info.score[0]+info.score[1]);
  console.log('activity start',n,JSON.stringify(info));
  await click('[data-action="prematch-next"]');
  await click('[data-action="prematch-next"]');
  await click('[data-action="prematch-kickoff"]');await active();
  await page.waitForFunction(()=>+document.querySelector('#broadcast-pitch3d')?.dataset.players===22);
  await host.evaluate(el=>{
   window.observed={};
   new MutationObserver(()=>{
    for(const name of ['markRead','tackleSeen','returnSave','spillShot','spillRace'])
     if(el.dataset[name])window.observed[name]=true;
   }).observe(el,{attributes:true,attributeFilter:['data-mark-read','data-tackle-seen','data-return-save','data-spill-shot','data-spill-race']});
  });
  await click('[data-speed="4"]');
  await page.waitForFunction(()=>!document.querySelector('#live-broadcast')||document.querySelector('[data-action="live-save"]'),null,{timeout:420000});
  await page.locator('[data-action="live-save"]').click({timeout:2500}).catch(()=>{});
  await page.locator('#postmatch-heading').waitFor({timeout:40000});
  // Injury substitutions can resimulate the remaining minutes. Compare
  // the final ledger with its own events and the committed fixture.
  const end=await page.evaluate(()=>{
   const f=postMatch.fixture;
   const c=core.read(careerStorage()).find(x=>x.id===state.career.id);
   const saved=[...c.fixtures,...(c.crownCup?.rounds||[]).flatMap(r=>r.fixtures||[]),...Object.values(c.extraMatches||{})].find(x=>x.home===f.home&&x.away===f.away&&x.round===f.round);
   const goals=f.report.timeline.filter(e=>e.type==='goal');
   return {career:c.id,teams:[f.home,f.away],round:f.round,score:[f.homeGoals,f.awayGoals],
    counted:['home','away'].map(side=>goals.filter(e=>e.side===side).length),
    saved:[saved?.homeGoals,saved?.awayGoals],seen:window.observed};
  });
  assert.equal(end.career,career);assert.deepEqual(end.teams,info.teams);
  if(info.round<100)assert.equal(end.round,info.round);
  assert.deepEqual(end.score,end.counted);assert.deepEqual(end.score,end.saved);
  console.log('full time',n,end.score,JSON.stringify(end.seen));
  await page.screenshot({path:'five-'+n+'.jpg'});
  const ceremony=page.locator('#crown-show[open]');
  for(let step=0;step<3&&await ceremony.isVisible();step++){
   await ceremony.locator('[data-end-show]').click();
   await page.waitForTimeout(180);
  }
  await click('[data-action="postmatch-next"]');
 }
 await dismiss();
 await page.locator('[data-tab="achievements"]').first().evaluate(button=>button.click());
 const book=page.locator('.manager-book');
 await book.waitFor();
 await book.locator('.mb-route img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
 const layout=await book.evaluate(el=>({
  overflow:el.scrollWidth-el.clientWidth,medals:el.querySelectorAll('.mb-medal').length,
  current:el.querySelectorAll('.mb-route-step.current').length,
  rows:new Set(Array.from(el.querySelectorAll('.mb-route-step'),r=>r.offsetTop)).size,
  progress:el.querySelector('.mb-progress')?.innerText
 }));
 console.log('activity layout',JSON.stringify(layout));
 await book.screenshot({path:'five-book.jpg'});
 assert.ok(layout.overflow<=1);
 assert.equal(layout.current,1);
 assert.equal(layout.medals,9);
 assert.equal(layout.rows,mobile?3:1);
 assert.deepEqual(errors,[]);
} catch(e){
 console.log('blocked',(await page.locator('body').innerText()).slice(-650));throw e;
} finally {
 console.log('network',httpErrors);
 await page.screenshot({path:'five-end.jpg'}).catch(()=>{});
}
} finally {await browser.close()}
