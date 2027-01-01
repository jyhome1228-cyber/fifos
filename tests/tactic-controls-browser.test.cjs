"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
const read=file=>fs.readFileSync(path.join(__dirname,"..","game",file+".js"),"utf8");
const game=read("game");
const extract=(a,b)=>game.slice(game.indexOf("function "+a+"("),game.indexOf("function "+b+"(",game.indexOf("function "+a+"(")));
test("spatial live orders preserve buttons and focus with fresh labels, selection, instructions and opposition",async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 await page.setContent('<div id="game-app"><fieldset id="broadcast-command"></fieldset></div>');
 await page.addScriptTag({content:[read("tactics"),read("match"),
  "const el=document.querySelector('#game-app'),live={MAX_SUBS:5},details=FIFOSTactics,match=FIFOSMatch,esc=String,button=(label,k)=>'<button data-action='+k+'>'+label+'</button>';let liveSession;",
  extract("oppositionOrdersPanel","matchHeatmap"),extract("tacticalImpactMarkup","matchPrepFixture"),extract("broadcastCommands","broadcastStatBar")].join("\n")});
 const result=await page.evaluate(()=>{
  const players=Array.from({length:12},(_,i)=>({id:"P"+i,name:"Name"+i,position:i?"CF":"GK",preferredFoot:i===2?null:"R"}));
  const report={changes:[],awayXI:players.slice(0,11),awayTactic:"balanced",awayDetails:details.normalize()};
  const panel=el.querySelector("fieldset"),s=liveSession={fixture:{report},minute:53,changes:[],tactic:"balanced",detail:details.normalize(),ownHome:true,opponent:{players},subCount:0,spatialHTML:{}};
  panel.innerHTML=broadcastCommands(s,false);
  const by=sel=>panel.querySelector(sel),detail=by(".tl-detail"),buttons=Array.from(detail.querySelectorAll("button"));
  let retained=0,openRetained=0,focus=0,correct=0;
  const times=[];
  for(let i=0;i<24;i++){
   detail.open=false;
   s.tactic=i%2?"attacking":"defensive";
   s.detail=details.normalize({pressing:i%2?"high":"normal",approach:i%2?"counter":"mixed",opposition:{P1:{mark:i%2===1},P2:{press:true}}});
   s.commandNotice="applied "+i;
   patchCollapsedTactics(panel,s,s.spatialHTML);
   const start=performance.now();
   refreshTacticOptions(detail,s);
   times.push(performance.now()-start);
   detail.open=true;
   if(buttons.every(b=>b.isConnected))retained++;
   const check=()=>{
    const fresh=document.createElement("template");fresh.innerHTML=broadcastCommands(s,false);
    const fields=node=>Array.from(node.querySelectorAll(".tl-detail button")).map(b=>[b.dataset.liveOpp,b.dataset.oppKey,b.getAttribute("aria-pressed"),b.disabled,b.className,b.textContent]);
    if(JSON.stringify(fields(fresh.content))===JSON.stringify(fields(panel))&&[".live-command-feedback",".live-mentality-note",".opposition-orders summary b",".tl-detail summary span"].every(k=>fresh.content.querySelector(k).textContent===by(k).textContent))correct++;
   };
   check();
   const pick=by("[data-live-detail=pressing]");pick.focus();
   s.detail=details.toggleOrder(s.detail,"P1","mark");s.detail.pressing="low";s.tactic="balanced";
   if(!patchCollapsedTactics(panel,s,s.spatialHTML))panel.innerHTML=broadcastCommands(s,false);
   if(buttons.every(b=>b.isConnected))openRetained++;
   if(document.activeElement===pick)focus++;
   check();
  }
  report.changes.push({minute:54,type:"sub",side:"away",out:"P1",in:"P11"});
  s.minute=54;s.oppOrdersOpen=true;by(".opposition-orders").open=true;
  patchCollapsedTactics(panel,s,s.spatialHTML);
  times.sort((a,b)=>a-b);
  return {count:buttons.length,correct,retained,openRetained,focus,sub:!by("[data-live-opp=P1]")&&!!by("[data-live-opp=P11]")&&by(".opposition-orders").open,medianMs:times[12]};
 });
 t.diagnostic(JSON.stringify(result));
 assert.equal(result.count,60);
 assert.equal(result.correct,48);assert.equal(result.retained,24);assert.equal(result.openRetained,24);assert.equal(result.focus,24);
 assert.equal(result.sub,true);
});
