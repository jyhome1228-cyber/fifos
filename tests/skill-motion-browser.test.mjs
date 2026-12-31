// Run with a static server at the repository root. No account, saves or
// predetermined results. The live clock is accelerated for long-run QA.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/';
const browser=await chromium.launch({
 headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing']
});
try{
 for(const [name,width,height] of [['pc',1440,960],['mobile',390,844]]){
  const mobile=name==='mobile',errors=[];
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('crash',()=>errors.push('tab crashed'));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('[data-account-action="local"]').click({timeout:45000});
  await page.waitForFunction(()=>accountMode==='local'&&leagues.some(l=>l.id==='ENG1'&&l.ready),null,{timeout:90000});
  await page.evaluate(()=>{
   const league=leagues.find(l=>l.id==='ENG1');
   window.qaCareer=core.createCareer('3D 검수',league,'ENG1-A','skills-02');
   document.querySelector('#game-app').replaceChildren();
   window.qaLosses=0;
   document.addEventListener('webglcontextlost',e=>{if(e.target.isConnected)window.qaLosses++;},true);
  });
  for(let i=0;i<2;i++){
   const result=await page.evaluate(async({i,mobile})=>{
    const c=window.qaCareer,l=leagues.find(l=>l.id===c.leagueId),team=l.teams.find(t=>t.id===c.clubId);
    const f=c.fixtures.find(x=>x.round===c.round&&[x.home,x.away].includes(c.clubId));
    // Only change the disposable test squad. Equipped skills still have to
    // qualify through the normal rules, including the late-corner score check.
    const presets=i?['lastCorner','goalLine','block','aerial','tackle','doubleTouch','oneTouch','lobThrough','curl','header','scissorsKick']:
     ['rush','read','goalLine','recover','sprint','noLook','through','bodyFeint','elastico','volley','chip'];
    const players={};
    team.startingXI.forEach((id,n)=>{
     const player=team.players.find(p=>p.id===id),pool=ForzaHidden.pool(player);
     players[id]={slots:[pool.includes(presets[n])?presets[n]:pool[n%pool.length]]};
    });
    const s=FIFOSLive.create({...c,hiddenSkills:{version:1,spent:0,players}},l,c.tactic||'balanced',false,false,kickoffWeather(c,f));
    s.paused=false;s.matchView='3d';
    const box=document.createElement('div'),flat=document.createElement('canvas'),host=document.createElement('div');
    box.style.cssText='position:fixed;inset:0 auto auto 0;z-index:10000;width:min(100vw,1100px);aspect-ratio:16/9';
    flat.hidden=true;host.className='broadcast-pitch3d';host._fixtureWeather=fixtureWeather(s);
    box.append(flat,host);document.querySelector('#game-app').append(box);
    const D=FIFOSMatchDisplay,states=[],next=()=>new Promise(r=>requestAnimationFrame(r));
    const pitch=D.mount(flat,host,null,mode=>states.push(mode));
    let rendered;
    try{
     if(s.frames.length!==90)throw Error('incomplete fixture');
     // A replay of a previously saved packet must also ignore old callouts.
     const activations=s.fixture.report.spatialMetrics.flatMap(m=>m.activations||[]).length;
     const motions=s.frames.flat().filter(q=>q.motions?.length).length;
     if(s.frames.some(a=>a.some(q=>q.badges||q.badgeClock!=null)))throw Error('badge-only payload');
     const model=FIFOSPitch.spatialFrame(s,1,0),view=FIFOSPitch.mount(flat);
     const ctx=flat.getContext('2d'),text=ctx.fillText,labels=[];
     ctx.fillText=function(t,...args){labels.push(t);return text.call(this,t,...args);};
     try{
      view.drawModel(s,{...model,badgeClock:.1,badges:[{id:model.players[0].id,key:'header',time:0}]},true);
      if(!labels.length||labels.includes(ForzaHidden.skills.header[0]))throw Error('unexpected flat labels');
     }finally{ctx.fillText=text;view.destroy();}
     D.preload(s).catch(e=>console.warn(e));pitch.spatial(s,1,0);pitch.setMode('3d');
     const start=performance.now();
     while(!pitch.metrics()?.rendered){
      if(states.at(-1)==='2d'||performance.now()-start>120000)throw Error('3D startup '+states);
      await next();
     }
     for(let minute=1;minute<=90;minute++){
      const span=s.frames[minute-1].at(-1).step/FIFOSSpatial.STEPS;
      const count=Math.ceil(3*span),points=new Set(Array.from({length:count},(_,j)=>(j+1)/count));
      // Play a denser sequence around actual shot and save events.
      for(const e of s.fixture.report.timeline)if(e.minute===minute&&Number.isFinite(e.at)){
       for(const seconds of [-.52,-.28,-.12,0,.12,.28,.52]){
        const t=e.at+seconds/(5*span);
        if(t>0&&t<1)points.add(t);
       }
      }
      for(const t of [...points].sort((a,b)=>a-b)){
       const clock=D.viewClock(s,minute,t),deadline=performance.now()+30000;
       do{
        await next();
        if(states.at(-1)!=='3d'||performance.now()>deadline)throw Error('lost 3D at '+minute+' '+states);
        pitch.spatial(s,minute,t);
       }while(Math.abs(pitch.metrics().clock-clock)>1e-6);
      }
      if(host.querySelector('.skill-badge'))throw Error('skill label over pitch');
      FIFOSLive.tick(s);
     }
     if(!s.finished||!s.halftime)throw Error('clock incomplete');
     window.qaCareer=FIFOSLive.forStorage(s);
     const m=pitch.metrics();
     rendered={activations,motions,round:c.round,minutes:s.minute,clock:m.clock,frames:m.rendered,players:m.players,
      shots:s.fixture.report.timeline.length,score:[s.fixture.homeGoals,s.fixture.awayGoals],states,losses:window.qaLosses};
    }finally{pitch.destroy();box.remove();}
    if(host.querySelector('canvas'))throw Error('retained WebGL surface');
    return rendered;
   },{i,mobile});
   console.log(name,JSON.stringify(result));
   assert.equal(result.minutes,90);
   assert.ok(result.frames>=270&&result.clock>=90&&result.players>=18);
   assert.ok(result.activations>0&&result.motions>0);
   assert.equal(result.losses,0);
   assert.deepEqual(errors,[]);
  }
  await page.close();
 }
}finally{await browser.close();}
