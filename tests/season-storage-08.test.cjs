"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
require("../game/engine.js");
const core=globalThis.FIFOSCore;
function make(id,size=600){
 return {version:1,id,manager:"QA",leagueId:"ENG1",clubId:"OWN",legacyWinTickets:0,round:1,createdAt:id,
  fixtures:Array.from({length:size},(_,i)=>({round:i+1,home:"OWN",away:"OTHER",report:{notes:'한글 ⚽ "역습" \\ \u0001'}}))};
}
test("postmatch uses a detached, exact snapshot without masking stale, concurrent or failed writes",()=>{
 for(const size of [1,600])for(const count of [1,3]){
  const prev=make("1",size),next={...prev,round:2},others=count===1?[]:[make("2",size),make("3",size)];
  let raw=core.encode([prev,...others]);
  assert.equal(raw.startsWith("FIFOSPACK1"),size>1);
  const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v;}};
  const refresh=core.update(storage,prev,next,true);
  assert.equal(raw,core.encode([next,...others]));
  const snapshot=refresh(storage);
  assert.deepEqual(snapshot,core.read(storage));
  snapshot[0].fixtures[0].report.notes="edited";
  assert.notEqual(snapshot[0].fixtures[0].report.notes,next.fixtures[0].report.notes);
  assert.deepEqual(core.read(storage),[next,...others]);
  assert.throws(()=>core.update(storage,prev,next,true),/다른 창/);
  const another=make("account",1);
  assert.deepEqual(refresh({getItem:()=>core.encode([another])}),[another]);
  raw=core.encode([another,...others]);
  assert.deepEqual(refresh(storage),[another,...others]);
  raw=null;assert.deepEqual(refresh(storage),[]);
  raw="FIFOSPACK1\n[]\n\u0001";
  assert.throws(()=>refresh(storage),/토큰 손상/);
  raw=core.encode([prev,...others]);
  storage.setItem=()=>{throw Error("QuotaExceededError");};
  assert.throws(()=>core.update(storage,prev,next,true),/QuotaExceeded/);
 }
});
test("packed comparison rejects a different final token, a missing suffix and extra literal text",()=>{
 const original=make("1"),next={...original,round:2};
 const packed=core.encode([original]);
 let raw=packed;
 const storage={getItem:()=>raw,setItem:()=>assert.fail("must not overwrite the real slot")};
 const stale=structuredClone(original);stale.fixtures.at(-1).report.notes+="!";
 assert.throws(()=>core.update(storage,stale,next,true),/다른 창/);
 for(raw of [packed.slice(0,-1),packed+"x",packed+"\u0001"]){
  assert.throws(()=>core.update(storage,original,next,true),/JSON|토큰|Unexpected/);
 }
});
test("cloud read uses sorted, detached slot JSON with legacy normalization and no packing",()=>{
 const ctx=vm.createContext({FIFOSCore:core,console,window:{addEventListener(){}},initializeApp:()=>({}),getAuth:()=>({currentUser:{uid:"qa"}}),getFirestore:()=>({}),document:{getElementById:()=>null,addEventListener(){}},setTimeout:()=>1});
 const source=fs.readFileSync(require.resolve("../game/account.js"),"utf8")
  .replace(/^import .*;$/gm,"").replace(/\bexport\s+/g,"").replace(/function schedule\(s\)\{[^\n]*\}/,"function schedule(){}");
 vm.runInContext(source+"\nthis.begin=records=>{session=makeSession('qa',records.map((record,i)=>({slot:'slot'+(i+1),record,revision:7+i})),{uid:'qa'});phase='cloud';return session;};",ctx);
 const old=make("2"),next={...old,round:2},other=make("1");
 delete other.legacyWinTickets;
 const s=ctx.begin([old,null,other]),storage=s.storage;
 const expected=core.read({getItem:storage.getItem});
 storage.getItem=storage.setItem=()=>assert.fail("no packet for in-memory cloud slots");
 assert.deepEqual(core.read(storage),expected);
 assert.equal(core.update(storage,old,next,true),undefined);
 const refreshed=core.read(storage);
 assert.deepEqual(refreshed.map(x=>x.id),["1","2"]);
 assert.equal(refreshed[0].legacyWinTickets,0);assert.equal(other.legacyWinTickets,undefined);
 refreshed[1].fixtures[0].report.notes="edited";
 assert.notEqual(refreshed[1].fixtures[0].report.notes,s.pending.get("slot1").record.fixtures[0].report.notes);
 assert.equal(s.pending.get("slot1").expected,7);
});
test("a full 3D result refreshes the saved list, keeps recalls and does not retry a successful write on a read failure",()=>{
 const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
 const part=(a,b)=>source.slice(source.indexOf("function "+a+"("),source.indexOf("function "+b+"("));
 for(const unreadable of [false,true]){
  const previous=make("1"),next={...previous,round:2},state={career:previous,page:"live"};
  let raw=core.encode([previous]),writes=0,reads=0,recalls=0;
  const storage={getItem(){reads++;if(unreadable&&writes)throw Error("read failed");return raw;},setItem(k,value){writes++;raw=value;}};
  const session={matchView:"3d",previous,team:{},finished:true,fulltimeShown:true,fixture:next.fixtures[0],initialPlan:{ids:[]}};
  const ctx=vm.createContext({state,window:{},liveSession:session,pendingReplacements:new WeakSet(),postMatch:null,
   accountMode:"local",menuClubs:null,saves:[],careerStorage:()=>storage,live:{forStorage:()=>next},core:{...core,read:()=>assert.fail("must use readback")},
   FIFOSPlayerPacks:{recallLegends(p){recalls++;return p;}},rawClub(){},stopLiveTimer(){},closeFulltime(){},stopLivePitch(){},
   ownCupVictory:()=>false,crown:()=>null,cupSave:c=>c,payMatch:c=>c,firstMatchGuideActive:()=>false,render(){}});
  vm.runInContext([part("readSaves","welcomePhoto"),part("commitLive","patchSubPanel"),part("showPostmatch","renderPostmatch")].join("\n"),ctx);
  ctx.commitLive();
  assert.equal(state.page,"postmatch");assert.equal(ctx.liveSession,null);assert.equal(state.career,next);
  assert.equal(writes,1);assert.equal(reads,2);
  if(unreadable){assert.match(state.storageError,/read failed/);assert.equal(recalls,0);}
  else{assert.equal(recalls,1);assert.equal(state.storageError,"");assert.deepEqual(ctx.saves,[next]);assert.notEqual(ctx.saves[0],next);}
 }
});
