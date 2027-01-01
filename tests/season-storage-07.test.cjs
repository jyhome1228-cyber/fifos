"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
require("../game/engine.js");
const core=globalThis.FIFOSCore,head="FIFOSPACK1\n",mark="\u0001";
// Frozen reference to the original token selection and ranking format.
function reference(data){
 const json=JSON.stringify(data),re=/"(?:[^"\\]|\\.)*"/g,counts=new Map();
 for(const [v]of json.matchAll(re))if(v.length>4)counts.set(v,(counts.get(v)||0)+1);
 const dict=[...counts].map(([v,n])=>({v,score:(v.length-2)*n-v.length-6})).filter(v=>v.score>0)
  .sort((a,b)=>b.score-a.score||a.v.localeCompare(b.v)).slice(0,2048).map(x=>x.v);
 const map=new Map(dict.map((v,i)=>[v,mark+String.fromCharCode(i+256)]));
 const packed=head+JSON.stringify(dict)+"\n"+json.replace(re,v=>map.get(v)??v);
 return packed.length<json.length?packed:json;
}
test("season packets retain exact bytes for escapes, short strings and dictionary ties",()=>{
 const cases=['','x','/','\\','"','"\\"','\r\n',mark,'⚽','가나다','한글\u2028','\ud800','\u0000\b'];
 const rows=Array.from({length:2200},(_,i)=>({
  round:i,description:'\\'.repeat(i%9)+'"'+cases[i%cases.length]+'\\'.repeat(i%7),
  [cases[i%cases.length]]:'"'+cases[(i+1)%cases.length],home:'HOME',away:'RIVAL',player:'player-'+i
 }));
 const data=[rows,rows,rows],raw=core.encode(data);
 assert.ok(raw.startsWith(head));
 assert.equal(raw,reference(data));
 assert.deepEqual(JSON.parse(core.decode(raw)),data);
 assert.throws(()=>core.decode(head+'[]\n'+mark),/토큰 손상/);
});
function make(id){
 return {version:1,legacyWinTickets:0,id,manager:'QA',season:'2026/27',clubId:'OWN',leagueId:'ENG1',round:1,fixtures:[{round:1,home:'OWN',away:'RIVAL'}]};
}
test("a match updates only the active cloud slot, detaches the snapshot and preserves optimistic revisions",()=>{
 const ctx=vm.createContext({FIFOSCore:core,console,window:{addEventListener(){}},initializeApp:()=>({}),getAuth:()=>({currentUser:{uid:'qa'}}),getFirestore:()=>({}),document:{getElementById:()=>null,addEventListener(){}},setTimeout:()=>1});
 const source=fs.readFileSync(require.resolve('../game/account.js'),'utf8')
  .replace(/^import .*;$/gm,'').replace(/\bexport\s+/g,'').replace(/function schedule\(s\)\{[^\n]*\}/,"function schedule(s){s.scheduled=true;}");
 vm.runInContext(source+"\nthis.begin=records=>{session=makeSession('qa',records.map((record,i)=>({slot:'slot'+(i+1),record,revision:7+i})),{uid:'qa'});phase='cloud';return session;};",ctx);
 const old=make('1'),next={...old,round:2,fixtures:[{...old.fixtures[0],homeGoals:2,awayGoals:1}]};
 const other=make('2'),s=ctx.begin([old,other,make('3')]);
 s.storage.getItem=s.storage.setItem=()=>assert.fail("must not re-encode other careers");
 assert.equal(core.update(s.storage,old,next),undefined);
 assert.equal(s.slots[1].record,other);
 assert.equal(s.pending.size,1);assert.equal(s.scheduled,true);
 assert.equal(s.pending.get('slot1').expected,7);
 const record=s.slots[0].record;
 assert.deepEqual(record,next);assert.notEqual(record,next);
 next.fixtures[0].homeGoals=99;
 assert.equal(record.fixtures[0].homeGoals,2);
 assert.throws(()=>core.update(s.storage,old,next),/다른 창/);
 s.deleting=true;assert.throws(()=>core.update(s.storage,record,next),/삭제/);s.deleting=false;
 s.claiming=true;assert.throws(()=>core.update(s.storage,record,next),/보상/);s.claiming=false;
 const last={...record,round:3};
 core.update(s.storage,record,last);
 assert.deepEqual(s.pending.get('slot1').record,last);assert.equal(s.pending.get('slot1').expected,7);
 assert.throws(()=>core.update(s.storage,last,{...last,id:"another"}),/일치/);
});
test("local match writes preserve every other slot and reject stale saves",()=>{
 const old=make("1"),other=make("2"),next={...old,round:2};
 let raw=core.encode([other,old]);
 const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v;}};
 core.update(storage,old,next);
 assert.deepEqual(core.read(storage),[other,next]);
 assert.throws(()=>core.update(storage,old,next),/다른 창/);
});
test("canonical one-slot save handles raw JSON, packed matches, stale writes and migration",()=>{
 for(const size of [1,1400]){
  const first={...make('1'),notes:Array.from({length:size},()=>({body:"반복되는 경기 결과",phase:'경기 종료'}))};
  const next={...first,round:2};
  let raw=core.encode([first]);
  const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v;}};
  core.update(storage,first,next);
  assert.deepEqual(core.read(storage),[next]);assert.equal(raw,core.encode([next]));
  assert.throws(()=>core.update(storage,first,next),/다른 창/);
  delete first.legacyWinTickets;
  raw=JSON.stringify([first],null,2);
  const migrated=core.read(storage)[0];
  core.update(storage,migrated,next);
  assert.deepEqual(core.read(storage),[next]);
 }
});
