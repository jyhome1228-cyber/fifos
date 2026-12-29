'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {ready,createCareer,openDirect}=require('./phase1-career-browser.test.cjs');
const base=process.env.CAREER_QA_URL||'http://127.0.0.1:8765',out=process.env.CAREER_QA_SCREENSHOTS||'/tmp';
const mode=process.env.CAREER_QA_VIEW==='3d'?'3d':'2d';
const widths=process.env.CAREER_QA_WIDTH?[Number(process.env.CAREER_QA_WIDTH)]:[1363,390];
const waitMinute=(p,m)=>p.waitForFunction(t=>liveSession?.minute>=t&&!liveSession.orderPending,m,{timeout:130000});
async function instructions(p,w) {
 const click=loc=>w<600?loc.tap():loc.click();
 const shot=name=>p.screenshot({path:out+'/phase3-'+name+'-'+w+'.png'});
 const t=p.locator('#touchline');
 const order=async(key,undo=false)=>{
  const before=await p.evaluate(()=>{
   const s=liveSession,m=Math.max(0,s.minute-1);
   return {m,past:FIFOSLive.snapshot(s.fixture,m),n:s.changes.filter(c=>c.type==='tactics').length};
  });
  const start=Date.now();
  await click(t.locator(undo?'[data-action="live-restore"]':'[data-live-plan="'+key+'"]'));
  await p.waitForFunction(({key,n})=>{
   const s=liveSession;
   return !s.orderPending&&s.changes.filter(c=>c.type==='tactics').length===n+1&&
    ForzaTouchline.current(s.tactic,s.detail)===key&&document.querySelector('[data-live-plan="'+key+'"]')?.getAttribute('aria-pressed')==='true';
  },{key,n:before.n},{timeout:16000});
  const check=await p.evaluate(m=>({past:FIFOSLive.snapshot(liveSession.fixture,m),minute:liveSession.minute,error:liveSession.actionError}),before.m);
  assert.deepEqual(check.past,before.past);
  assert.ok(!check.error);
  console.log('ORDER',w,check.minute,key,undo?'restore':'select',Date.now()-start);
 };
 await openDirect(p,mode,'phase3');
 await click(p.locator('.pm-shell [data-action="prematch-kickoff"]'));
 await p.waitForFunction(()=>state.page==='live',null,{timeout:120000});
 await click(p.locator('[data-speed="4"]').filter({visible:true}).first());
 await waitMinute(p,3);
 if(mode==='3d')await p.waitForFunction(()=>{
  const h=document.querySelector('#broadcast-pitch3d');
  return h?.dataset.active==='true'&&Number(h.dataset.players)===22&&Number(h.dataset.fps)>0;
 },null,{timeout:45000});
 else assert.equal(await p.evaluate(()=>liveSession.matchView||'2d'),'2d');
 assert.equal(await t.locator('[data-live-plan]:visible').count(),3);
 const layout=await p.evaluate(()=>{
  const n=document.querySelector('#touchline'),b=n.getBoundingClientRect(),pitch=document.querySelector('.broadcast-pitch-card').getBoundingClientRect();
  return {w:document.documentElement.scrollWidth,inner:innerWidth,h:innerHeight,top:b.top,bottom:b.bottom+scrollY,x:b.x,width:b.width,pitchBottom:pitch.bottom,buttonHeights:[...n.querySelectorAll('[data-live-plan]')].map(x=>x.offsetHeight)};
 });
 console.log('LAYOUT',w,JSON.stringify(layout));await shot('start');
 assert.ok(layout.w<=layout.inner+2&&layout.bottom<=layout.h&&layout.buttonHeights.every(n=>n>=44));
 assert.ok(!await p.locator('.tl-detail').evaluate(el=>el.open));
 // A team already ahead can go through this interval without a suggestion.
 await waitMinute(p,13);
 assert.equal(await p.evaluate(()=>liveSession.changes.filter(c=>c.type==='tactics').length),0);
 console.log('ADVICE',w,await t.innerText());await shot('advice');
 await order('press');
 await click(t.locator('[data-live-plan="press"]'));
 assert.equal(await p.evaluate(()=>liveSession.changes.filter(c=>c.type==='tactics').length),1);
 await p.locator('#touchline[data-mode="impact"]').waitFor({timeout:38000});
 await shot('impact');console.log('IMPACT',w,await t.innerText());
 await waitMinute(p,25);
 await order('balanced',true);
 assert.ok(!await t.locator('[data-action="live-restore"]').isVisible());
 await click(p.locator('.tl-detail > summary'));
 await p.locator('.tl-detail [data-live-detail="pressing"]').first().waitFor({state:'visible'});
 await click(p.locator('.tl-detail > summary'));
 await waitMinute(p,55);
 await order('counter');
 await p.locator('#touchline[data-mode="impact"]').waitFor({timeout:40000});
 await shot('counter');
 await waitMinute(p,75);await order('balanced');
 if(mode==='3d')assert.equal(await p.locator('#broadcast-pitch3d').getAttribute('data-active'),'true');
 await p.waitForFunction(()=>state.page==='postmatch',null,{timeout:210000});
 const recap=p.locator('.tl-recap');await click(recap.locator('summary'));
 assert.equal(await recap.locator('li').count(),4);
 console.log('RECAP',w,await recap.innerText());
 await shot('result');
 const report=()=>p.evaluate(()=>{
  const c=state.career,f=c.fixtures.find(x=>[x.home,x.away].includes(c.clubId)&&FIFOSMatch.played(x));
  return {id:c.id,round:c.round,score:[f.homeGoals,f.awayGoals],orders:f.report.changes.filter(a=>a.type==='tactics'&&!a.ai).map(a=>[a.minute,ForzaTouchline.current(a.tactic,a.detail)])};
 });
 const saved=await report();assert.deepEqual(saved.orders.map(a=>a[1]),['press','balanced','counter','balanced']);
 await click(p.locator('[data-action="postmatch-next"]'));
 await p.waitForFunction(()=>state.page==='dashboard');
 await p.locator('.focus-home').waitFor({timeout:30000});await p.reload({waitUntil:'domcontentloaded'});
 await ready(p);await click(p.locator('[data-save="'+saved.id+'"]'));await p.locator('.focus-home').waitFor({timeout:30000});
 assert.deepEqual(await report(),saved);
 return saved;
}
(async()=>{
 for(const w of widths){
  const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...(mode==='3d'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])],executablePath:process.env.CHROMIUM_EXECUTABLE});
  const p=await browser.newPage({viewport:{width:w,height:w<600?844:936},isMobile:w<600,hasTouch:w<600,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.stack?.slice(0,520))});
  p.on('crash',()=>errors.push('RENDERER CRASH'));
  await p.route('https://www.gstatic.com/**',r=>r.abort());
  try{
   await p.goto(base+'/game/',{waitUntil:'domcontentloaded'});await ready(p);await createCareer(p);
   const result=await instructions(p,w);assert.deepEqual(errors,[]);console.log('PASS',mode,w,JSON.stringify(result));
  }catch(e){
   console.error('FAIL',w,e.stack,errors);process.exitCode=1;
   try{await p.screenshot({path:out+'/phase3-error-'+w+'.png'});console.error((await p.locator('body').innerText()).slice(0,750))}catch{}
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
