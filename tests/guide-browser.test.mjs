import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.PORTAL_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const widths=[1440,1280,1024,900,768,390,320];
const ids=['start','account','squad','match','growth','season','faq'];
try {
 for(const width of widths){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',isMobile:width<=390,hasTouch:width<=390});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const response=await page.goto(base+'/guide/',{waitUntil:'domcontentloaded'});
  assert.ok(response?.ok());
  await page.locator('.guide-page main').waitFor();
  assert.equal(await page.locator('.guide-sidebar nav a').count(),ids.length);
  assert.equal((await page.locator('.guide-leagues dt,.guide-leagues dd').allTextContents()).join(' '),'국가 잉글랜드 리그 3부 구단 18팀 정규 시즌 34경기');
  assert.equal(await page.locator('.guide-reward a').getAttribute('href'),'../events/#career-reward');
  assert.deepEqual(await page.locator('.guide-reward dd').allTextContents(),['1,000 EP','300 EP','450 EP']);
  const rules=await page.locator('#growth').textContent();
  assert.match(rules,/5장/);assert.match(rules,/-3부터 \+10/);assert.match(rules,/67–80/);
  assert.match(await page.locator('#match').textContent(),/2D 경기/);assert.match(await page.locator('#match').textContent(),/3D 경기/);assert.match(await page.locator('#match').textContent(),/최대 2회/);
  const faq=await page.evaluate(()=>{
    const schema=JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
    const info=schema['@graph'].find(x=>x.mainEntity).mainEntity;
    return {actual:[...document.querySelectorAll('.guide-faq details')].map(x=>[x.querySelector('summary').textContent,x.querySelector('p').textContent]),schema:info.map(x=>[x.name,x.acceptedAnswer.text])};
  });
  assert.deepEqual(faq.actual,faq.schema);
  for(const id of ids){
   await page.locator('.guide-sidebar nav a[href="#'+id+'"]').click();
   await page.waitForFunction(id=>location.hash==='#'+id,id);
   const box=await page.locator('#'+id).boundingBox(); assert.ok(box&&box.y>=0&&box.y<180,JSON.stringify({id,width,box}));
   await page.waitForFunction(id=>document.querySelector('.guide-sidebar nav a[aria-current="location"]')?.getAttribute('href')==='#'+id,id);
  }
  await page.locator('#faq summary').first().click();assert.equal(await page.locator('#faq details').first().getAttribute('open'),'');
  const result=await page.evaluate(async()=>{
   const images=Array.from(document.querySelectorAll('main img'));
   await Promise.all(images.map(async im=>{im.loading='eager';try{await im.decode();}catch{}}));
   return {badImages:images.filter(x=>!x.complete||!x.naturalWidth).map(x=>x.src),
     overflow:document.documentElement.scrollWidth-innerWidth,
     badElements:[...document.querySelectorAll('.guide-section,.guide-steps li,.guide-compare article,.guide-leagues>div,.guide-reward dd,.guide-grades>div,.guide-flow li,.guide-three article,.guide-trade-example,.guide-sidebar nav a')].filter(e=>e.scrollWidth>e.clientWidth+2).map(x=>x.className+' '+x.textContent.slice(0,32)),
     launches:[...document.querySelectorAll('main a[data-game-launch]')].map(x=>[x.getAttribute('href'),x.target]),
     minTap:Math.min(...[...document.querySelectorAll('.guide-sidebar nav a,.guide-actions a,.guide-final a')].map(x=>x.getBoundingClientRect().height))};
  });
  assert.deepEqual(result.badImages,[],JSON.stringify(result));assert.ok(result.overflow<=1&&result.badElements.length===0&&result.minTap>=44,JSON.stringify({width,...result}));
  assert.ok(result.launches.length===2&&result.launches.every(x=>x[0]==='../game/'&&x[1]==='forzaeleven-game'));
  assert.deepEqual(errors,[]);
  if(width===1440||width===390){
   await page.goto(base+'/guide/#match'); await page.locator('#match figure img').first().evaluate(x=>x.decode()); await page.screenshot({path:'guide-qa-'+width+'.png'});
  }
  console.log('guide QA passed:',width);await page.close();
 }
}finally {await browser.close();}
