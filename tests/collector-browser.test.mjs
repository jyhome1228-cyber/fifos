import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.env.COLLECTOR_QA_DEVICE==='mobile',base=(process.env.COLLECTOR_QA_URL||'http://127.0.0.1:8765').replace(/\/$/,'');
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
const click=s=>page.locator(s).click({timeout:30000}),button=s=>page.getByRole('button',{name:s,exact:true}).click({timeout:30000});
const photo=s=>page.screenshot({path:'collector-'+(mobile?'mobile':'pc')+'-'+s+'.png'});
const width=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow');
const menu=async()=>{await click('.career-nav [data-open-menu]');await click('dialog.career-map [data-tab="legend-catalog"]');await page.locator('.legend-catalog-grid').waitFor({timeout:45000});};
const checkCard=async(kind, name)=>{
 const cards=page.locator('.legend-catalog-grid .fe-card[data-edition="'+kind+'"]');
 const card=(name?cards.filter({hasText:name}):cards).first();
 await card.waitFor();await card.scrollIntoViewIfNeeded();
 assert.ok(await card.evaluate(async e=>{const images=[...e.querySelectorAll('img')];for(const i of images)await i.decode();return images.length===2&&images.every(i=>i.naturalWidth>0)&&getComputedStyle(e).getPropertyValue('--collector-edge').trim().length>0&&e.getBoundingClientRect().width>90;}));
 const visual=await card.evaluate(e=>{
  const w=e.getBoundingClientRect().width, art=e.querySelector('.card-frame'), rating=e.querySelector('.card-rating strong'), badge=e.querySelector('.card-edition-mark'), portrait=e.querySelector('.card-portrait');
  return {frame:getComputedStyle(art).display,rating:parseFloat(getComputedStyle(rating).fontSize)/w,badge:badge.getBoundingClientRect().width/w,mask:getComputedStyle(portrait).maskImage,series:e.dataset.series,portrait:portrait.getBoundingClientRect().width/w,asset:badge.getAttribute("src"),filter:getComputedStyle(portrait).filter};
 });
 assert.equal(visual.frame,'none','premium card must not show the duplicate generic frame');
 assert.ok(visual.rating>=.15&&visual.rating<=.20,'rating should leave the portrait space');
 assert.ok(visual.badge>=.18&&visual.badge<=.21,'edition badge should remain compact');
 assert.ok(visual.asset.endsWith('/collector-'+visual.series+'.svg'),'each series uses its own cast badge');
 assert.ok(visual.portrait>=.86&&visual.portrait<=.93,'portrait must have room above the head');
 assert.equal(visual.filter,'none','do not erase hair or white shirts with a global luminance filter');
 assert.equal(await card.locator('canvas.collector-matte-canvas').count(),0);
};
try{
 await page.goto(base+'/game/',{waitUntil:'domcontentloaded'});
 const local=page.locator('[data-account-action="local"]'),start=page.locator('[data-action="new"]').first();
 await local.or(start).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click();
 await start.click({timeout:45000});await page.locator('#manager').fill('컬렉터 QA');
 await button('프로필 선택');await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await page.locator('.onboarding-step-1 [data-action=next]').click();await page.locator('[data-club]').first().waitFor({timeout:30000});
 assert.equal(await page.evaluate(()=>state.league),'ENG3');
 await page.getByRole('button',{name:/애슈본 FC/}).click();await button('이 구단 선택');await button('커리어 시작');
 await page.waitForFunction(()=>state.page==='dashboard'&&state.career?.welcomeTour?.step===0,null,{timeout:45000});
 assert.equal(await page.evaluate(()=>state.career.clubId),'ENG3-A');
 // First-session guidance is inline. Navigate through the current career menu.
 await click('.career-nav [data-open-menu]');await click('dialog.career-map [data-tab="lineup"]');
 const dismiss=page.locator('.menu-lineup .coach-guide [data-onboard-tour="done"]');
 if(await dismiss.isVisible())await dismiss.click();
 await click('.menu-lineup .lf-kickers > summary');
 const keys=['penalty','freekick','corner'];
 const chosen=await page.evaluate(()=>{
  const t=byClub(state.career.clubId),p=editorPlan(state.career,t);
  return p.ids.slice(1).filter((id,i)=>p.bench.some(x=>lineup.fit(t.players.find(q=>q.id===x),lineup.slots(p.formation)[i+1].position))).slice(0,3);
 });
 assert.equal(chosen.length,3);
 for(const [i,key] of keys.entries()){
  const d=page.locator('.fe-kickers details').nth(i);
  await d.locator('summary').click();await d.locator('[data-kicker-id="'+chosen[i]+'"]').click();
 }
 await width();await photo('kickers');
 const saved=await page.evaluate(()=>core.read(careerStorage()).find(x=>x.id===state.career.id).setPieceTakers);
 assert.deepEqual(keys.map(k=>saved[k]),chosen);
 await menu();assert.match(await page.locator('.legend-catalog-head').innerText(),/0 \/ 418/);
 assert.match(await page.locator('.legend-catalog-summary').innerText(),/148명/);
 assert.match(await page.locator('.legend-catalog-summary').innerText(),/270명/);
 const reference=new Map(),seen=new Set(),slots=new Set();
 for(let i=0;i<18;i++){
  const grid=page.locator('.legend-catalog-grid');
  const rows=await grid.locator('[data-legend-profile]').evaluateAll(async cards=>Promise.all(cards.map(async card=>{
   const img=card.querySelector('.pack-face img'),art=card.querySelector('.fe-card'),portrait=card.querySelector('.card-portrait');
   img.loading='eager';await img.decode();
   const rect=portrait.getBoundingClientRect(),a=art.getBoundingClientRect();
   if(!img.src.includes('portrait418')||!getComputedStyle(art).backgroundImage.includes('gradient')||getComputedStyle(portrait).backgroundColor!=='rgb(255, 255, 255)'||rect.top-a.top<a.height*.14||rect.width<60)throw Error('portrait '+card.dataset.legendProfile+' '+img.src);
   return [card.dataset.legendProfile,img.src+'|'+img.style.left+'|'+img.style.top];
  })));
  for(const [id,slot] of rows){reference.set(id,slot);seen.add(id);slots.add(slot)}
  await width();
  if(i<17)await click('.legend-catalog-pages button:last-child');
 }
 console.log('studio audit',base,seen.size,slots.size);assert.equal(seen.size,418);assert.equal(slots.size,418);
 await click('[data-legend-series="ballon"]');await checkCard('legend');await width();await photo('legend');
 await page.locator('.legend-catalog-card').first().click();await page.locator('.legend-profile-dialog[open] .fe-card[data-edition="legend"]').waitFor();await photo('legend-profile');await click('[data-legend-close]');
 for(const series of ['legend','red','lost-nations','moment']){
  await click('[data-legend-series="'+series+'"]');await checkCard('legend');await width();await photo(series);
  if(series==='lost-nations'){
   const cards=page.locator('.legend-catalog-grid .fe-card');
   for(const card of await cards.all())await card.evaluate(async e=>{for(const img of e.querySelectorAll('img')){img.loading='eager';await img.decode()}});
   await page.locator('.legend-catalog-grid').screenshot({path:'collector-'+(mobile?'mobile':'pc')+'-headroom.png'});
  }
 }
 await click('[data-legend-series="pioneers"]');await checkCard('legend','윌리엄 애시퍼드');await photo('pioneers-feathered');
 await click('[data-legend-series="star-challenger"]');await checkCard('challenger');
 assert.match(await page.locator('.legend-catalog-result').innerText(),/270명/);await width();await photo('star');
 assert.equal(await page.locator('[data-legend-club] option').count(),16);
 await page.locator('[data-legend-club]').selectOption('SC-01');assert.equal(await page.locator('.legend-catalog-card').count(),18);
 await page.locator('.legend-catalog-card').first().click();await page.locator('.legend-profile-dialog[open] .fe-card[data-edition="challenger"]').waitFor();
 assert.match(await page.locator('.legend-profile-meta').innerText(),/소속 구단/);await photo('star-profile');await click('[data-legend-close]');
 await page.locator('[data-legend-owned]').check();assert.equal(await page.locator('.legend-catalog-card').count(),0);await page.locator('[data-legend-owned]').uncheck();
 await page.locator('[data-legend-club]').selectOption('all');
 // Exercise the shipped renderers with isolated fixtures, without buying 418 packs.
 const audit=await page.evaluate(async entries=>{
  const source=new Map(entries),s=state.career,t=byClub(s.clubId),l=careerLeague(s);
  const plan=editorPlan(s,t),growth=FIFOSGrowth.ledger(s);
  const host=document.createElement('div');
  document.querySelector('.legend-catalog-grid').parentElement.before(host);
  const counts={},errors=[],ids=new Set();
  const style=document.createElement('style');
  style.textContent='[data-portrait-audit] *{animation:none!important;transition:none!important}';
  host.dataset.portraitAudit='';document.head.append(style);
  try{
   for(const raw of packPlayers.filter(p=>FIFOSPlayerCards.edition(p))){
    const p={...raw,specialOrigin:'pack'},id=p.id;
    ids.add(id);
    const reveal={playerId:id,packId:p.collection==='star-challenger'?'star-challenger':'legendary'};
    async function check(label,selector,mini=false){
     const card=host.querySelector(selector),tile=card?.querySelector('.pack-face'),img=tile?.querySelector('img');
     if(!img)throw Error(label+' missing '+id+' '+host.innerText.slice(0,80));
     img.loading='eager';await img.decode();
     const a=card.getBoundingClientRect(),b=tile.getBoundingClientRect(),c=img.getBoundingClientRect();
     const key=img.src+'|'+img.style.left+'|'+img.style.top;
     const valid=source.get(id)===key&&getComputedStyle(tile).overflow==='hidden'&&
      b.width>15&&Math.abs(b.width-b.height)<1&&b.left>=a.left-1&&b.right<=a.right+1&&
      b.top>=a.top-1&&b.bottom<=a.bottom+1&&
      [c.width/b.width,c.height/b.height,(b.left-c.left)/b.width,(b.top-c.top)/b.height].every(n=>Math.abs(n-Math.round(n))<.025)&&
      Math.abs(c.width/b.width-parseFloat(img.style.width)/100)<.025&&
      (mini||((b.top-a.top)/a.height>.13&&getComputedStyle(card).backgroundImage.includes('gradient')&&getComputedStyle(tile).backgroundColor==='rgb(255, 255, 255)'));
     if(!valid&&errors.length<10)errors.push({id,label,key,expected:source.get(id),a:a.toJSON(),b:b.toJSON(),c:c.toJSON()});
     counts[label]=(counts[label]||0)+Number(valid);
    }
    for(const phase of ['opening','revealed']){
     host.innerHTML=packPanel(s,true,{...reveal,phase});
     const dialog=host.querySelector('dialog');if(!dialog)throw Error(host.innerText);
     dialog.showModal();
     await check(phase,'.fe-card[data-series]');
     dialog.close();
    }
    host.innerHTML='<section class="squad-workspace squad-board-workspace"><div class="sq-desk">'+squadSelection(s,t,p,plan,growth)+
      '<div class="squad-board-grid">'+squadBoardRow(s,p,t,plan,true,0)+'</div></div><dialog class="squad-dialog" id="squad-player-dialog"></dialog></section>';
    await check('squad','.sq-hero-card .fe-card');
    await check('row','.squad-board-photo',true);
    const detail=host.querySelector('dialog');
    detail.innerHTML=squadDetail(s,l,t,p,plan);detail.showModal();
    await check('detail','.profile-card-stage .fe-card');detail.close();
    host.innerHTML=FEStars.view(s,{...t,players:[p]},packPlayers,base);
    await check('upgrade','.su-hero .fe-card');
    await check('upgradeRow','.su-roster .fe-card',true);
   }
  }finally{host.remove();style.remove()}
  return {counts,errors,total:ids.size};
 },Array.from(reference));
 console.log('portrait matrix',JSON.stringify(audit));
 assert.equal(audit.total,418);assert.deepEqual(audit.errors,[]);
 for(const n of Object.values(audit.counts))assert.equal(n,418);
 // Historical acquisitions still have to render and register after shop retirement.
 // Use a local test career with a previously acquired challenger card.
 await page.evaluate(()=>{
  if(accountMode!=="local")throw Error("local career required");
  const c=state.career,p=packPlayers.find(x=>x.collection==="star-challenger");
  const record={cardId:"card-1",playerId:p.id,priceVersion:3,packId:"star-challenger",cost:200,openedAt:new Date().toISOString()};
  const next={...c,giftTickets:(c.giftTickets||0)+200,specialPacks:{version:1,spent:200,owned:[p.id],history:[record]}};
  FIFOSPlayerPacks.ledger(next,packPlayers);
  core.update(careerStorage(),c,next);state.career=next;state.tab="cards";render();
  playPackReveal(p,{...record,phase:"opening",instant:true});
 });
 await page.locator('#pack-reveal[open] .fe-card[data-edition="challenger"]').first().waitFor({timeout:30000});
 await page.locator('#pack-reveal[open] [data-pack-close]').last().waitFor({timeout:30000});await photo('reward');
 let source;
 async function inspect(label,selector){
  const card=page.locator(selector).first();
  await card.scrollIntoViewIfNeeded();
  const frame=await card.evaluate(async el=>{
   const face=el.querySelector('.pack-face'),img=face.querySelector('img');
   await img.decode();
   const a=el.getBoundingClientRect(),b=face.getBoundingClientRect(),c=img.getBoundingClientRect();
   return {source:[img.currentSrc,img.style.left,img.style.top],square:b.width/b.height,
    head:(b.top-a.top)/a.height,edge:(b.right-a.right),size:b.width,
    clipped:getComputedStyle(face).overflow==='hidden',
    aligned:[(b.left-c.left)/b.width,(b.top-c.top)/b.height].every(n=>Math.abs(n-Math.round(n))<.02)};
  });
  console.log(label,frame);await photo(label);await width();
  assert.ok(frame.source[0].includes('portrait418')&&frame.size>25&&frame.clipped&&frame.aligned&&Math.abs(frame.square-1)<.02&&frame.edge<=1,label);
  if(label!=='row')assert.ok(frame.head>.13,label+' headroom');
  source??=frame.source;assert.deepEqual(frame.source,source);
 }
 await inspect('award','#pack-reveal[open] .fe-card[data-series]');
 const id=await page.locator('#pack-reveal [data-pack-register]').first().getAttribute('data-pack-register');
 await click('#pack-reveal [data-pack-register]');
 await click('[data-pack-register-confirm]');
 await inspect('squad','.sq-hero-card .fe-card[data-series]');
 const row=page.locator('[data-squad-select="'+id+'"] .squad-board-photo');
 if(await row.isVisible())await inspect('row','[data-squad-select="'+id+'"] .squad-board-photo');
 await click('.sq-hero-card');
 await inspect('detail','.profile-card-stage .fe-card[data-series]');
 await click('.squad-close:visible');
 // The upgrade renderer is checked above for all cards. Its menu was retired.
 await menu();await click('[data-legend-series="star-challenger"]');
 if(!await page.locator('[data-legend-owned]').isChecked())await page.locator('[data-legend-owned]').check();
 assert.equal(await page.locator('.legend-catalog-card').count(),1);
 assert.match(await page.locator('.legend-card-status').innerText(),/선수단 등록/);
 assert.match(await page.locator('.legend-catalog-head').innerText(),/1 \/ 418/);
 await checkCard('challenger');await width();await photo('owned');
 const results=await page.evaluate(()=>{
  const result={assigned:{},fallback:{}},c=state.career,l=leagues.find(x=>x.id===c.leagueId);
  for(let i=0;i<32;i++){
   const s=live.create({...c,id:'collector-replay-v2-'+i},l,state.tactic,false,false);
   function check(target,sub){
    for(const row of s.frames.slice(sub?2:0))for(const frame of row){
     const h=frame.release,k=h?.restart;
     // A headed finish also carries the corner origin for scoring. Only the delivery is the kick.
     if(k==='corner'&&h.kind!=='pass')continue;
     if(!['penalty','freekick','corner'].includes(k)||!s.team.players.some(p=>p.id===h.playerId))continue;
     const chosen=c.setPieceTakers[k];if(!sub&&s.fixture.report.incidents.some(e=>e.type==='red'&&e.playerId===chosen&&e.minute<=frame.minute))continue;
     if(sub? h.playerId===chosen : h.playerId!==chosen)throw Error('Wrong release '+JSON.stringify({k,chosen,actual:h.playerId,sub}));
     target[k]??={minute:frame.minute,id:h.playerId,chosen,match:i};
    }
   }
   check(result.assigned,false);
   s.paused=true;s.minute=1;
   for(const id of Object.values(c.setPieceTakers)){
    const idx=s.plan.ids.indexOf(id);if(idx<1)continue;
    const incoming=s.plan.bench.find(x=>lineup.fit(s.team.players.find(q=>q.id===x),lineup.slots(s.plan.formation)[idx].position));
    if(incoming)live.substitute(s,idx,incoming);
   }
   if(Object.values(c.setPieceTakers).every(id=>!s.plan.ids.includes(id)))check(result.fallback,true);
   if(Object.values(result).every(x=>Object.keys(x).length===3))break;
  }
  return result;
 });
 console.log('release audit',JSON.stringify(results));
 for(const row of Object.values(results))assert.equal(Object.keys(row).length,3);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({base,device:mobile?'mobile':'pc',total:418,legend:148,challenger:270,clubFilters:15,legacyRegistered:1,passed:true}));
}finally{await photo('final').catch(()=>{});await browser.close();}
