import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const slugs=['first-season','reading-the-match','five-card-trade','world-of-rivalries'];
const browser=await chromium.launch({headless:true});
const overflows=async page=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
async function goto(page,path){const r=await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.ok(r?.ok(),path+' '+r?.status());}
async function ensureImages(page,selector){
 const imgs=page.locator(selector);
 for(let i=0;i<await imgs.count();i++){
  const img=imgs.nth(i);
  await img.scrollIntoViewIfNeeded();
  await img.evaluate(el=>el.decode().catch(()=>{}));
  assert.ok(await img.evaluate(el=>el.naturalWidth>0),await img.getAttribute('src'));
 }
}
async function common(page){
 assert.equal(await page.locator('.fe-nav-top a').count(),5);
 assert.equal(await page.locator('.fe-nav-top a').filter({hasText:'매거진'}).count(),1);
 assert.equal(await page.locator('.fe-mega-grid .fe-nav-column').count(),5);
 assert.equal(await page.locator('.fe-footer-grid h2').filter({hasText:'매거진'}).count(),1);
 assert.ok(await page.locator('.fe-site-header').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
}
try{
 for(const w of [1440,1024,768,390,320]){
  const page=await browser.newPage({viewport:{width:w,height:900},reducedMotion:'reduce',isMobile:w<=390,hasTouch:w<=390});
  const pageErrors=[];page.on('pageerror',e=>pageErrors.push(String(e)));
  await goto(page,'/');
  await common(page);
  assert.equal(await page.locator('.portal-magazine-list a').count(),3);
  assert.ok(await overflows(page)<=1,'home overflow '+w);
  const toggle=page.locator('.fe-site-menu');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  const menu=page.locator('.fe-mega');
  await menu.waitFor({state:'visible'});
  assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'menu overflow '+w);
  const destination=menu.getByRole('link',{name:'매거진 전체',exact:true});
  await destination.click();
  await page.waitForURL('**/magazine/');
  await common(page);
  assert.equal((await page.locator('.fe-nav-top a.is-current').textContent()).trim(),'매거진');
  assert.equal((await page.locator('main h1').textContent()).trim(),'매거진');
  assert.equal(await page.locator('.mag-card-grid .mag-card').count(),3);
  assert.ok(await overflows(page)<=1,'magazine index overflow '+w);
  await ensureImages(page,'.mag-lead-image img,.mag-card-image img');
  await page.evaluate(()=>scrollTo(0,0));
  if(w===1440||w===390)await page.screenshot({path:'magazine-qa-'+w+'-index.png',fullPage:true});
  await page.locator('.mag-lead').click();
  await page.waitForURL('**/magazine/first-season/');
  for(const slug of (w===1440||w===390?slugs:['first-season'])){
   if(!page.url().endsWith('/'+slug+'/'))await goto(page,'/magazine/'+slug+'/');
   await common(page);
   assert.equal(await page.locator('.mag-article-body>section').count(),3);
   assert.equal(await page.locator('.mag-card-grid .mag-card').count(),3);
   assert.ok(await overflows(page)<=1,'article overflow '+w+' '+slug);
   assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://forzaeleven.com/magazine/'+slug+'/');
   await ensureImages(page,'.mag-article-image img');
   const primary=await page.locator('.mag-article-links .mag-primary').getAttribute('href');
   const target=new URL(primary,page.url());
   assert.ok((await page.request.get(target.href.split('#')[0])).ok());
   if(w===390&&slug==='first-season')await page.screenshot({path:'magazine-qa-'+w+'-article.png',fullPage:true});
  }
  await page.locator('.mag-secondary').click();
  await page.waitForURL('**/magazine/');
  assert.deepEqual(pageErrors,[]);
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:1280,height:850}});
 for(const path of ['/notices/','/events/','/updates/','/guide/','/database/','/support/']){
  await goto(page,path);await common(page);
  const href=await page.locator('.fe-nav-top a').filter({hasText:'매거진'}).getAttribute('href');
  assert.equal(new URL(href,page.url()).pathname,'/magazine/');
 }
 await page.close();
 console.log('Magazine links, full shared navigation, images and responsive article layouts passed (320–1440px).');
}finally{await browser.close();}
