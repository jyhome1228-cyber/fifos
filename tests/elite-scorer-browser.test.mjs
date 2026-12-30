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
  // Start with a migrated save. Only cards earned after the one-time
  // recall are eligible for this test of a registered starting XI.
  const club=league.teams[0];
  let career={...C.createCareer("득점 분포 QA",league,club.id,"scorer-ui-"+league.id),welcomeBundle:1,quickLeft:2};
  career=P.recallLegends(career,club,()=>"2026-12-28T00:00:00.000Z");
  for(const player of [legend,winger]){
   const old=career.specialPacks||{version:1,spent:0,owned:[],history:[]},cost=6;
   const record={cardId:"card-"+(old.history.length+1),packId:"legendary",playerId:player.id,cost,openedAt:"2026-12-29T00:00:00.000Z"};
   career={...career,specialPacks:{version:old.version,spent:old.spent+cost,owned:[...new Set([...old.owned,player.id])],history:[...old.history,record]}};
   assert.ok(P.ledger(career,catalog).owned.includes(player.id));
   career=R.register(career,catalog,club,player.id);
  }
  const team=R.withTeam(career,club),plan=L.defaultPlan(club),slot=L.slots(plan.formation).findIndex(s=>s.position==="ST");
  const lw=L.slots(plan.formation).findIndex(s=>s.position==="LW");assert.ok(lw>=0);
  career={...career,lineup:L.assign(team,L.assign(team,plan,slot,legend.id),lw,winger.id)};
  const context=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:"reduce"});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(String(e)));
  await context.addInitScript(({key,encoded})=>{if(!localStorage.getItem(key))localStorage.setItem(key,encoded);localStorage.setItem("fe.welcome.received.v1","1");},{key:C.SAVE_KEY,encoded:C.encode([career])});
  await page.goto(process.env.CAREER_QA_URL||"http://127.0.0.1:8765/game/",{waitUntil:"domcontentloaded"});
  const local=page.locator('[data-account-action="local"]');
  // The launch screen offers the most recent save before the full list.
  const resume=page.locator('button[data-save="'+career.id+'"]');
  await local.or(resume).first().waitFor({timeout:60000});
  if(await local.isVisible())await local.click({timeout:30000});
  await resume.click({timeout:30000});
  await page.waitForFunction(id=>state.career?.id===id,career.id);
  // The home dashboard now shows the squad count, not individual players.
  await page.locator('[data-action="quick-sim"]').waitFor({timeout:30000});
  const starters=await page.evaluate(()=>state.career.lineup.ids);
  assert.equal(starters[slot],legend.id);
  assert.equal(starters[lw],winger.id);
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
