const assert=require('node:assert/strict');
for(const n of ['engine','lineup','tactics','fitness','discipline','ratings','growth','mindset','office','development','roster','squad-development'])require('../game/'+n+'.js');
const S=FIFOSSquadDevelopment,R=FIFOSRoster,D=FIFOSDevelopment,G=FIFOSGrowth,O=FIFOSOffice,C=FIFOSCore,L=FIFOSLineup;
const league=C.world([require('../data/england-division-1.json')])[0],team=league.teams.find(t=>t.id==='ENG1-P');D.configure([league]);G.configureTraits([league],()=>null);
let c=C.createCareer('Phase 8 QA',league,team.id,'squad8');
const p=team.players.find(p=>p.age<=23&&S.mentorOptions(c,team,p).length&&S.loanOptions(c,team,p,league).length&&D.potential(p)>p.overall);assert.ok(p);
const q=S.mentorOptions(c,team,p)[0],target=S.loanOptions(c,team,p,league)[0],normal=D.growthRate(c,p).rate;
c=S.mentor(c,team,p.id,q.id);assert.ok(D.growthRate(c,p).rate>normal);assert.throws(()=>S.mentor(c,team,p.id,p.id));
c=D.setPlan(c,team,p.id,'manual');c=O.start(c,p);assert.throws(()=>O.start(c,p));c=O.answer(c,p,'explain');assert.throws(()=>O.start(c,p));assert.equal(c.office.history[0].title,'전술 설명');
const initial=FIFOSMindset.info(c,p),plan=L.defaultPlan(team),starters=plan.ids.filter(x=>x!==p.id);while(starters.length<11)starters.push(team.players.find(x=>!starters.includes(x.id)&&x.id!==p.id).id);
const fixture=(round,mins)=>({round,home:team.id,away:league.teams[0].id,homeGoals:1,awayGoals:1,report:{ratings:{home:team.players.map(q=>[q.id,q.position,q.id===p.id?mins:90]),away:[]}}});
for(let i=1;i<=3;i++){const f=fixture(i,0),key='2026/27|league|'+i;const before=c;c=FIFOSMindset.settle(c,c,f,team,key);c=O.settle(before,c,team,key,starters,f);c=S.settle(before,c,f,team,key,starters);assert.equal(S.settle(before,c,f,team,key,starters),c);}
const competition=S.competition(c,team,p,plan);assert.equal(competition.avg,0);assert.equal(competition.rows.length,3);assert.ok(FIFOSMindset.info(c,p).satisfaction<initial.satisfaction);assert.equal(S.read(c).mentors[p.id].sessions,3);
const fatigue={...c,fitness:{[p.id]:50}};const fatigued=S.settle(fatigue,fatigue,fixture(99,0),team,"2026/27|league|fatigue",starters);assert.equal(S.read(fatigued).mentors[p.id].sessions,S.read(c).mentors[p.id].sessions);
if(c.office?.active)c=O.answer(c,team.players.find(p=>p.id===c.office.active.id),'explain');
const prior=D.bonus(c,p.id),priorMatches=c.fixtures.length;
c=S.loan(c,team,p.id,league,target.id);assert.ok(!R.withTeam(c,team).players.some(q=>q.id===p.id));assert.ok(R.withTeam(c,league.teams.find(t=>t.id===target.id)).players.some(q=>q.id===p.id));assert.equal(R.quote(c,league.teams.find(t=>t.id===target.id),p),null);assert.ok(!c.lineup.ids.includes(p.id));assert.ok(!D.read(c).focus.includes(p.id));assert.equal(S.mentorBoost(c,p),0);
assert.deepEqual(S.read(JSON.parse(JSON.stringify(c))),S.read(c));assert.throws(()=>S.loan(c,team,p.id,league,target.id));
const loaned=c;for(let i=4;i<=9;i++){
 const own=R.withTeam(c,team),f=fixture(i,0),key='2026/27|league|'+i;
 c={...c,fixtures:c.fixtures.map(x=>x.round===i?{...x,homeGoals:1,awayGoals:1}:x)};
 c=S.settle(c,c,f,own,key,c.lineup.ids);
 if(i<9)assert.equal(S.active(c,p.id).remaining,9-i);
}
assert.equal(S.active(c,p.id),null);assert.ok(R.withTeam(c,team).players.some(q=>q.id===p.id));assert.ok(!R.withTeam(c,league.teams.find(t=>t.id===target.id)).players.some(q=>q.id===p.id));assert.ok(D.bonus(c,p.id)>prior);assert.equal(c.fixtures.length,priorMatches);assert.equal(S.read(c).returns[0].games,6);assert.ok(G.info(c,p.id).points>=D.bonus(c,p.id));assert.equal(S.active(S.returnAll(loaned),p.id),null);
console.log('SQUAD 8 QA',JSON.stringify({player:p.id,mentor:q.id,rate:normal,boost:S.read(c).mentors[p.id].boost,competition,loan:S.read(c).returns[0].history,points:D.bonus(c,p.id)-prior,back:true}));
