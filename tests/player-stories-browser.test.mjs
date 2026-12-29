import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true});
const errors=[];
async function verifyDossier(page,selector){
 const story=page.locator(selector);
 await story.waitFor({state:'visible',timeout:120000});
 await story.locator('.fe-story-potential strong').waitFor({timeout:120000});
 assert.match(await story.innerText(),/유소년 시절과 커리어/);
 assert.match(await story.innerText(),/고유 특성은 경기·체력·부상·훈련·선수 심리에 적용됩니다/);
 assert.ok(await story.locator('.fe-story-trait').count()>=3);
 const icon=story.locator('.fe-story-trait img').first();
 await icon.scrollIntoViewIfNeeded();
 await page.waitForFunction(s=>{const i=document.querySelector(s+' .fe-story-trait img');return i?.complete&&i.naturalWidth>0;},selector);
 assert.ok(await story.evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 return story;
}
try{
 for(const leagueId of ['ENG1','ENG2','ENG3','ENG4','GER1','GER2','FRA1','FRA2','FRA3','FRA4','ITA1','ITA2','NED1','ESP1','ESP2']) for(const w of [1440,390]){
  const teamId=leagueId+'-A',playerId=teamId+'-01';
  const mobile=w===390,page=await browser.newPage({viewport:{width:w,height:920},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/database/#players/'+leagueId,{waitUntil:'domcontentloaded'});
  await page.locator('#player-results .player-card').first().waitFor({timeout:120000});
  assert.equal(await page.locator('#player-results .player-card').count(),10);
  assert.equal(await page.locator('#player-results .fe-story-dossier,#player-results .fe-talent').count(),0);
  const first=await page.locator('#player-results .player-card').first().getAttribute('data-player');
  await page.locator('#pagination [data-page="1"]').click();
  assert.equal(await page.locator('#player-results .player-card').count(),10);
  assert.notEqual(await page.locator('#player-results .player-card').first().getAttribute('data-player'),first);
  await page.locator('#pagination [data-page="-1"]').click();
  await page.locator('#player-results .player-card').first().click();
  const story=await verifyDossier(page,'#player-dialog .fe-story-dossier');
  assert.doesNotMatch(await story.innerText(),/커리어 성장 특성/);
  assert.equal(await page.locator('.fe-player-journey').count(),0);
  await page.screenshot({path:'player-stories-portal-'+leagueId+'-'+w+'.png'});
  await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(id=>typeof leagues!=='undefined'&&leagues.some(l=>l.id===id&&l.ready)&&!!window.FORZAPlayerStories,leagueId,{timeout:120000});
  await page.locator('[data-account-action="local"]').first().click();
  await page.waitForFunction(()=>accountMode==='local'&&state.page==='launch',null,{timeout:60000});
  await page.evaluate(({leagueId,teamId,playerId})=>{const l=leagues.find(l=>l.id===leagueId),c={...FIFOSCore.createCareer('Story QA',l,teamId,'story-qa'),talents:{version:1,players:{[playerId]:'local'},baseline:{}}};core.write(careerStorage(),c);readSaves();render();},{leagueId,teamId,playerId});
  await page.locator('[data-save="story-qa"]').click();
  await page.waitForFunction(()=>state.page==='dashboard',null,{timeout:60000});
  await page.locator('.career-nav [data-tab="squad"]').evaluate(b=>b.click());
  await page.locator('[data-player="'+playerId+'"]').first().waitFor({state:'attached',timeout:60000});
  assert.equal(await page.locator('.fe-talent:visible').count(),0);
  await page.locator('[data-player="'+playerId+'"]').first().evaluate(b=>b.click());
  await page.locator('#squad-player-dialog[open]').waitFor();
  const storyButton=page.locator('#squad-player-dialog [data-profile-view="story"]');
  if(await storyButton.isVisible())await storyButton.click();
  const gameStory=await verifyDossier(page,'#squad-player-dialog .fe-story-dossier');
  assert.match(await gameStory.innerText(),/로컬보이/);
  assert.ok(await page.evaluate(id=>FIFOSPlayerTraits.entries(id).length>=3&&FIFOSPlayerTraits.entries('PACK-'+id).length===FIFOSPlayerTraits.entries(id).length,playerId));
  await page.screenshot({path:'player-stories-game-'+leagueId+'-'+w+'.png'});
  await page.locator('#squad-player-dialog [data-profile-view="journey"]').click();
  const journey=page.locator('#squad-player-dialog .fe-player-journey');
  await journey.waitFor({state:'visible'});
  assert.match(await journey.innerText(),/훈련 및 성장 기록/);
  assert.match(await journey.innerText(),/아직 완료한 경기가 없습니다/);
  assert.ok(await journey.evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  assert.equal(await gameStory.isVisible(),false);
  await page.screenshot({path:'player-stories-journey-'+leagueId+'-'+w+'.png'});
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log('ENG1 + ENG2 + ENG3 + ENG4 + GER1 + GER2 + FRA1 + FRA2 + FRA3 + FRA4 + ITA1 + ITA2 + NED1 + ESP1 + ESP2 PC + mobile portal and local-career dossier UI passed');
}finally{await browser.close();}
