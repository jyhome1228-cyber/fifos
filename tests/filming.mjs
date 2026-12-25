import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFileSync,renameSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1440,height:960},recordVideo:{dir:"raw",size:{width:1440,height:960}},reducedMotion:'reduce'});
const page=await context.newPage();
const video=page.video();const created=Date.now();
const errors=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',msg=>{if(msg.type()==='error'||msg.text().includes('Career 3D renderer'))console.log(msg.text().slice(0,320));});
const click=async selector=>page.locator(selector).click({timeout:30000});
const text=async name=>page.getByRole('button',{name,exact:true}).click({timeout:30000});
const host=page.locator('#broadcast-pitch3d');
const metrics=()=>host.evaluate(el=>({...el.dataset}));
const score=()=>page.locator('#broadcast-score').innerText();
const active=()=>page.waitForFunction(()=>document.querySelector('#broadcast-pitch3d')?.dataset.active==='true',null,{timeout:40000});
let result;
try {
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 await page.locator('[data-action="new"]').click({timeout:45000});
 await page.locator('#manager').fill('입체경기 QA');
 await text('프로필 선택');
 await page.getByRole('button',{name:/마커스 휘트필드/}).click();
 await text('감독 선택 완료');
 await page.getByRole('button',{name:/잉글랜드 4개 리그/}).click();
 await text('국가 선택 완료');
 await page.getByRole('button',{name:/잉글랜드 1부 리그/}).click();
 await text('리그 선택 완료');
 await page.getByRole('button',{name:/앨더윅 FC/}).click();
 await text('이 구단 선택');
 // Reuse a test career ID so the match is reproducible across renders.
 await page.evaluate(id=>{const uuid=crypto.randomUUID.bind(crypto);Object.defineProperty(crypto,'randomUUID',{configurable:true,value(){delete crypto.randomUUID;return id;}})},'f6f05a34-2d6a-481e-af1a-10ca3a5e3338');
 await text('커리어 시작');
 await click('[data-action="simulate"]');
 await click('[data-match-view="3d"]');
 await click('[data-action="prematch-next"]');
 assert.equal(await page.locator('[data-match-view="3d"]').getAttribute('aria-pressed'),'true');
 await click('[data-action="prematch-next"]');
 await page.evaluate(()=>{
  const original=FIFOSPitch.spatialFrame;
  window.matchProbe={times:[],fps:[],kick:performance.now()};
  FIFOSPitch.spatialFrame=function(s,m,q,...rest){
    const frame=original(s,m,q,...rest);
    if(s.frames?.length===90)matchProbe.session=s;
    return frame;
  };
 });
 console.log('KICK',Date.now()-created);
 await click('[data-action="prematch-kickoff"]');
 await active();
 await page.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.fps)>0,null,{timeout:40000});
 await page.evaluate(()=>{
  const host=document.getElementById('broadcast-pitch3d'),probe=window.matchProbe;
  const watcher=new MutationObserver(()=>{
   const now=performance.now()-probe.kick,clock=Number(host.dataset.clock);
   probe.times.push([Math.round(now),clock,Number(host.dataset.fps),Number(host.dataset.p95),probe.session?.goalScene?.elapsedMs??null]);
  });
  watcher.observe(host,{attributes:true,attributeFilter:['data-clock']});
  document.getElementById('live-broadcast').scrollIntoView({block:'start'});
 });
 await page.mouse.move(20,29);
 console.log('MATCH ID',await page.evaluate(()=>matchProbe.session.previous.id));
 const atStart=Date.now()-created;
 const team=await page.locator('#broadcast-score').innerText();
 console.log('RECORDING',atStart,team.slice(0,100));
 await page.waitForFunction(()=>Number(document.querySelector('#broadcast-pitch3d')?.dataset.clock)>22,null,{timeout:85000});
 const atSpeed=Date.now()-created;
 await click('[data-speed="4"]');
 await page.locator('#postmatch-heading').waitFor({timeout:180000});
 const summary=await page.evaluate(()=>{
  const {times,session:s}=matchProbe,D=FIFOSMatchDisplay;
  const events=s.fixture.report.timeline.map(e=>({type:e.type,m:e.minute,q:e.at,side:e.side,player:e.playerName,keeper:e.keeperId,contact:e.contact,origin:e.origin,end:e.end,clock:D.viewClock(s,e.minute,e.at)}));
  const sides=FIFOSPitch.spatialFrame(s,1,0).players;
  return {events,times,keepers:sides.filter(p=>p.position==='GK').map(p=>[p.side,p.name]),score:[s.fixture.homeGoals,s.fixture.awayGoals]};
 });
 const details={atStart,atSpeed,errors,...summary};
 writeFileSync('film.json',JSON.stringify(details));console.log('LIVE END',atStart,atSpeed,summary.times.length,summary.score,errors);
 const clips=await page.evaluate(async()=>{
   const s=matchProbe.session,D=FIFOSMatchDisplay,P=FIFOSPitch;
   const timeline=s.fixture.report.timeline;
   const saves=timeline.filter(e=>e.type==='save'&&e.contact&&e.minute>1&&e.minute<89);
   const order=(e)=>Math.abs((e.contact.y-e.end.y)*68)+e.contact.height*1.7+(e.chance==='open-play'?1:0);
   saves.sort((a,b)=>order(b)-order(a));
   const catchEvent=saves.find(e=>!e.contact.parry)||saves[0];
   const parryEvent=saves.find(e=>e.contact.parry)||saves[1]||saves[0];
   const shot=timeline.find(e=>e.type==='goal'&&e.chance==='one-on-one'&&e.minute>2&&e.minute<88)||timeline.find(e=>e.type==='goal'&&e.minute>1&&e.minute<89&&['one-on-one','open-play'].includes(e.chance))||timeline.find(e=>e.type==='goal'&&e.minute>1&&e.minute<89)||timeline.find(e=>e.type==='miss'&&e.minute>1&&e.minute<89)||parryEvent;
   const halves=Array.from({length:90},(_,i)=>({a:D.viewClock(s,i+1,0),b:D.viewClock(s,i+1,1)}));
   function frame(c){
    const k=halves.findIndex(h=>c<h.b),i=k<0?89:Math.max(0,k);
    const q=(c-halves[i].a)/(halves[i].b-halves[i].a);
    return P.spatialFrame(s,i+1,Math.max(0,Math.min(1,q)));
   }
   const t=e=>D.viewClock(s,e.minute,e.at);
   let startPass=1,value=-1;
   for(let start=1;start<40;start+=.25){
    let previous='',passes=0,carriers=new Set(),moving=0,stopped=0,turnovers=0,lastSide='';
    for(let j=0;j<41;j++){
     const m=frame(start+j*.05),b=m.ball;
     if(m.restart)stopped++;
     if(m.trail&&!m.trail.shot)moving++;
     if(b.carrierId){
      if(previous&&previous!==b.carrierId)passes++;
      if(lastSide&&lastSide!==b.side)turnovers++;
      previous=b.carrierId;lastSide=b.side;carriers.add(previous);
     }
    }
    const n=carriers.size*6+passes+moving*.23-turnovers*3-stopped*2;
    if(n>value){value=n;startPass=start;}
   }
   const plans=[
    {id:'pass',mode:'broadcast',zoom:1.0,start:startPass,span:2,frames:150},
    {id:'finish',event:shot,mode:'broadcast',zoom:1.15,start:t(shot)-1.34,span:1.34,frames:shot.type==='goal'?300:120},
    {id:'catch',event:catchEvent,mode:'follow',zoom:1.30,start:t(catchEvent)-.58,span:.96,frames:150},
    {id:'parry',event:parryEvent,mode:'follow',zoom:1.30,start:t(parryEvent)-.64,span:1.04,frames:165},
   ];
   const firstRelease=kind=>{
    for(let i=1;i<88;i++) for(const f of s.frames[i]){
     if(f.release?.restart!==kind)continue;
     const at=D.viewClock(s,i+1,f.step/s.frames[i].at(-1).step)-f.release.age/5;
     return {at,minute:i+1};
    }
   };
   const out=timeline.find(e=>e.type==='miss'&&!e.blocked&&(e.end?.x===0||e.end?.x===1)&&e.minute>1&&e.minute<87&&frame(t(e)+.15).restart?.kind==='goalkick');
   if(out)plans.push({id:'restart',mode:'follow',zoom:1.18,start:t(out)-.54,span:2.32,frames:171,minute:out.minute});
   const line=firstRelease('throw');
   if(line)plans.push({id:'throw',mode:'follow',zoom:1.30,start:line.at-.68,span:1.19,frames:144,minute:line.minute});
   const {getPalette}=await import('./portrait-palette.mjs?v=1');
   const sampled=frame(1).players.map(p=>[p.profile?.id,p.profile?.heightCm,p.profile?.weightKg,getPalette(p.profile).skin]);
   window.fitted=sampled;
   for(const item of plans){
     if(item.event){
       const e=item.event;
       item.contact=t(e);
       item.keeper=frame(item.contact).players.find(p=>p.id===e.keeperId)?.name;
     }
   }
   const host=document.createElement('div');
   host.style.cssText='position:fixed;left:0;top:0;width:1280px;height:720px;overflow:hidden;z-index:2147483646;background:#10243a';
   document.body.append(host);
   const {mount}=await import('./match-3d.mjs?v=restart6');
   const view=await mount(host,{colors:frame(0).colors,quality:'fixed'});
   await document.fonts.ready;const buffer=document.createElement('canvas');buffer.width=1280;buffer.height=720;
   const ctx=buffer.getContext('2d',{alpha:false});
   let time=performance.now()+100;
   window.capture=(segment,i)=>{
     const item=plans[segment],hold=item.id==='finish'&&item.event.type==='goal'&&i>=120&&i<210;
     const restart=item.id==='finish'&&i>=210;
     if(restart&&i===210)view.setCamera('wide');
     const clock=restart?item.contact+.002+(i-210)/90*1.15:hold?item.contact:item.start+item.span*i/(item.id==='finish'?120:item.frames);
     const model=frame(clock),celebration=hold?{event:item.event,elapsedMs:(i-120)*1000/30}:null;
     if(i===-10){view.setCamera(item.mode);view.setZoom(item.zoom);}
     time+=1000/30;
     view.draw(model,{clock,celebration,forceFrame:true,now:time,save:D.keeperContact(s,model.minute,clock),ownHome:s.ownHome});
     if(i<0)return;
     ctx.drawImage(view.canvas,0,0,1280,720);
     const name=host.querySelector('.ball-owner');
     if(name&&!name.hidden&&name.textContent&&name.getBoundingClientRect().y>0&&name.getBoundingClientRect().x>0){
      const r=name.getBoundingClientRect();
      ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.lineJoin='round';
      ctx.strokeStyle='#0c1d28bb';ctx.strokeText(name.textContent,r.x+r.width/2,r.bottom-4);
      ctx.fillStyle='#fff';ctx.fillText(name.textContent,r.x+r.width/2,r.bottom-4);
     }
     return buffer.toDataURL('image/jpeg',.92).split(',')[1];
   };
   return plans;
 });
 console.log('LOOKS',JSON.stringify(await page.evaluate(()=>window.fitted)));
 console.log('MOVIE PLAN',JSON.stringify(clips));
 writeFileSync('clips.json',JSON.stringify(clips));
 for(const [idx,plan] of clips.entries()){
  const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','17','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart',plan.id+'.mp4'],{stdio:['pipe','inherit','inherit']});
  const done=once(ff,'close');
  for(let i=-10;i<plan.frames;i++){
   const jpeg=await page.evaluate(([k,j])=>capture(k,j),[idx,i]);
   if(i>=0&&!ff.stdin.write(Buffer.from(jpeg,'base64')))await once(ff.stdin,'drain');
  }
  ff.stdin.end();assert.equal((await done)[0],0);
  console.log('CAPTURED',plan.id,plan.frames);
 }
}finally{
 await context.close();
 renameSync(await video.path(),'game.webm');
 await browser.close();
}
