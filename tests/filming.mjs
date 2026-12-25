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
 const log=[];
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
   window.qaFrame=null;window.advancePlayback(160);
  });
  for(const phase of (key.startsWith('goal')?['review',key==='goalconfirmed'?'allow':'deny']:key==='offside'?['flag']:['sent'])){
   if(['allow','deny'].includes(phase))await page.evaluate(()=>{advancePlayback(liveSession.ruling.durationMs+20);advancePlayback(470);});
   await page.waitForSelector('.fe-ref-dock[data-ruling="'+phase+'"]',{timeout:6500});
   await page.waitForTimeout(680);
   const check=await page.evaluate(side=>{
    const s=liveSession,n=document.querySelector('.fe-ref-dock'),banner=document.querySelector('.fe-ref-ribbon'),v=spatialVisible(s);
    const box=n.getBoundingClientRect(),r=banner.getBoundingClientRect();
    return {score:v[side].goals,summary:n.innerText.replaceAll('\n',' '),visible:box.width>0&&box.height>0&&r.bottom<=innerHeight&&r.top>0&&r.width>0,mode:s.matchViewStatus,stage:s.ruling?.stage};
   },data.side);
   console.log(JSON.stringify({...data,...check}));
   assert.equal(check.score,data.scoreBefore+(phase==='allow'?1:0));
   assert.ok(check.visible);
   log.push({...data,...check});
   await page.screenshot({path:key+'-'+phase+'.jpg',quality:90});
  }
  await page.evaluate(()=>{advancePlayback(2100);advancePlayback(40);if(liveSession.ruling)throw Error('stale ruling');stopLiveTimer();});
 }
 fs.writeFileSync('clips.json',JSON.stringify(log));
 assert.deepEqual(errors,[]);
} catch(error){console.log((await page.locator('body').innerText()).slice(0,360));await page.screenshot({path:'problem.jpg'});throw error}finally{await browser.close()}
