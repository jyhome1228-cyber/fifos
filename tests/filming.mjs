import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const local=!process.env.CAREER_QA_URL;
const browser=await chromium.launch({headless:true,...(local?{executablePath:'/tmp/chromium'}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1152,height:648},locale:'ko-KR'});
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
 await page.waitForFunction(()=>typeof leagues!=="undefined"&&leagues.length&&!!window.FIFOSMatchDisplay,null,{timeout:35000});
 await page.locator('.intro-skip').evaluateAll(nodes=>nodes.forEach(node=>node.click()));
 await page.waitForTimeout(1500);
 const plan=await page.evaluate(async()=>{
  const league=leagues.find(l=>l.id==="ENG1"),home=league.teams[1],away=league.teams[0],goals=[];
  for(let seed=0;seed<9;seed++){
   const career=core.createCareer('선수 동작 확인',league,home.id,'view'+seed),user=lineup.defaultPlan(home),detail=details.normalize();
   const fixture={home:home.id,away:away.id,round:1},result=FIFOSAI.run(home,away,career,fixture,user,'balanced',detail,[],true);
   const s={fixture:{...fixture,...result.result},previous:career,team:home,opponent:away,ownHome:true,league,frames:result.frames,plan:user,initialPlan:user,detail,tactic:"balanced",actions:[],changes:[],windows:[]};
   const report=s.fixture.report;
   for(const event of report.timeline){
    if(event.type!=='goal'||!event.end||event.minute<2||[45,46,90].includes(event.minute)||report.decisions?.some(v=>v.type==='var'&&v.minute===event.minute))continue;
    const model=FIFOSPitch.spatialFrame(s,event.minute,event.at);
    const p=model.players.find(p=>p.id===event.playerId);
    if(!p||model.players.length!==22)continue;
    const variant=(event.minute+(p.number||0))%3;
    goals.push({s,event,variant,seed,quality:(p.side==='home'?2:0)+(event.at>.5?1:0)+(Math.abs((p.x-.5)*105)<43?1:0)});
   }
   if(goals.some(g=>g.variant===2&&g.event.side==='home')&&goals.some(g=>g.variant!==2))break;
  }
  goals.sort((a,b)=>b.quality-a.quality);
  if(!goals.length)throw Error('No tested goal frame');
  const salute=goals.find(g=>g.variant===2)||goals[0],pump=goals.find(g=>g.variant!==salute.variant)||goals.find(g=>g!==salute);
  const clips=[pump,salute].filter(Boolean);
  const script=document.querySelector('script[src*="match-display.js"]').src;
  if(!script.includes('athlete8'))throw Error(script);
  const mod=await import(new URL('match-3d.mjs?v=athlete8',script).href);
  const host=document.createElement('div');
  host.style.cssText="position:fixed;inset:0;z-index:2147483647;overflow:hidden;background:#16322b;";
  document.body.replaceChildren(host);
  const sheet=document.createElement('style');
  sheet.textContent='body{margin:0!important;overflow:hidden!important}canvas{display:block;width:100%;height:100%}.pitch-name{position:absolute;left:0;top:0;white-space:nowrap;color:white;font:700 15px Pretendard,sans-serif;text-shadow:0 1px 4px black,0 0 3px black}.pitch-name[hidden]{display:none}';
  document.head.append(sheet);
  const view=await mod.mount(host,{quality:'fixed',colors:FIFOSPitch.colors(home,away)});
  let frame=0;
  window.renderQA=(i,f)=>{
   const {s,event}=clips[i],relative=(f-66)/24;
   if(f===0){view.setCamera('follow');view.setZoom(i===0?1.15:1.30);}
   const t=event.minute-1+event.at+Math.min(0,relative)/5;
   const minute=relative>=0?event.minute:Math.floor(t)+1,q=relative>=0?event.at:t%1;
   const model=FIFOSPitch.spatialFrame(s,minute,q),clock=FIFOSMatchDisplay.viewClock(s,minute,q);
   view.draw(model,{clock,now:1000+frame++*1000/24,forceFrame:true,save:FIFOSMatchDisplay.keeperContact(s,minute,clock),celebration:relative<0?null:{event,elapsedMs:relative*1000,durationMs:1650}});
   if(+host.dataset.players!==22)throw Error('Players on field '+host.dataset.players);
   return {rendered:view.metrics().rendered,visible:host.dataset.visible,triangles:host.dataset.triangles};
  };
  window.renderQA(0,0);
  return clips.map(({event,seed,variant})=>({name:event.playerName,minute:event.minute,variant,side:event.side,seed}));
 });
 console.log("MOVIE PLAN",plan);
 await page.waitForTimeout(1000);
 const cdp=await page.context().newCDPSession(page);
 const {spawn}=await import('node:child_process'),{once}=await import('node:events');
 const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','15','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart','ForzaEleven-Players.mp4'],{stdio:['pipe','ignore','inherit']});
 const closed=once(ff,'exit');
 for(let i=0;i<plan.length;i++){
  for(let f=0;f<106;f++){
   const metrics=await page.evaluate(([i,f])=>window.renderQA(i,f),[i,f]);
   const jpeg=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true,optimizeForSpeed:true})).data,'base64');
   if(!ff.stdin.write(jpeg))await once(ff.stdin,'drain');
   if([12,60,101].includes(f)){
    fs.writeFileSync('player-'+i+'-'+f+'.jpg',jpeg);
    console.log("CAPTURED",i,f,metrics);
   }
  }
 }
 ff.stdin.end();const [exit]=await closed;assert.equal(exit,0);
 fs.writeFileSync('clips.json',JSON.stringify(plan));
 assert.deepEqual(errors,[]);
} catch(error){console.log((await page.locator('body').innerText()).slice(0,320));await page.screenshot({path:'problem.jpg'});throw error}finally{await browser.close()}
