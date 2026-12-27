const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
for(const n of ['lineup','tactics','fitness','discipline','match','spatial-engine','ratings','ai','live','growth','mindset','development'])require('../game/'+n+'.js');
const D=FIFOSDevelopment,G=FIFOSGrowth,T=FIFOSTactics,A=FIFOSAI,L=FIFOSLineup;
const league=require('../data/england-division-1.json'),home=league.teams[0],away=league.teams[5];
D.configure([league]);G.configureTraits([league],()=>null);
const p=home.players.find(p=>p.age<=23&&D.potential(p)>p.overall&&D.planOptions(p).includes('passing')),q=away.players.find(p=>p.age<=22&&D.potential(p)>p.overall+5);
assert.ok(p&&q);
const base={id:'dev7',clubId:home.id,leagueId:'ENG1',season:'2026/27',round:1,fixtures:[],fitness:{},discipline:{},development:{version:1,points:{[p.id]:3},sessions:{[p.id]:1},focus:[p.id]}};
const make=(value)=>D.setPlan({...base,mindset:{[p.id]:{trust:value,morale:value,satisfaction:value}}},home,p.id,'passing');
let high=D.scout(make(95),away,q.id),low=make(20);
const fixture=(i)=>({round:i,home:home.id,away:away.id,homeGoals:1,awayGoals:1,report:{fitness:{home:[{id:p.id,minutes:90}],away:[]}}});
let first;
for(let i=1;i<=5;i++){
 const f=fixture(i),key='league|'+i;high=D.settle(high,f,key,home);low=D.settle(low,f,key,home);
 assert.equal(D.settle(high,f,key,home),high);
 if(i===2){first=D.assessment(high,q);assert.equal(first.status,'complete');assert.equal(first.observations,2);high=D.scout(high,away,q.id);assert.equal(D.assessment(high,q).low,first.low);}
}
const deep=D.assessment(high,q),growth=D.growthReport(high,p),slower=D.growthReport(low,p);
assert.equal(deep.status,'complete');assert.equal(deep.observations,5);assert.ok(deep.high-deep.low<first.high-first.low&&deep.confidence>first.confidence);
assert.ok(growth.rate.rate>slower.rate.rate&&D.bonus(high,p.id)>D.bonus(low,p.id));
assert.ok(high.growth.allocations[p.id].passing>0&&D.bonus(high,p.id)>=3+high.growth.allocations[p.id].passing);
assert.equal(growth.rows.length,5);assert.equal(G.info(high,p.id).points>=3,true);assert.throws(()=>D.scout(high,away,q.id));
assert.deepEqual(D.growthReport(JSON.parse(JSON.stringify(high)),p),growth);
const cup=D.settle(high,fixture(6),'career|cup|6',home);assert.equal(D.growthReport(cup,p).rows.at(-1).trainingPT,0);
const plan=L.defaultPlan(home),detail=T.normalize(),f={home:home.id,away:away.id,round:1};
const run=A.run(home,away,high,f,plan,'balanced',detail,[],true),r=run.result.report,causes=T.goalAnalysis(r,'home');
assert.equal(causes.own.reduce((a,b)=>a+b.goals,0),run.result.homeGoals);
assert.equal(causes.against.reduce((a,b)=>a+b.goals,0),run.result.awayGoals);
assert.ok(r.timeline.some(e=>e.shotContext));assert.ok(r.coachProfiles.away.id);assert.deepEqual(r.coachProfiles.away,A.coachProfile(away));
assert.deepEqual(T.goalAnalysis(r,'home',45),T.goalAnalysis({...r,timeline:r.timeline.filter(e=>e.minute<=45)},'home'));
const source=fs.readFileSync(require.resolve('../game/stadium-audio.js'),'utf8'),action=source.slice(source.indexOf(' function action('),source.indexOf(' function reaction('));
const sandbox={count:0,ctx:{state:'running',currentTime:10,sampleRate:1000,createBuffer:(_a,len)=>({getChannelData:()=>new Float32Array(len)}),createBufferSource:()=>({playbackRate:{},connect:g=>g,start:()=>sandbox.count++}),createGain:()=>({gain:{},connect(){}})},allowed:()=>true,strikes:{},lastRelease:-Infinity,lastKick:-Infinity,pipEnd:0,active:new Set()};
vm.createContext(sandbox);vm.runInContext(action,sandbox);
for(const [i,kind] of ['pass','loose','through','shot','clearance'].entries()){sandbox.ctx.currentTime+=1;sandbox.action({}, {release:{kind,age:.1,time:i}});assert.equal(sandbox.count,Math.max(0,i-2));}
console.log('DEVELOPMENT7 QA',JSON.stringify({player:p.id,scout:q.id,first,deep,growthRate:growth.rate.rate,lowRate:slower.rate.rate,auto:high.growth.allocations[p.id],goals:[run.result.homeGoals,run.result.awayGoals],coach:r.coachProfiles.away,audioPasses:0,audioShots:2}));
