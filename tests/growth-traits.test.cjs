const test=require("node:test"), assert=require("node:assert/strict");
require("../game/engine.js");require("../game/growth.js");
const core=global.FIFOSCore,G=global.FIFOSGrowth;
const players=Array.from({length:1000},(_,i)=>({id:"P"+i,age:[20,25,32,33,24][i%5],overall:60+i%20,stats:{pace:61}}));
const team={id:"A",players},league={id:"ENG3",ready:true,teams:[team,{id:"B",players:[]}]};
G.configureTraits([league],()=>null);
const create=id=>core.createCareer("Coach",league,"A",id);
test("stable per career and pack, exclusive ages, only OVR 60-79",()=>{
 const a=create("first"),b=create("second");
 assert.notDeepEqual(a.talents,b.talents);
 assert.deepEqual(a.talents,create("first").talents);
 assert.equal(new Set(Object.values(a.talents.players)).size,3);
 for(const p of players){
  const k=G.trait(a,p.id);
  if(k==="prospect")assert.equal(p.age,20);
  if(k==="local")assert.ok(p.age>=25&&p.age<=32);
  assert.equal(k,G.trait(a,"PACK-"+p.id));
 }
 const outside=players.map(p=>({...p,overall:p.overall%2?59:80}));
 G.configureTraits([{teams:[{players:outside}]}],()=>null);
 assert.equal(Object.keys(create("first").talents?.players||{}).length,0);
 G.configureTraits([league],()=>null);
});
test("old career retains spend and unlocks two points on next level only",()=>{
 const c=create("old"),id=Object.keys(c.talents.players)[0];
 delete c.talents;
 const n=G.required(id,1)+G.required(id,2)-1;
 c.seasonCarry={appearances:{[id]:n}};c.growth={version:1,allocations:{[id]:{pace:1}}};
 let data;const storage={getItem:()=>data,setItem:(k,v)=>data=v};
 core.write(storage,c);
 const old=core.read(storage)[0];assert.equal(G.info(old,id).points,0);
 const next={...old,seasonCarry:{appearances:{[id]:n+1}}};
 core.update(storage,old,next);
 const loaded=core.read(storage)[0];
 assert.equal(G.info(loaded,id).points,2);
 assert.throws(()=>G.spendMany(loaded,team,id,{pace:3}));
 const spent=G.spendMany(loaded,team,id,{pace:2});
 core.updateGrowth(storage,loaded,spent);
 const saved=core.read(storage)[0];
 assert.equal(G.info(saved,id).points,0);
 assert.equal(G.apply(saved,players.find(p=>p.id===id)).stats.pace,64);
});
test("all three traits stop at 12 bonus points, ordinary players have none",()=>{
 const c=create("test");
 for(const key of ["prospect","local","hidden",null]){
  const id=players.find(p=>G.trait(c,p.id)===key).id;
  c.seasonCarry={appearances:{[id]:G.required(id,1)}};
  assert.equal(G.info(c,id).points,key?2:1);
  c.seasonCarry.appearances[id]=120;
  const info=G.info(c,id);
  assert.equal(info.bonus,key?12:0);assert.equal(info.nextPoints,1);
 }
});
