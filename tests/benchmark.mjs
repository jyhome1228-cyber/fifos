import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:760},deviceScaleFactor:1});
 page.on('pageerror',e=>console.error(e.message));page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,280));});
 await page.goto('http://127.0.0.1:8765/game/probe.html');
 await page.addStyleTag({url:'/game/match-display.css'});
 for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','spatial-engine','match','live','enhancement','growth','roster','match-view','match-display'])await page.addScriptTag({url:'/game/'+name+'.js'});
 await page.evaluate(async()=>{
   const league=FIFOSCore.world([await (await fetch('/data/england-division-1.json')).json()])[0];
   const s=FIFOSLive.create(FIFOSCore.createCareer('플레이 QA',league,league.teams[0].id,'career-3d-regression'),league,'balanced');
   window.framesAt=clock=>FIFOSPitch.spatialFrame(s,Math.floor(clock)+1,clock%1);
   window.drawAt=(clock,forceFrame,paused=false)=>{const model=framesAt(clock);const save=FIFOSMatchDisplay.keeperContact(s,model.minute,clock);testView.draw(model,{clock,forceFrame,paused,save})};
 });
 for(const name of ['previous','match-3d']){
  await page.evaluate(async name=>{
   const renderer=await import('/game/'+name+'.mjs');
   const host=document.querySelector('#broadcast-pitch3d');
   window.testView=await renderer.mount(host,{colors:framesAt(1).colors,quality:'fixed'});
   host.dataset.active='true';testView.setCamera('broadcast');drawAt(0,true);
  },name);
  for(const mode of ['wide','broadcast',...(name==='previous'?[]:['follow','goal'])]){
   await page.evaluate(mode=>{testView.setCamera(mode);drawAt(8.06,true,true);},mode);
   await page.screenshot({path:'career-3d-qa-'+name+'-'+mode+'.png'});
  }
  if(name==='match-3d'){
   await page.evaluate(()=>{testView.setZoom(1.30);testView.setCamera('follow');});
   for(const [label,clock] of [['setup',4.00],['stretch',4.06],['catch',4.10],['cradle',4.18],['parry',8.14],['deflect',8.19],['recover',8.35],['owner',1.6]]){
    await page.evaluate(c=>drawAt(c,true,true),clock);
    await page.screenshot({path:'career-3d-qa-touch-'+label+'.png'});
   }
   await page.evaluate(()=>testView.setZoom(1));
  }
  const measurement=await page.evaluate(async()=>{
   const results=[];
   for(const mode of ['broadcast','wide']){
    testView.setCamera(mode);drawAt(0,true);
    const perFrame=[];
    for(let i=-6;i<50;i++){
     const start=performance.now();
     drawAt(7.5+(i+6)*.024,true);
     await new Promise(done=>requestAnimationFrame(()=>done()));
     if(i>=0)perFrame.push(performance.now()-start);
    }
    const stats=testView.metrics();results.push({mode,fps:Math.round(10000*perFrame.length/perFrame.reduce((a,b)=>a+b,0))/10,p95:perFrame.sort((a,b)=>a-b)[47],draws:stats.draws,triangles:stats.triangles});
   }
   testView.destroy();return results;
  });
  console.log('CAMERA BENCH',name,JSON.stringify(measurement));
 }
}finally{await browser.close();}
