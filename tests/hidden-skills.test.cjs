const assert=require("node:assert/strict"),test=require("node:test");
require("../player-cards.js");
require("../game/player-packs.js");
require("../game/growth.js");
require("../game/hidden-skills.js");
const {inspect,change}=global.ForzaHidden;
const player={id:"A",position:"CM"},career={fixtures:[],season:"2026/27",talents:{players:{A:"local"}}};
const load=c=>JSON.parse(JSON.stringify(c));
test("free draws, stored choices, replacement and keep",()=>{
 let c=career;
 for(const slot of [0,1]){
  c=load(change(c,player,slot,"draw"));
  const s=inspect(c,player);
  assert.equal(new Set(s.pending.ids).size,3);
  assert.equal(s.balance,3);
  assert.throws(()=>change(c,player,slot,"draw"));
  assert.throws(()=>change(c,player,slot,"equip","bogus"));
  c=change(c,player,slot,"equip",s.pending.ids[0]);
  assert.throws(()=>change(c,player,slot,"equip",s.pending.ids[0]));
 }
 const old=inspect(c,player).slots;
 assert.notEqual(old[0],old[1]);
 c=change(c,player,1,"draw");
 const s=inspect(c,player);
 assert.equal(s.balance,2);
 assert.ok(s.pending.ids.every(k=>!old.includes(k)));
 c=change(load(c),player,1,"keep");assert.deepEqual(inspect(c,player).slots,old);
 for(let i=0;i<2;i++){
  c=change(c,player,0,"draw");c=change(c,player,0,"equip",inspect(c,player).pending.ids[0]);
 }
 assert.throws(()=>change(c,player,0,"draw"));
 assert.equal(inspect({...c,seasonCarry:{matches:5}},player).balance,1);
 assert.equal(inspect(career,player).balance,3);
});
test("capacity and legend lock",()=>{
 assert.throws(()=>change(career,{...player,id:"B"},1,"draw"));
 for(const trait of ["prospect","local","hidden"])assert.equal(inspect({...career,talents:{players:{A:trait}}},player).slots.length,2);
 for(const position of ["GK","CB","CM","ST"]){
  const p={id:"legend1",collection:"ballon",position};
  const fixed=inspect(career,p).fixed;assert.ok(fixed);
  assert.throws(()=>change(career,p,0,"draw"));
  let c=change(career,p,1,"draw");
  c=change(c,p,1,"equip",inspect(c,p).pending.ids[0]);
  const choices=inspect(change(c,p,1,"draw"),p).pending.ids;
  assert.equal(new Set(choices).size,3);assert.ok(!choices.includes(fixed));
 }
});
test("42 field skills and eight keeper-only skills with stable legacy signatures",()=>{
 const {skills,pool,signature}=ForzaHidden;
 const field=new Set(["CB","CM","ST"].flatMap(position=>pool({position})));
 const keeper=pool({position:"GK"});
 assert.equal(field.size,42);assert.equal(keeper.length,8);
 assert.equal(new Set([...field,...keeper]).size,50);
 assert.deepEqual([...field,...keeper].sort(),Object.keys(skills).sort());
 for(const position of ["GK","CB","CM","ST"]){
  const p={id:"legend1",collection:"ballon",position};
  assert.ok(pool(p).includes(signature(p)));
  assert.ok(!["penaltySave","header","distance","short","recover"].includes(signature(p)));
 }
});
test("legend signatures follow the card even outside its natural position",()=>{
 const legends=require("../data/special-players.json").players;
 for(const p of legends){
  const expected=ForzaHidden.signature(p);
  assert.ok(expected);
  for(const position of ["CM","ST","CB","GK"])
   assert.equal(ForzaHidden.signature({...p,naturalPosition:p.position,position}),expected);
 }
});
test("unique vectors, team totals, injury time and old reports",()=>{
 const {paths,skills,report}=ForzaHidden;
 assert.deepEqual(Object.keys(paths).sort(),Object.keys(skills).sort());
 assert.equal(new Set(Object.values(paths)).size,50);
 const rows=[{id:"a",minutes:90,rating:7,goals:1},{id:"b",minutes:45,rating:6}];
 assert.equal(report({},"home",rows,String),"");
 const m=Array.from({length:45},()=>({}));
 m[44].activations=[["a","header",0],["a","header",2],["away","dive",2]];
 const html=report({spatialMetrics:m},"home",rows,String);
 assert.match(html,/data-total="2"/);
 assert.match(html,/45′ · 45\+2′/);
 assert.match(html,/파워 헤더 × 2/);
 assert.match(html,/0회/);
 assert.doesNotMatch(html,/다이빙 마스터/);
});
test("season skill totals survive serialization, switches and extra time, excluding duplicate or prior games",()=>{
 require("../game/ratings.js");
 const {seasonLog}=ForzaHidden;
 const game={home:"H",away:"A",round:1,report:{ratings:{home:[["p","CM",90,7,1,0,2,1,0,0,0,0,0]]},spatialMetrics:[{activations:[["p","touch",0],["p","touch",2],["q","touch",0]]}]}};
 const c={season:"2026/27",clubId:"H",fixtures:[game,game],extraMatches:{cup:{...game,id:"cup",report:{...game.report,spatialMetrics:[{activations:[["p","short",1]]}]}}},crownCup:{season:"2025/26",rounds:[{fixtures:[game]}]}};
 const s=seasonLog(load(c),"p");
 assert.equal(s.count,3);assert.deepEqual(s.totals,[["touch",2],["short",1]]);
 assert.equal(s.minutes,180);assert.equal(s.games[0].row.goals,1);
 assert.equal(seasonLog({...c,fixtures:[],extraMatches:{}},"p").count,0);
 assert.equal(seasonLog(c,"q").count,0);
});

test("500 EP reroll replaces pending candidates without changing slots or scout tickets",()=>{
 require("../game/enhancement.js");
 const E=FIFOSEnhancement,c0={...career,clubId:"H"};
 let c=change(c0,player,0,"draw",undefined,()=>0);
 const initial=inspect(c,player);
 assert.equal(E.ledger(c).balance,1000);
 c=change(load(c),player,0,"reroll",undefined,()=>0);
 const first=inspect(c,player);
 assert.equal(E.ledger(c).balance,500);
 assert.equal(first.balance,initial.balance);
 assert.deepEqual(first.slots,initial.slots);
 assert.equal(first.pending.ids.length,3);
 assert.ok(first.pending.ids.every(k=>!initial.pending.ids.includes(k)));
 c=change(load(c),player,0,"reroll",undefined,()=>0);
 assert.equal(E.ledger(c).balance,0);
 assert.throws(()=>change(c,player,0,"reroll"),/EP/);
 assert.equal(E.hiddenRerollSpent(c),1000);
 assert.throws(()=>change(c,player,1,"reroll"));
 const selected=inspect(c,player).pending.ids[0];
 c=change(load(c),player,0,"equip",selected);
 assert.equal(inspect(c,player).slots[0],selected);
 assert.equal(E.ledger(c).balance,0);
 assert.throws(()=>change(c,player,0,"reroll"));
});
test("keeper reroll respects fixed and equipped skills even with a small pool",()=>{
 const E=FIFOSEnhancement,p={id:"legend1",collection:"ballon",position:"GK"};
 let c={...career,clubId:"H"};
 c=change(c,p,1,"draw",undefined,()=>0);
 const first=inspect(c,p);
 c=change(c,p,1,"reroll",undefined,()=>0);
 const next=inspect(c,p);
 assert.equal(new Set(next.pending.ids).size,3);
 assert.ok(next.pending.ids.some(k=>!first.pending.ids.includes(k)));
 assert.ok(next.pending.ids.every(k=>!next.slots.includes(k)));
 assert.deepEqual(next.slots,first.slots);
 assert.equal(E.ledger(c).balance,500);
 assert.throws(()=>change(c,p,0,"reroll"));
});
