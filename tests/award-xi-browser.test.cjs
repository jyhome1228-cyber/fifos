"use strict";
// Real ceremony tab and real player-portrait markup using a fixed archived XI.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),path=require("node:path"),{chromium}=require("playwright");
const root=path.resolve(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8"),game=read("game/game.js");
const between=(a,b)=>game.slice(game.indexOf("function "+a),game.indexOf("function "+b,game.indexOf("function "+a)));
const league=require("../data/england-division-3.json"),teams=league.teams;
const groups=[["GK",["GK"]],["DEF",["RB","CB","LB","CB"]],["MID",["RM","CDM","CM"]],["ATT",["RW","ST","LW"]]].map(([group,positions],g)=>({group,players:positions.map((position,i)=>{
 const team=teams[(g*4+i)%teams.length],p=team.players.find(x=>x.position===position)||teams.flatMap(t=>t.players).find(x=>x.position===position);
 const actual=teams.find(t=>t.players.some(x=>x.id===p.id));
 return {id:p.id,name:p.nameKo,teamId:actual.id,position:p.position,rating:7.2+i/10};
})}));
test("archived best XI opens in a 4-3-3 formation on PC and narrow mobile",async()=>{
 const styles=[...read("game/index.html").matchAll(/rel="stylesheet" href="([^"]+)"/g)].map(m=>'<link rel="stylesheet" href="'+m[1]+'">').join("");
 const esc=game.match(/const esc=v=>[^\n]+/)[0];
 const helpers=[between("awardXIFormation","xiPanel"),between("xiPanel","careerBookPanel"),between("seasonCeremony","careerNotice"),between("squadPortrait","squadStatus"),between("logo","coachAvatar").split("const coaches=")[0],between("recordAttrs","awardXIFormation").split("// Reuse")[0]].join("\n");
 const harness='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'</head><body class="game"><main id="game-app"><button id="show">시상식</button></main><script src="../player-cards.js"></script><script src="./player-packs.js"></script><script>'+esc+'\nconst leagues='+JSON.stringify([league])+';const groups='+JSON.stringify(groups)+';const base=new URL("../",location.href),rawClub=id=>leagues.flatMap(l=>l.teams).find(t=>t.id===id),byClub=rawClub,careerPortraitAudit={},packPlayers=null,state={career:{clubId:leagues[0].teams[0].id},tab:"world"},campaignLabel=()=>"크라운 리그 원",leagueLogo=()=>"<span>LEAGUE</span>",seasonPodium=()=>"<p>시즌 결과</p>",seasonVerdict=()=>null;'+helpers+'\ndocument.querySelector("#show").onclick=()=>seasonCeremony(state.career,{season:"2026/27",ownLeague:"ENG3",tables:{ENG3:[]},awards:[],bestXI:groups});</script></body></html>';
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,"http://localhost"),f=path.resolve(root,"."+decodeURIComponent(u.pathname));
  if(u.pathname==="/game/award-xi-test"){res.setHeader("Content-Type","text/html; charset=utf-8");return res.end(harness);}
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.statusCode=404;return res.end();}
  const type={".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".woff2":"font/woff2",".webp":"image/webp"}[path.extname(f)];
  if(type)res.setHeader("Content-Type",type);fs.createReadStream(f).pipe(res);
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
  for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:width===1440?900:740},isMobile:width<500,hasTouch:width<500,reducedMotion:"reduce"});
   const errors=[];page.on("pageerror",e=>errors.push(String(e)));
   await page.goto("http://127.0.0.1:"+server.address().port+"/game/award-xi-test");
   await page.locator("#show").click();await page.getByRole("button",{name:"베스트 11",exact:true}).click();
   const stage=page.locator(".season-stage"),pitch=stage.locator(".award-xi-pitch");
   assert.equal(await pitch.locator(".award-xi-player").count(),11);
   assert.deepEqual(await pitch.locator(".award-xi-row").evaluateAll(rows=>rows.map(r=>[r.dataset.xiGroup,r.children.length])),[["ATT",3],["MID",3],["DEF",4],["GK",1]]);
   assert.deepEqual(await pitch.locator('[data-xi-group="DEF"] .award-xi-position').allTextContents(),["LB","CB","CB","RB"]);
   assert.deepEqual(await pitch.locator('[data-xi-group="ATT"] .award-xi-position').allTextContents(),["LW","ST","RW"]);
   const names=await pitch.locator(".award-xi-player>strong").allTextContents();
   assert.deepEqual(names.slice().sort(),groups.flatMap(g=>g.players.map(p=>p.name)).sort());
   assert.equal(await pitch.locator(".award-xi-rating").count(),11);
   assert.equal(await pitch.locator(".squad-portrait").count(),11);
   assert.equal(await pitch.locator(".squad-sprite").count(),11);
   for(const p of groups.flatMap(g=>g.players)){
    const source=teams.find(t=>t.id===p.teamId).players.find(x=>x.id===p.id).portrait.path;
    const tile=pitch.locator(".award-xi-player").filter({has:page.getByText(p.name,{exact:true})});
    assert.ok((await tile.locator(".squad-sprite").getAttribute("src")).includes(source));
   }
   assert.ok(await stage.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().width<=innerWidth));
   assert.ok(await stage.locator(".stage-body").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   assert.ok(await pitch.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   if(width===1440)assert.ok(await stage.locator(".stage-body").evaluate(e=>e.scrollHeight<=e.clientHeight+1));
   if(process.env.XI_SCREENSHOTS)await page.screenshot({path:process.env.XI_SCREENSHOTS+"/xi-"+width+".png"});
   await stage.locator("[data-exit]").click();
   const stats=await page.evaluate(()=>{const data=groups.map(g=>({...g,players:g.players.slice()}));data[0].players[0]=null;return xiPanel(data,"베스트 XI");});
   await page.locator("#game-app").evaluate((e,html)=>e.innerHTML=html,stats);
   assert.equal(await page.locator(".award-xi-player[data-record-id]").count(),10);
   assert.equal(await page.locator(".award-xi-player.vacant").count(),1);
   assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
