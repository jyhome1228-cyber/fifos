// Serve the repository root and set CAREER_QA_URL to the game's URL.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const [width,height] of [[1440,960],[390,844],[320,680],[844,390]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<900,reducedMotion:'no-preference'});
  await p.goto(process.env.CAREER_QA_URL||'http://127.0.0.1:8765/game/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof pitchBoard==='function');
  await p.evaluate(async()=>{
   const fixture=document.createElement('div');
   fixture.innerHTML='<div id="live-broadcast" style="--broadcast-home:#173866;--broadcast-away:#ffffff"><div class="broadcast-pitch-wrap" style="width:min(76vw,920px);height:42vw"></div></div>';
   document.body.append(fixture);
   await document.fonts.ready;
  });
  for(const focus of [false,true])for(const wide of [false,true]){
   const m=await p.evaluate(({focus,wide})=>{
    const root=document.querySelector('.broadcast-pitch-wrap');
    document.documentElement.classList.toggle('fe-watching',focus);
    root.classList.toggle('fe-focus',focus);
    root.style.height=focus?'100vh':'42vw';
    const s={fixture:{report:{addedTime:{first:{minutes:3},second:{minutes:10}}}},minute:45,spatialProgress:1};
    if(wide){Object.assign(s.fixture,{leg:2,firstHome:1,firstAway:2});s.minute=90;}
    const v={home:{goals:wide?11:0},away:{goals:wide?8:2},incidents:wide?[{type:'red',side:'home'}]:[]};
    root.innerHTML=pitchBoard(s,v,{shortName:wide?'WESM':'TEE'},{shortName:wide?'WWWX':'ELM'},{home:'#173866',away:'#ffffff'});
    const rect=e=>e.getBoundingClientRect(),node=k=>root.querySelector(k),panel=node('.fe-tv'),l=node('.fe-home'),r=node('.fe-away');
    for(const anim of panel.getAnimations())anim.finish();
    const [a,b]=panel.querySelectorAll('.fe-tally b');
    // The furthest edge of each diagonal extends past the side box.
    const x=rect(l).right-parseFloat(getComputedStyle(l,'::after').right);
    const y=rect(r).left+parseFloat(getComputedStyle(r,'::after').left);
    const icon=rect(node('.fe-tally svg'));
    const measure=()=>[rect(a).left-x,y-rect(b).right,icon.left-rect(a).right,rect(b).left-icon.right];
    const rest=measure();for(const d of [a,b])d.classList.add('fe-scored');
    const anims=panel.getAnimations({subtree:true}).filter(x=>x.animationName==='fe-digit');
    for(const anim of anims){anim.pause();anim.currentTime=anim.effect.getTiming().duration*.4;}
    const peak=measure();
    for(const anim of anims)anim.finish();
    const box=rect(panel);
    return {clock:node('time').textContent,anims:anims.length,rest,peak,offset:Math.abs(icon.x+icon.width/2-box.x-box.width/2),width:box.width,room:rect(root).right-box.right,labels:[l,r].map(e=>rect(e).width-rect(e.firstChild).width)};
   },{focus,wide});
   const context=JSON.stringify({width,focus,wide,...m});
   assert.equal(m.clock,wide?'100:00 +10':'48:00 +3');
   assert.equal(m.anims,2,context);
   assert.ok(m.rest.every(x=>x>=1)&&m.peak.every(x=>x>0),context);
   assert.ok(m.offset<1&&m.room>=0&&m.labels.every(x=>x>=2),context);
  }
  await p.close();
  console.log('PASS: score, shield and team spacing at '+width+'×'+height);
 }
}finally{await browser.close()}
