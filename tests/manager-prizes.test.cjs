"use strict";
// Exercise the same claim and slot transaction with a deterministic Firestore double.
const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const src=fs.readFileSync(require.resolve("../game/account.js"),"utf8");
const slice=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const docs=new Map([["users/a",{welcomePending:false}]]);
let fail=false;
async function runTransaction(db,fn){
 const writes=new Map();
 const result=await fn({
  async get(k){assert.equal(writes.size,0);return {exists:()=>docs.has(k),data:()=>docs.get(k)}},
  set(k,v){writes.set(k,v)},update(k,v){writes.set(k,{...docs.get(k),...v})},delete(k){writes.set(k,null)}
 });
 if(fail)throw Error("offline");
 for(const [k,v] of writes)docs.set(k,v);
 return result;
}
const ctx={db:{},doc:(_, ...p)=>p.join("/"),serverTimestamp:()=>0,runTransaction,MAX_PARTS:40,
 current:s=>ctx.session===s,publish(){},packCareer:async c=>({codec:"utf8",parts:[JSON.stringify(c)]})};
vm.runInNewContext(slice("const ref=","// Routine saves")+slice("function checkHeader","async function loadSlot")+slice("async function writeSlot","async function removeSlot")+slice("export async function claimManagerPrizes","export async function claimWelcome").replace("export ",""),ctx);
function device(slot){
 const record={id:slot,season:"2026/27",round:1};
 const state={uid:"a",pending:new Map(),slots:[{slot,record,revision:1}],managerPrizes:[]};
 docs.set("users/a/careers/"+slot,{careerId:slot,revision:1,partCount:1});
 return async id=>{
  ctx.session=state;const before=state.slots[0].record;
  await ctx.claimManagerPrizes(before,{...before,managerPrizes:[...(before.managerPrizes||[]),id]},[id]);
 };
}
(async()=>{
 const one=device("slot1"),two=device("slot2");
 await one("first");
 await assert.rejects(two("first"),/이미 다른/);
 assert.equal(docs.get("users/a/careers/slot2").revision,1);
 fail=true;
 await assert.rejects(two("treble"),/offline/);
 assert.equal(docs.get("users/a/careers/slot2").revision,1);
 assert.equal(docs.get("users/a").managerPrizes.length,1);
 fail=false;await two("treble");
 assert.deepEqual([...docs.get("users/a").managerPrizes],["first","treble"]);
 assert.deepEqual(JSON.parse(docs.get("users/a/careers/slot2/parts/part0").data).managerPrizes,["treble"]);
 console.log("PASS stale second device, failed write, retry and receipt consistency");
})().catch(e=>{console.error(e);process.exitCode=1});
