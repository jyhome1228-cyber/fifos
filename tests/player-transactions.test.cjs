"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
let current,paint="";
const node={innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(){},querySelector(q){return q==="#player-transaction"?current:null},insertAdjacentHTML(where,html){
 paint=html;const listeners={},error={hidden:true,textContent:""};
 current={open:false,listeners,error,querySelector(q){return q===".tx-error"?error:{focus:()=>{this.focused=q}}},addEventListener(k,fn){listeners[k]=fn},showModal(){this.open=true},close(){this.open=false},remove(){if(current===this)current=null}};
}};
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{getElementById(){return node},currentScript:{src:"https://example.test/game/game.js"}},window:null,setTimeout(){},clearTimeout(){},scrollTo(){}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","coaches","match-view","match-scenes","match-highlights"])vm.runInContext(read("game/"+n+".js"),ctx);
for(const n of ["player-cards.js","data/player-profiles.js","data/stadium-assets.js"])vm.runInContext(read(n),ctx);
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+`
 render=()=>{};
 window.__tx={setup(s,l){leagues=[l];state.career=s;state.page="dashboard";state.tab="news"},set(s){state.career=s},show:showPlayerTransaction,markup:playerTransactionMarkup};
`,ctx);
const C=ctx.FIFOSCore,R=ctx.FIFOSRoster,E=ctx.FIFOSEnhancement,P=ctx.FIFOSPlayerPacks;
const league=C.world([ctx.FORZAPlayerProfiles.enrichLeague(require("../data/england-division-1.json"))])[0],team=league.teams[0];
const career=C.createCareer("거래 검수",league,team.id,"tx-ui-test");
function click(dialog,attr){const button={disabled:false,hasAttribute:k=>k===attr};dialog.listeners.click({target:{closest:()=>button},stopPropagation(){}});return button;}
test("transfer modal shows player and club; only confirmation commits once and produces receipt",()=>{
 const p=team.players.find(q=>q.position!=="GK"),listed=R.trade(career,league,p.id,"list"),offer=R.offerRound(listed,league,"league1"),o=offer.market.offers[p.id];
 const buyer=league.teams.find(t=>t.id===o.buyer),balance=E.ledger(offer).balance;
 ctx.__tx.setup(offer,league);let count=0,saved=offer;
 const data={player:p,team,destination:buyer,kicker:"TRANSFER OUT",title:"선수 이적 승인",successTitle:"선수 이적 완료",action:"이적 승인",amount:o.fee,moneyLabel:"이적료 수입",balance:balance+o.fee,copy:"선수와 카드는 떠납니다.",successCopy:"이적료 지급"};
 const commit=()=>{count++;saved=R.trade(offer,league,p.id,"accept");ctx.__tx.set(saved);return saved};
 ctx.__tx.show(data,commit);
 assert.match(paint,/class="card-art fe-card"/);assert.ok(paint.includes(p.nameKo));assert.ok(paint.includes(buyer.nameKo));assert.match(paint,/처리 후 잔액/);assert.match(paint,/기존 잔액/);assert.match(paint,/이적료 수입/);assert.equal(current.focused,"[data-tx-cancel]");assert.match(paint,/class="player-transaction tx-confirm"/);assert.doesNotMatch(paint,/data-tx-ack/);
 click(current,"data-tx-close");assert.equal(count,0);assert.equal(current,null);assert.equal(saved,offer);
 ctx.__tx.show(data,commit);const pending=current,b=click(pending,"data-tx-confirm");
 assert.equal(count,1);assert.equal(b.disabled,true);assert.equal(E.ledger(saved).balance,balance+o.fee);assert(!R.withTeam(saved,team).players.some(x=>x.id===p.id));assert.match(paint,/선수 이적 완료/);assert.match(paint,/현재 잔액/);assert.match(paint,/class="player-transaction tx-done"/);assert.match(paint,/data-tx-ack>확인<\/button>/);assert.doesNotMatch(paint,/data-tx-confirm/);assert.equal(current.focused,"[data-tx-ack]");
 click(current,"data-tx-close");assert.equal(count,1);
});
test("stored-card sale preview preserves roster; confirmation sells one copy and credits EP",()=>{
 const players=P.validate(require("../data/special-players.json")),draw=P.open({...career,welcomeBundle:1},players,"standard",()=>0),c=draw.next,result=P.sell(c,players,draw.record.cardId);
 assert.equal(draw.record.matchKey,"welcome/standard/1");assert.equal(draw.record.cost,0);
 const cards=P.cardCopies(c).filter(card=>card.playerId===draw.player.id);
 assert.equal(cards.length,1);assert.equal(cards[0].state,"storage");
 ctx.__tx.setup(c,league);let saved=c;
 ctx.__tx.show({player:result.player,team,kicker:"CARD SALE",stored:cards.length,total:cards.length,title:"선수카드 판매",successTitle:"카드 판매 완료",action:"카드 판매",amount:result.record.ep,balance:E.ledger(result.next).balance,copy:"등록 선수 유지",successCopy:"판매 완료"},()=>{saved=P.sell(c,players,draw.record.cardId).next;ctx.__tx.set(saved);return saved;});
 assert.ok(paint.includes(result.player.nameKo));assert.match(paint,/card-face-custom/);assert.match(paint,/class="fe-sale tx-confirm"/);assert.match(paint,/예상 수익/);assert.match(paint,/판매 후 보관함<\/dt><dd>0장/);
 assert.equal(saved,c);click(current,"data-tx-confirm");assert.equal(saved.cardSales.length,1);assert.equal(E.ledger(saved).balance,E.ledger(c).balance+result.record.ep);assert.deepEqual(saved.lineup,c.lineup);assert.match(paint,/카드 판매 완료/);
 assert.match(paint,/class="fe-sale tx-done"/);assert.match(paint,/판매 수익/);assert.match(paint,/현재 잔액/);assert.match(paint,/보관함<\/dt><dd>0장/);
 assert.match(paint,/data-tx-ack>확인<\/button>/);assert.doesNotMatch(paint,/data-tx-confirm/);
 assert.throws(()=>P.sell(saved,players,draw.record.cardId));
 click(current,"data-tx-close");
});
test("failed or stale confirmation stays open without committing",()=>{
 ctx.__tx.setup(career,league);let count=0;
 ctx.__tx.show({player:team.players[0],team,title:"확인",successTitle:"완료",action:"확정",copy:"테스트"},()=>{count++;throw Error("보유 EP가 부족합니다.");});
 const d=current,button=click(d,"data-tx-confirm");assert.equal(count,1);assert.equal(button.disabled,false);assert.equal(d.error.textContent,"보유 EP가 부족합니다.");assert.equal(d.open,true);
 ctx.__tx.set({...career});click(d,"data-tx-confirm");assert.equal(count,1);assert.match(d.error.textContent,/변경되었습니다/);
 d.listeners.cancel({preventDefault(){}});assert.equal(current,null);
});

test("incoming transfer receipt shows destination card crest and both clubs",()=>{
 const p=league.teams[1].players[0],from=league.teams[1],to=team;
 const data={player:p,team:from,source:from,destination:to,title:"선수 영입 확정",successTitle:"선수 영입 완료",action:"영입 확정",amount:-100,balance:900,receipt:()=>({team:to}),copy:"예비 명단",successCopy:"완료"};
 ctx.__tx.setup(career,league);ctx.__tx.show(data,()=>career);
 assert.ok(paint.includes(from.nameKo)&&paint.includes(to.nameKo));assert.match(paint,/tx-route/);
 const prev=paint.match(/<img class="card-crest" src="([^"]+)"/)?.[1];
 click(current,"data-tx-confirm");
 const next=paint.match(/<img class="card-crest" src="([^"]+)"/)?.[1];assert.ok(prev&&next&&prev!==next);click(current,"data-tx-close");
});
test("Dutch league players retain their portrait on the offer and the signed receipt",()=>{
 const sellers=require("../data/netherlands-division-1.json").teams;
 for(const seller of sellers)for(const player of seller.players){
  const offer={player,source:seller,destination:team,kicker:"TRANSFER IN",title:"선수 영입 확정",successTitle:"선수 영입 완료",action:"영입 확정",amount:-6360,balance:8944};
  for(const done of [false,true]){
   const markup=ctx.__tx.markup({...offer,team:done?team:seller},done);
   assert.match(markup,/class="tx-card"><span class="card-art fe-card"/,player.id);
   assert.ok(markup.includes(player.portrait.path),player.id);
   assert.ok(markup.includes(player.nameKo),player.id);
   assert.ok(markup.includes(done?offer.successTitle:offer.title),player.id);
  }
 }
});
test("renewal keeps term and annual wages separate from fee",()=>{
 const markup=ctx.__tx.markup({player:team.players[0],team,title:"재계약",facts:[["계약 기간","3시즌"],["계약 연봉","980 EP / 시즌"]],amount:-980,balance:20,copy:"계약금 즉시 차감",action:"계약 제안"});
 assert.match(markup,/3시즌/);assert.match(markup,/980 EP \/ 시즌/);assert.match(markup,/기존 잔액/);
});
test("legacy expenses are retained without a new spending action",()=>{
 const old={...career,enhancement:{history:[{id:team.players[0].id,from:0,cost:100,success:true}]}};
 assert.equal(E.ledger(old).balance,E.ledger(career).balance-100);
 assert.equal(E.attempt,undefined);
});
