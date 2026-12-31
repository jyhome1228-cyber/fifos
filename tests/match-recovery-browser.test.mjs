// Run with a static server at the repository root. This is deliberately
// separate from the uninterrupted match soak, which must record zero losses.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const mobile of [false,true]){
  const viewport=mobile?{width:390,height:844}:{width:1440,height:960};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('crash',()=>errors.push('tab crashed'));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('[data-account-action="local"]').click({timeout:45000});
  await page.waitForFunction(()=>accountMode==='local'&&leagues.some(l=>l.id==='ENG1'&&l.ready),null,{timeout:90000});
  const result=await page.evaluate(async()=>{
   const l=leagues.find(l=>l.id==='ENG1'),c=core.createCareer('복구 검수',l,'ENG1-A','surface-06');
   const f=c.fixtures.find(x=>x.round===c.round&&[x.home,x.away].includes(c.clubId));
   const s=FIFOSLive.create(c,l,c.tactic||'balanced',false,false,kickoffWeather(c,f));
   s.paused=false;s.matchView='3d';
   const box=document.createElement('div'),flat=document.createElement('canvas'),host=document.createElement('div');
   box.style.cssText='position:relative;width:min(100%,1100px);aspect-ratio:16/9';
   flat.style.cssText='width:100%;height:100%';
   host.className='broadcast-pitch3d';host._fixtureWeather=fixtureWeather(s);
   box.append(flat,host);document.querySelector('#game-app').replaceChildren(box);
   let losses=0;
   host.addEventListener('webglcontextlost',()=>losses++,true);
   const D=FIFOSMatchDisplay,states=[],pitch=D.mount(flat,host,null,mode=>states.push(mode));
   const wait=async done=>{
    const start=performance.now();
    while(!done()){
     if(states.at(-1)==='2d'||performance.now()-start>90000)throw Error('3D state '+states);
     await new Promise(requestAnimationFrame);
    }
   };
   try{
    for(let i=0;i<46;i++)FIFOSLive.tick(s);
    pitch.setMode('3d');pitch.spatial(s,46,1);
    await wait(()=>pitch.metrics()?.rendered);
    const old=host.querySelector('canvas'),width=old.width,height=old.height,start=performance.now();
    old.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
    await wait(()=>states.at(-1)==='waiting');
    if(flat.style.visibility!=='visible')throw Error('2D fallback hidden');
    // The simulation advances while a fresh WebGL context is being prepared.
    pitch.spatial(s,47,.35);
    const expected=D.viewClock(s,47,.35);
    await wait(()=>states.at(-1)==='3d'&&pitch.metrics()?.rendered);
    const canvas=host.querySelector('canvas');
    if(old.isConnected||host.querySelectorAll('canvas').length!==1)throw Error('stale surface');
    if(canvas.width!==width||canvas.height!==height||width<=1||height<=1)throw Error('incorrect buffer size');
    if(Math.abs(pitch.metrics().clock-expected)>1e-6)throw Error('stale clock');
    return {states,losses,width,height,ms:Math.round(performance.now()-start)};
   }finally{
    pitch.destroy();
    if(host.querySelector('canvas'))throw Error('retained WebGL canvas');
   }
  });
  console.log(mobile?'mobile':'pc',JSON.stringify(result));
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.states,['loading','3d','waiting','3d']);
  assert.equal(result.losses,1);
  await page.close();
 }
}finally{await browser.close()}
