"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const node={innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(){},querySelector(){return null},querySelectorAll(){return []}};
const storage=new Map(),localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
const ctx=vm.createContext({URL,console,localStorage,document:{getElementById(){return node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){},scrollTo(){}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","player-packs","enhancement","roster","coaches","growth","mindset"]){if(fs.existsSync(path.join(root,"game",n+".js")))vm.runInContext(read("game/"+n+".js"),ctx);}
vm.runInContext(read("player-cards.js"),ctx);
const C=ctx.FIFOSCore,G=ctx.FIFOSGrowth,league=C.world([require(path.join(root,"data/england-division-1.json"))])[0],team=league.teams[0],p=team.players.find(p=>p.position==="CM")||team.players.find(p=>Number.isFinite(p.stats?.pace)),other=team.players.find(x=>x.id!==p.id);
const career=C.createCareer("훈련 QA",league,team.id,"training-qa");
let matches=0;for(const f of career.fixtures){if(f.home!==team.id&&f.away!==team.id)continue;if(matches++>=G.required(p.id,1))break;const side=f.home===team.id?"home":"away";f.homeGoals=1;f.awayGoals=0;f.report={ratings:{[side]:[[p.id,p.position,90]]}}}
C.write(localStorage,career);assert.equal(G.info(career,p.id).points,1);
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.__training={setup(c,l,id){state.page="dashboard";state.tab="training";state.career=c;leagues=[l];state.growthPlayer=id;render=()=>{};},html(){return growthPanel(state.career,byClub(state.career.clubId));},page(){const t=byClub(state.career.clubId);return plannedCareerPanel("training",state.career,t,lineup.defaultPlan(t));},click(d){return handleGrowthAction({dataset:d})},career(){return state.career}};',ctx);
const ui=ctx.__training;ui.setup(career,league,p.id);
const key=G.KEYS.find(k=>Number.isFinite(p.stats[k])&&p.stats[k]<G.CAP),before=p.stats[key],html=ui.html();
assert.match(html,/포인트 보유/);assert.match(html,/다른 선수에게 양도 불가/);assert.match(html,/OVR은 그대로 유지/);assert.match(html,/data-growth-stat=/);
assert.match(ui.page(),/선수 성장[\s\S]*선수단 컨디션 관리/);
ui.click({growthFilter:"ready"});assert.equal((ui.html().match(/data-growth-player=/g)||[]).length,1);
ui.click({growthStat:key,growthId:p.id});const saved=ui.career();assert.equal(G.info(saved,p.id).points,0);assert.equal(G.info(saved,other.id).points,0);
assert.equal(G.apply(saved,p).stats[key],before+1);assert.equal(G.apply(saved,p).overall,p.overall);
assert.equal(G.info(C.read(localStorage)[0],p.id).points,0);assert.match(ui.html(),/잔여 0 PT/);assert.match(ui.html(),/PT 부족/);assert.match(ui.html(),/배분 완료/);assert.match(ui.html(),/data-growth-filter="ready" aria-pressed="true"/);assert.match(ui.html(),/현재<\/small>/);assert.match(ui.html(),/적용 후<\/small>/);
ui.click({growthStat:key,growthId:p.id});assert.equal(G.apply(ui.career(),p).stats[key],before+1);assert.match(ui.html(),/사용 가능한 성장 포인트가 없습니다/);
ui.click({growthFilter:"ready"});assert.match(ui.html(),/배분 가능한 포인트가 없습니다/);
const second=C.createCareer("훈련 QA2",league,team.id,"training-qa2");let played=0;
for(const f of second.fixtures){if(f.home!==team.id&&f.away!==team.id)continue;if(played++>=Math.max(G.required(p.id,1),G.required(other.id,1)))break;const side=f.home===team.id?"home":"away";f.homeGoals=1;f.awayGoals=0;f.report={ratings:{[side]:[[p.id,p.position,90],[other.id,other.position,90]]}}}
C.write(localStorage,second);ui.setup(second,league,p.id);ui.click({growthFilter:"ready"});ui.click({growthPlayer:p.id});
assert.equal(G.info(second,p.id).points,1);assert.equal(G.info(second,other.id).points,1);
ui.click({growthStat:key,growthId:p.id});assert.match(ui.html(),/다음 포인트 보유 선수 선택/);assert.match(ui.html(),/배분 완료/);
assert.match(ui.html(),/data-growth-undo/);
assert.ok(ui.html().includes(before+" → "+(before+1)+" · 잔여 0 PT"));
assert.match(ui.html(),/growth-receipt[\s\S]*data-growth-undo[\s\S]*growth-next-player/);
assert.equal((ui.html().match(/data-growth-undo=/g)||[]).length,1);
if(p.position==="CM")assert.equal(ui.html().match(/data-growth-stat="(.*?)"/)[1],"passing");
ui.click({growthUndo:other.id});assert.equal(G.info(ui.career(),p.id).points,0);
ui.click({growthUndo:p.id});assert.equal(G.info(ui.career(),p.id).points,1);
assert.equal(G.apply(ui.career(),p).stats[key],before);
assert.doesNotMatch(ui.html(),/growth-receipt/);
assert.equal(G.info(C.read(localStorage).find(x=>x.id===second.id),p.id).points,1);
ui.click({growthUndo:p.id});assert.equal(G.info(ui.career(),p.id).points,1);
ui.click({growthStat:key,growthId:p.id});assert.equal(G.info(ui.career(),p.id).points,0);
ui.click({growthPlayer:other.id});assert.equal((ui.html().match(/data-growth-player=/g)||[]).length,1);assert.equal(G.info(ui.career(),other.id).points,1);assert.doesNotMatch(ui.html(),/다음 포인트 보유 선수 선택/);
console.log("PASS: real career save, personal point spend, stat +1, unchanged OVR, empty filter, no overspend, training-condition order");
if(process.env.TRAINING_QA_HTML){ui.setup(career,league,p.id);ui.click({growthFilter:"all"});fs.writeFileSync(process.env.TRAINING_QA_HTML,ui.page());}
// A planned allocation must be all-or-nothing even if a later stat is invalid.
const multi={...second,seasonCarry:{appearances:{[p.id]:24}}},snapshot=JSON.stringify(multi);
const keys=G.KEYS.filter(k=>Number.isFinite(p.stats[k])&&p.stats[k]+2<=G.CAP);
const [a,b]=keys;
const budget=G.info(multi,p.id).points;
assert.ok(budget>=3);
const batch=G.spendMany(multi,team,p.id,{[a]:2,[b]:1});
assert.equal(G.info(batch,p.id).points,budget-3);
assert.equal(G.apply(batch,p).stats[a],p.stats[a]+2);
assert.equal(G.apply(batch,p).stats[b],p.stats[b]+1);
assert.equal(G.apply(batch,p).overall,p.overall);
for(const invalid of [{},{[a]:1.5},{[b]:-1},{[a]:budget+1},{[a]:1,bogus:1}])assert.throws(()=>G.spendMany(multi,team,p.id,invalid));
const capped={...team,players:team.players.map(q=>q.id===p.id?{...q,stats:{...q.stats,[b]:G.CAP}}:q)};
assert.throws(()=>G.spendMany(multi,capped,p.id,{[a]:1,[b]:1}),/최대/);
assert.equal(JSON.stringify(multi),snapshot);
console.log("PASS planned growth, caps, validation and unchanged original career");
