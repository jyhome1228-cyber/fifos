const assert=require('node:assert/strict');
for(const n of ['lineup','tactics','fitness','discipline','match','spatial-engine','ratings','ai','live'])require('../game/'+n+'.js');
const T=FIFOSTactics,L=FIFOSLineup,M=FIFOSMatch,A=FIFOSAI;
const n=T.normalize(),data=require('../data/netherlands-division-1.json'),[home,away]=data.teams,plan=L.defaultPlan(home),opp=L.defaultPlan(away);
const ids=opp.ids.filter(id=>away.players.find(p=>p.id===id)?.position!=='GK');
let order=n;for(const id of ids.slice(3,8))for(const k of ['mark','press','foot'])order=T.toggleOrder(order,id,k);
assert.equal(Object.keys(order.opposition).length,5);
assert.equal(T.toggleOrder(order,ids[3],'mark').opposition[ids[3]].mark,undefined);
assert.equal(T.withOrders(T.counterPreset().detail,order).opposition[ids[3]].press,true);
assert.deepEqual(T.normalize(null),n);
const career={id:'analysis5',clubId:home.id,season:'2026/27',lineup:plan,detailTactics:order,fitness:{},discipline:{},fixtures:[]},fixture={home:home.id,away:away.id,round:1};
const base=A.run(home,away,career,fixture,plan,'balanced',n,[],true);
const change={minute:20,plan,tactic:'balanced',detail:order,change:{minute:20,type:'tactics',tactic:'balanced',detail:order}};
const run=A.run(home,away,career,fixture,plan,'balanced',n,[change],true,base.frames);
const f={...fixture,...run.result},r=f.report,unmodified={...fixture,...base.result};
assert.deepEqual(FIFOSLive.snapshot(unmodified,20),FIFOSLive.snapshot(f,20));
assert.deepEqual(r.spatialMetrics.slice(0,20).map(m=>m.heat),base.result.report.spatialMetrics.slice(0,20).map(m=>m.heat));
assert.notDeepEqual(r.spatialMetrics.slice(20),base.result.report.spatialMetrics.slice(20));
const tally={mark:0,press:0,foot:0};
for(const m of r.spatialMetrics)for(const k of Object.keys(tally))tally[k]+=m.orders?.home?.[k]||0;
assert.ok(tally.mark>0&&tally.press>0&&tally.foot>0,'each individual instruction must activate in the actual spatial simulation');
for(const side of ['home','away']){const all=T.heatmap(r,side),half=T.heatmap(r,side,45);assert.equal(all.cells.length,40);assert.ok(all.count>half.count&&half.count>0);assert.equal(T.heatmap(r,side,0).count,0);}
const advice=T.halftimeAdvice(r,'home',n,70),future={...r,timeline:[...r.timeline,{minute:85,side:'away',type:'goal',xg:1}]};assert.deepEqual(advice,T.halftimeAdvice(future,'home',n,70));
const settled=T.settleProgress(career,f,'match1');assert.equal(T.progress(settled).cohesion,48);assert.ok(T.context(settled,plan,'balanced',n).bonus>0);assert.equal(T.settleProgress(settled,f,'match1'),settled);
assert.equal(settled.detailTactics.opposition,undefined);assert.equal(career.tacticalProgress,undefined);
const h=L.apply(home,plan),a=L.apply(away,opp);
const boosted=FIFOSSpatial.run({...h,tacticalContext:T.context(settled,plan,'balanced',n)},a,{seed:'analysis-bonus',homeTactic:'balanced',awayTactic:'balanced',homeDetails:n,awayDetails:n,endMinute:1});
const normal=FIFOSSpatial.run(h,a,{seed:'analysis-bonus',homeTactic:'balanced',awayTactic:'balanced',homeDetails:n,awayDetails:n,endMinute:1});
assert.ok(boosted.world.players[1].pass>normal.world.players[1].pass);
assert.equal(boosted.world.players[1].shoot,normal.world.players[1].shoot);
console.log('ANALYSIS QA',JSON.stringify({tally,goals:[f.homeGoals,f.awayGoals],heat:[T.heatmap(r,'home').count,T.heatmap(r,'away').count],progress:T.progress(settled),bonus:T.context(settled,plan,'balanced',n).bonus,advice}));
let goals=0,big=0,max=0,count=0;const results={};
for(const file of ['england-division-3','netherlands-division-1','england-division-1']){
 const d=require('../data/'+file+'.json');let sum=0,large=0;
 for(let i=0;i<12;i++){
  const h=d.teams[i],v=d.teams[(i+3+Math.floor(i/4))%d.teams.length],p=Object.values(T.PRESETS)[i%5],plan=L.defaultPlan(h),oppPlan=L.defaultPlan(v),target=oppPlan.ids.filter(id=>v.players.find(x=>x.id===id)?.position!=='GK').slice(-2);
  let detail=p.detail;for(const id of target){detail=T.toggleOrder(detail,id,'mark');detail=T.toggleOrder(detail,id,'press');detail=T.toggleOrder(detail,id,'foot');}
  const s={id:'analysis5-balance',clubId:h.id,season:'2026/27',fitness:{},discipline:{},fixtures:[],tacticalProgress:{cohesion:66,styles:{}}};
  const r=A.run(h,v,s,{home:h.id,away:v.id,round:i+1},plan,p.tactic,detail,[],false).result;
  const g=r.homeGoals+r.awayGoals;goals+=g;sum+=g;big+=+(g>=8);large+=+(g>=8);max=Math.max(max,g);count++;
  console.log('BALANCE',file,i,r.homeGoals,r.awayGoals);
 }
 results[file]={matches:12,goals:sum,mean:sum/12,big:large};
}
console.log('ANALYSIS BALANCE',JSON.stringify({matches:count,goals,mean:goals/count,big,max,results}));
assert.ok(goals/count>=1.5&&goals/count<=4);assert.ok(big<=3);
