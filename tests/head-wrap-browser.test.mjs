import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const device=process.env.FACE_QA_DEVICE||'pc', mobile=device==='mobile';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
const url=process.env.FACE_QA_URL||'https://forzaeleven.com/game/';
const errors=[],serverErrors=[],crashes=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('crash',()=>crashes.push('crash'));
page.on('response',r=>{if(r.status()>=500&&r.url().startsWith(new URL(url).origin))serverErrors.push(r.status()+' '+r.url());});
const click=async s=>page.locator(s).first().click({timeout:60000});
const host=page.locator('#broadcast-pitch3d');
try{
 await page.goto(url,{waitUntil:'domcontentloaded'});
 assert.match(await page.locator('script[src*="match-display.js?v="]').getAttribute('src'),/headwrap2/);
 const local=page.locator('[data-account-action="local"]');
 await local.waitFor({timeout:90000});await local.click();
 await page.waitForFunction(()=>accountMode==='local'&&leagues.some(l=>l.id==='ENG1'&&l.ready),null,{timeout:120000});
 const roster=await page.evaluate(()=>{
  const l=leagues.find(l=>l.id==='ENG1');
  const c={...core.createCareer('Head Wrap QA',l,'ENG1-P','headwrap-qa'),managerProfileId:'',quickLeft:2};
  core.write(careerStorage(),c);readSaves();render();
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
 const tex=await page.evaluate(async()=>{
  const {loadHeadWrap}=await import(new URL('head-wrap.mjs?v=headwrap2',location.href));
  const wrap=await loadHeadWrap('ENG1-P-01');
  return wrap?['front','back'].map(k=>wrap[k].filter((v,i)=>i%4===3&&v>100).length):null;
 });
 assert.ok(tex&&tex.every(x=>x>3000),'actual production texture loads and has content');
 console.log('UV_BROWSER '+JSON.stringify({device,tex}));
 await page.waitForFunction(()=>liveSession?.minute>0&&!liveSession.firstKickoffDeadline&&!liveSession.goalScene&&!liveSession.ruling,null,{timeout:120000});
 // Render-only staged celebration for the goalkeeper: a real match
 // would rarely have him score. Do not persist or alter the score.
 const staged=await page.evaluate(()=>{
  const s=liveSession;s.paused=true;stopLiveTimer();
  const model=FIFOSPitch.spatialFrame(s,s.minute,s.spatialProgress);
  const pilot=model.players.find(p=>p.id==='ENG1-P-01'||p.profile?.id==='ENG1-P-01');
  if(!pilot)return {players:model.players.map(p=>p.id)};
  s.goalScene={event:{type:'goal',playerId:pilot.id,side:pilot.side,minute:s.minute,end:{x:pilot.side==='home'?1:0,y:.5}},elapsedMs:2600,durationMs:4000};
  pitchController.spatial(s,s.minute,s.spatialProgress,true);
  return {pilot:pilot.id,side:pilot.side};
 });
 console.log('UV_STAGED '+JSON.stringify(staged));
 assert.ok(staged.pilot,'pilot in actual lineup');
 await page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.headWrapPortrait==='ENG1-P-01',null,{timeout:60000});
 await host.screenshot({path:'headwrap-'+device+'-celebration.png'});
 assert.deepEqual(errors,[]);assert.deepEqual(crashes,[]);assert.deepEqual(serverErrors,[]);
 console.log('HEAD_WRAP_BROWSER_PASS '+JSON.stringify({device,textureCoverage:tex,staged,telemetry:await host.evaluate(e=>({...e.dataset})),errors,serverErrors,crashes}));
} finally {await page.screenshot({path:'headwrap-'+device+'-final.png'}).catch(()=>{});await browser.close();}
