import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const errors=[];
const count=async(page,id)=>Number((await page.locator(id).textContent()).replace(/[^0-9]/g,''));
const geometry=async(page,w)=>{const m=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(m.scroll<=m.viewport+1,JSON.stringify({w,...m}));};
// Dutch clubs expand independently. Check the catalogue against the published
// squads, including every reserve, even while some clubs still have 18 players.
async function rosters(request){
 const teams=[];
 for(const [country,tiers] of Object.entries({england:4,france:4,germany:4,italy:4,spain:2,netherlands:1})){
  for(let i=1;i<=tiers;i++){
   const url=base+'/data/'+country+'-division-'+i+'.json';
   const response=await request.get(url);
   assert.ok(response.ok(),url);
   teams.push(...(await response.json()).teams);
  }
 }
 assert.equal(teams.length,338);
 assert.equal(new Set(teams.map(t=>t.id)).size,teams.length);
 const players=teams.flatMap(t=>t.players);
 assert.equal(new Set(players.map(p=>p.id)).size,players.length);
 const dutch=teams.filter(t=>t.id.startsWith('NED1-'));
 assert.equal(dutch.length,16);
 const amstel=dutch.find(t=>t.id==='NED1-A');
 assert.equal(amstel.players.length,27);
 return {all:players.length,ned:dutch.flatMap(t=>t.players).length,amstel,ashbourne:teams.find(t=>t.id==='ENG3-A')};
}
try{
 const source=await browser.newContext();
 const expected=await rosters(source.request);
 await source.close();
 for(const w of [2048,1440,1280,1200,1024,768,390,320]){
 const page=await browser.newPage({viewport:{width:w,height:920},reducedMotion:'reduce',isMobile:w<=390,hasTouch:w<=390});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(base+'/database/#clubs/ENG3');
 await page.locator('.club-card').first().waitFor();
 assert.equal(await count(page,'#club-count'),18);
 await geometry(page,w);
 await page.locator('#club-search').evaluate(el=>{el.value='애슈본 FC';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await count(page,'#club-count'),1);
 await page.locator('.club-card').first().click();
 await page.locator('#club-roster .pitch-node').first().waitFor();
 assert.equal(await page.locator('.pitch-node').count(),11);
 assert.equal(await page.locator('#roster-results .player-card[data-player]').count(),27);
 assert.equal(await page.locator('.pitch-node .portrait').first().evaluate(a=>getComputedStyle(a).borderRadius),'0px');
 await geometry(page,w);
 await page.locator('#roster-results .player-card[data-player]').first().click();
 await page.locator('#player-dialog[open]').waitFor();
 assert.match(page.url(),/#player\/ENG3-A-/);
 assert.ok(await page.locator('#player-detail-name').textContent());
 await geometry(page,w);
 await page.locator('#close-player').click();
 await page.locator('#player-dialog[open]').waitFor({state:'hidden'});
 await page.waitForURL('**/#club/ENG3-A');
 await page.goto(base+'/database/#player/ENG3-A-01');
 await page.locator('#player-dialog[open]').waitFor();
 assert.equal(await page.locator('#player-detail-name').textContent(),'캘럼 웨스터데일');
 await page.locator('#close-player').click();
 await page.locator('#player-dialog[open]').waitFor({state:'hidden'});
 await page.waitForURL('**/#players/ENG3');
 await page.locator('#player-club').selectOption('ENG3-A');
 assert.equal(await count(page,'#player-count'),27);
 await page.locator('#position').selectOption('GK');
 const t=expected.ashbourne;
 assert.equal(await count(page,'#player-count'),t.players.filter(p=>p.position==='GK').length);
 await page.locator('#player-nationality').selectOption(t.players[0].nationality);
 await page.locator('#player-ovr').selectOption('60');
 assert.equal(await count(page,'#player-count'),t.players.filter(p=>p.position==='GK'&&p.nationality===t.players[0].nationality&&p.overall>=60&&p.overall<70).length);
 await page.locator('[data-view-scope="players"][data-player-view="table"]').click();
 await page.locator('#player-results tbody tr').first().waitFor();
 await geometry(page,w);
 await page.locator('#player-search').evaluate(el=>{el.value='zzzz-no-match';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await count(page,'#player-count'),0);
 await page.locator('.directory-empty [data-reset-directory]').click();
 assert.equal(await count(page,'#player-count'),expected.all);
 assert.equal(await page.locator('#player-results tbody tr').count(),10);
 await page.locator('[data-view-scope="players"][data-player-view="cards"]').click();
 const columns=await page.locator('#player-results .player-card-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length);
 assert.equal(columns,w>=1280?10:w>=1200?8:w>1150?6:w>850?5:w>620?4:2);
 // Cards fill four rows at each responsive breakpoint. The table above still uses ten rows.
 const checkCardPage=async()=>{
  const cards=page.locator('#player-results .player-card');
  assert.equal(await cards.count(),columns*4);
  const ids=await cards.evaluateAll(items=>items.map(item=>item.dataset.player));
  assert.equal(new Set(ids).size,columns*4);
  assert.equal(await cards.evaluateAll(items=>new Set(items.map(item=>item.offsetTop)).size),4);
  return ids;
 };
 const firstPage=await checkCardPage();
 await page.locator('#pagination [data-page="1"]').click();
 const secondPage=await checkCardPage();
 assert.ok(secondPage.every(id=>!firstPage.includes(id)));
 await page.locator('#pagination [data-page="-1"]').click();
 assert.deepEqual(await checkCardPage(),firstPage);
 await geometry(page,w);
 if(w===1440||w===390) await page.screenshot({path:'directory-qa-'+w+'.png',fullPage:true});
 await page.goto(base+'/database/#rivals/ENG3');
 await page.locator('.rival-card').first().waitFor();
 assert.ok(await count(page,'#rival-count')>0);
 await page.locator('#rival-search').evaluate(el=>{el.value='zzzz-no-match';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await count(page,'#rival-count'),0);
 await page.locator('.directory-empty [data-reset-directory]').click();
 assert.ok(await count(page,'#rival-count')>0);
 await geometry(page,w);
 await page.goto(base+'/database/#leagues/ENG3');
 await page.locator('.league-panel').first().waitFor();
 assert.equal(await page.locator('.league-panel tbody tr').count(),18);
 await geometry(page,w);
 // Regression: NED1 uses its compact schema without a rivalries array.
 await page.goto(base+'/database/#players/NED');
 await page.locator('#player-results .player-card[data-player]').first().waitFor();
 assert.equal(await count(page,'#player-count'),expected.ned);
 await geometry(page,w);
 await page.goto(base+'/database/#clubs/NED');
 await page.locator('.club-card').first().waitFor();
 assert.equal(await page.locator('#club-search').inputValue(),'');
 assert.equal(await count(page,'#club-count'),16);
 await page.locator('.club-card[href="#club/NED1-A"]').click();
 await page.locator('#club-roster .pitch-node').first().waitFor();
 const rosterIDs=await page.locator('#roster-results .player-card[data-player]').evaluateAll(cards=>cards.map(c=>c.dataset.player));
 assert.deepEqual(rosterIDs.sort(),expected.amstel.players.map(p=>p.id).sort());
 assert.match(await page.locator('.hero-meta').textContent(),/1919/);
 assert.ok((await page.locator('#club-history').textContent()).includes('암스테르담'));
 await page.locator('#roster-results .player-card[data-player]').first().click();
 await page.locator('#player-dialog[open]').waitFor();
 assert.ok(await page.locator('#player-detail-name').textContent());
 await page.locator('#close-player').click();
 await page.locator('#player-dialog[open]').waitFor({state:'hidden'});
 await geometry(page,w);
 await page.goto(base+'/database/#leagues/NED1');
 await page.locator('.league-panel').first().waitFor();
 assert.equal(await page.locator('.league-panel tbody tr').count(),16);
 assert.match(await page.locator('.league-panel .rules').textContent(),/승강제 없음/);
 await geometry(page,w);
 await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log('Directory: eight widths, 338 clubs,',expected.all,'players including',expected.ned,'in the Netherlands. Search, combined filters, detail deep link, 11-player pitch, roster, rival search, league and overflow checks passed.');
}finally{await browser.close()}
