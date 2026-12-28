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
 assert.match(await page.locator('script[src*="match-display.js?v="]').getAttribute('src'),/approved-head1b/);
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
 const texture=await page.evaluate(async()=>{
  const im=new Image();im.src=new URL('../public/assets/face-on/ENG1-P-20-approved.webp?v=approved-head1',location.href);await im.decode();
  return {width:im.naturalWidth,height:im.naturalHeight};
 });
 assert.deepEqual(texture,{width:1024,height:1024});
 await page.waitForFunction(()=>liveSession?.minute>0&&!liveSession.firstKickoffDeadline&&!liveSession.goalScene&&!liveSession.ruling,null,{timeout:120000});
 // Render-only staged celebration for the selected defender.
 // Do not persist or alter the score.
 const staged=await page.evaluate(()=>{
  const s=liveSession;s.paused=true;stopLiveTimer();
  const model=FIFOSPitch.spatialFrame(s,s.minute,s.spatialProgress);
  const pilot=model.players.find(p=>p.id==='ENG1-P-20'||p.profile?.id==='ENG1-P-20');
  if(!pilot)return {players:model.players.map(p=>p.id)};
  delete document.querySelector('#broadcast-pitch3d').dataset.approvedHead;
  s.goalScene={event:{type:'goal',playerId:pilot.id,side:pilot.side,minute:s.minute,end:{x:pilot.side==='home'?1:0,y:.5}},elapsedMs:2600,durationMs:4000};
  pitchController.spatial(s,s.minute,s.spatialProgress,true);
  return {pilot:pilot.id,side:pilot.side};
 });
 console.log('UV_STAGED '+JSON.stringify(staged));
 assert.ok(staged.pilot,'pilot in actual lineup');
 await page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.approvedHead==='approved-head1'&&document.querySelector('#broadcast-pitch3d')?.dataset.roundedHeadPilot==='ENG1-P-20',null,{timeout:60000});
 await page.evaluate(()=>pitchController.setZoom(1.3));
 await page.waitForTimeout(300);
 await host.screenshot({path:'approved-head-'+device+'-celebration.png'});
 // More than one camera angle of the same in-game model, without
 // changing actual career results.
 for(const camera of ['broadcast','follow','goal']){
  await page.evaluate(camera=>pitchController.setCamera(camera),camera);
  await page.waitForTimeout(900);await host.screenshot({path:'approved-head-'+device+'-'+camera+'.png'});
 }
 assert.ok(Number(await host.getAttribute('data-rounded-head-vertices'))>11000);
 assert.equal(await host.getAttribute('data-approved-head-collar'),'49');
 assert.deepEqual(errors,[]);assert.deepEqual(crashes,[]);assert.deepEqual(serverErrors,[]);
 console.log('APPROVED_HEAD_BROWSER_PASS '+JSON.stringify({device,texture,staged,telemetry:await host.evaluate(e=>({...e.dataset})),errors,serverErrors,crashes}));
} finally {await page.screenshot({path:'approved-head-'+device+'-final.png'}).catch(()=>{});await browser.close();}
