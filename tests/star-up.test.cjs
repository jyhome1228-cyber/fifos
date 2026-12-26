const assert=require('node:assert/strict');
require('../game/player-packs.js');require('../game/enhancement.js');require('../game/star-up.js');
const api=FIFOSPlayerPacks,stars=require('../data/star-challenger-league.json').teams.flatMap(t=>t.players);
const players=stars.concat([60,70,80].map(n=>({id:'base'+n,collection:'base'+n,overall:n,position:'CM'})));
let c={id:'a',clubId:'a',giftTickets:1000,sponsorIncome:20000,fixtures:[]};
for(const [n,chance] of [[60,2],[70,4],[80,6]]){
 const id='sc'+n;
 assert.equal(api.odds(players,[],id).find(x=>x.id==='star-challenger').probability,chance);
 for(const roll of [0,.999]){
 const draw=api.open(c,players,id,()=>roll);
 assert.equal(draw.player.collection==='star-challenger',roll===0);assert(draw.player.overall>=n);
 api.ledger(draw.next,players);
 }
}
const target={id:'x',overall:78,stats:{pace:74}},team={id:'a',players:[target]};
for(let i=0;i<6;i++)c=api.open(c,players,'sc80',()=>.99).next;
for(let i=0;i<6;i++){
 const material='card-'+(i+1),from=Math.max(0,i-1),p=FIFOSEnhancement.player(c,target);
 const before=FIFOSEnhancement.ledger(c).balance;
 const next=FEStars.attempt(c,{...team,players:[p]},players,'x',material,()=>i===0?.8:[80,70,50,40,30][from]/100-.001);
 assert.equal(FIFOSEnhancement.ledger(next).balance,before-2000);
 assert.equal(FIFOSEnhancement.player(next,target).overall,78+i);
 assert.equal(FIFOSEnhancement.player(next,target).stats.pace,74+i);
 assert.throws(()=>FEStars.attempt(next,team,players,'x',material));
 c=JSON.parse(JSON.stringify(next));api.ledger(c,players)
}
assert.equal(api.cardCopies(c).filter(x=>x.state==='storage').length,0);
console.log('PASS blue packs, stars 0-5, failure, expense, consumed cards, reload');
