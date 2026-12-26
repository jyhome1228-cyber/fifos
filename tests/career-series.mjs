// Run against a local web server after installing Playwright Chromium.
// node tests/career-series.mjs pc   (or mobile)
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const mobile=process.argv[2]==='mobile';
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},isMobile:mobile,hasTouch:mobile});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('crash',()=>errors.push('renderer crashed'));
 const ready=()=>page.waitForFunction(()=>typeof leagues!=='undefined'&&leagues.length>=10&&state.page==='account',null,{timeout:60000});
 await page.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
 await ready();
 await page.evaluate(()=>{
  localStorage.setItem('forza.matchView','3d');
  accountMode='local';state.tactic='balanced';
  const league=leagues.find(l=>l.id==='ENG1');
  state.career=core.createCareer('테스트 감독',league,league.teams[0].id,'round13-live');
  core.write(careerStorage(),state.career);
 });
 const scores=[];
 for(let i=1;i<=5;i++){
  await page.evaluate(async()=>{
   if(state.page==='postmatch')finishPostmatch('match');
   else{state.page='dashboard';state.tab='match';render();}
   await new Promise(r=>setTimeout(r,1200));
   const start=performance.now();
   requestMatch();
   while(preparingMatch)await new Promise(r=>setTimeout(r,25));
   const s=liveSession;
   if(s?.matchView!=='3d')throw Error(state.error||'Expected 3D');
   prematchStep=2;s.speed=4;startPrematchKickoff(s);
   const data=window.seriesMetrics={draws:0,minute:0,firstMs:null};
   function sample(){
    if(liveSession!==s)return;
    const draws=pitchController?.metrics?.()?.rendered;
    if(draws){
     data.firstMs??=Math.round(performance.now()-start);
     data.draws=draws;data.minute=s.minute;
    }
    requestAnimationFrame(sample);
   }
   requestAnimationFrame(sample);
  });
  await page.waitForFunction(()=>state.page==='postmatch'||liveSession?.saveError,null,{polling:500,timeout:450000});
  const result=await page.evaluate(()=>{
   if(liveSession?.saveError)throw Error(liveSession.saveError);
   const f=postMatch.fixture;
   return {...window.seriesMetrics,score:[f.homeGoals,f.awayGoals],saved:core.read(careerStorage())[0].round,
    clean:!liveSession&&!pitchController&&!document.querySelector('#broadcast-pitch3d canvas')};
  });
  console.log(i,result);
  assert.equal(result.saved,i+1);
  assert.ok(result.clean&&result.draws>0&&result.minute>=89);
  scores.push(result.score);
 }
 await page.reload({waitUntil:'domcontentloaded'});
 await ready();
 const saved=await page.evaluate(()=>{
  accountMode='local';
  const c=core.read(careerStorage())[0];
  return [c.round,c.fixtures.filter(f=>f.round<=5&&(f.home===c.clubId||f.away===c.clubId))
   .sort((a,b)=>a.round-b.round).map(f=>[f.homeGoals,f.awayGoals]),localStorage.getItem('forza.matchView')];
 });
 assert.deepEqual(saved,[6,scores,'3d']);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
