import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const errors=[];
try{
 for(const width of [1440,390,320]){
  const p=await browser.newPage({viewport:{width,height:900},isMobile:width<761,hasTouch:width<761,reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const go=async(path)=>{const r=await p.goto(base+path,{waitUntil:'domcontentloaded'});assert.ok(r?.ok(),path);await p.evaluate(()=>document.fonts.ready);};
  const fits=async()=>{const m=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,w:innerWidth,header:document.querySelector('.fe-site-header').scrollWidth,headerWidth:document.querySelector('.fe-site-header').clientWidth}));assert.ok(m.scroll<=m.w+1&&m.header<=m.headerWidth+1,JSON.stringify(m));};
  async function control(loc){const s=await loc.evaluate(e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();return {radius:c.borderRadius,borders:['Top','Right','Bottom','Left'].map(x=>[c['border'+x+'Width'],c['border'+x+'Style']]),h:r.height,bg:c.backgroundColor};});assert.equal(s.radius,'4px',JSON.stringify(s));assert.ok(s.h>=43.5&&s.borders.every(([w,style])=>w==='1px'&&style==='solid'),JSON.stringify(s));assert.notEqual(s.bg,'rgb(206, 255, 57)');return s;}
  await go('/');await p.locator('.home-world .clubs a').first().waitFor();
  await control(p.locator('.fe-site-start'));await control(p.locator('.hero .actions .play'));await control(p.locator('.hero .actions .hero-events'));
  await p.locator('.hero .bars button').nth(1).click();await p.locator('.hero[data-slide="1"]').waitFor({state:'visible'});assert.equal(await p.locator('.hero .bars button').nth(1).getAttribute('aria-pressed'),'true');
  await p.locator('.hero .bars button').first().click();await p.locator('.hero[data-slide="0"]').waitFor({state:'visible'});
  await p.locator('.fe-site-menu').click();await p.locator('.fe-mega').waitFor({state:'visible'});await fits();await p.keyboard.press('Escape');
  const choices=p.locator('.fe-switch button');
  assert.equal(await choices.count(),4);
  for(const [i,id] of ['match-3d','match-2d','transfer','training'].entries()){
   const choice=choices.nth(i);await control(choice);await choice.click();
   assert.equal(await choice.getAttribute('aria-pressed'),'true');
   assert.equal(await p.locator('.fe-scene:visible').count(),1);
   const scene=p.locator('#show-'+id);await scene.waitFor({state:'visible'});
   const img=scene.locator('img');await img.scrollIntoViewIfNeeded();await img.evaluate(e=>e.decode());
   assert.ok(await img.evaluate(e=>e.naturalWidth>=700&&e.currentSrc.includes('/guide/images/')));
   assert.equal(await scene.locator('a').getAttribute('href'),'./guide/#'+['match','squad','growth','growth'][i]);await fits();
  }
  await choices.first().click();
  for(const img of await p.locator('.home-magazine-grid img,.home-world .clubs img').all()){await img.scrollIntoViewIfNeeded();await img.evaluate(e=>e.decode());assert.ok(await img.evaluate(e=>e.naturalWidth>0));}
  await p.evaluate(()=>scrollTo(0,0));await fits();await p.screenshot({path:'portal-ui2-'+width+'-home.png',fullPage:true});
  await go('/updates/?post=homepage-renewal-7');
  const button=p.locator('.reader .note-link').first();await button.waitFor();await control(button);await control(p.locator('.reader>a').first());await fits();
  await p.screenshot({path:'portal-ui2-'+width+'-reader.png'});
  await button.click();await p.waitForURL('**/magazine/**');await fits();
  await go('/support/?post=account');await p.locator('.reader').waitFor();await control(p.locator('.reader .note-link').first());await fits();await p.screenshot({path:'portal-ui2-'+width+'-support.png'});
  await go('/updates/');await p.locator('.note-filters button').first().waitFor();await fits();
  await p.screenshot({path:'portal-ui2-'+width+'-updates.png'});
  console.log('PORTAL_UI2',width,'passed');await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
