import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const device=process.env.FACE_QA_DEVICE||'pc', mobile=device==='mobile';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
const url=process.env.FACE_QA_URL||'http://127.0.0.1:8173/game/';
const errors=[],serverErrors=[],crashes=[];
page.on("pageerror",e=>{console.log("PAGE_ERROR",String(e));errors.push(String(e))});
page.on('crash',()=>crashes.push('crash'));
page.on('response',r=>{if(r.status()>=500&&r.url().startsWith(new URL(url).origin))serverErrors.push(r.status()+' '+r.url());});
const click=async s=>page.locator(s).first().click({timeout:60000});
const host=page.locator('#broadcast-pitch3d');
page.on("console",m=>{if(/fallback|Error|WebGL.*INVALID/i.test(m.text()))console.log(m.text().slice(0,220))});try{
 await page.goto(url,{waitUntil:'domcontentloaded'});
 assert.match(await page.locator('script[src*="match-display.js?v="]').getAttribute('src'),/faces50a/);
 const local=page.locator('[data-account-action="local"]');
 await local.waitFor({timeout:90000});await local.click();
 await page.waitForFunction(()=>accountMode==='local'&&leagues.some(l=>l.id==='ENG1'&&l.ready),null,{timeout:120000});
 const roster=await page.evaluate(()=>{
  const l=leagues.find(l=>l.id==='ENG1');
  const c={...core.createCareer('Head Wrap QA',l,'ENG1-P','headwrap-qa'),managerProfileId:'',quickLeft:2};
  const team=l.teams.find(t=>t.id==='ENG1-P'),plan=lineup.defaultPlan(team);
  const cb=lineup.slots(plan.formation).findIndex(x=>x.position==='CB');
  if(cb<0)throw Error('No CB slot');
  c.lineup=lineup.assign(team,plan,cb,'ENG1-P-20');core.write(careerStorage(),c);readSaves();render();
  return c.clubId;
 });
 assert.equal(roster,'ENG1-P');
 await click('[data-save="headwrap-qa"]');
 const later=page.locator('dialog.manager-prize[open] [data-later]');
 await later.waitFor({timeout:1500}).catch(()=>{});if(await later.isVisible())await later.click();
 await click('[data-action="simulate"]');
 await click('[data-match-view="3d"]');
 await click('[data-action="prematch-next"]');await click('[data-action="prematch-next"]');await click('[data-action="prematch-kickoff"]');
 await page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true'&&Number(document.querySelector('#broadcast-pitch3d')?.dataset.fps)>0,null,{timeout:120000});
 await page.evaluate(()=>{const s=liveSession;s.speed=4;console.log("Kickoff",s.minute);pitchController.setZoom(1.3);});
 // Wait for an actual scoring event. Pause presentation at the huddle.
 await page.waitForFunction(()=>{
  const s=liveSession,g=s?.goalScene,h=document.querySelector('#broadcast-pitch3d');
  if(!s||s.finished)return true;
  if(g&&g.elapsedMs>=g.durationMs*.64&&h?.dataset.facePlayer===String(g.event.playerId)){
   s.paused=true;stopLiveTimer();pitchController.spatial(s,s.minute,s.spatialProgress,true);return true;
  }
  return false;
 },null,{timeout:330000,polling:30});
 const result=await page.evaluate(()=>({minute:liveSession?.minute,event:liveSession?.goalScene?.event?.type,player:liveSession?.goalScene?.event?.playerId,elapsed:liveSession?.goalScene?.elapsedMs,data:{...document.querySelector('#broadcast-pitch3d')?.dataset}}));
 console.log('MATCH',JSON.stringify(result),errors,serverErrors,crashes);
 assert.equal(result.event,'goal');
 assert.equal(result.data.facePlayer,result.player);
 assert.match(result.data.faceType,/^[WBA]\d\d$/);
 assert.equal(result.data.faceCollar,'49');
 await page.waitForTimeout(600);
 await host.screenshot({path:'faces50-'+device+'-celebration.png'});
 await page.screenshot({path:'faces50-'+device+'-match.png'});
 await page.evaluate(()=>pitchController.setCamera('follow'));
 await page.waitForTimeout(650);await host.screenshot({path:'faces50-'+device+'-follow.png'});
 assert.deepEqual(errors,[]);assert.deepEqual(crashes,[]);assert.deepEqual(serverErrors,[]);
}finally{await page.screenshot({path:'faces50-'+device+'-last.png'}).catch(()=>{});await browser.close()}
