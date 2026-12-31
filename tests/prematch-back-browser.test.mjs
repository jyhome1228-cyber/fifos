import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const width=Number(process.argv[2]||1440);
const url=process.env.CAREER_QA_URL||'http://127.0.0.1:8901/game/';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width,height:900},isMobile:width<=760,hasTouch:width<=760,reducedMotion:'reduce',ignoreHTTPSErrors:true,...(process.env.QA_PROXY?{proxy:{server:process.env.QA_PROXY}}:{})});
const action=name=>page.locator('[data-action="'+name+'"]');
const stage=n=>page.locator('.pm-content[data-pm-stage="'+n+'"]');
const waitStage=async n=>{await stage(n).waitFor({timeout:60000});};
const assertVisibleControl=async locator=>{
 await locator.scrollIntoViewIfNeeded();
 assert.equal(await locator.isVisible(),true);
 const info=await locator.evaluate(e=>{
  const c=getComputedStyle(e),r=e.getBoundingClientRect(),parent=e.parentElement;
  const rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number);
  const blend=(fg,bg)=>fg.slice(0,3).map((v,i)=>v*(fg[3]??1)+bg[i]*(1-(fg[3]??1)));
  const lum=a=>a.slice(0,3).map(v=>{const x=v/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
  const backgrounds=[];for(let n=e;n;n=n.parentElement)backgrounds.push(rgb(getComputedStyle(n).backgroundColor));
  const bg=backgrounds.reverse().reduce((b,a)=>blend(a,b),[255,255,255]),l=[lum(blend(rgb(c.color),bg)),lum(bg)].sort((a,b)=>b-a);
  return {contrast:(l[0]+.05)/(l[1]+.05),borders:['Top','Right','Bottom','Left'].map(d=>[c['border'+d+'Width'],c['border'+d+'Style'],c['border'+d+'Color']]),width:r.width,height:r.height,x:r.x,right:r.right,viewport:innerWidth,unobstructed:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),overflow:document.documentElement.scrollWidth-innerWidth,parent:parent.className};
 });
 assert.ok(info.contrast>=4.5,JSON.stringify(info));
 assert.ok(info.borders.every(b=>b[0]!=='0px'&&b[1]==='solid'&&b[2]===info.borders[0][2]),JSON.stringify(info));
 assert.ok(info.height>=40&&info.x>=-1&&info.right<=info.viewport+1&&info.unobstructed,JSON.stringify(info));
 assert.ok(info.overflow<=2,JSON.stringify(info));
 return info;
};
const snapshot=()=>page.evaluate(()=>JSON.stringify({career:state.career,stored:core.read(careerStorage())}));
const checkReturn=async(before,tab)=>{
 await page.locator('.career-shell').waitFor({timeout:60000});
 assert.deepEqual(await page.evaluate(()=>({page:state.page,tab:state.tab,session:liveSession})),{page:'dashboard',tab,session:null});
 assert.equal(await snapshot(),before,'Preparing and leaving must not alter the career or saved match record');
};
try{
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
 const local=page.locator('[data-account-action=local]');
 await local.or(action('new')).first().waitFor({timeout:90000});if(await local.isVisible())await local.click();
 await action('new').click();await page.locator('#manager').fill('QA');
 await page.getByRole('button',{name:'프로필 선택',exact:true}).click();await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await page.locator('.onboarding-step-1 [data-action=next]').click();
 await page.getByRole('button',{name:/애슈본 FC/}).click({timeout:60000});await page.getByRole('button',{name:'이 구단 선택',exact:true}).click();await page.getByRole('button',{name:'커리어 시작',exact:true}).click();
 await page.locator('.focus-home').waitFor({timeout:90000});
 const before=await snapshot(),tab=await page.evaluate(()=>state.tab);
 const enter=async()=>{await action('simulate').first().click();await waitStage(0);};
 await enter();
 const top=await assertVisibleControl(action('prematch-cancel')),bottom=await assertVisibleControl(action('prematch-back'));
 assert.equal(await action('prematch-back').textContent(),'뒤로가기');
 if(width>760){await action('prematch-cancel').hover();await assertVisibleControl(action('prematch-cancel'));await action('prematch-back').hover();await assertVisibleControl(action('prematch-back'));}
 if(width<=600){const aligned=await page.locator('.pm-actions').evaluate(e=>{const a=e.querySelector('[data-action=prematch-back]').getBoundingClientRect(),b=e.querySelector('[data-action=prematch-direct]').getBoundingClientRect(),c=e.querySelector('[data-action=prematch-next]').getBoundingClientRect();return Math.abs(a.y-b.y)<2&&Math.abs(a.y-c.y)<2;});assert.ok(aligned,'All three preview actions should share one mobile row');}
 if(process.env.QA_SCREENSHOT_DIR){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:process.env.QA_SCREENSHOT_DIR+'/prematch-'+width+'.png',fullPage:true});}
 await action('prematch-cancel').click();await checkReturn(before,tab);
 await enter();await action('prematch-back').click();await checkReturn(before,tab);
 await enter();await action('prematch-next').click();await waitStage(1);
 await assertVisibleControl(action('prematch-cancel'));await assertVisibleControl(action('prematch-back'));
 await action('prematch-back').click();await waitStage(0);
 await action('prematch-next').click();await waitStage(1);await action('prematch-next').click();await waitStage(2);
 await assertVisibleControl(action('prematch-cancel'));await assertVisibleControl(action('prematch-back'));
 await action('prematch-back').click();await waitStage(1);await action('prematch-next').click();await waitStage(2);
 await action('prematch-cancel').focus();await page.keyboard.press('Enter');await checkReturn(before,tab);
 console.log(JSON.stringify({width,topContrast:top.contrast,bottomContrast:bottom.contrast,stageNavigation:'PASS',headerExit:'PASS',footerExit:'PASS',keyboardExit:'PASS',careerUnchanged:'PASS'}));
}finally{await browser.close();}
