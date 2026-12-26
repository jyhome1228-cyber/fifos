"use strict";
// Isolated local career fixture, using the real inbox, storage, reward and CSS code.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."), read=f=>fs.readFileSync(path.join(root,f),"utf8");
require("../game/player-packs.js");require("../game/enhancement.js");
const P=globalThis.FIFOSPlayerPacks,players=P.catalog(P.validate(require("../data/special-players.json")),[require("../data/england-division-1.json")]);
const career={id:"boxes",season:"2026/27",fixtures:[],clubId:"A",seasonCarry:{ep:10000}};
const group=P.openTen(career,players,"ticket-box",()=>.81);
const review=P.view(career,players,new URL("https://example.test/"),{surface:"shop",reveal:{phase:"review",packId:"ticket-box",quote:group.quote}});
const result=P.view(group.next,players,new URL("https://example.test/"),{surface:"shop",reveal:{phase:"revealed",packId:"ticket-box",boxAmounts:group.boxAmounts,boxTickets:group.boxTickets,quote:group.quote}});
test("original ticket artwork, gift claims and responsive inbox",async()=>{
 const css=[...read("game/index.html").matchAll(/rel="stylesheet" href="([^"]+)"/g)].map(m=>'<link rel="stylesheet" href="'+m[1]+'">').join("");
 const match=read("game/game.js").match(/function matchTicket\(count\)\{[\s\S]*?\n\}/)[0];
 const harness='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+css+'</head><body class="game"><main id="game-app"><button id="desk-gift">선물함</button><div id="ticket-test"></div></main><script src="./engine.js"></script><script src="./player-packs.js"></script><script src="./club-desk.js"></script><script>const core=FIFOSCore;const c={...core.createCareer("Ticket QA",{id:"ENG1",ready:true,teams:[{id:"A"},{id:"B"}]},"A","ticket-qa"),welcomeBundle:1};core.write(localStorage,c);const state={page:"dashboard",tab:"home",career:c};const accountMode="local",saves=[c],accountInfo=()=>({}),careerStorage=()=>localStorage,readSaves=()=>{},frameStatus=()=>{},num=String;const r=ClubDesk.load(c);ClubDesk.advance(r,Date.now(),ClubDesk.step,()=>.5);localStorage.setItem(ClubDesk.key(c),JSON.stringify(r));'+match+';document.getElementById("ticket-test").innerHTML=matchTicket(6)+\'<div class="fe-fan"><div class="fe-admit" style="--foil-turn:0deg"></div></div>\';</script><script src="./gift-box.js"></script></body></html>';
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,"http://localhost"),f=path.resolve(root,"."+decodeURIComponent(u.pathname));
  if(u.pathname==="/game/ticket-test"){res.setHeader("Content-Type","text/html; charset=utf-8");return res.end(harness);}
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.statusCode=404;return res.end();}
  const type={".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".woff2":"font/woff2"}[path.extname(f)];
  if(type)res.setHeader("Content-Type",type);fs.createReadStream(f).pipe(res);
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 let browser;try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
  for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:width===1440?900:740},isMobile:width<500,hasTouch:width<500,reducedMotion:"reduce"});
   const errors=[];page.on("pageerror",e=>errors.push(String(e)));
   await page.clock.setFixedTime(new Date("2026-12-26T03:00:00Z"));
   await page.goto("http://127.0.0.1:"+server.address().port+"/game/ticket-test");
   await page.locator("#desk-gift").click();
   const inbox=page.locator("#gift-box"),row=inbox.locator(".inbox-row"),art=row.locator(".gift-ticket-art");
   assert.equal(await row.locator(".gift-quantity").innerText(),"티켓 +6장");
   const original=await page.locator(".fe-admit").evaluate(e=>getComputedStyle(e).backgroundImage);
   assert.match(original,/pack-ticket\.svg/);
   for(const loc of [art,page.locator(".match-ticket-art"),inbox.locator(".inbox-event .gift-ticket-art").first()]){
    const style=await loc.evaluate(e=>({bg:getComputedStyle(e).backgroundImage,w:e.offsetWidth,h:e.offsetHeight}));
    assert.equal(style.bg,original);assert.ok(style.w>20&&Math.abs(style.w/style.h-336/142)<.12,JSON.stringify(style));
   }
   assert.ok(await inbox.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().width<=innerWidth));
   assert.ok(await inbox.locator(".gift-body").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   if(process.env.TICKET_SCREENSHOTS)await page.screenshot({path:process.env.TICKET_SCREENSHOTS+"/ticket-"+width+".png"});
   await inbox.locator("[data-claim]").click();
   await inbox.locator(".gift-toast .gift-ticket-art").waitFor();
   assert.equal(await inbox.locator(".gift-toast").innerText(),"티켓 6장 지급");
   assert.equal(await inbox.locator(".gift-toast .gift-ticket-art").evaluate(e=>getComputedStyle(e).backgroundImage),original);
   assert.equal(await page.evaluate(()=>core.read(localStorage)[0].giftTickets),6);
   assert.equal(await inbox.locator("[data-claim]").count(),0);
   await inbox.locator("header button").click();await page.locator("#desk-gift").click();
   assert.equal(await inbox.locator("[data-claim]").count(),0);
   await inbox.locator("header button").click();
   // Render the actual catalog and real review/receipt output from the ledger.
   await page.evaluate(html=>{document.getElementById("game-app").innerHTML=html;document.querySelector("#pack-reveal").showModal();},review);
   const dialog=page.locator("#pack-reveal");
   assert.match(await dialog.innerText(),/6,000 EP/);
   assert.equal(await dialog.locator("[data-ten-confirm=ticket-box]").isEnabled(),true);
   assert.ok(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().width<=innerWidth));
   await page.evaluate(html=>{document.getElementById("game-app").innerHTML=html;document.querySelector("#pack-reveal").showModal();},result);
   assert.equal(await dialog.locator(".fe-box-breakdown>div").count(),10);
   assert.equal(await dialog.locator(".fe-prize-count .fe-prize-value").innerText(),"+30");
   assert.notEqual(await dialog.locator(".fe-prize-count .fe-prize-value").evaluate(e=>getComputedStyle(e).color),"rgba(0, 0, 0, 0)");
   assert.equal(await dialog.locator(".fe-box-breakdown .fe-ticket-art").first().evaluate(e=>getComputedStyle(e).backgroundImage),original);
   assert.ok(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().width<=innerWidth));
   if(process.env.TICKET_SCREENSHOTS)await page.screenshot({path:process.env.TICKET_SCREENSHOTS+"/ticket-box-"+width+".png"});
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
