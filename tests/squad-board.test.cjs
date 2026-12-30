"use strict";
const assert=require("node:assert/strict");
require("../game/lineup.js");
const L=globalThis.FIFOSLineup,formation="4-3-3",slots=L.slots(formation);
const players=slots.map((s,i)=>({id:"s"+i,position:s.position,overall:75,secondaryPositions:[]}));
for(const [id,position] of [["b0","GK"],["b1","ST"],["b2","CB"],["b3","CM"],["b4","LW"],["b5","LB"],["b6","RW"],["r0","GK"],["r1","ST"],["r2","CB"],["r3","CM"],["r4","LW"],["r5","RB"],["r6","RW"]])players.push({id,position,overall:70,secondaryPositions:[]});
const team={players},plan={formation,ids:slots.map((_,i)=>"s"+i),bench:Array.from({length:7},(_,i)=>"b"+i)};
const role=(p,id)=>p.ids.includes(id)?"start":p.bench.includes(id)?"bench":"reserve";
const st=slots.findIndex(s=>s.position==="ST"),starter="s"+st;
function change(base,id,group,target,other,otherRole){
 const choices=L.groupOptions(team,base,id,group);
 assert.ok(choices.some(x=>x.value===target),target+" offered");
 const next=L.move(team,base,id,target);
 assert.equal(role(next,id),group);
 if(other)assert.equal(role(next,other),otherRole);
 L.validate(team,next);assert.equal(next.ids.length,11);assert.ok(next.bench.length<=L.BENCH);
 assert.equal(new Set([...next.ids,...next.bench]).size,next.ids.length+next.bench.length);
 return next;
}
change(plan,"r1","start","start:"+st,starter,"reserve");
change(plan,"b1","start","start:"+st,starter,"bench");
change(plan,"r1","bench","bench:b1","b1","reserve");
const vacancy=change(plan,"b1","reserve","reserve");
change(vacancy,"r1","bench","bench:add");
change(plan,starter,"bench","bench:b1","b1","start");
change(plan,starter,"reserve","reserve:replace:r1","r1","start");
change(plan,starter,"reserve","reserve:replace:b1","b1","start");
change(vacancy,starter,"bench","bench:replace:r1","r1","start");
assert.deepEqual(L.groupOptions(team,plan,"r0","start").map(x=>x.value),["start:0"]);
assert.ok(L.groupOptions(team,plan,"s0","reserve").every(x=>x.player.position==="GK"));
assert.throws(()=>L.move(team,plan,"s0","reserve:replace:r1"));
assert.throws(()=>L.move(team,plan,starter,"bench:replace:r1"));
assert.deepEqual(L.groupOptions(team,plan,starter,"start"),[]);
assert.equal(plan.bench.length,7);assert.equal(role(plan,starter),"start");
console.log("PASS: all six roster group movements, vacancies, compatible keepers, explicit replacements, uniqueness and unchanged original plan");

// Exercise the actual UI click handlers and persistent saves without booting a browser.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
let modal=null,modalHTML="";
const listeners=new Map(),node={innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(k,f){listeners.set(k,f)},querySelector(sel){return sel==="#squad-placement-dialog"?modal:null},querySelectorAll(){return []},insertAdjacentHTML(_,html){modalHTML=html;modal={open:false,showModal(){this.open=true},close(){this.open=false},remove(){modal=null;modalHTML=""},querySelector(){return null}}}};
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{getElementById(){return node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){},scrollTo(){}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","coaches","growth"])vm.runInContext(read("game/"+n+".js"),ctx);
vm.runInContext(read("player-cards.js"),ctx);
const league=ctx.FIFOSCore.world([require("../data/england-division-1.json")])[0],club=league.teams[0],coach=ctx.FORZACoaches.profiles[0],career={...ctx.FIFOSCore.createCareer(coach.nameKo,league,club.id,"board-test"),managerProfileId:coach.id};
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.__board={drop:squadDrop,tactics(){state.tab="lineup"},roster(){state.tab="squad"},setup(c,l){state.page="dashboard";state.tab="squad";state.career=c;leagues=[l];core.write(localStorage,c);render=()=>{const t=byClub(c.clubId);el.innerHTML=squadPanel(state.career,l,t,editorPlan(state.career,t));};render();},plan(){return editorPlan(state.career,byClub(state.career.clubId));},career(){return state.career},dirty(){state.lineupDraft=this.plan();state.lineupDirty=true;render()},draft(){return state.lineupDraft}};',ctx);
ctx.__board.setup(career,league);
const click=dataset=>{
 const attrs=new Set(Object.keys(dataset).map(k=>"[data-"+k.replace(/[A-Z]/g,ch=>"-"+ch.toLowerCase())+"]"));
 const button={dataset,disabled:false,matches:selectors=>selectors.split(",").some(s=>attrs.has(s.trim()))};
 return listeners.get("click")({target:{id:"",closest:sel=>sel==="button"?button:null}});
};
// The roster and hidden skills share this grouping, including a pending tactics change.
function checkGroups(){
 const current=ctx.__board.plan(),groups=ctx.squadGroups(club,current);
 assert.deepEqual(Array.from(groups,g=>g[0]),["선발","후보","예비"]);
 const [xi,subs,rest]=Array.from(groups,g=>Array.from(g[1],p=>p.id));
 assert.deepEqual(xi,[...current.ids]);
 assert.deepEqual(subs,[...current.bench]);
 assert.deepEqual([...xi,...subs,...rest].sort(),club.players.map(p=>p.id).sort());
}
checkGroups();
assert.match(node.innerHTML,/data-board-group="start"/);assert.match(node.innerHTML,/data-board-group="bench"/);assert.match(node.innerHTML,/data-board-group="reserve"/);
const before=ctx.__board.plan(),reserve=club.players.find(p=>!before.ids.includes(p.id)&&!before.bench.includes(p.id)&&p.position!=="GK"),opts=ctx.FIFOSLineup.groupOptions(club,before,reserve.id,"start");
assert.ok(opts.length);
// Touch drop on the tab must preview only. The source moves after an explicit choice.
click({squadSelect:reserve.id});
assert.ok(node.innerHTML.includes('data-squad-profile="'+reserve.id+'"'));
assert.doesNotMatch(node.innerHTML,/data-upgrade-go/);
ctx.__board.drop(reserve.id,null,"start");
assert.ok(modal?.open);
assert.match(modalHTML,/slot-comparison/);
assert.equal(role(ctx.__board.plan(),reserve.id),"reserve");
click({squadPlacementClose:"1"});
ctx.__board.drop(reserve.id,null,"bench");
assert.ok(modal?.open);
assert.match(modalHTML,/data-target="bench:/);
assert.equal(role(ctx.__board.plan(),reserve.id),"reserve");
click({squadPlacementClose:"1"});
click({squadReady:"1"});
assert.match(node.innerHTML,/data-squad-reset=/);
assert.doesNotMatch(node.innerHTML,/data-squad-select=/);
click({squadReset:"1"});
assert.ok(node.innerHTML.includes('data-squad-profile="'+reserve.id+'"'));
assert.equal((node.innerHTML.match(/data-squad-select=/g)||[]).length,club.players.length);
ctx.__board.drop(reserve.id,opts[0].player.id,"start");
assert.equal(role(ctx.__board.career().lineup,reserve.id),"start");
checkGroups();
click({squadUndo:"1"});
click({squadChoose:reserve.id});assert.ok(modal?.open);assert.match(modalHTML,/선택하면 바로 저장됩니다/);assert.ok(modalHTML.includes('data-target="'+opts[0].value+'"'));
click({squadPlacementClose:"1"});assert.equal(modal,null);
click({squadDestination:"start",squadSource:reserve.id});assert.ok(modal?.open);
click({squadMove:reserve.id,target:opts[0].value});assert.equal(role(ctx.__board.plan(),reserve.id),"start");assert.equal(role(ctx.__board.career().lineup,reserve.id),"start");assert.match(node.innerHTML,/저장 완료/);
click({squadUndo:"1"});assert.equal(role(ctx.__board.plan(),reserve.id),"reserve");assert.deepEqual(JSON.parse(JSON.stringify(ctx.__board.plan())),JSON.parse(JSON.stringify(before)));
ctx.__board.tactics();
const original=JSON.stringify(ctx.__board.plan()),alternate=before.formation==="3-5-2"?"4-3-3":"3-5-2";
click({formation:alternate});
const changed=ctx.__board.career();
assert.equal(changed.lineup.formation,alternate);
assert.deepEqual([...changed.lineup.ids].sort(),[...before.ids].sort());
click({formation:alternate});
assert.equal(ctx.__board.career(),changed);
click({restoreFormation:"1"});
assert.equal(JSON.stringify(ctx.__board.plan()),original);
const restored=ctx.__board.career();
click({restoreFormation:"1"});
assert.equal(ctx.__board.career(),restored);
// Alternating between the two editors must preserve the same ordered history.
ctx.__board.roster();
ctx.__board.drop(reserve.id,opts[0].player.id,"start");
const swapped=JSON.stringify(ctx.__board.plan());
ctx.__board.tactics();click({formation:alternate});
assert.equal(ctx.__board.plan().formation,alternate);
click({restoreFormation:"1"});assert.equal(JSON.stringify(ctx.__board.plan()),swapped);
ctx.__board.roster();click({squadUndo:"1"});assert.equal(JSON.stringify(ctx.__board.plan()),original);
ctx.__board.tactics();
const snapshots=[original];
for(let i=0;i<6;i++){
 click({formation:i%2?before.formation:alternate});
 snapshots.push(JSON.stringify(ctx.__board.plan()));
}
for(let i=5;i>=1;i--){
 click({restoreFormation:"1"});assert.equal(JSON.stringify(ctx.__board.plan()),snapshots[i]);
}
click({restoreFormation:"1"});assert.equal(JSON.stringify(ctx.__board.plan()),snapshots[1]);
click({formation:before.formation});
ctx.__board.roster();
const benchId=before.bench[0];click({squadDestination:"reserve",squadSource:benchId});assert.equal(role(ctx.__board.career().lineup,benchId),"reserve");
checkGroups();
ctx.__board.dirty();click({squadDestination:"bench",squadSource:benchId});assert.equal(role(ctx.__board.draft(),benchId),"bench");assert.equal(role(ctx.__board.career().lineup,benchId),"reserve");assert.match(node.innerHTML,/변경 사항 저장 필요/);
checkGroups();
console.log("PASS: three columns, selected replacement modal, cancel, saved group move, undo, direct move, existing draft stays unsaved");
