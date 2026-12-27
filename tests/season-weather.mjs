import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';

const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const period=process.argv[4];
const mobile=process.argv[2]==='mobile';
try{
for(const kind of process.argv[3]==='rain'?['rain','clear','downpour']:['snow','cloud','blizzard']){
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
const errors=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',msg=>{if(msg.text().includes('Shader Error'))errors.push(msg.text());if(msg.type()==='error'||msg.text().includes('Career 3D renderer'))console.log(msg.text().slice(0,320));});
const click=async selector=>page.locator(selector).click({timeout:30000});
const text=async name=>page.getByRole('button',{name,exact:true}).click({timeout:30000});
const host=page.locator('#broadcast-pitch3d');
const metrics=()=>host.evaluate(el=>({...el.dataset}));
const score=()=>page.locator('#broadcast-score').innerText();
const active=()=>page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:40000});
let result;
try {
 await page.goto(process.env.CAREER_QA_URL||'https://forzaeleven.com/game/?wx='+kind,{waitUntil:'domcontentloaded'});
 // The login gateway also offers an isolated, browser-local career.
 const local=page.locator('[data-account-action="local"]');
 await local.or(page.locator('[data-action="new"]')).first().waitFor({timeout:45000});
 if(await local.isVisible())await local.click({timeout:30000});
 await page.locator('[data-action="new"]').click({timeout:45000});
 await page.locator('#manager').fill('입체경기 QA');
 await text('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await text('감독 선택 완료');
 await page.getByRole('button',{name:/잉글랜드 4개 리그/}).click();
 await text('국가 선택 완료');
 await page.locator('[data-league="ENG3"]').click();
 await text('리그 선택 완료');
 await page.getByRole('button',{name:/애슈본 FC/}).click();
 await text('이 구단 선택');
 await text('커리어 시작');
 await click('[data-action="simulate"]');
 await click('[data-match-view="3d"]');
 const forecast=await page.evaluate(([k,period])=>{const s=liveSession,w=fixtureWeather(s);if(!w)throw Error("weather unavailable");const h=prematchTeam(s,"home");for(let i=0;i<12000;i++){const test=ForzaWeather.forecast(Date.UTC(2027,0,1+i),h,s.fixture.away,"QA");if(test.kind===k&&test.period===period){s.weather=test;return test}}throw Error(k)},[kind,period]);
 await click('[data-action="prematch-next"]');
 assert.equal(await page.locator('[data-match-view="3d"]').getAttribute('aria-pressed'),'true');
 await click('[data-action="prematch-next"]');
 const info=page.locator('.pm-forecast');
 assert.equal(await info.getAttribute('data-weather'),kind);
 assert.equal(await info.getAttribute('data-period'),period);assert.ok((await info.innerText()).includes(forecast.kickoff));
 assert.ok((await info.innerText()).includes(forecast.temp+'°C'));
 await info.scrollIntoViewIfNeeded();
 await page.screenshot({path:'weather-'+kind+'-venue.jpg'});
 await click('[data-action="prematch-kickoff"]');await active();
 await page.waitForFunction(()=>Number(document.querySelector("#broadcast-pitch3d")?.dataset.players)===22);const first=await metrics();
 assert.equal(first.period,period);assert.equal(first.kickoff,forecast.kickoff);assert.equal(first.weather,kind);assert.equal(Number(first.players),22);
 if(!['clear','cloud'].includes(kind))assert.ok(+first.precipitation>0);
 await click('[data-speed="4"]');
 await page.waitForFunction(v=>+document.querySelector('#broadcast-pitch3d')?.dataset.clock>v+4,Number(first.clock)||0,{timeout:80000});
 await host.screenshot({path:'weather-'+kind+'-a.jpg',timeout:25000});
 await page.waitForTimeout(1500);
 await host.screenshot({path:'weather-'+kind+'-b.jpg',timeout:25000});
 console.log('weather sample',kind,JSON.stringify(await metrics()));
 if(kind==='rain'&&period==='night'||kind==='snow'&&period==='dusk'){
  await page.waitForFunction(()=>!document.querySelector('#live-broadcast')||document.querySelector('[data-action="live-save"]'),null,{timeout:340000});
  await page.locator('[data-action="live-save"]').click({timeout:2500}).catch(()=>{});
  await page.locator('#postmatch-heading').waitFor({timeout:30000});
  console.log('full time',kind);
 }
 assert.deepEqual(errors,[]);
}finally{
 await page.screenshot({path:'weather-'+kind+'-end.jpg'}).catch(()=>{});
 await page.close();
}
}
}finally{await browser.close()}
