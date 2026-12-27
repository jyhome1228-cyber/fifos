"use strict";
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),source=fs.readFileSync(path.join(root,"game/game.js"),"utf8");
const names=["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","player-packs","enhancement","roster","coaches","growth","mindset","hidden-skills"];
const setup=`
window.__qa={
 setup(raw){accountMode="local";const l=core.world([raw])[0],t=l.teams[0],p=t.players.filter(p=>Number.isFinite(p.stats?.pace)&&p.stats.pace<=FIFOSGrowth.CAP-FIFOSGrowth.KEYS.filter(k=>Number.isFinite(p.stats[k])).length).sort((a,b)=>b.overall-a.overall)[0];
 const c=core.createCareer("훈련 QA",l,t.id,"training-test");const count=FIFOSGrowth.KEYS.filter(k=>Number.isFinite(p.stats[k])).length;let appearances=0;for(let n=1;n<=count;n++)appearances+=FIFOSGrowth.required(p.id,n,c);c.seasonCarry={appearances:{[p.id]:appearances}};
 core.write(localStorage,c);state.page="dashboard";state.tab="training";state.career=c;leagues=[l];state.growthPlayer=p.id;readSaves();
 let renders=0;render=()=>{renders++;el.innerHTML='<section class="career-content"><div class="menu-training">'+growthPanel(state.career,byClub(state.career.clubId))+'<section class="training-condition">컨디션</section></div></section>';};
 render();return {id:p.id,pace:p.stats.pace,overall:p.overall,count,points:FIFOSGrowth.info(c,p.id).points};
 },
 state(){const saved=core.read(localStorage)[0],savedPlayer=FIFOSRoster.withTeam(saved,byClub(saved.clubId)).players.find(p=>p.id===state.growthPlayer);return {storedOverall:savedPlayer.overall,renders:document.querySelector(".growth-stat").dataset.testPreserved,career:state.career,points:FIFOSGrowth.info(state.career,state.growthPlayer).points,stored:FIFOSGrowth.info(core.read(localStorage)[0],state.growthPlayer).points};},
 confirm(){return opsDialog("클라우드 저장 삭제","테스트 커리어 삭제","삭제",false,null,"삭제에 동의합니다.");}
};`;
const injected=source.replace(/\binit\(\);\s*$/,"")+setup;
const css=[...fs.readFileSync(path.join(root,"game/index.html"),"utf8").matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map(m=>m[1]).filter(u=>!/^https?:/.test(u)).map(u=>'<link rel="stylesheet" href="'+u+'">').join("");
const html='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+css+'<body><div id="game-app"></div>'+names.map(n=>'<script src="./'+n+'.js"></script>').join("")+'<script src="../player-cards.js"></script><script src="./game.js"></script></body></html>';
(async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost"),f=path.join(root,u.pathname);if(u.pathname==="/game/qa.html"){res.setHeader("Content-Type","text/html; charset=utf-8");return res.end(html);}if(u.pathname==="/game/game.js"){res.setHeader("Content-Type","text/javascript; charset=utf-8");return res.end(injected);}if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.statusCode=404;return res.end();}res.setHeader("Content-Type",f.endsWith(".css")?"text/css":f.endsWith(".js")?"text/javascript":"application/json");res.end(fs.readFileSync(f));});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
 const url="http://127.0.0.1:"+server.address().port+"/game/qa.html",raw=JSON.parse(fs.readFileSync(path.join(root,"data/england-division-1.json"),"utf8"));
 try{
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   const page=await browser.newPage({viewport});const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(url);const data=await page.evaluate(raw=>window.__qa.setup(raw),raw);
   assert.equal(data.points,data.count);
   const order=async()=>page.locator(".growth-player-ovr b").allTextContents().then(v=>v.map(Number));
   let o=await order();assert.deepEqual(o,[...o].sort((a,b)=>b-a));
   await page.locator(".growth-sort").click();o=await order();assert.deepEqual(o,[...o].sort((a,b)=>a-b));
   await page.locator(".growth-sort").click();
   await page.locator(".growth-stat").first().evaluate(e=>e.dataset.testPreserved="yes");
   const btn=page.locator('[data-growth-stat="pace"]'),stat=btn.locator("..").locator(".growth-stat-value");
   const before=Number(await stat.textContent());const grid=page.locator(".growth-stat-grid");
   const geometry=await grid.boundingBox(),heading=await page.locator(".growth-allocate-title").boundingBox();assert.ok(heading&&geometry&&geometry.y>=heading.y+heading.height);
   // Hidden skills now live in player management, not the training panel.
   assert.equal(await page.locator(".growth-detail > .hs-open").count(),0);
   assert.match(await page.locator(".growth-identity > span").innerText(),/명단 \d+회 · 시즌 출전 0회/);
   const times=await page.evaluate(async n=>{const button=document.querySelector('[data-growth-stat="pace"]'),dur=[];for(let i=0;i<n;i++){const t=performance.now();button.click();dur.push(performance.now()-t);await new Promise(requestAnimationFrame);}return dur;},data.points);
   assert.equal(Number(await stat.textContent()),before+data.points);assert.equal(Number(await page.locator("[data-growth-ovr]").textContent()),data.overall+1);assert.equal(Number(await page.locator(".growth-card .card-rating-value strong").textContent()),data.overall+1);assert.equal(Number(await page.locator(".growth-player.active .growth-player-ovr b").textContent()),data.overall+1);assert.equal(await page.locator("[data-growth-ovr-gain]").textContent(),"+1");assert.match(await page.locator("[data-growth-ovr-next]").textContent(),new RegExp(" "+data.count+" PT"));o=await order();assert.deepEqual(o,[...o].sort((a,b)=>b-a));
   assert.equal(await page.locator("[data-growth-balance]").textContent(),"0");assert.equal(await btn.isDisabled(),true);
   assert.equal((await page.evaluate(()=>window.__qa.state())).renders,"yes");
   assert.equal((await page.evaluate(()=>window.__qa.state())).stored,0);
   assert.equal((await page.evaluate(()=>window.__qa.state())).storedOverall,data.overall+1);
   assert.equal(await page.locator(".growth-receipt,.growth-next-player,.growth-undo").count(),0);
   assert.equal((await grid.boundingBox()).height,geometry.height);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   // Confirmation dialog: exact text, missing punctuation, cancellation, and explicit acceptance.
   await page.evaluate(()=>{window.confirmResult=window.__qa.confirm();});
   const confirm=page.locator("#ops-confirm-text"),del=page.locator(".ops-ok");
   assert.equal(await del.isDisabled(),true);
   await confirm.fill("삭제에 동의합니다");assert.equal(await del.isDisabled(),true);
   await confirm.fill("삭제에 동의합니다.");assert.equal(await del.isEnabled(),true);
   await confirm.fill("삭제에 동의합니다. ");assert.equal(await del.isDisabled(),true);
   await page.locator('button[value="cancel"]').click();assert.equal(await page.evaluate(()=>window.confirmResult),false);
   await page.evaluate(()=>{window.confirmResult=window.__qa.confirm();});await confirm.fill("삭제에 동의합니다.");await del.click();assert.equal(await page.evaluate(()=>window.confirmResult),true);
   assert.deepEqual(errors,[]);
   console.log(viewport.width+"px: "+data.points+" allocations, max handler "+Math.max(...times).toFixed(1)+"ms; DOM preserved, correct persistence, OVR sort, exact delete consent");
   await page.close();
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
