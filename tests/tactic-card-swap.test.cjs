"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
let modal=null,modalHTML="";
const captureListeners=[],listeners=new Map(),node={innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(k,f){if(k==="lostpointercapture")captureListeners.push(f);listeners.set(k,f)},querySelector(sel){return sel==="#squad-placement-dialog"?modal:null},querySelectorAll(){return []},insertAdjacentHTML(_,html){modalHTML=html;modal={open:false,showModal(){this.open=true},close(){this.open=false},remove(){modal=null;modalHTML=""},querySelector(){return null}}}};
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{getElementById(){return node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){},scrollTo(){}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","coaches","growth"])vm.runInContext(read("game/"+n+".js"),ctx);
vm.runInContext(read("player-cards.js"),ctx);
const league=ctx.FIFOSCore.world([require("../data/england-division-1.json")])[0],club=league.teams[0],coach=ctx.FORZACoaches.profiles[0],career={...ctx.FIFOSCore.createCareer(coach.nameKo,league,club.id,"card-swap-test"),managerProfileId:coach.id};
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.__tacticQA={setup(c,l){state.page="dashboard";state.tab="lineup";state.lineupFilter="reserve";state.career=c;leagues=[l];core.write(localStorage,c);render=()=>{};},plan(){return editorPlan(state.career,byClub(state.career.clubId))},career(){return state.career},swap:tacticSwap,pending(){return state.lineupSwapSource},error(){return state.error},filter(){return state.lineupFilter},capture(source){tacticPlayerDrag={pointer:7,source}},activeDrag(){return !!tacticPlayerDrag}};',ctx);
const qa=ctx.__tacticQA,L=ctx.FIFOSLineup;
qa.setup(career,league);
const click=dataset=>listeners.get("click")({target:{id:"",closest(){return {dataset,disabled:false}}}});
const snapshot=p=>JSON.parse(JSON.stringify(p));
function assertStarterSwap(before,after,id,i,bench){
 assert.equal(after.ids[i],id);
 assert.equal(after.ids.filter((x,j)=>x!==before.ids[j]).length,1);
 assert.deepEqual(snapshot(after.bench),snapshot(bench?before.bench.map(x=>x===id?before.ids[i]:x):before.bench));
 assert.equal(after.formation,before.formation);
 assert.equal(new Set([...after.ids,...after.bench]).size,after.ids.length+after.bench.length);
 assert.deepEqual(snapshot(qa.career().lineup),snapshot(after));
 assert.deepEqual(snapshot(ctx.FIFOSCore.read(mem)[0].lineup),snapshot(after));
}
let plan=qa.plan();
const reserve=club.players.find(p=>p.position!=="GK"&&!plan.ids.includes(p.id)&&!plan.bench.includes(p.id)&&L.groupOptions(club,plan,p.id,"start").length);
const route=L.groupOptions(club,plan,reserve.id,"start")[0],index=Number(route.value.slice(6));
assert(qa.swap(reserve.id,route.value));
let next=qa.plan();
assertStarterSwap(plan,next,reserve.id,index,false);
assert.equal(qa.filter(),"reserve");
// Tapping a reserve then a specific compatible starter uses the exact same single-card transaction.
const incoming=club.players.find(p=>p.id===plan.ids[index]);
const route2=L.groupOptions(club,next,incoming.id,"start")[0],i2=Number(route2.value.slice(6));
click({lineupPlayer:incoming.id});
assert.equal(qa.pending(),incoming.id);
assert.deepEqual(snapshot(qa.plan()),snapshot(next));
click({slot:String(i2)});
assertStarterSwap(next,qa.plan(),incoming.id,i2,false);
assert.equal(qa.pending(),"");
plan=qa.plan();
const bench=club.players.find(p=>plan.bench.includes(p.id)&&L.groupOptions(club,plan,p.id,"start").length);
const benchRoute=L.groupOptions(club,plan,bench.id,"start")[0],bi=Number(benchRoute.value.slice(6));
click({lineupPlayer:bench.id,dropBench:bench.id});
click({slot:String(bi)});
assertStarterSwap(plan,qa.plan(),bench.id,bi,true);
// Dismissing or targeting an invalid position must not mutate the saved XI.
plan=qa.plan();
const gk=club.players.find(p=>p.position==="GK"&&!plan.ids.includes(p.id));
const invalid=L.slots(plan.formation).findIndex(x=>x.position!=="GK");
assert.equal(qa.swap(gk.id,"start:"+invalid),false);
click({lineupPlayer:gk.id});click({slot:String(invalid)});
assert.deepEqual(snapshot(qa.plan()),snapshot(plan));assert(qa.error());
click({tacSwapCancel:"1"});
assert.equal(qa.pending(),"");assert.deepEqual(snapshot(qa.plan()),snapshot(plan));
console.log("PASS: exact reserve-to-XI, tap-to-swap, bench replacement, invalid position, cancel, auto-save, unchanged formation and reserve filter");

// When touch capture moves from an inner portrait to the card, the child's
// bubbling lostpointercapture must not cancel the active drag.
const source={classList:{remove(){}},hasPointerCapture(){return false}};
qa.capture(source);captureListeners.forEach(f=>f({pointerId:7,target:{}}));assert(qa.activeDrag());
captureListeners.forEach(f=>f({pointerId:7,target:source}));assert(!qa.activeDrag());
console.log("PASS: touch capture transfer and cleanup");
