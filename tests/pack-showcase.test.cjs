"use strict";
// Exercise receipts against the real ledger, including the balance after spending.
const assert = require("node:assert/strict");
require("../game/player-packs.js");
require("../game/enhancement.js");
const P = globalThis.FIFOSPlayerPacks;
const base = new URL("https://example.test/fifos/");
const legends = P.validate(require("../data/special-players.json"));
const players = P.catalog(legends, [require("../data/england-division-1.json")]);
const career = {id:"showcase",season:"2026/27",fixtures:[],giftTickets:30,clubId:"A"};
const render = (c, reveal) => P.view(c,players,base,{surface:"shop",reveal}).split('<dialog class="pack-dialog').at(-1);
for(const fast of [false,true]){
 const shop=P.view(career,players,base,{surface:"shop", fast});
 const modes=[...shop.matchAll(/<input type="radio" name="pack-reveal-mode" value="(movie|fast)"([^>]*)>/g)];
 assert.equal(modes.length,2);
 assert.deepEqual(modes.filter(m=>m[2].includes("checked")).map(m=>m[1]),[fast?"fast":"movie"]);
 assert.match(shop,/role="radiogroup" aria-label="개봉 방식"/);
 assert.doesNotMatch(shop,/type="checkbox"|결과 바로 보기/);
}
assert.doesNotMatch(P.view(career,players,base,{surface:"collection"}),/pack-reveal-mode/);
const draw = P.open(career,players,"legendary",()=>.9999999);
assert.ok(P.isLegend(draw.player));
const state = {playerId:draw.player.id,packId:draw.pack.id,phase:"opening"};
const movie = render(draw.next,state);
assert.ok(movie.includes("walk-dust") && movie.includes("pack-legend-stamp"));
assert.ok(movie.includes('data-pack-skip="1"') && movie.includes("fe-wrapper"));
assert.ok(movie.includes(draw.player.nameKo));
assert.ok(movie.includes("--sequence-ms:"+P.revealMs(draw.player,false)+"ms"));
const receipt = render(draw.next,{...state,phase:"revealed"});
assert.match(receipt,/data-pack-register=/);
assert.match(receipt,/data-pack-sell=/);
assert.doesNotMatch(receipt,/walk-dust|data-pack-open=/);
const before = P.earned(draw.next).total - draw.next.specialPacks.spent;
for(const [i,x] of [.1,.6,.81,.97,.999].entries()){
 const award = P.open(draw.next,players,"ticket-box",()=>x);
 const tickets = i+1;
 const reveal = {packId:"ticket-box",boxTickets:tickets};
 const result = render(award.next,{...reveal,phase:"revealed"});
 assert.equal((result.match(/class="fe-admit"/g)||[]).length,tickets);
 assert.ok(result.includes(">"+before+"장<") && result.includes(">"+(before+tickets)+"장<"));
 assert.ok(result.includes("+"+tickets+"<") && result.includes("data-pack-close"));
 assert.doesNotMatch(result,/data-pack-skip|data-pack-open/);
 assert.equal(P.earned(award.next).total-P.ledger(award.next,players).spent,before+tickets);
 const tearing = render(award.next,{...reveal,phase:"opening"});
 assert.doesNotMatch(tearing,/walk-dust|pack-legend-stamp/);
 assert.equal((tearing.match(/class="fe-admit"/g)||[]).length,tickets);
}
console.log("PASS: legend walkout, registration, sale, five ticket amounts and post-spend receipts.");

// Only a remaining inventory item can offer a second draw inside the receipt.
for(const id of ["starter","all-ep"]){
 const start={...career,welcomeBundle:1};
 const first=P.open(start,players,id,()=>.32),second=P.open(first.next,players,id,()=>.32);
 const html=x=>render(x.next,{...x.record,phase:"revealed"});
 assert.equal(P.freeCount(first.next,id),1);
 assert.match(html(first),/보유 팩 1개 사용 · 1개 남음/);
 assert.match(html(first),/data-pack-repeat=/);
 assert.doesNotMatch(render(first.next,{...first.record,phase:"revealed",detail:true}),/data-pack-repeat|draw-receipt/);
 assert.equal(P.freeCount(second.next,id),0);
 assert.doesNotMatch(html(second),/data-pack-repeat/);
 assert.equal(second.next.specialPacks.spent,0);
 assert.equal(P.purchaseSpent(second.next),0);
 const paid=P.open(second.next,players,id,()=>.32);
 assert.match(html(paid),id==="starter"?/티켓 [0-9]+장 사용/:/EP 사용 · 잔액/);
 assert.doesNotMatch(html(paid),/data-pack-repeat/);
 const album=c=>P.view(c,players,base,{surface:"collection",collectionMode:"duplicates"});
 assert.match(album(second.next),/data-pack-player=/);
 assert.match(album({...second.next,recruits:[first.player]}),/등록 · 보관 1장/);
 assert.match(html(second),/동일 카드 2장/);
 assert.match(html(second),/선수단 0장 · 보관함 2장/);
 assert.match(html(second),/data-pack-sell="card-2"/);
 assert.equal((html(second).match(/data-pack-sell=/g)||[]).length,1);
 const registered={...second.next,recruits:[first.player]};
 assert.match(render(registered,{...second.record,phase:"revealed"}),/선수단 1장 · 보관함 1장/);
 assert.throws(()=>P.sell(registered,players,first.record.cardId),/보관/);
 const keep=P.sell(registered,players,second.record.cardId).next;
 assert.deepEqual(P.cardCopies(keep).map(x=>x.state),["registered","sold"]);
 assert.throws(()=>P.sell(keep,players,second.record.cardId),/보관/);
 assert.doesNotMatch(render(keep,{...first.record,phase:"revealed",detail:true}),/data-pack-sell=/);
 assert.match(P.view(keep,players,base,{surface:"shop",fast:true}),/data-pack-fast checked/);
 const sold=P.sell(second.next,players,first.record.cardId).next;
 assert.doesNotMatch(album(sold),/data-pack-player=/);
}
console.log("PASS: repeat guard, duplicate storage, sales and ticket/EP receipts");

require("node:test")("the four regular grades retain their odds alongside the exclusive challenger grade",()=>{
 const all=P.catalog(legends,[1,2,3,4].map(n=>require("../data/england-division-"+n+".json")));
 const samples=["base50","base60","base70","base80","legend"].map(id=>all.find(p=>p.collection===id));
 assert.deepEqual(samples.map(p=>P.grade({...p,overall:109}).id),["normal","normal","special","elite","legend"]);
 for(const k of [...P.PACKS,...P.EP_PACKS].filter(k=>!k.box)){
  const odds=P.gradeOdds(P.odds(all,[],k.id));
  assert.deepEqual(odds.map(g=>g.id),["normal","special","elite","legend","star-challenger"]);
  assert.equal(odds[4].probability,0);
  assert.ok(Math.abs(odds.reduce((sum,g)=>sum+g.probability,0)-100)<1e-7);
  assert.ok(Math.abs(odds[3].probability-k.chance)<1e-7);
 }
 for(const p of samples){
  const reveal={packId:"all-ep",playerId:p.id,phase:"opening"};
  const g=P.grade(p);
  for(const phase of ["opening","revealed"]){
   const dialog=P.view(career,all,base,{surface:"shop",reveal:{...reveal,phase}}).split('<dialog class="pack-dialog').at(-1);
   assert.ok(dialog.includes('data-grade="'+g.id+'"'));
   assert.ok(dialog.includes(phase==="opening"?g.id.toUpperCase():g.name));
  }
 }
});

require("node:test")("ten draws use inventory first, preserve single odds, and commit no partial charges",()=>{
 const saved={...career,giftTickets:0,welcomeBundle:1},snapshot=JSON.stringify(saved);
 const quote=P.batchQuote(saved,"premium");
 assert.deepEqual([quote.free,quote.cost,quote.after],[2,40,10]);
 const group=P.openTen(saved,players,"premium",()=>.3,()=>"2026-12-26T00:00:00Z");
 let single=saved;
 for(let i=0;i<10;i++)single=P.open(single,players,"premium",()=>.3,()=>"2026-12-26T00:00:00Z").next;
 assert.deepEqual(group.next,single);
 assert.equal(group.items.filter(i=>i.duplicate).length,9);
 assert.equal(new Set(group.items.map(i=>i.cardId)).size,10);
 assert.throws(()=>P.openTen(saved,players,"legendary"),/부족/);
 assert.throws(()=>P.openTen(saved,players,"ticket-box"),/부족/);
 const rich={...saved,seasonCarry:{ep:9000}};
 const paid=P.openTen(rich,players,"all-ep",()=>.42);
 assert.equal(P.purchaseSpent(paid.next),5600);
 assert.equal(paid.quote.after,4400);
 let n=0;assert.throws(()=>P.openTen(saved,players,"premium",()=>++n===13?NaN:.3),/난수/);
 assert.equal(JSON.stringify(saved),snapshot);
});

require("node:test")("each reverse reveals only the clues for its grade before the turn",()=>{
 const pool=require("../game/star-challenger-roster.js").cardPool(require("../data/star-challenger-league.json"));
 const all=P.catalog(legends,[1,2,3,4].map(n=>require("../data/england-division-"+n+".json")),pool);
 for(const [index,g] of P.GRADES.entries()){
  const p=all.find(p=>P.grade(p)===g);
  const reveal={packId:g.id==="star-challenger"?g.id:"all-ep",phase:"opening",playerId:p.id};
  const movie=P.view(career,all,base,{surface:"shop",reveal}).split('<dialog class="pack-dialog').at(-1);
  assert.ok(movie.includes("--entry:"+g.hit+"ms"));
  assert.ok(g.hit+1000<g.ms);
  assert.equal(movie.includes('class="walk-reverse"'),index>0);
  assert.equal(movie.includes('class="walk-position"'),index>0);
  assert.equal(movie.includes('class="walk-overall"'),g.id==="elite"||g.id==="legend");
  assert.equal(movie.includes('class="walk-country"'),index===3);
  assert.equal(movie.includes('class="walk-dust"'),index===3);
  assert.match(movie,/class="walk-rim"/);
  assert.equal((movie.match(/shop-foil fe-wrapper/g)||[]).length,1,"render the cover only once");
  assert.doesNotMatch(movie,/walk-fins|walk-laurels|walk-jet|walk-sparks/);
  assert.doesNotMatch(movie,/data-pack-replay|data-pack-repeat|data-pack-sheet/);
 }
});

require("node:test")("a ten-card replay presents the top card and loads each extra portrait sheet once",()=>{
 const original={...career,welcomeBundle:1};
 let seed=157;
 const group=P.openTen(original,players,"premium",()=>((seed=seed*16807%2147483647)/2147483647));
 const {items,quote,next,player}=group,snapshot=JSON.stringify(next);
 const reveal={packId:quote.id,items,quote,playerId:player.id};
 const replay=render(next,{...reveal,phase:"opening",replay:true});
 assert.match(replay,/10장 중 최고 OVR · 다시 보기/);
 assert.ok(replay.includes(player.nameKo));
 const deferred=[...replay.matchAll(/<img [^>]*data-pack-sheet[^>]*>/g)].map(m=>m[0]);
 for(const img of deferred)assert.doesNotMatch(img,/\ssrc=/,"deferred atlases must not start loading before a slot is free");
 const urls=deferred.map(tag=>tag.match(/data-src="([^"]+)"/)[1]);
 const face=id=>P.face(players.find(p=>p.id===id),base).match(/src="([^"]+)"/)?.[1];
 const sheets=new Set(items.map(i=>face(i.playerId)).filter(Boolean));
 sheets.delete(face(player.id));
 assert.ok(sheets.size>0);
 assert.deepEqual(urls,[...sheets]);
 const receipt=render(next,{...reveal,phase:"revealed",instant:true});
 assert.equal((receipt.match(/data-ten-index=/g)||[]).length,10);
 assert.equal((receipt.match(/data-pack-replay=/g)||[]).length,1);
 assert.equal((receipt.match(/data-count="/g)||[]).length,5);
 assert.match(receipt,/data-instant="true"/);
 assert.doesNotMatch(render(next,{...reveal,phase:"revealed",detail:true}),/data-pack-replay=/);
 assert.doesNotMatch(render(next,{...reveal,phase:"review"}),/data-pack-replay=/);
 assert.equal(JSON.stringify(next),snapshot);
});

require("node:test")("dialog updates skip the shop and deferred odds remain identical to the full table",()=>{
 const c=draw.next;
 const shop=P.view(c,players,base,{surface:"shop",lazyOdds:true});
 assert.match(shop,/data-load-odds/);
 assert.doesNotMatch(shop,/data-odds-row/);
 const rows=P.oddsRows(players,c.specialPacks.owned);
 const full=P.view(c,players,base,{surface:"shop"});
 assert.ok(full.includes("<tbody>"+rows+"</tbody>"));
 assert.equal((rows.match(/data-odds-row/g)||[]).length,players.length);
 const reveal={...draw.record,phase:"opening"};
 for(const phase of ["opening","revealed"]){
  const opts={surface:"shop",reveal:{...reveal,phase}};
  const modal=P.view(c,players,base,{...opts,dialogOnly:true});
  assert.ok(modal.startsWith("<dialog") && modal.endsWith("</dialog>"));
  assert.doesNotMatch(modal,/pack-workspace|pack-offer|data-odds-row/);
  assert.ok(P.view(c,players,base,opts).includes(modal));
 }
});

require("node:test")("all ticket and EP batches match ten individual draws on a growing save",()=>{
 const data=P.catalog(legends,[1,2,3,4].map(n=>require("../data/england-division-"+n+".json")));
 let saved={...career,welcomeBundle:1,giftTickets:500,seasonCarry:{ep:60000}};
 const rolls=()=>{let seed=478;return ()=>((seed=seed*16807%2147483647)/2147483647)};
 const clock=()=>{let t=0;return ()=>new Date(1780000000000+t++).toISOString()};
 for(const k of [...P.PACKS,...P.EP_PACKS].filter(k=>!k.box)){
  const snapshot=JSON.stringify(saved),group=P.openTen(saved,data,k.id,rolls(),clock());
  const roll=rolls(),now=clock();
  let single=saved;
  for(let i=0;i<10;i++)single=P.open(single,data,k.id,roll,now).next;
  assert.equal(JSON.stringify(saved),snapshot);
  assert.deepEqual(group.next,single,k.id);
  assert.equal(group.player.id,group.items[0].playerId);
  assert.equal(P.ledger(group.next,data).history.length,group.next.specialPacks.history.length);
  assert.equal(group.quote.free,2);
  assert.equal(P.batchQuote(group.next,k.id).balance,group.quote.after);
  saved=group.next;
 }
 const invalid={...saved,specialPacks:{...saved.specialPacks,spent:0}};
 let attempts=0;
 assert.throws(()=>P.openTen(invalid,data,"starter",()=>{attempts++;return .1}),/기록 오류/);
 assert.equal(attempts,0);
});

require("node:test")("all preview slots map to the catalog and only small batch cards use them",()=>{
 const fs=require("node:fs"),crypto=require("node:crypto");
 require("../game/engine.js");
 require("../game/pack-thumbs.js");
 const {side,size,files,slots}=globalThis.ForzaPackThumbs;
 const all=P.catalog(legends,globalThis.FIFOSCore.FILES.map(file=>require("../data/"+file+".json")));
 const sorted=all.slice().sort((a,b)=>a.collection.localeCompare(b.collection,"en")||a.id.localeCompare(b.id,"en"));
 assert.deepEqual(sorted.map(p=>slots[p.id]),sorted.map((_,i)=>i));
 assert.equal(files.length,Math.ceil(sorted.length/(side*side)));
 for(const file of files){
  const [path,hash]=file.split("?v=");
  const data=fs.readFileSync(require.resolve("../public/assets/pack-previews/"+path));
  assert.equal(crypto.createHash("sha256").update(data).digest("hex").slice(0,12),hash);
  assert.equal(data.toString("ascii",8,16),"WEBPVP8X");
  assert.equal(data.readUIntLE(24,3)+1,side*size);
  assert.equal(data.readUIntLE(27,3)+1,side*size);
 }
 let seed=157;
 const group=P.openTen({...career,welcomeBundle:1,giftTickets:60},all,"premium",()=>((seed=seed*16807%2147483647)/2147483647));
 const reveal={packId:group.quote.id,items:group.items,quote:group.quote,playerId:group.player.id};
 const modal=phase=>P.view(group.next,all,base,{dialogOnly:true,reveal:{...reveal,phase}});
 const movie=modal("opening"),result=modal("revealed");
 const urls=[...movie.matchAll(/data-src="([^"]+)"/g)].map(m=>m[1]);
 const images=[...result.matchAll(/<img [^>]*src="([^"]+)"[^>]*>/g)];
 assert.equal(images.length,10);
 const main=new URL(group.player.face.path,base).href;
 assert.equal(images[0][1],main);
 assert.deepEqual(urls,[...new Set(images.map(m=>m[1]).filter(u=>u!==main))]);
 assert.ok(urls.length);
 for(const [i,[tag,src]] of images.entries()){
  const p=all.find(p=>p.id===group.items[i].playerId);
  const original=new URL(p.face.path,base).href;
  if(original===main){assert.equal(src,main);continue;}
  const slot=slots[p.id];
  assert.equal(src,new URL("public/assets/pack-previews/"+files[Math.floor(slot/(side*side))],base).href);
  assert.ok(tag.includes('left:-'+(slot%side)*100+'%;top:-'+(Math.floor(slot/side)%side)*100+'%'));
  assert.ok(tag.includes('data-pack-full="'+original+'"'));
  assert.ok(P.face(p,base).includes('src="'+original+'"'));
 }
});
