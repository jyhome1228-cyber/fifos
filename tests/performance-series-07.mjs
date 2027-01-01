// Serve the checkout on 127.0.0.1:8765, then run with Playwright Chromium.
// node tests/performance-series-07.mjs pc    (or mobile)
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';

const device=process.argv[2];
assert.ok(['pc','mobile'].includes(device));
const mobile=device==='mobile';
const result={device, games:[], errors:[], reloaded:false};
function save(){writeFileSync('series-'+device+'.json',JSON.stringify(result,null,2));}
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({
    viewport:mobile?{width:390,height:844}:{width:1440,height:900},
    isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,locale:'ko-KR',
    ...(mobile?{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'}:{})
  });
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>result.errors.push(e.message));
  page.on('crash',()=>{result.errors.push('renderer crashed');save();});
  page.on('response',r=>{
    if(r.url().startsWith('http://127.0.0.1:8765/')&&r.status()>=400)
      result.errors.push(r.status()+' '+new URL(r.url()).pathname);
  });
  const client=await page.context().newCDPSession(page);
  const proc=await browser.newBrowserCDPSession();
  // Sample the one-tab renderer outside active playback. Never force GC.
  async function memory(){
    const heap=await client.send('Runtime.getHeapUsage');
    const dom=await client.send('Memory.getDOMCounters');
    const info=await proc.send('SystemInfo.getProcessInfo');
    const candidates=info.processInfo.filter(p=>p.type==='renderer');
    const memory=[];
    for(const {id} of candidates){
      try{
        const stats=readFileSync('/proc/'+id+'/status','utf8');
        const mib=key=>Math.round(Number(stats.match(new RegExp('^'+key+':\\s+(\\d+)','m'))?.[1]||0)/102.4)/10;
        memory.push({rss:mib('VmRSS'),anon:mib('RssAnon')});
      }catch{} // The spare renderer may exit between these reads.
    }
    const active=memory.sort((a,b)=>b.rss-a.rss)[0];
    return {...active,heap:Math.round(heap.usedSize/104857.6)/10,
      backing:Math.round(heap.backingStorageSize/104857.6)/10,
      nodes:dom.nodes,workers:page.workers().length};
  }
  const loc=sel=>page.locator(sel).first();
  const hit=sel=>mobile?loc(sel).tap():loc(sel).click();
  const ready=()=>loc('[data-account-action=local],[data-save]').waitFor();
  // A disposable local save. Do not use production credentials or an existing user's data.
  await page.goto('http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
  await ready();
  await page.evaluate(mobile=>{
    const league=leagues.find(x=>x.id==='ENG3');
    const c=FIFOSCore.createCareer('전술점검',league,'ENG3-A',mobile?'fe-qa-88':'fe-qa-93');
    c.managerProfileId='COACH001';
    c.welcomeTour={version:2,step:0};
    if(mobile)c.fitness={'ENG3-A-07':73};
    localStorage.setItem('forza.firstCareerCreated','1');
    localStorage.setItem(FIFOSCore.SAVE_KEY,FIFOSCore.encode([c]));
  },mobile);

  async function openCareer(){
    await page.reload({waitUntil:'domcontentloaded'});
    await loc('[data-account-action=local],[data-save]').waitFor();
    if(await loc('[data-account-action=local]').count())await hit('[data-account-action=local]');
    await hit('[data-save]');
    await loc('.career-nav').waitFor();
  }
  await openCareer();
  await page.evaluate(()=>{
    // Sample adjacent increments of the actual WebGL counter during active play.
    const stateForHalf=()=>({draws:0,ms:0,max:0,over500:0,over1000:0,over2000:0});
    let pending;
    // Observe trusted tactical inputs and the first RAF after data adoption
    // and commit. Ignore replays of a command already in the ledger.
    document.addEventListener('click',e=>{
      const b=e.target.closest?.('[data-live-plan]'),s=liveSession;
      if(!s||!b||!e.isTrusted||s.orderPending||!window.perfSample07)return;
      const cmd={minute:s.minute,key:b.dataset.livePlan};
      pending={cmd,start:performance.now(),frames:s.frames,fixture:s.fixture,
        prior:s.changes.filter(x=>!x.ai&&x.type==='tactics').length};
      perfSample07.timings.push(cmd);
    },true);
    window.beginSample=()=>{
      pending=null;
      window.perfSample07={halves:[stateForHalf(),stateForHalf()],minute:0,maxPlayers:0,
        wrongView:0,loss:0,inputs:0,peakAt:0,timings:[],lateDraws:0,lateMs:0};
    };
    document.addEventListener('webglcontextlost',()=>{if(window.perfSample07)perfSample07.loss++;},true);
    document.addEventListener('click',e=>{
      if(e.isTrusted&&e.target.closest?.('[data-live-plan]')&&window.perfSample07)perfSample07.inputs++;
    },true);
    let last,advance;
    function tick(t){
      requestAnimationFrame(tick);
      const s=liveSession,m=window.perfSample07;
      if(!s||!m||state.page!=='live'){last=advance=null;return;}
      m.minute=Math.max(m.minute,s.minute);
      if(pending){
        const {cmd,start,frames,fixture,prior}=pending;
        const dt=Math.round(performance.now()-start);
        if(cmd.adopt===undefined&&s.frames!==frames&&s.fixture!==fixture)cmd.adopt=dt;
        if(!s.orderPending&&s.changes.filter(x=>!x.ai&&x.type==='tactics').length>prior){
          cmd.done=dt;
          pending=null;
        }
      }
      if(s.finished||s.paused||s.halftimeBreak||s.halftimeSubs||s.firstKickoffDeadline||
         s.secondKickoffDeadline||s.speed!==4||s.minute<1){last=advance=null;return;}
      const mt=pitchController?.metrics?.();
      if(s.matchViewStatus!=='3d'||!mt?.rendered){m.wrongView++;last=advance=null;return;}
      m.maxPlayers=Math.max(m.maxPlayers,Number(mt.players)||0);
      const now={t,n:mt.rendered,minute:s.minute};
      if(!last||last.n>now.n){last=advance=now;return;}
      const half=m.halves[Number(last.minute>45)];
      half.ms+=t-last.t;
      if(last.minute>=76){m.lateMs+=t-last.t;m.lateDraws+=now.n-last.n;}
      if(now.n>last.n){
        half.draws+=now.n-last.n;
        const gap=Math.round(t-advance.t);
        if(gap>Math.max(...m.halves.map(a=>a.max)))m.peakAt=advance.minute;
        half.max=Math.max(half.max,gap);
        for(const limit of [500,1000,2000])if(gap>=limit)half['over'+limit]++;
        advance=now;
      }
      last=now;
    }
    requestAnimationFrame(tick);
  });
  function ledger(){
    const c=FIFOSCore.read(careerStorage()).find(x=>x.id===state.career.id);
    return [...c.fixtures,...(c.crownCup?.rounds||[]).flatMap(r=>r.fixtures||[])]
      .filter(f=>f.homeGoals!=null&&[f.home,f.away].includes(c.clubId))
      .map(f=>[f.round,f.home,f.away,f.homeGoals,f.awayGoals]);
  }
  for(let i=1;i<=5;i++){
    for(let j=0;j<5;j++){
      await page.waitForTimeout(220);
      const modal='dialog.manager-prize[open] [data-later],dialog.fe-notice[open] button';
      if(!await loc(modal).count())break;
      await hit(modal);
    }
    const beforeKick=await memory();
    await page.evaluate(()=>beginSample());
    await hit('[data-action=simulate]:visible');
    await hit('[data-match-view="3d"]:visible');
    await hit('[data-action=prematch-direct]:visible');
    await loc('[data-speed="4"]').waitFor();
    if(!await loc('[data-speed="4"][aria-pressed=true]').count())await hit('[data-speed="4"]');
    const targets=[[5,'press'],[22,'counter'],[34,'balanced'],[50,'press'],[64,'counter'],[78,'balanced']];
    const deadline=Date.now()+540000;
    while(Date.now()<deadline){
      const status=await page.evaluate(([at,key])=>{
        const s=liveSession;
        if(state.page==='postmatch')return {done:true};
        if(s?.saveError||s?.actionError)throw Error(s.saveError||s.actionError);
        if(!s||s.finished||s.paused||s.orderPending||s.ruling||s.goalScene||s.medicalScene||
           s.penaltyScene||s.penaltyRun||s.halftimeBreak||s.minute<at||s.minute>=90||s.minute===45)return {};
        const b=document.querySelector('#touchline [data-live-plan="'+key+'"]');
        if(!b||b.disabled)return {};
        const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        if(!b.contains(document.elementFromPoint(x,y))){b.scrollIntoView({block:'center',behavior:'instant'});return {};}
        return {pt:[x,y],prior:perfSample07.inputs};
      },targets[0]||[100,'']);
      if(status.done)break;
      if(status.pt){
        if(mobile)await page.touchscreen.tap(...status.pt);
        else await page.mouse.click(...status.pt);
        if(await page.evaluate(()=>perfSample07.inputs)>status.prior)targets.shift();
      }
      await page.waitForTimeout(200);
    }
    await page.waitForFunction(()=>state.page==='postmatch');
    await page.waitForTimeout(450);
    const game=await page.evaluate(()=>{
      const f=postMatch.fixture;
      return {...perfSample07,fixture:[f.round,f.home,f.away,f.homeGoals,f.awayGoals],
        orders:f.report.changes.filter(x=>!x.ai&&x.type==='tactics').length,
        clean:!liveSession&&!pitchController&&!document.querySelector('#broadcast-pitch3d canvas')};
    });
    game.before=beforeKick;
    game.end=await memory();
    game.bytes=await page.evaluate(()=>new Blob([localStorage.getItem(FIFOSCore.SAVE_KEY)||'']).size);
    game.fps=game.halves.map(h=>Math.round(h.draws*10000/h.ms)/10);
    result.games.push(game);save();
    console.log('PERF_GAME '+JSON.stringify(game));
    assert.ok(game.clean&&game.minute===90&&game.maxPlayers>=22);
    assert.ok(game.halves.every(h=>h.draws>0&&h.ms>0));
    assert.equal(game.wrongView,0);
    assert.equal(game.loss,0);
    assert.ok(game.lateDraws>0&&game.lateMs>0);
    assert.equal(game.inputs,6);
    assert.equal(game.timings.length,game.inputs);
    assert.equal(game.orders,game.inputs);
    for(const {adopt,done} of game.timings){
      assert.ok(Number.isFinite(adopt)&&Number.isFinite(done)&&adopt>=0&&done>=adopt);
    }
    assert.deepEqual(result.errors,[]);
    assert.ok((await page.evaluate(ledger)).some(a=>JSON.stringify(a)===JSON.stringify(game.fixture)));
    const dismiss='#crown-show[open] [data-end-show]:visible';
    for(let j=0;j<3&&await loc(dismiss).count();j++){await hit(dismiss);await page.waitForTimeout(200);}
    await hit('[data-action=postmatch-next]:visible');
    await loc('.career-nav').waitFor();
  }
  await page.waitForTimeout(1200);
  result.after=await memory();
  console.log('PERF_IDLE '+JSON.stringify(result.after));
  const before=await page.evaluate(ledger);
  assert.equal(before.length,5);
  await openCareer();
  assert.deepEqual(await page.evaluate(ledger),before);
  assert.deepEqual(result.errors,[]);
  result.reloaded=true;
  console.log('PERF_SERIES_OK '+device);
} catch(e) {
  result.errors.push(e.message);throw e;
} finally {
  save();
  await browser.close();
}
