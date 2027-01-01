import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const width=Number(process.argv[2]||1440),mobile=width<761;
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing']});
const page=await browser.newPage({viewport:{width,height:mobile?844:960},isMobile:mobile,hasTouch:mobile});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>errors.push('tab crashed'));
try{
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 await page.locator('[data-account-action="local"]').click({timeout:60000});
 await page.waitForFunction(()=>accountMode==='local'&&leagues.some(l=>l.id==='ENG1'&&l.ready),null,{timeout:90000});
 const portrait=await page.evaluate(async()=>{
  const d=await (await fetch(new URL('data/netherlands-division-1.json',base))).json();
  const team=d.teams.find(t=>t.id==='NED1-D'),players=team.players.filter(p=>['NED1-D-02','NED1-D-07'].includes(p.id));
  const frames=players.map(p=>FIFOSPlayerCards.portraitFrame(p.portrait,p.id,base,careerPortraitAudit));
  const img=new Image();img.src=frames[0].url;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=418;const ctx=canvas.getContext('2d');
  const rgba=frames.map(f=>{ctx.clearRect(0,0,418,418);ctx.drawImage(img,f.cropX,f.cropY,418,418,0,0,418,418);return ctx.getImageData(0,0,418,418).data});
  let different=0;for(let i=0;i<rgba[0].length;i+=4){if(Math.abs(rgba[0][i]-rgba[1][i])+Math.abs(rgba[0][i+1]-rgba[1][i+1])+Math.abs(rgba[0][i+2]-rgba[1][i+2])+Math.abs(rgba[0][i+3]-rgba[1][i+3])>80)different++;}
  return {names:players.map(p=>p.nameKo),urls:frames.map(f=>f.url),crops:frames.map(f=>[f.cropX,f.cropY]),size:[img.naturalWidth,img.naturalHeight],difference:different/(418*418)};
 });
 assert.deepEqual(portrait.names,['요리스 판론','알레시오 네레티']);assert.deepEqual(portrait.crops,[[418,0],[0,836]]);assert.deepEqual(portrait.size,[1254,1254]);assert.ok(portrait.urls.every(u=>u.includes('portrait418-neretti1'))&&portrait.difference>.20,JSON.stringify(portrait));
 const report=await page.evaluate(async()=>{
  const l=leagues.find(l=>l.id==='ENG1');let s,selected;
  for(let i=0;i<4&&!selected;i++){
   const c=core.createCareer('ZD QA',l,'ENG1-A','zd-visual-'+i);
   const f=c.fixtures.find(x=>x.round===c.round&&[x.home,x.away].includes(c.clubId));
   s=FIFOSLive.create(c,l,c.tactic||'balanced',false,false,kickoffWeather(c,f));
   for(let m=0;m<s.frames.length&&!selected;m++){
    const samples=s.frames[m],f=samples.find(q=>q.release?.kind==='shot'&&q.release.curl&&Math.abs(q.release.curl)>=2.2&&!q.release.restart&&q.release.shotSkill==='curl'&&Math.sign(q.release.curl)===Math.sign(q.release.y-.5));
    if(!f)continue;
    const hit=f.release,arc=samples.filter(q=>q.trail?.shot&&q.trail.x===hit.x&&q.trail.y===hit.y);
    if(arc.length<3)continue;
    selected={minute:m+1,step:f.step-10*hit.age,hit,arc};
   }
  }
  if(!selected)throw Error('No outward finesse strike in four actual matches');
  s.paused=false;s.matchView='3d';window.__zdQA={s,selected};
  const box=document.createElement('div'),flat=document.createElement('canvas'),host=document.createElement('div');
  box.style.cssText='position:fixed;inset:0 auto auto 0;z-index:10000;width:min(100vw,1100px);aspect-ratio:16/9';flat.hidden=true;host.className='broadcast-pitch3d';host._fixtureWeather=fixtureWeather(s);box.append(flat,host);document.querySelector('#game-app').append(box);
  const D=FIFOSMatchDisplay,states=[],next=()=>new Promise(r=>requestAnimationFrame(r));const pitch=D.mount(flat,host,null,mode=>states.push(mode));window.__zdQA.pitch=pitch;
  const {minute,step,hit,arc}=selected,span=s.frames[minute-1].at(-1).step,t=Math.max(0,(step-1)/span);
  pitch.spatial(s,minute,t);pitch.setMode('3d');const start=performance.now();
  while(!pitch.metrics()?.rendered){if(states.at(-1)==='2d'||performance.now()-start>120000)throw Error('3D startup '+states);await next();}
  let max=0;const endStep=arc.at(-1).step;
  for(let i=0;i<16;i++){
   const t=(step+(endStep-step)*i/16)/span,model=FIFOSPitch.spatialFrame(s,minute,t,{}),offset=(model.ball.y-hit.y)*68-(model.ball.x-hit.x)*105/Math.tan(hit.yaw);
   if(model.trail?.shot)max=Math.max(max,offset*Math.sign(hit.curl));
   const clock=D.viewClock(s,minute,t),deadline=performance.now()+30000;
   do{await next();if(states.at(-1)!=='3d'||performance.now()>deadline)throw Error('lost 3D '+states);pitch.spatial(s,minute,t);}while(Math.abs(pitch.metrics().clock-clock)>1e-6);
  }
  // Seek to the middle of the visible arc for the screenshot.
  const target=(step+(endStep-step)*.5)/span,clock=D.viewClock(s,minute,target),deadline=performance.now()+30000;
  do{await next();if(performance.now()>deadline)throw Error('seek timed out');pitch.spatial(s,minute,target);}while(Math.abs(pitch.metrics().clock-clock)>1e-6);
  const metrics=pitch.metrics();return {minute,curl:hit.curl,max,frames:metrics.rendered,players:metrics.players,states};
 });
 assert.ok(report.max>1.2&&report.frames>0&&report.players>=18&&report.states.at(-1)==='3d',JSON.stringify(report));
 await page.screenshot({path:'zd-finesse-'+width+'.png'});
 await page.evaluate(()=>window.__zdQA.pitch.destroy());assert.deepEqual(errors,[]);console.log('ZD_BROWSER_QA',JSON.stringify({width,portrait,report,errors}));
}finally{await browser.close();}
