const assert=require('node:assert/strict');
for(const name of ['lineup','tactics','fitness','discipline','match','spatial-engine'])require('../game/'+name+'.js');
const T=FIFOSTactics,L=FIFOSLineup,M=FIFOSMatch;
const d=require('../data/netherlands-division-1.json');
const build=(team)=>L.apply(team,L.defaultPlan(team));
const home=build(d.teams[0]),away=build(d.teams[1]),neutral=T.normalize(null);
const base={id:'same',position:'ST',overall:80,stats:{shooting:85,physical:95,pace:74,passing:49,dribbling:60,stamina:75}};
const copy=JSON.stringify(base);
assert.ok(T.roleFit(base,'ST','target').score>T.roleFit(base,'ST','link').score+25);
const e=T.execution(base,'ST','target',neutral,'balanced');
assert.ok(e.stat('physical')>base.stats.physical);assert.equal(e.stat('pace'),base.stats.pace);
assert.ok(T.execution(base,'ST','link',neutral,'balanced').stat('passing')<base.stats.passing);
assert.equal(JSON.stringify(base),copy);
const staminaLow={...base,stats:{...base.stats,stamina:35}};assert.ok(T.styleFit(base,'ST',{...neutral,pressing:'high'},'balanced').score>T.styleFit(staminaLow,'ST',{...neutral,pressing:'high'},'balanced').score);
assert.equal(T.roleFit(base,'GK','normal').score,0);
const plan=L.defaultPlan(d.teams[0]),before=JSON.stringify(plan);
const fit=T.teamFit(d.teams[0],neutral,'balanced',plan);assert.equal(fit.rows.length,11);assert.equal(JSON.stringify(plan),before);
const rolePlan={...plan,roles:plan.ids.map((id,i)=>Object.keys(L.roleOptions(L.slots(plan.formation)[i].position)).at(-1))};
const roleTeam=L.apply(d.teams[0],rolePlan);
const attacking={...neutral,pressing:'high',line:'high',tempo:'fast',width:'wide',fullbacks:'overlap'},counter=T.counterPreset();
const samples=Number(process.env.SAMPLES||6);
const totals={};let big=0;
for(let i=0;i<samples;i++){
 for(const [style,team,tactic,detail] of [['balanced',home,'balanced',neutral],['press',roleTeam,'attacking',attacking],['counter',home,counter.tactic,counter.detail]]){
  const r=M.simulate(team,away,{seed:'tactics3-'+i,spatial:true,homeTactic:tactic,homeDetails:detail,awayTactic:'balanced',awayDetails:neutral});
  const h=r.report.home,a=r.report.away;assert.ok(Number.isFinite(h.xg)&&Number.isFinite(a.xg));assert.equal(h.possession+a.possession,100);assert.ok(Number.isFinite(r.report.tacticalFit.home.role)&&Number.isFinite(r.report.tacticalFit.home.style));
  assert.equal(r.report.homeXI.length,11);assert.ok(r.report.homeXI.every(p=>Number.isFinite(p.roleFit)));
  const t=totals[style]??={matches:0,goals:0,for:0,against:0,shots:0,againstShots:0,poss:0,fitness:0,passes:0,tackles:0};
  t.matches++;t.goals+=r.homeGoals+r.awayGoals;t.for+=r.homeGoals;t.against+=r.awayGoals;t.shots+=h.shots;t.againstShots+=a.shots;t.poss+=h.possession;t.fitness+=r.report.fitness.home.reduce((n,p)=>n+p.end,0)/11;t.passes+=r.report.spatialMetrics.reduce((n,m)=>n+m.home.passes,0);t.tackles+=r.report.spatialMetrics.reduce((n,m)=>n+m.home.tackles,0);if(r.homeGoals+r.awayGoals>=8)big++;
  console.log(style,i,r.homeGoals+'-'+r.awayGoals,'shots',h.shots,a.shots,'possession',h.possession);
 }
}
assert.ok(totals.press.fitness<totals.balanced.fitness);
assert.notEqual(totals.press.passes,totals.balanced.passes);
assert.notEqual(totals.counter.shots,totals.balanced.shots);
const meanGoals=Object.values(totals).reduce((n,t)=>n+t.goals,0)/(samples*3);
if(samples===6){assert.ok(meanGoals>=1.5&&meanGoals<=4,"gross scoring drift");assert.equal(big,0);}
if(meanGoals<2.5||meanGoals>3)console.warn("Scoring target 2.5–3 not met in this small tactical sample:",meanGoals);
const firstRole=roleTeam.players.find(p=>p.id===roleTeam.startingXI[0]);
const single=FIFOSSpatial.run(home,away,{seed:'role-command-test',homeTactic:'balanced',awayTactic:'balanced',homeDetails:neutral,awayDetails:neutral,endMinute:1,commandAt:i=>i===5?{team:roleTeam,side:'home',tactic:'balanced',detail:neutral}:null});
assert.equal(single.world.players.find(p=>p.id===firstRole.id).role,firstRole.tacticalRole);
console.log('TACTICAL QA',JSON.stringify({totals,big,meanGoals}));
