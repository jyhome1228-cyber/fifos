import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const width=Number(process.argv[2]||1440),base='http://127.0.0.1:8765/game/';
const browser=await chromium.launch({headless:true});
const routes=['overview','squad','lineup','training','hidden-skills','market','match','schedule','standings','world','records','cups','europe','legendary','challenger','news','club','finance','contracts','achievements','missions','rewards'];
const repeat=['overview','squad','lineup','training','market','finance','contracts','achievements','missions','rewards'];
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
async function run(baseline){
 const page=await browser.newPage({viewport:{width,height:900},isMobile:width<=760,hasTouch:width<=760,reducedMotion:'reduce'});
 const errors=[],metrics=[],styles=[];page.on('pageerror',e=>errors.push(String(e)));
 const click=async s=>page.locator(s).first().click({timeout:45000});
 const btn=name=>page.getByRole('button',{name,exact:true});
 const shot=async n=>{if(!baseline)await page.screenshot({path:'stage13-'+n+'-'+width+'.png'})};
 const fits=async label=>{const g=await page.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));if(!baseline)assert.ok(g.s<=g.w+2,label+' '+JSON.stringify(g));};
 async function tab(name,capture){
  if(!baseline&&await page.locator("dialog.office-popup[open]").count())await click("[data-office-popup-close]");
  let target;
  if(name==='overview')target=page.locator('.career-nav [data-tab="overview"]').first();
  else {
   await click('.career-nav [data-open-menu]');
   target=page.locator('dialog.career-map[open] [data-tab="'+name+'"]').first();
  }
  await target.waitFor();
  const ms=await target.evaluate(el=>new Promise(resolve=>{const start=performance.now();el.click();const sync=performance.now()-start;requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({sync,paint:performance.now()-start})));}));
  await page.locator(name==='overview'?'.focus-home':'.menu-'+name).first().waitFor({timeout:45000});
  metrics.push({name,...ms});await fits(name);
  if(capture&&!baseline){
   const info=await page.evaluate(()=>{const root=document.querySelector('dialog.office-popup[open]')||document.querySelector('.career-content'),visible=x=>x.getBoundingClientRect().width>0&&x.getBoundingClientRect().height>0;
    const rows=[...root.querySelectorAll('h1,h2,button.button,select')].filter(visible).slice(0,25);
    return rows.map(x=>{const s=getComputedStyle(x),r=x.getBoundingClientRect();return {tag:x.tagName,cls:String(x.className).slice(0,60),size:s.fontSize,radius:s.borderRadius,height:Math.round(r.height),border:[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth],shadow:s.boxShadow}});});
   styles.push({name,info});await shot(name);
  }
 }
 try{
  await page.goto(base+(baseline?'stage13-baseline.html':''),{waitUntil:'domcontentloaded'});
  const local=page.locator('[data-account-action="local"]');await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:90000});if(await local.isVisible())await local.click();
  await click('[data-action="new"]');await page.locator('#manager').fill('UI QA '+width);
  await btn('프로필 선택').click();await page.getByRole('button',{name:/마커스 휘트필드/}).click();await click('.onboarding-step-1 [data-action=next]');
  await page.getByRole('button',{name:/애슈본 FC/}).click({timeout:60000});await btn('이 구단 선택').click();await btn('커리어 시작').click();await page.locator('.focus-home').waitFor({timeout:45000});
  for(const route of routes)await tab(route,!baseline);
  {
   await tab('market',false);
   const form=page.locator('.scout-query');await form.waitFor();const select=form.locator('[name="pos"]');await select.selectOption('ST');await fits('market-filter');await form.locator('[data-scout-more]').click();await shot('advanced-filter');await fits('advanced-filter');
   const row=page.locator('.tm-result-row:has(.scout-result:not(.scout-legend))').first();await row.locator('.scout-result').waitFor();if(width>760){await row.locator('.scout-result').hover();await shot('market-hover');}
   await row.locator('.scout-result').click();const dm=page.locator('dialog.tm-market-dialog[open]');await dm.waitFor();await fits('player-popup');await shot('player-popup');
   if(!baseline)assert.equal(await dm.evaluate(x=>getComputedStyle(x,'::backdrop').backdropFilter),'none');await dm.getByRole('button',{name:'닫기',exact:true}).click();
   await click('.career-nav [data-open-menu]');if(!baseline){const heights=await page.locator('dialog.career-map .map-body nav button').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height));assert.ok(Math.max(...heights)<=64,'Menu buttons stretched: '+heights);}await shot('menu');await click('dialog.career-map [data-office-settings]');const settings=page.locator('#game-settings[open]');await settings.waitFor();await fits('settings');await shot('settings');await settings.getByRole('button',{name:'확인',exact:true}).click();
   await tab('standings',false);await click('.rank-board .cb-link');const club=page.locator('dialog.cb-dialog[open]');await club.waitFor();await fits('club-popup');await shot('club-popup');await club.locator('form button').first().click();
   await tab('finance',false);const button=page.locator('.fin-filter button[aria-pressed=false]').first();await button.focus();await shot('focus');await button.click();await fits('finance-filter');
  }
  // Same common route sequence, measured after initial code/data/asset warmup.
  const warm=[];for(let pass=0;pass<3;pass++)for(const route of repeat){await tab(route,false);warm.push(metrics.at(-1));}
  assert.deepEqual(errors,[]);
  console.log('STAGE13_RUN',JSON.stringify({width,baseline,routes:metrics.length,syncMedian:median(warm.map(x=>x.sync)),paintMedian:median(warm.map(x=>x.paint)),warm,errors}));
  if(!baseline){const fs=await import('node:fs/promises');await fs.writeFile('stage13-styles-'+width+'.json',JSON.stringify(styles,null,2));}
  return warm;
 }finally{await page.close()}
}
try{const before=await run(true),after=await run(false);console.log('STAGE13_COMPARE',JSON.stringify({width,beforeSync:median(before.map(x=>x.sync)),afterSync:median(after.map(x=>x.sync)),beforePaint:median(before.map(x=>x.paint)),afterPaint:median(after.map(x=>x.paint))}));}finally{await browser.close();}
