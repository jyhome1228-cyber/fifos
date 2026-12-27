import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 await page.route('https://**/*',route=>route.abort());
 await page.goto('http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{
  const m=window.FIFOSOnboardingMissions;
  const c=m.syncSeason(m.visit({id:'layout-test',clubId:'test',leagueId:'ENG3',season:'2026/27',onboardingMissions:{version:1,claimed:[...m.MISSIONS.map(x=>x.id),m.FINAL.id]}}));
  for(const group of ['daily','season']){
   if(localStorage.getItem('forza.mission.fold.'+group+'.'+c.id)!=='1')m.toggle(c,group);
  }
  document.body.innerHTML='<main id="game-app" data-club-theme="true"><div class="career-shell"><div class="career-hub"><header class="hub-greeting">다음 경기 준비</header>'+m.view(c)+m.dailyView(c)+m.seasonView(c)+'<section class="hub-panel manager-book-mini"><div><h2>감독 커리어</h2><p>업적 1 / 9 · 통산 8승 · 우승 0회 · 승격 0회</p></div><button>커리어 기록 보기</button></section><section class="hub-panel layout-next">스페셜 대회</section></div></div></main>';
 });
 const hub=page.locator('.career-hub').first();
 const cards=hub.locator(':scope > :is(.onboarding-missions,.manager-book-mini)');
 assert.equal(await cards.count(),4);
 for(const [width,columns] of [[2048,4],[1440,4],[1200,4],[1024,2],[760,1],[390,1],[320,1]]){
  await page.setViewportSize({width,height:800});
  await page.evaluate(()=>document.fonts.ready);
  const boxes=await cards.evaluateAll(els=>els.map(el=>{
   const r=el.getBoundingClientRect();
   return {left:r.left,right:r.right,top:r.top,width:r.width,height:r.height,overflow:el.scrollWidth-el.clientWidth};
  }));
  console.log(width,JSON.stringify(boxes));
  assert.equal(boxes.filter(b=>Math.abs(b.top-boxes[0].top)<2).length,columns);
  assert.ok(boxes.every(b=>b.left>=-1&&b.right<=width+1&&b.overflow<=1));
  assert.ok(boxes.every(b=>Math.abs(b.width-boxes[0].width)<2));
  const next=await hub.locator('.layout-next').boundingBox();
  assert.ok(next.width>=boxes[0].width*columns-2);
  if(width===1440||width===390)await hub.screenshot({path:'mission-'+width+'.jpg'});
  await hub.evaluate(el=>{for(const id of ['om-body-daily','om-body-season'])el.querySelector('#'+id).removeAttribute('hidden')});
  assert.equal(await hub.locator('.om-season .om-list').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
  assert.ok(await cards.evaluateAll(els=>els.every(el=>el.scrollWidth-el.clientWidth<=1)));
  await hub.evaluate(el=>{for(const id of ['om-body-daily','om-body-season'])el.querySelector('#'+id).setAttribute('hidden','')});
 }
}finally{await browser.close()}
