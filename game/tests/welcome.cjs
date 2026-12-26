const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
require("../player-packs.js");require("../enhancement.js");
const P=FIFOSPlayerPacks,B=FIFOSEnhancement;
const players=P.PACKS.flatMap(k=>['ST','CB'].map(position=>({id:k.id+position,collection:'base'+k.name,position})));
let c={welcomeBundle:1,fixtures:[]};
assert.equal(P.earned({}).total,3);
for(const k of [...P.PACKS,...P.EP_PACKS].filter(k=>!k.box)){
 for(let i=0;i<2;i++)c=JSON.parse(JSON.stringify(P.open(c,players,k.id,()=>.1).next));
 const third=P.open(c,players,k.id,()=>.1);
 assert.equal(third.record.epCost||third.record.cost,k.ep||k.cost);
}
assert.equal(P.ledger(c,players).history.length,14);
assert.equal(P.earned(c).total,50);
assert.equal(B.ledger(c).balance,1000);
const src=fs.readFileSync(__dirname+'/../account.js','utf8');
const data=new Map(),tx={get:async k=>({exists:()=>data.has(k),data:()=>data.get(k)}),update:(k,x)=>data.set(k,{...data.get(k),...x}),set:(k,x)=>data.set(k,{...data.get(k),...x})};
const ctx={db:{},doc:(_,a,k)=>k,ref:(a,b)=>a+b,part:(a,b,i)=>a+b+'part'+i,checkHeader(){},runTransaction:(_,f)=>f(tx),serverTimestamp:()=>1,packCareer:async()=>({parts:["abc"],codec:'gzip'})};
vm.runInNewContext(src.slice(src.indexOf('async function writeSlot'),src.indexOf('// Pending account')),ctx);
(async()=>{
 const u={uid:'new'};assert.equal((await ctx.profile(u)).welcomePending,true);
 await ctx.writeSlot(u.uid,'slot1',0,{...c,id:'test'});
 assert.equal((await ctx.profile(u)).welcomePending,false);
 await assert.rejects(ctx.writeSlot(u.uid,'slot2',0,{...c,id:'again'}),/이미/);
 data.set('old',{createdAt:1});assert.equal((await ctx.profile({uid:'old'})).welcomePending,true);
 await ctx.writeSlot('old','slot1',0,{id:'existing'});
 await ctx.writeSlot('old','slot1',1,{...c,id:'existing',welcomeLate:true},[],true);
 assert.equal((await ctx.profile({uid:'old'})).welcomePending,false);
 await assert.rejects(ctx.writeSlot('old','slot2',0,{...c,id:'duplicate'}),/이미/);
 assert.equal(P.earned({welcomeBundle:1,welcomeLate:true,fixtures:[]}).total,53);
 console.log('welcome tests passed');
})();
