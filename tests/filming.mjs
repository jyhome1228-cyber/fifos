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
 await click('[data-tab="packs"]');
 await page.locator('.fe-catalog .fe-wrapper').first().waitFor({timeout:35000});
 await page.emulateMedia({reducedMotion:'no-preference'});
 const check=async label=>{
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(Array.from(document.querySelectorAll('.fe-catalog img'),img=>img.decode()))});
  const result=await page.evaluate(()=>{
   const d=document.querySelector('dialog[open]')||document.body;
   return {overflow:d.scrollWidth-d.clientWidth,bad:[...document.querySelectorAll('.fe-catalog img')].filter(im=>!im.naturalWidth).length,weights:[...document.querySelectorAll('.fe-catalog .pack-odds summary')].map(n=>n.textContent),balance:document.querySelector('.pack-balance').textContent,nav:document.querySelector('.hub-nav').getBoundingClientRect().bottom,heading:document.querySelector('.pack-head').getBoundingClientRect().top};
  });
  console.log('CHECK',label,JSON.stringify(result));await page.screenshot({path:label+'.jpg',type:'jpeg',quality:92});
  assert.equal(result.bad,0);assert.ok(result.overflow<2);
 };
 await check('shop');
 // Reproducible QA only. The app's open() debits this disposable career and picks from live pack data.
 await page.evaluate(()=>{
  const P=FIFOSPlayerPacks,original=P.open;
  P.open=function(c,p,k){const rng=k==='ticket-box'?[.81]:k==='standard'?[.9999999,0]:[0,0];return original(c,p,k,()=>rng.shift())}
 });
 await click('[data-pack-open="standard"]');
 await page.locator('dialog[open] .walk-laurels').waitFor({timeout:5000});
 await page.waitForTimeout(2980);
 await page.screenshot({path:'walkout.jpg',type:'jpeg',quality:90});
 await page.locator('dialog.legend-draw[open]').waitFor({timeout:5000});
 await check('legend');
 await click('[data-pack-register]');await check('recruit');await click('footer [data-pack-register-cancel]');
 await page.setViewportSize({width:390,height:844});await check('mobile');
 await click('[data-pack-close]');
 await click('[data-pack-open="ticket-box"]');
 await page.locator('[data-pack-skip]').click({timeout:1600}).catch(()=>{});await page.locator('.fe-ticket-result[open]').waitFor({timeout:5000});
 await check('ticket');await click('[data-pack-close]');
 await page.emulateMedia({reducedMotion:'reduce'});
 await click('[data-pack-open="starter"]');await page.locator('.pack-award[open]').waitFor({timeout:3000});await check('regular');
 await click('[data-pack-close]');await check('mobile-shop');
 assert.deepEqual(errors,[]);console.log('PASS: shop receipts, live pack assets, mobile, skip, reduced motion.');
 await page.setViewportSize({width:1440,height:960});
 const clips=await page.evaluate(async()=>{
   // Pick a real throw from a separate fixture in this browser session.
   const D=FIFOSMatchDisplay,P=FIFOSPitch,league=careerLeague(state.career);
   let s,line;
   for(let n=0;n<32&&!line;n++){
    const c=FIFOSCore.createCareer("영상 검수",league,league.teams[0].id,"sideline-"+n);
    const team=league.teams[0],f=c.fixtures.find(f=>f.round===c.round&&[f.home,f.away].includes(team.id));
    const home=league.teams.find(t=>t.id===f.home),away=league.teams.find(t=>t.id===f.away);
    const plan=FIFOSDiscipline.plan(team,c.lineup,c.discipline,c.fitness);
    const result=FIFOSAI.run(home,away,c,f,plan,"balanced",FIFOSTactics.normalize(c.detailTactics),[],true);
    s={fixture:{...f,...result.result},frames:result.frames,team,opponent:home===team?away:home,ownHome:home===team,league};
    for(let i=1;i<88&&!line;i++)for(const x of s.frames[i]){
      if(x.release?.restart==="throw"){
        line={at:D.viewClock(s,i+1,x.step/s.frames[i].at(-1).step)-x.release.age/5,minute:i+1};break;
      }
    }
   }
   if(!line)return [];
   const halves=Array.from({length:90},(_,i)=>({a:D.viewClock(s,i+1,0),b:D.viewClock(s,i+1,1)}));
   function frame(c){
    const k=halves.findIndex(h=>c<h.b),i=k<0?89:Math.max(0,k);
    const q=(c-halves[i].a)/(halves[i].b-halves[i].a);
    return P.spatialFrame(s,i+1,Math.max(0,Math.min(1,q)));
   }
   const t=e=>D.viewClock(s,e.minute,e.at);
   const plans=[];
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
   const {mount}=await import('./match-3d.mjs?v=goalflow7');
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
 await page.screenshot({path:'last.jpg'}).catch(()=>{});
 await context.close();
 
 await browser.close();
}
