import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 await page.route('https://**/*',route=>route.abort());
 await page.goto('http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{
  const m=window.FIFOSOnboardingMissions;
  const c=m.visit({id:'layout-test',clubId:'test',onboardingMissions:{version:1,claimed:[...m.MISSIONS.map(x=>x.id),m.FINAL.id]}});
  document.body.innerHTML='<main id="game-app" data-club-theme="true"><div class="career-hub">'+m.view(c)+m.dailyView(c)+'</div></main>';
 });
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:750});
  await page.evaluate(()=>document.fonts.ready);
  const hub=page.locator('.career-hub').first();
  await hub.screenshot({path:'mission-'+width+'.jpg'});
  const boxes=await hub.evaluate(el=>['.om-complete','.om-receipt','.om-complete .om-count','.om-daily'].map(selector=>{
   const item=el.querySelector(selector),rect=item.getBoundingClientRect();
   return [rect.left,rect.right,rect.height,item.scrollWidth-item.clientWidth];
  }));
  console.log('width',width,JSON.stringify(boxes));
  assert.ok(boxes[1][1]<=boxes[2][0]+1&&boxes[0][2]<100);
  assert.ok(boxes.every(([l,r,h,extra])=>l>=-1&&r<=width+1&&extra<=1));
 }
}finally{await browser.close()}
