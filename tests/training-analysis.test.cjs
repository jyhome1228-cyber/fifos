const assert=require('node:assert/strict');
for(const n of ['lineup','tactics','fitness','discipline','match','spatial-engine','ratings','ai','live'])require('../game/'+n+'.js');
const T=FIFOSTactics,L=FIFOSLineup,A=FIFOSAI,F=FIFOSFitness;
const {teams}=require('../data/england-division-1.json'),home=teams[0],away=teams[5],n=T.normalize(),initial=L.defaultPlan(home);
const i=L.slots(initial.formation).findIndex(s=>Object.keys(L.roleOptions(s.position)).includes('play'));
const plan=i>=0?L.setRole(home,initial,i,'play'):initial,slot=L.slots(plan.formation)[i>=0?i:0],id=plan.ids[i>=0?i:0],role=L.roleAt(plan,i>=0?i:0);
const c={id:'training6',clubId:home.id,leagueId:'ENG1',round:1,season:'2026/27',lineup:plan,detailTactics:n,fitness:{[id]:87},discipline:{},fixtures:[]};
const trained=T.train(c,home,plan,'balanced',n,'roles');
assert.equal(T.roleLevel(c,id,slot.position,role),45);
assert.equal(T.roleLevel(trained,id,slot.position,role),49);
assert.equal(T.roleLevel(trained,id,slot.position,'outside-role'),45);
assert.equal(F.value(trained.fitness,id),85);
assert.throws(()=>T.train(trained,home,plan,'balanced',n,'recovery'));
assert.ok(T.trainingStatus(JSON.parse(JSON.stringify(trained))).done);
const next=T.train({...trained,round:2},home,plan,'balanced',n,'recovery');
assert.equal(F.value(next.fitness,id),92);
assert.equal(T.context(T.train(c,home,plan,'balanced',n,'shape'),plan,'balanced',n).cohesion,49);
assert.equal(T.context(T.train(c,home,plan,'balanced',n,'passing'),plan,'balanced',n).familiarity,49);
const fixture={home:home.id,away:away.id,round:1};
const run=A.run(home,away,trained,fixture,plan,'balanced',n,[],true);
const f={...fixture,...run.result},r=f.report;
assert.ok(r.roleMinutes.home.some(x=>x.id===id&&x.role===role&&x.minutes>0));
const settled=T.settleRoles(trained,f,'6-role-1');
assert.ok(T.roleLevel(settled,id,slot.position,role)>49);
assert.equal(T.settleRoles(settled,f,'6-role-1'),settled);
for(const side of ['home','away']){
 const all=T.passNetwork(r,side),half=T.passNetwork(r,side,45);assert.ok(all.total>half.total&&half.total>0);
 assert.equal(all.total,all.edges.reduce((n,e)=>n+e.count,0));
 assert.ok(all.total<=r[side].completedPasses);
 assert.ok(all.nodes.every(p=>p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100));
 assert.equal(T.passNetwork(r,side,0).total,0);
}
const rivalChanges=r.changes.filter(x=>x.ai&&x.type==='tactics');assert.ok(rivalChanges.length>0);
const change={minute:20,plan,tactic:'balanced',detail:T.normalize({...n,width:'wide'}),change:{minute:20,type:'tactics',tactic:'balanced',detail:T.normalize({...n,width:'wide'})}};
const revised=A.run(home,away,trained,fixture,plan,'balanced',n,[change],true,run.frames);
assert.deepEqual(revised.result.report.spatialMetrics.slice(0,20).map(x=>x.network),r.spatialMetrics.slice(0,20).map(x=>x.network));
assert.deepEqual(FIFOSLive.snapshot(f,20),FIFOSLive.snapshot({...fixture,...revised.result},20));
const player=L.apply(home,plan).players.find(p=>p.id===id);
const old=T.execution(player,slot.position,role,n,'balanced'),high=T.execution({...player,roleMastery:100},slot.position,role,n,'balanced');
assert.ok(['passing','defending','dribbling','positioning','handling','kicking'].some(k=>high.stat(k)>old.stat(k)));
assert.equal(high.stat('shooting'),old.stat('shooting'));
console.log('TRAINING QA',JSON.stringify({trained:T.roleLevel(trained,id,slot.position,role),settled:T.roleLevel(settled,id,slot.position,role),goals:[f.homeGoals,f.awayGoals],network:['home','away'].map(side=>T.passNetwork(r,side).total),ai:rivalChanges.map(x=>[x.minute,x.reason]),receipt:settled.rolePractice.receipts}));
const results={};let goals=0,max=0,large=0;
for(let k=0;k<3;k++){
 let sum=0,mx=0;
 for(let j=0;j<20;j++){
  const h=teams[j],a=teams[(j+3+k*5)%teams.length],p=Object.values(T.PRESETS)[(j+k)%5],plan=L.defaultPlan(h),base={id:'training6-balance-'+k,clubId:h.id,leagueId:'ENG1',round:j+1,season:'2026/27',fixtures:[],fitness:{},discipline:{}};
  const career=T.train(base,h,plan,p.tactic,p.detail,['roles','press','recovery','shape','passing'][j%5]);
  const run=A.run(h,a,career,{home:h.id,away:a.id,round:j+1},plan,p.tactic,p.detail,[],false).result,g=run.homeGoals+run.awayGoals;
  goals+=g;sum+=g;mx=Math.max(mx,g);max=Math.max(max,g);large+=+(g>=8);
 }
 results[k]={goals:sum,mean:sum/20,max:mx};
 console.log('ENG1 SAMPLE',k,JSON.stringify(results[k]));
}
console.log('ENG1 BALANCE',JSON.stringify({matches:60,goals,mean:goals/60,max,large,results}));
assert.ok(goals/60>=2.5&&goals/60<=3,'England first division sample mean');
assert.ok(large<=1,'avoid repeated extreme scorelines');
