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
const draw = P.open(career,players,"legendary",()=>.9999999);
assert.ok(P.isLegend(draw.player));
const state = {playerId:draw.player.id,packId:draw.pack.id,phase:"opening"};
const movie = render(draw.next,state);
assert.ok(movie.includes("walk-laurels") && movie.includes("pack-legend-stamp"));
assert.ok(movie.includes('data-pack-skip="1"') && movie.includes("fe-wrapper"));
assert.ok(movie.includes(draw.player.nameKo));
assert.ok(movie.includes("--sequence-ms:"+P.revealMs(draw.player,false)+"ms"));
const receipt = render(draw.next,{...state,phase:"revealed"});
assert.match(receipt,/data-pack-register=/);
assert.match(receipt,/data-pack-sell=/);
assert.doesNotMatch(receipt,/walk-laurels|data-pack-open=/);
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
 assert.doesNotMatch(tearing,/walk-laurels|pack-legend-stamp/);
 assert.equal((tearing.match(/class="fe-admit"/g)||[]).length,tickets);
}
console.log("PASS: legend walkout, registration, sale, five ticket amounts and post-spend receipts.");
