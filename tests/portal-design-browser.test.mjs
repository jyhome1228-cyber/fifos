import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true});
const primary=['/','/notices/','/events/','/updates/','/guide/','/database/#clubs/ENG3','/support/','/magazine/'];
const articles=['ashbourne-fc','callum-westerdale','formation-433','building-the-world','first-season','reading-the-match','five-card-trade','world-of-rivalries'].map(s=>'/magazine/'+s+'/');
const errors=[];
const widths=[1440,1024,768,390,320];
try{
 for(const width of widths){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',isMobile:width<=390,hasTouch:width<=390});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  const paths=width===1440||width===390||width===320?[...primary,...articles]:primary;
  for(const path of paths){
   const response=await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.ok(response?.ok(),path);
   if(path.startsWith('/database/'))await page.locator('.club-card').first().waitFor();
   await page.evaluate(async()=>{await document.fonts.load('400 15px "Pretendard Variable"','포르자일레븐');await document.fonts.ready;});
   const m=await page.evaluate(()=>{
    const head=document.querySelector('.fe-site-header'),css=getComputedStyle(document.body);
    const controls=[...document.querySelectorAll('.fe-site-start,.fe-site-menu,.fe-footer-play,.mag-filters button,.note-filters button,.note-search input,.mag-search-wrap input,.country-tabs button,.division-tabs button,.directory-field .field,.guide-sidebar nav a,.event-help>a')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
    const tap=controls.map(e=>({selector:e.className||e.tagName,height:e.getBoundingClientRect().height})).filter(e=>e.height<43.5);
    return {
     hasTheme:document.body.classList.contains('portal-design'),styles:[...document.querySelectorAll('link[rel=stylesheet]')].filter(x=>x.href.includes('portal-design.css')).length,
     font:css.fontFamily,fontLoaded:[...document.fonts].some(f=>f.family.includes('Pretendard Variable')&&f.status==='loaded'),
     tracking:css.letterSpacing,leading:parseFloat(css.lineHeight)/parseFloat(css.fontSize),
     canvas:getComputedStyle(document.documentElement).getPropertyValue('--site-bg').trim(),
     overflow:document.documentElement.scrollWidth-innerWidth,headerOverflow:head.scrollWidth-head.clientWidth,
     menuWidth:document.querySelector('.fe-site-menu').getBoundingClientRect().width,
     startHeight:document.querySelector('.fe-site-start').getBoundingClientRect().height,tap,
     skip:document.querySelector('.portal-skip')?.getAttribute('href'),
     mainID:document.querySelector('main')?.id,
     scroll:getComputedStyle(document.documentElement).scrollBehavior
    };
   });
   assert.ok(m.hasTheme&&m.styles===1&&m.font.includes('Pretendard Variable')&&m.fontLoaded&&m.leading>=1.5,JSON.stringify({width,path,...m}));
   assert.ok(m.overflow<=1&&m.headerOverflow<=1&&m.menuWidth>=44&&m.startHeight>=44&&!m.tap.length,JSON.stringify({width,path,...m}));
   assert.equal(m.skip,'#'+m.mainID);assert.equal(m.scroll,'auto');
   // The skip link must move focus without replacing a deep database route.
   if(path==='/'||path.startsWith('/database/')){
    const before=page.url();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.className),'portal-skip');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.tagName),'MAIN');assert.equal(page.url(),before);
    await page.locator('.fe-site-menu').focus();
    assert.ok(await page.locator('.fe-site-menu').evaluate(e=>getComputedStyle(e).outlineStyle==='solid'));
    await page.locator('.fe-site-menu').click();await page.locator('.fe-mega').waitFor({state:'visible'});
    assert.ok(await page.locator('.fe-mega').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await page.keyboard.press('Escape');assert.equal(await page.locator('.fe-site-menu').getAttribute('aria-expanded'),'false');
   }
   if((width===1440||width===390)&&['/','/events/','/updates/','/guide/','/database/#clubs/ENG3','/magazine/','/magazine/callum-westerdale/'].includes(path)){
    await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'portal-design-qa-'+width+'-'+(path==='/'?'home':path.split('/').filter(Boolean).join('-').replace(/[^a-zA-Z0-9-]/g,'-'))+'.png'});
   }
  }
  const font=await page.request.get(base+'/public/assets/fonts/PretendardVariable.woff2');
  assert.ok(font.ok()&&(await font.body()).subarray(0,4).toString()==='wOF2');
  const home=await (await page.request.get(base+'/home.css')).text();assert.ok(!home.includes('cdn.jsdelivr.net/gh/orioncactus/pretendard'));
  const game=await (await page.request.get(base+'/game/')).text();assert.ok(!game.includes('portal-design.css'));
  console.log('Shared design:',width,paths.length,'pages, self-hosted font, geometry, focus, tap targets and reduced motion passed.');
  await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
