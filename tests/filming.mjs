import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const local=!process.env.CAREER_QA_URL;
const browser=await chromium.launch({headless:true,...(local?{executablePath:'/tmp/chromium'}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:1020},locale:'ko-KR'});
const errors=[];
page.on("pageerror",e=>{errors.push(e.message);console.log(e.stack?.slice(0,360))});
if(local)await page.route("**/*",async route=>{
 let url=new URL(route.request().url()),p="."+url.pathname;
 if(!url.hostname.includes("fixture.test"))return route.abort();
 if(p.endsWith('/'))p+='index.html';
 if(!fs.existsSync(p))return p.startsWith('./data/')&&p.includes('division-')?route.fulfill({json:{league:{id:'none'},teams:[]}}):route.fulfill({status:404,body:''});
 return route.fulfill({path:p});
});
try{
 await page.goto(process.env.CAREER_QA_URL||"https://fixture.test/game/",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>typeof leagues!=="undefined"&&leagues.length&&!!window.ForzaDecisionOverlay&&!!document.querySelector('.account-shell'),null,{timeout:35000});
 await page.locator('.intro-skip').evaluateAll(nodes=>nodes.forEach(node=>node.click()));
 await page.waitForTimeout(1500);
 const sessions={"goalconfirmed":{"i":1,"hi":1,"ai":4,"minute":58,"at":0.28966488921466277,"key":"goalconfirmed"},"offside":{"i":1,"hi":1,"ai":4,"minute":90,"at":0.3810920206801726,"key":"offside"},"second-yellow":{"i":3,"hi":3,"ai":6,"minute":66,"at":0.2,"key":"second-yellow"},"penaltyconfirmed":{"i":7,"hi":7,"ai":10,"minute":65,"at":0.18,"key":"penaltyconfirmed"},"goaloverturned":{"i":7,"hi":7,"ai":10,"minute":87,"at":0.6371515215730299,"key":"goaloverturned"},"direct":{"i":12,"hi":12,"ai":15,"minute":20,"at":0.04,"key":"direct"},"penaltyoverturned":{"i":22,"hi":2,"ai":6,"minute":45,"at":0.7400000000000001,"key":"penaltyoverturned"}};
 const log=[],cdp=await page.context().newCDPSession(page);
 const {spawn}=await import('node:child_process'),{once}=await import('node:events');
 const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','pipe:0','-an','-vf','crop=1392:800:24:76','-c:v','libx264','-preset','veryfast','-crf','16','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart','ForzaEleven-VAR.mp4'],{stdio:['pipe','ignore','inherit']});
 const closed=once(ff,'exit');
 for(const key of ['offside','goalconfirmed','goaloverturned','second-yellow','direct']){
  const mode=local||key==='offside'?'2d':'3d';
  const data=await page.evaluate(({row,mode})=>{
   const {i,hi,ai,key}=row;
   const l=leagues.find(a=>a.id==="ENG1"),h=l.teams[hi],a=l.teams[ai];
   const c=core.createCareer("중계 검수",l,h.id,"refqa"+i),plan=lineup.defaultPlan(h),detail=details.normalize(),tactic="balanced";
   const f={home:h.id,away:a.id,round:1};
   const r=FIFOSAI.run(h,a,c,f,plan,tactic,detail,[],true);
   const fixture={...f,...r.result},rep=fixture.report;
   const ev=[...rep.decisions,...rep.incidents].find(e=>(e.type==="var"?e.subject+e.result:e.type==="red"?e.reason:e.type)===key);
   if(!ev)throw Error("Fixture changed "+key+JSON.stringify(rep.decisions.filter(e=>e.type==="var").map(e=>e.result)));
   stopLiveTimer();stopLivePitch();el.innerHTML="";
   Object.assign(state,{career:c,page:"live",league:l.id,club:h.id});
   const s=liveSession={fixture,previous:c,team:h,opponent:a,league:l,plan,initialPlan:plan,tactic,detail,ownHome:true,actions:[],changes:[],windows:[],subCount:0,trace:r.trace,frames:r.frames,minute:ev.minute,speed:1,paused:true,halftimeShown:ev.minute>45,halftime:ev.minute>45,finished:false,matchView:mode,spatialProgress:Math.max(0,ev.at-.006)};
   const count=items=>items.filter(e=>e.minute===s.minute&&e.at<s.spatialProgress+1e-7).length;
   Object.assign(s,{spatialRevealed:count(rep.timeline),spatialDecisions:count(rep.decisions),spatialIncidents:count(rep.incidents)});
   const start=clockFromPlayed(s,playedClock(s)-.72);
   s.minute=start.minute;s.spatialProgress=start.progress;
   Object.assign(s,{spatialRevealed:count(rep.timeline),spatialDecisions:count(rep.decisions),spatialIncidents:count(rep.incidents)});
   render();
   return {key,minute:ev.minute,player:ev.playerName,margin:ev.marginM,side:ev.side,scoreBefore:spatialVisible(s)[ev.side].goals};
  },{row:sessions[key],mode});
  if(mode==="3d")await page.waitForFunction(()=>liveSession.matchViewStatus==="3d",null,{timeout:35000});
  await page.evaluate(()=>{document.querySelector('.broadcast-stadium').scrollIntoView({block:'start'});});
  await page.waitForTimeout(400);
  // Advance the real playback loop to the desired match time, then hold it for screenshots.
  await page.evaluate(()=>{
   const s=liveSession,raf=window.requestAnimationFrame.bind(window);
   window.advancePlayback=ms=>{
    window.requestAnimationFrame=cb=>{window.qaFrame=cb;return 1;};
    try{if(!window.qaFrame){s.paused=false;spatialLoop(s);window.qaFrame(0);}
      window.qaFrame((spatialLast||0)+ms);
    }finally{window.requestAnimationFrame=raf;}
   };
   window.qaFrame=null;window.advancePlayback(0);spatialRefresh(s,true);
  });
  await page.waitForTimeout(450);
  let shots=new Set();
  for(let frame=0;frame<(key==="offside"?54:key.startsWith("goal")?96:64);frame++){
   const r=await page.evaluate(({frame,side})=>{
    advancePlayback(50);
    const s=liveSession,node=document.querySelector('.fe-ref-dock');
    for(const animation of document.getAnimations()){
     if(!animation.animationName?.startsWith('fe-'))continue;
     if(animation.__first===undefined){animation.pause();animation.__first=frame;}
     animation.currentTime=(frame-animation.__first)*50;
    }
    return {stage:node?.dataset.ruling||"",elapsed:s.ruling?.elapsedMs,score:spatialVisible(s)[side].goals};
   },{frame,side:data.side});
   const jpeg=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:true,optimizeForSpeed:true})).data,'base64');
   if(!ff.stdin.write(jpeg))await once(ff.stdin,'drain');
   if(r.stage&&!shots.has(r.stage)&&(r.elapsed>550||r.stage==="flag"&&frame>32)){
    shots.add(r.stage);
    console.log('CAPTURED',JSON.stringify({...data,...r}));log.push({...data,...r});
    fs.writeFileSync(key+'-'+r.stage+'.jpg',jpeg);
   }
  }
  await page.evaluate(()=>stopLiveTimer());
 }
 ff.stdin.end();const [exit]=await closed;assert.equal(exit,0);
 fs.writeFileSync('clips.json',JSON.stringify(log));
 assert.deepEqual(errors,[]);
} catch(error){console.log((await page.locator('body').innerText()).slice(0,360));await page.screenshot({path:'problem.jpg'});throw error}finally{await browser.close()}
