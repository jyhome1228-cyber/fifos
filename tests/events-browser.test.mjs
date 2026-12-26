import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
const base=process.env.EVENT_QA_URL||'http://127.0.0.1:8765';
const errors=[];
try{
 for(const [name,viewport] of [['pc',{width:1440,height:960}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce',isMobile:name==='mobile',hasTouch:name==='mobile'});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.clock.setFixedTime(new Date('2026-12-26T03:00:00Z'));
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.portal-event-links a').count(),4);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(base+'/events/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.event-cards .event-feature').count(),4);
  assert.equal(await page.locator('.event-jumps a').count(),4);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'event-qa-'+name+'-portal.png',fullPage:true});
  await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
  const local=page.locator('[data-account-action="local"]'),newCareer=page.locator('[data-action="new"]');
  await local.or(newCareer).first().waitFor({timeout:45000});
  if(await local.isVisible())await local.click();
  await newCareer.click({timeout:45000});
  await page.locator('#manager').fill('이벤트 QA');
  const button=label=>page.getByRole('button',{name:label,exact:true}).click({timeout:30000});
  await button('프로필 선택');
  await page.getByRole('button',{name:/마커스 휘트필드/}).click();
  await button('감독 선택 완료');
  await page.getByRole('button',{name:/잉글랜드 4개 리그/}).click();
  await button('국가 선택 완료');
  await page.locator('[data-league="ENG3"]').click();
  await button('리그 선택 완료');
  await page.getByRole('button',{name:/애슈본 FC/}).click();
  await button('이 구단 선택');await button('커리어 시작');
  await page.locator('#desk-gift').click({timeout:30000});
  await page.locator('#gift-box .gift-weekend').getByText('오늘 지급 완료').waitFor({timeout:30000});
  assert.equal(await page.locator('#gift-box .gift-event').count(),3);
  assert.equal(await page.locator('#gift-box .gift-steps>div').count(),4);
  assert.equal(await page.locator('#gift-box .gift-count').innerText(),'0 / 4');
  assert.equal(await page.locator('#gift-box [aria-current="step"]').getAttribute('data-step'),'1');
  assert.equal(await page.locator('#gift-box [data-step="1"] small').innerText(),'접속 진행 중');
  assert.ok(await page.locator('#gift-box .gift-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(name==='mobile'){
   await page.setViewportSize({width:320,height:760});
   assert.ok(await page.locator('#gift-box .gift-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.screenshot({path:'event-qa-mobile-320-gift.png'});
   await page.setViewportSize(viewport);
  }
  assert.match(await page.locator('#gift-box .gift-elapsed').innerText(),/120분/);
  assert.ok(await page.locator('#gift-box').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().width<=innerWidth));
  await page.screenshot({path:'event-qa-'+name+'-game.png'});
  await page.getByRole('button',{name:'닫기',exact:true}).click();
  // Accelerated attendance fixture; production time progression is exercised by events-four.test.cjs.
  await page.evaluate(()=>{
   const c=state.career,r=ClubDesk.load(c);
   r.last=Date.now()-ClubDesk.step;
   ClubDesk.advance(r,Date.now(),ClubDesk.step,()=>.5);
   localStorage.setItem(ClubDesk.key(c),JSON.stringify(r));
  });
  await page.locator('#desk-gift').click();
  const claim=page.locator('#gift-box [data-claim]');
  await page.getByRole('button',{name:'티켓 6장 모두 받기',exact:true}).waitFor();
  await claim.click();
  await page.locator('#gift-box [role=status]').getByText('수령 완료').waitFor();
  assert.equal(await page.locator('#gift-box .gift-count').innerText(),'1 / 4');
  assert.equal(await claim.innerText(),'선물 받기 완료 (1/4)');
  assert.equal(await page.locator('#gift-box [aria-current="step"]').getAttribute('data-step'),'2');
  await page.screenshot({path:'event-qa-'+name+'-receipt.png'});
  const saved=await page.evaluate(()=>({gift:state.career.giftTickets,weekend:state.career.eventCampaigns.weekendTickets,total:FIFOSPlayerPacks.earned(state.career).total}));
  assert.deepEqual(saved,{gift:6,weekend:10,total:19});
  await page.reload({waitUntil:'domcontentloaded'});
  const resume=page.locator('.resume-club[data-save]').filter({hasText:'이벤트 QA'}),gift=page.locator('#desk-gift');
  await local.or(resume).or(gift).first().waitFor({timeout:45000});
  if(await local.isVisible())await local.click();
  await resume.or(gift).first().waitFor({timeout:45000});
  if(await resume.isVisible())await resume.click({timeout:30000});
  await page.locator('#desk-gift').click({timeout:30000});
  await page.locator('#gift-box .gift-weekend').getByText('오늘 지급 완료').waitFor();
  assert.ok(await page.locator('#gift-box [data-claim]').isDisabled());
  assert.equal(await page.locator('#gift-box [data-claim]').innerText(),'선물 받기 완료 (1/4)');
  assert.equal(await page.locator('#gift-box .gift-count').innerText(),'1 / 4');
  assert.equal(await page.locator('#gift-box [data-step="1"] small').innerText(),'선물 받기 완료');
  assert.equal(await page.locator('#gift-box [data-step="2"] small').innerText(),'접속 진행 중');
  assert.deepEqual(await page.evaluate(()=>({gift:state.career.giftTickets,weekend:state.career.eventCampaigns.weekendTickets,total:FIFOSPlayerPacks.earned(state.career).total})),saved);
  await page.locator('#gift-box header button').click();
  await page.locator('.career-all').click();
  await page.locator('.career-map [data-tab=packs]').click();
  const balance=page.locator('.pack-balance strong').first();
  await balance.waitFor();
  assert.equal(await balance.innerText(),'19');
  // Sunday begins at 15:00 UTC. A shop already on screen must get the new balance.
  await page.clock.setFixedTime(new Date('2026-12-26T15:00:00Z'));
  await page.waitForFunction(()=>document.querySelector('.pack-balance strong')?.textContent==='29');
  assert.equal(await page.locator('.frame-tickets b').innerText(),'29');
  await page.locator('#desk-gift').click();
  await page.locator('#gift-box .gift-weekend').getByText('오늘 지급 완료').waitFor();
  assert.deepEqual(await page.evaluate(()=>{
   const c=core.read(careerStorage()).find(row=>row.id===state.career.id);
   return [c.eventCampaigns.weekendTickets,c.giftTickets,FIFOSPlayerPacks.earned(c).total];
  }),[20,6,29]);
  await page.locator('#gift-box header button').click();
  // Use actual pack opening and exchange logic in an isolated local QA career.
  await page.waitForFunction(()=>Array.isArray(packPlayers)&&packPlayers.length>0);
  await page.evaluate(()=>{
   const prev=state.career;let c=prev;
   for(let i=0;i<5;i++)c=FIFOSPlayerPacks.open(c,packPlayers,"starter",()=>.5).next;
   core.update(careerStorage(),prev,c);state.career=c;readSaves();render();
  });
  await page.locator('.career-all').click();
  await page.locator('.career-map [data-tab=cards]').click();
  await page.locator('[data-card-trade-open]').click();
  const trade=page.locator('#card-trade-dialog[open]');
  await trade.waitFor();assert.ok(await trade.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  for(let i=0;i<5;i++)await trade.locator('.card-trade-list [aria-pressed=false]:enabled').first().click();
  const bounds=await trade.locator('.card-trade-summary strong').last().innerText();
  assert.match(bounds,/^\d+–\d+$/);
  await page.screenshot({path:'event-qa-'+name+'-card-trade.png'});
  await trade.locator('[data-card-trade-confirm]').click();
  await page.getByRole('heading',{name:'트레이드 획득 선수'}).waitFor({timeout:30000});
  const traded=await page.evaluate(()=>{
   const c=core.read(careerStorage()).find(row=>row.id===state.career.id);
   return {record:c.specialPacks.history.at(-1),counts:FIFOSPlayerPacks.cardCopies(c).reduce((a,x)=>(a[x.state]=(a[x.state]||0)+1,a),{}),spent:c.specialPacks.spent};
  });
  const [lo,hi]=bounds.split('–').map(Number);
  assert.equal(traded.record.packId,'trade');assert.ok(traded.record.tradeOVR>=lo&&traded.record.tradeOVR<=hi);
  assert.equal(traded.counts.traded,5);assert.equal(traded.counts.storage,1);assert.equal(traded.spent,5);
  await page.locator('#pack-reveal [data-pack-close]').click();
  // Render the real European and player-record panels with isolated historical data.
  // Do not replace the user's saved career or write artificial match results.
  await page.evaluate(()=>{
   const c=state.career,l=careerLeague(c),ids=l.teams.slice().sort((a,b)=>b.nameKo.length-a.nameKo.length).slice(0,4).map(t=>t.id);
   const group={id:'A',teamIds:ids,fixtures:[{home:ids[0],away:ids[1],homeGoals:2,awayGoals:1,cup:'조별리그 1차전'}]};
   const continental=Object.fromEntries(Object.keys(comp.EU).map(k=>[k,{champion:ids[0],groups:[group],rounds:[]}]));
   const previous=state.europeSeason;state.europeSeason='QA-HIST';
   const content=europePanel({...c,seasonHistory:[{season:'QA-HIST',continental}]});
   state.europeSeason=previous;
   document.querySelector('.career-content').innerHTML='<div class="career-menu-view menu-europe">'+content+'</div>';
  });
  const euro=page.locator('.europe-group table').first();
  await euro.waitFor();
  async function groupLayout(){
   return euro.evaluate(t=>{
    const row=t.tBodies[0].rows[0],cell=row.cells[0],name=cell.querySelector('.comp-club>span:last-child');
    return {ratio:cell.clientWidth/t.clientWidth,nameWidth:cell.querySelector('.comp-club').clientWidth-cell.querySelector('.tiny-crest').getBoundingClientRect().width-8,rowHeight:row.getBoundingClientRect().height,overflow:t.parentElement.scrollWidth>t.parentElement.clientWidth+1};
   });
  }
  for(const size of name==='mobile'?[390,320]:[1440,1024]){
   await page.setViewportSize({width:size,height:viewport.height});
   const layout=await groupLayout();
   assert.ok(layout.ratio>=.5 && layout.nameWidth>=75 && layout.rowHeight<=94 && !layout.overflow,JSON.stringify(layout));
  }
  await page.setViewportSize(viewport);
  await page.screenshot({path:'event-qa-'+name+'-europe.png'});
  await page.evaluate(()=>{
   const c=state.career,l=careerLeague(c),f=c.fixtures.find(x=>x.home===c.clubId||x.away===c.clubId);
   const pick=id=>byClub(id).players.find(p=>p.portrait&&p.position!=='GK')||byClub(id).players[0];
   const h=pick(f.home),a=pick(f.away);
   const row=(p,goals)=>FIFOSRatings.fields.map(k=>({id:p.id,position:p.position,minutes:90,rating:8.2,goals,assists:1,shots:3,onTarget:2}[k]??0));
   const fixture={...f,homeGoals:2,awayGoals:1,report:{ratings:{version:1,home:[row(h,2)],away:[row(a,1)]}}};
   const oldMode=state.statMode,oldMetric=state.statMetric,oldClub=state.statClub;
   state.statMode='rank';state.statMetric='goals';state.statClub='all';
   const content=statsPanel({...c,fixtures:[fixture]},l);
   Object.assign(state,{statMode:oldMode,statMetric:oldMetric,statClub:oldClub});
   document.querySelector('.career-content').innerHTML='<div class="career-menu-view menu-records">'+content+'</div>';
  });
  const portrait=page.locator('.record-leader .squad-portrait');
  await portrait.waitFor();
  await page.waitForFunction(()=>document.querySelector('.record-leader .squad-portrait img')?.naturalWidth>0);
  const portraitLayout=await portrait.evaluate(p=>{
   const s=getComputedStyle(p),r=p.getBoundingClientRect(),card=p.parentElement.getBoundingClientRect(),ratio=parseFloat(s.aspectRatio.split('/')[0])/parseFloat(s.aspectRatio.split('/')[1]||'1');
   return {width:r.width,height:r.height,ratio,top:r.top-card.top,bottom:card.bottom-r.bottom,radius:s.borderTopLeftRadius,overflow:p.parentElement.scrollWidth>p.parentElement.clientWidth+1};
  });
  assert.ok(portraitLayout.width>=68&&Math.abs(portraitLayout.width/portraitLayout.height-portraitLayout.ratio)<.06&&portraitLayout.top>=8&&portraitLayout.bottom>=8&&portraitLayout.radius==='0px'&&!portraitLayout.overflow,JSON.stringify(portraitLayout));
  await page.screenshot({path:'event-qa-'+name+'-records.png'});
  await page.evaluate(()=>render());
  await page.locator('.career-all').click();
  await page.locator('.career-map [data-tab=overview]').click();
  await page.locator('[data-action="simulate"]').click({timeout:30000});
  await page.locator('.pm-fixture-label .matchday-label').waitFor({state:'visible',timeout:30000});
  const tracking=await page.locator('.pm-fixture-label .matchday-label').evaluate(el=>{const s=getComputedStyle(el);return parseFloat(s.letterSpacing)/parseFloat(s.fontSize)});
  assert.ok(tracking>=.099,'MATCHDAY tracking >= 10%');
  assert.ok(await page.locator('.pm-fixture-label').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const teamTracking=await page.locator('.pm-team-hero h2').first().evaluate(el=>{const s=getComputedStyle(el);return parseFloat(s.letterSpacing)/parseFloat(s.fontSize)});
  assert.ok(teamTracking>=-.02,'Team name tracking is not overly compressed');
  await page.screenshot({path:'event-qa-'+name+'-matchday.png'});
  await page.locator('[data-action="prematch-next"]').click();
  const cardName=page.locator('.pm-player-slot .fe-card .card-name strong').first();
  await cardName.waitFor({state:'visible'});
  assert.ok(await cardName.evaluate(el=>{const spacing=getComputedStyle(el).letterSpacing;return spacing==='normal'||parseFloat(spacing)===0;}),'Player name tracking is natural');
  await page.screenshot({path:'event-qa-'+name+'-lineup.png'});
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PC/mobile event UI and local career reward persistence passed.');
}finally{await browser.close();}
