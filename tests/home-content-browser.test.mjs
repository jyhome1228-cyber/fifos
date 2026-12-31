import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
// Only include divisions that are live on the portal, not staged squads.
const countries=[['ENG',[20,24,18,18]],['GER',[18,18,16,16]],['FRA',[18,18,16,16]],['ITA',[20,16,16,16]],['ESP',[20,18]],['NED',[16]]];
const errors=[];
async function open(page){
 page.on('pageerror',e=>errors.push(String(e)));
 const res=await page.goto(base+'/',{waitUntil:'domcontentloaded'});
 assert.ok(res?.ok());
 await page.locator('.home-world .clubs a').first().waitFor();
}
async function geometry(page,width){
 const model=await page.locator('.home-content').evaluate(el=>{
  const panels=[...el.querySelectorAll('.portal-panel')],bad=[...el.querySelectorAll('.home-note-copy,.home-note strong,.home-note time,.home-guide .fe-scene:not([hidden]) a,.home-magazine-lead,.portal-magazine-list a,.clubs a,.world-actions a,.help-links a')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>({text:e.textContent.slice(0,40),scroll:e.scrollWidth,client:e.clientWidth}));
  const panelOverflow=panels.filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.id);
  const cta=Math.min(...[...el.querySelectorAll('.home-world .countries button,.home-world .filters select,.home-world .world-actions a')].map(e=>e.getBoundingClientRect().height));
  const lead=el.querySelector('.home-magazine-lead'),list=el.querySelector('.portal-magazine-list'),guide=el.querySelector('.fe-scene:not([hidden]) a'),news=el.querySelector('.home-news');
  return {overflow:document.documentElement.scrollWidth-innerWidth,bad,panelOverflow,cta,lead:lead.getBoundingClientRect().toJSON(),list:list.getBoundingClientRect().toJSON(),guide:guide.getBoundingClientRect().toJSON(),news:news.getBoundingClientRect().toJSON()};
 });
 assert.ok(model.overflow<=1&&!model.bad.length&&!model.panelOverflow.length&&model.cta>=44,JSON.stringify({width,...model}));
 if(width<=760)assert.ok(model.lead.bottom<=model.list.top+1);
 else assert.ok(model.lead.right<=model.list.left+1);
}
async function actualBoard(page,dir){
 const res=await page.request.get(base+'/'+dir+'/');assert.ok(res.ok());
 const html=await res.text();
 return page.evaluate(html=>[...new DOMParser().parseFromString(html,'text/html').querySelectorAll('.board-list .note')].map(n=>({id:n.id,title:n.querySelector('.note-title strong').textContent.trim(),date:n.querySelector('time').dateTime})).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3),html);
}
try{
 for(const w of [1440,1280,1024,768,760,390,320]){
  const page=await browser.newPage({viewport:{width:w,height:900},reducedMotion:'reduce',isMobile:w<=390,hasTouch:w<=390});
  await open(page);
  assert.equal(await page.locator('.portal-quick').count(),0);
  assert.equal(await page.locator('.portal-event-links a').count(),4);
  assert.equal(await page.locator('.home-news').count(),2);
  assert.equal(await page.locator('.home-guide .fe-scene a').count(),4);
  for(const choice of await page.locator('.fe-switch button').all()){
   await choice.click();
   const scene=page.locator('.fe-scene:visible');
   assert.equal(await scene.getAttribute('id'),await choice.getAttribute('aria-controls'));
   const img=scene.locator('img');await img.scrollIntoViewIfNeeded();await img.evaluate(e=>e.decode());
   assert.ok(await img.evaluate(e=>e.naturalWidth>0));
   await geometry(page,w);
  }
  await page.locator('.fe-switch button').first().click();
  assert.equal(await page.locator('.home-magazine-grid a').count(),4);
  assert.equal(await page.locator('.home-help .help-links a').count(),4);
  assert.deepEqual(await page.locator('.home-content .portal-panel').evaluateAll(nodes=>nodes.map(n=>n.id)),['notices','updates','guide','magazine','world','help']);
  for(const dir of ['notices','updates']){
   const expected=await actualBoard(page,dir);
   const sel='#latest-'+dir+' .home-note';
   await page.waitForFunction(({sel,expected})=>JSON.stringify([...document.querySelectorAll(sel)].map(a=>({id:new URL(a.href).searchParams.get('post'),title:a.querySelector('strong').textContent,date:a.querySelector('time').dateTime})))===JSON.stringify(expected),{sel,expected});
   assert.equal(await page.locator(sel).count(),3);
   assert.equal(await page.locator(sel+'.home-note-lead p').count(),1);
  }
  for(const img of await page.locator('.home-magazine-grid img').all()){
   await img.scrollIntoViewIfNeeded();
   await img.evaluate(el=>el.decode());
   assert.ok(await img.evaluate(el=>el.naturalWidth>0));
  }
  await geometry(page,w);
  if(w===1440||w===390){
   assert.equal(await page.locator('.home-world .countries button').count(),countries.length);
   for(let c=0;c<countries.length;c++){
    await page.locator('.home-world .countries button').nth(c).click();
    const [prefix,counts]=countries[c];
    assert.equal(await page.locator('.home-world .filters select option').count(),counts.length);
    for(let d=0;d<counts.length;d++){
     await page.locator('.home-world .filters select').selectOption(String(d));
     assert.equal(await page.locator('.home-world .clubs a').count(),10);
     assert.equal(await page.locator('#club-preview-label').textContent(),'구단 미리보기 · 10 / '+counts[d]+'개 구단');
     assert.ok((await page.locator('.home-world .clubs a').first().getAttribute('href')).endsWith(prefix+(d+1)+'-A'));
     assert.ok((await page.locator('#division-directory').getAttribute('href')).endsWith(prefix+(d+1)));
     await geometry(page,w);
    }
   }
   await page.locator('.home-world .countries button').first().click();
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.screenshot({path:'home-content-qa-'+w+'.png',fullPage:true});
   const expectedUpdate=(await actualBoard(page,'updates'))[0];
   await page.locator('#latest-updates .home-note').first().click();
   await page.waitForURL('**/updates/?post=*');
   await page.locator('.reader h2').waitFor({state:'attached'});
   assert.equal((await page.locator('.reader h2').textContent()).trim(),expectedUpdate.title);
   await page.goBack({waitUntil:'domcontentloaded'});
   const expectedNotice=(await actualBoard(page,'notices'))[0];
   await page.locator('#latest-notices .home-note').first().click();
   await page.waitForURL('**/notices/?post=*');
   await page.locator('.reader h2').waitFor({state:'attached'});
   assert.equal((await page.locator('.reader h2').textContent()).trim(),expectedNotice.title);
  }
  await page.close();
 }
 const fallback=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await fallback.route('**/notices/',r=>r.abort());await fallback.route('**/updates/',r=>r.abort());
 await open(fallback);
 assert.equal(await fallback.locator('#latest-notices .home-note').count(),3);
 assert.equal(await fallback.locator('#latest-updates .home-note').count(),3);
 assert.ok((await fallback.locator('#latest-updates .home-note').first().getAttribute('href')).endsWith('?post='+(await actualBoard(fallback,'updates'))[0].id));
 await fallback.close();
 assert.deepEqual(errors,[]);
 console.log('Home content: 320–1440px, live board previews and offline fallbacks, all four magazine stories, 19 league filters, links and layout passed.');
}finally{await browser.close()}

