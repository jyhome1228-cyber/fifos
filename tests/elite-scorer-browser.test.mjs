import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url);
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","player-packs","enhancement","growth","roster","mindset"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,P=FIFOSPlayerPacks,R=FIFOSRoster;
const leagues=[3,1].map(n=>C.world([require("../data/england-division-"+n+".json")])[0]);
const catalog=P.catalog(P.validate(require("../data/special-players.json")),[...leagues,...C.world([require("../data/germany-division-1.json")])]);
R.setCatalog(catalog);
const legend=catalog.find(p=>p.id==="ELEVOS-BALLON-005");
assert.equal(legend.overall,97);
const winger=catalog.find(p=>p.id==="PACK-GER1-A-16");assert.equal(winger.overall,88);
const browser=await chromium.launch({headless:true});
const summary=[];
try{
 for(const league of leagues){
  // Seed only this isolated browser context using the same card opening and
  // registration APIs as the game. No changes to public or user-owned saves.
  const club=league.teams[0];
  let career={...C.createCareer("득점 분포 QA",league,club.id,"scorer-ui-"+league.id),welcomeBundle:1,quickLeft:2};
  const groups=P.eligible(catalog,[],"legendary"),idx=groups.findIndex(g=>g.players.some(p=>p.id===legend.id)),group=groups[idx];
  const sum=groups.reduce((n,g)=>n+g.weight,0),rolls=[(groups.slice(0,idx).reduce((n,g)=>n+g.weight,0)+group.weight/2)/sum,(group.players.findIndex(p=>p.id===legend.id)+.5)/group.players.length];
  const draw=P.open(career,catalog,"legendary",()=>rolls.shift());assert.equal(draw.player.id,legend.id);
  career=R.register(draw.next,catalog,club,legend.id);
  const wi=groups.findIndex(g=>g.players.some(p=>p.id===winger.id)),wg=groups[wi];
  assert.ok(wg);
  const wr=[(groups.slice(0,wi).reduce((n,g)=>n+g.weight,0)+wg.weight/2)/sum,(wg.players.findIndex(p=>p.id===winger.id)+.5)/wg.players.length];
  const wingDraw=P.open(career,catalog,"legendary",()=>wr.shift());assert.equal(wingDraw.player.id,winger.id);
  career=R.register(wingDraw.next,catalog,club,winger.id);
  const team=R.withTeam(career,club),plan=L.defaultPlan(club),slot=L.slots(plan.formation).findIndex(s=>s.position==="ST");
  const lw=L.slots(plan.formation).findIndex(s=>s.position==="LW");assert.ok(lw>=0);
  career={...career,lineup:L.assign(team,L.assign(team,plan,slot,legend.id),lw,winger.id)};
  const context=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:"reduce"});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(String(e)));
  await context.addInitScript(({key,encoded})=>{if(!localStorage.getItem(key))localStorage.setItem(key,encoded);localStorage.setItem("fe.welcome.received.v1","1");},{key:C.SAVE_KEY,encoded:C.encode([career])});
  await page.goto(process.env.CAREER_QA_URL||"http://127.0.0.1:8765/game/",{waitUntil:"domcontentloaded"});
  const local=page.locator('[data-account-action="local"]');
  const resume=page.getByRole("button",{name:/득점 분포 QA.*이어하기/});
  await local.or(resume).first().waitFor({timeout:60000});
  if(await local.isVisible())await local.click({timeout:30000});
  await resume.click({timeout:30000});
  await page.getByRole("button",{name:new RegExp(legend.nameKo||legend.name)}).first().waitFor({timeout:30000});
  for(let i=0;i<2;i++){
   assert.ok(await page.locator('[data-action="quick-sim"]').isEnabled(),"isolated fixture has available quick matches");
   await page.locator('[data-action="quick-sim"]').click({timeout:30000});
   await page.locator("#postmatch-heading").waitFor({timeout:90000});
   const raw=await page.evaluate(key=>localStorage.getItem(key),C.SAVE_KEY);
   const saved=C.read({getItem:()=>raw})[0];
   assert.equal(saved.round,i+2);
   assert.equal(saved.recruits.find(p=>p.id===legend.id).overall,97);
   assert.equal(saved.recruits.find(p=>p.id===winger.id).overall,88);
   assert.deepEqual(saved.recruits.find(p=>p.id===legend.id).stats,legend.stats);
   const fixture=saved.fixtures.find(f=>f.round===i+1&&(f.home===club.id||f.away===club.id));
   const side=fixture.home===club.id?"home":"away";
   const report=fixture.report;
   assert.equal(report.engine,"spatial-v1");
   const events=report.timeline.filter(e=>e.side===side&&e.type==="goal");
   assert.ok(FIFOSRatings.rows(report,side).some(row=>row.id===legend.id&&row.minutes>0));
   summary.push({league:league.id,round:i+1,score:[fixture.homeGoals,fixture.awayGoals],legend:events.filter(e=>e.playerId===legend.id).length,winger:events.filter(e=>e.playerId===winger.id).length,others:events.filter(e=>e.playerId!==legend.id).length,scorers:events.map(e=>e.playerName)});
   await page.locator('[data-action="postmatch-next"]').click({timeout:30000});
  }
  assert.deepEqual(errors,[]);
  await context.close();
 }
 console.log("Actual browser quick matches with unmodified registered OVR97:",JSON.stringify(summary));
}finally{await browser.close();}
