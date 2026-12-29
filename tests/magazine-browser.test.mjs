import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const slugs=['leicester-2016','guardiola-tactics','dortmund-yellow-wall','son-heung-min','ajax-academy','milan-derby'];
const browser=await chromium.launch({headless:true});
const overflows=async page=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
async function goto(page,path){const r=await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.ok(r?.ok(),path+' '+r?.status());}
async function ensureImages(page,selector){
 const imgs=page.locator(selector);for(const img of await imgs.all()){
  await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode().catch(()=>{}));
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
async function result(page,n){
 await page.waitForFunction(n=>Number(document.getElementById('mag-result').textContent.replace(/[^0-9]/g,''))===n&&document.querySelectorAll('[data-mag-item]:not([hidden])').length===n,n);
}
async function setSearch(page,value){await page.locator('#mag-search').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
try{
 for(const w of [1440,1024,768,390,320]){
  const page=await browser.newPage({viewport:{width:w,height:900},reducedMotion:'reduce',isMobile:w<=390,hasTouch:w<=390});
  const pageErrors=[];page.on('pageerror',e=>pageErrors.push(String(e)));
  await goto(page,'/');await common(page);
  assert.equal(await page.locator('.portal-magazine-list a').count(),3);assert.ok(await overflows(page)<=1,'home overflow '+w);
  assert.equal(await page.locator('.home-magazine-lead').getAttribute('href'),'/magazine/leicester-2016/');
  const toggle=page.locator('.fe-site-menu');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  const menu=page.locator('.fe-mega');await menu.waitFor({state:'visible'});
  assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'menu overflow '+w);
  await menu.getByRole('link',{name:'매거진 전체',exact:true}).click();await page.waitForURL('**/magazine/');
  await common(page);await page.locator('.mag-controls').waitFor();
  assert.equal((await page.locator('.fe-nav-top a.is-current').textContent()).trim(),'매거진');
  assert.equal((await page.locator('main h1').textContent()).trim(),'매거진');
  assert.equal(await page.locator('.mag-card-grid .mag-card').count(),5);await result(page,6);
  assert.ok(await overflows(page)<=1,'magazine index overflow '+w);
  await ensureImages(page,'.mag-lead-image img,.mag-card-image img');
  await page.evaluate(()=>scrollTo(0,0));
  if(w===1440||w===390)await page.screenshot({path:'magazine-qa-'+w+'-index.png',fullPage:true});
  for(const [key,n] of [['history',1],['tactics',1],['culture',1],['players',1],['business',1],['rivalry',1],['all',6]]){
   await page.locator('[data-mag-category="'+key+'"]').click();await result(page,n);
   assert.equal(await page.locator('[data-mag-category="'+key+'"]').getAttribute('aria-pressed'),'true');
   assert.ok(await overflows(page)<=1,'category overflow '+w+' '+key);
  }
  await page.locator('[data-mag-category="history"]').click();await setSearch(page,'Leicester');await result(page,1);
  assert.ok(page.url().includes('category=history')&&page.url().includes('q=Leicester'));
  await page.reload({waitUntil:'domcontentloaded'});await result(page,1);
  assert.equal(await page.locator('#mag-search').inputValue(),'Leicester');
  await setSearch(page,'does-not-exist');await result(page,0);await page.locator('.mag-empty').waitFor();
  await page.locator('[data-mag-reset]').click();await result(page,6);
  assert.ok(!new URL(page.url()).search);
  await setSearch(page,'손흥민');await result(page,1);assert.ok(await page.locator('.mag-card[href$="son-heung-min/"]').isVisible());
  await setSearch(page,'');await result(page,6);
  await page.locator('.mag-lead').click();await page.waitForURL('**/magazine/leicester-2016/');
  for(const slug of (w===1440||w===390?slugs:['leicester-2016','son-heung-min'])){
   if(!page.url().endsWith('/'+slug+'/'))await goto(page,'/magazine/'+slug+'/');
   await common(page);
   assert.equal(await page.locator('.mag-article-body>section').count(),7);
   assert.equal(await page.locator('.mag-article-toc a').count(),6);
   assert.equal(await page.locator('.mag-card-grid .mag-card').count(),3);
   assert.ok(await overflows(page)<=1,'article overflow '+w+' '+slug);
   assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://forzaeleven.com/magazine/'+slug+'/');
   await ensureImages(page,'.mag-article-image img,.mag-fact-crest,.mag-player-photo img,.mag-card-image img');
   const primary=await page.locator('.mag-article-links .mag-primary').getAttribute('href');
   const target=new URL(primary,page.url());assert.ok((await page.request.get(target.href.split('#')[0])).ok());
   let content=await page.locator('.mag-article-toc a').first().getAttribute('href');await page.locator('.mag-article-toc a').first().click();assert.equal(new URL(page.url()).hash,content);
   assert.ok(await page.locator(content).isVisible());
   if(w===390&&['leicester-2016','son-heung-min'].includes(slug)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'magazine-qa-'+w+'-'+slug+'.png',fullPage:true});}
  }
  await page.locator('.mag-secondary').click();assert.equal(new URL(page.url()).hash,'#top');await page.locator('.mag-primary').click();await page.waitForURL('**/magazine/');
  assert.deepEqual(pageErrors,[]);await page.close();
 }
 const page=await browser.newPage({viewport:{width:1280,height:850}});
 for(const path of ['/notices/','/events/','/updates/','/guide/','/database/','/support/']){
  await goto(page,path);await common(page);
  const href=await page.locator('.fe-nav-top a').filter({hasText:'매거진'}).getAttribute('href');assert.equal(new URL(href,page.url()).pathname,'/magazine/');
 }
 const sitemap=await (await page.request.get(base+'/sitemap.xml')).text();
 for(const slug of slugs)assert.ok(sitemap.includes('https://forzaeleven.com/magazine/'+slug+'/'));
 await page.close();
 const noJS=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});await goto(noJS,'/magazine/');
 assert.equal(await noJS.locator('[data-mag-item]:visible').count(),6);assert.ok(!(await noJS.locator('.mag-controls').isVisible()));await noJS.close();
 console.log('Magazine: six articles, category/search/URL/reset/no-JS, images, links, article sections and five responsive widths passed.');
}finally{await browser.close();}
