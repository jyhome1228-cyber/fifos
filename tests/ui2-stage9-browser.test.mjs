import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';

const width=Number(process.argv[2]||1440);
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width,height:900},isMobile:width<761,hasTouch:width<761,reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
const click=async s=>page.locator(s).click({timeout:30000});
const btn=name=>page.getByRole('button',{name,exact:true});
const wait=async(fn,arg=null,timeout=45000)=>page.waitForFunction(fn,arg,{timeout});
const fits=async label=>{const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(g.scroll<=width+1,label+' '+JSON.stringify(g));};
const shot=async name=>page.screenshot({path:'stage9-'+name+'-'+width+'.png'});
async function measure(selector,kind){
 const before=await page.evaluate(()=>({at:performance.now(),minute:liveSession.minute,changes:liveSession.changes.length}));
 // Sample the browser frame clock independently of command completion.
 await page.evaluate(()=>{window.stage9Gaps=[];window.stage9Clock=true;let last=performance.now();function tick(t){window.stage9Gaps.push(t-last);last=t;if(window.stage9Clock)requestAnimationFrame(tick);}requestAnimationFrame(tick);});
 await click(selector);
 await wait(({changes})=>!liveSession.orderPending&&liveSession.changes.length>changes,before,45000);
 const result=await page.evaluate(({at,minute})=>{window.stage9Clock=false;return {elapsedMs:Math.round(performance.now()-at),maxGapMs:Math.round(Math.max(0,...window.stage9Gaps)),minute,after:liveSession.minute,error:liveSession.actionError||''};},before);
 assert.equal(result.error,'');console.log('STAGE9_COMMAND',JSON.stringify({width,kind,...result}));return result;
}
try{
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]');await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:45000});if(await local.isVisible())await local.click();
 await click('[data-action="new"]');await page.locator('#manager').fill('Match QA '+width);
 await btn('프로필 선택').click();await page.getByRole('button',{name:/마커스 휘트필드/}).click();await click('.onboarding-step-1 [data-action=next]');
 await page.getByRole('button',{name:/애슈본 FC/}).click({timeout:45000});await btn('이 구단 선택').click();await btn('커리어 시작').click();
 await page.locator('.focus-home').waitFor({timeout:30000});
 await click('[data-action="simulate"]');await page.locator('.pm-shell').waitFor();await fits('preview');await shot('preview');
 await click('[data-match-view="2d"]');await click('[data-action="prematch-next"]');await fits('lineups');await shot('lineups');
 await click('[data-action="prematch-next"]');await fits('venue');await shot('venue');await click('[data-action="prematch-kickoff"]');
 await page.locator('#live-broadcast').waitFor({timeout:60000});await wait(()=>liveSession.minute>=2&&!liveSession.firstKickoffDeadline&&!liveSession.paused);
 await click('[data-speed="4"]');await fits('live');await shot('live');
 // Pause the real clock, apply an actual tactical order through its control.
 await page.locator('[data-action="live-toggle"]').filter({hasText:'일시정지'}).click();
 const detail=page.locator('#broadcast-command .tl-detail');
 if(!await detail.isVisible()){const nav=page.locator('.mobile-play-nav button').filter({hasText:/전술|감독/}).first();if(await nav.count())await nav.click();}
 const disclosure=detail.locator(':scope > summary');
 for(const open of [false,true]){
  if(await detail.evaluate(e=>e.open)!==open)await disclosure.click();
  const layout=await disclosure.evaluate(node=>{
   const label=node.querySelector('span'),arrow=getComputedStyle(node,'::after');
   const gap=node.getBoundingClientRect().right-label.getBoundingClientRect().right;
   return {open:node.parentElement.open,gap,arrow:parseFloat(arrow.right)+parseFloat(arrow.width),overflow:label.scrollWidth-label.clientWidth};
  });
  assert.equal(layout.open,open);
  assert.ok(layout.gap>=layout.arrow+8&&layout.overflow<=1,JSON.stringify(layout));
 }
 const tactic=await page.evaluate(()=>Object.keys(FIFOSMatch.TACTICS).find(k=>k!==liveSession.tactic));
 const order=await measure('[data-live-tactic="'+tactic+'"]','tactic');
 assert.equal(await page.evaluate(()=>liveSession.tactic),tactic);
 if(!await detail.evaluate(e=>e.open))await disclosure.click();
 const opposition=detail.locator('.opposition-orders > summary');
 for(const open of [false,true,false]){
  if(await opposition.evaluate(e=>e.parentElement.open)!==open)await opposition.click();
  const gaps=await opposition.evaluate(e=>{
   const title=e.querySelector('span').getBoundingClientRect(),count=e.querySelector('b').getBoundingClientRect();
   return [count.left-title.right,e.getBoundingClientRect().right-count.right];
  });
  assert.ok(gaps[0]>=6&&gaps[1]>=18,JSON.stringify(gaps));
 }
 await shot('tactics');
 await click('[data-action="live-manage"]');
 await page.locator('#broadcast-manager-panel').waitFor();
 const out=page.locator('[data-live-out]:not(:disabled)').nth(1);
 await out.click();const incoming=page.locator('[data-live-in]:not(:disabled)').first();
 const inId=await incoming.getAttribute('data-live-in');await incoming.click();
 const cards=page.locator('#broadcast-manager-panel .broadcast-player');
 assert.ok(await cards.count()>1);
 assert.ok(await cards.evaluateAll(rows=>rows.every(row=>{
  const name=row.querySelector('.broadcast-player-info'),rating=row.querySelector(':scope > b');
  return name.scrollWidth<=name.clientWidth+1&&name.getBoundingClientRect().right<=rating.getBoundingClientRect().left;
 })));
 await fits('substitution');await shot('substitution');
 const sub=await measure('#broadcast-manager-panel [data-action="live-sub"]','sub');
 assert.equal(await page.evaluate(id=>liveSession.plan.ids.includes(id),inId),true);
 await click('#broadcast-manager-panel [data-action="live-toggle"]');
 // Wait for actual first-half boundary, then let the second half continue.
 await wait(()=>liveSession?.halftimeBreak||liveSession?.minute>45,null,150000);
 if(await page.evaluate(()=>!!liveSession?.halftimeBreak)){
  await shot('halftime');
  const hold=page.locator('[data-action="hold-halftime"]');
  if(await hold.isVisible())await hold.click();
  const next=page.locator('#broadcast-controls [data-action="live-toggle"]');
  if(await next.isEnabled()&&await page.evaluate(()=>!!liveSession?.halftimeBreak))await next.click();
 }
 await page.locator('#postmatch-heading').waitFor({timeout:240000});await fits('postmatch');await shot('result');
 assert.ok(await page.evaluate(()=>state.career.fixtures.some(f=>Number.isInteger(f.homeGoals)&&[f.home,f.away].includes(state.career.clubId))));
 assert.deepEqual(errors,[]);
 console.log('STAGE9_QA',JSON.stringify({width,order,sub,completed:true,errors}));
}finally{await browser.close();}
