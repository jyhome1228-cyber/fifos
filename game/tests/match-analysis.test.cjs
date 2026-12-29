const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
for(const f of ["lineup.js","tactics.js","fitness.js","discipline.js","ratings.js","spatial-engine.js","match.js","ai.js","match-analysis.js"])vm.runInThisContext(fs.readFileSync(require("node:path").join(__dirname,"..",f),"utf8"),{filename:f});
const ps=["GK","LB","CB","CB","RB","CM","CDM","CM","LW","ST","RW","GK","CB","LB","RB","CM","CDM","LW","ST","RW"],stats=["pace","passing","shooting","dribbling","defending","physical","stamina","diving","handling","reflexes","positioning","kicking"];
const names=["김도윤","이민석","박동현","장민우","김성윤","한준혁","차민수","최진호","이경수","정윤호","하현준"];
const team=(id,name)=>{const players=ps.map((position,i)=>({id:id+i,name:id+i,nameKo:(id==="H"?names[i%11]:"선수 "+(i+1)),shirtNumber:i+1,position,overall:70+i%10,stats:Object.fromEntries(stats.map(k=>[k,70+i%10]))}));return {id,nameKo:name,formation:"4-3-3",players,startingXI:players.slice(0,11).map(p=>p.id)}};
const h=team("H","커널포드 애슬레틱"),a=team("A","엘름스테드 타운"),plan=FIFOSLineup.defaultPlan(h),f={home:h.id,away:a.id,round:1},c={id:"qa-analysis1",season:"2026/27",clubId:h.id,fitness:{},discipline:{}};
const result=FIFOSAI.run(h,a,c,f,plan,"balanced",{},[],true),r=result.result.report,d=ForzaMatchAnalysis.read(r,90);
assert.equal(r.spatialMetrics.length,90);
for(const side of ["home","away"]){
 const t=d.teams[side];assert(t.players.size>=10);assert(t.located.length>0);assert(t.attempts>0);assert(t.cells.reduce((a,b)=>a+b,0)>0);assert.equal(t.attempts,r.spatialMetrics.reduce((n,m)=>n+m[side].passes,0));assert.equal(t.cells.reduce((n,v)=>n+v,0),[...t.players.values()].flat().reduce((n,v)=>n+v,0));
 assert.equal(t.total,r[side].shots);
}
const no=ForzaMatchAnalysis.read({home:{shots:3,xg:.5},away:{shots:2,xg:.3}},90);assert.equal(no.teams.home.total,3);assert.equal(no.teams.home.players.size,0);assert.equal(no.teams.home.passRate,null);

console.log(JSON.stringify({score:[result.result.homeGoals,result.result.awayGoals],home:{shots:d.teams.home.total,players:d.teams.home.players.size,passes:d.teams.home.attempts},away:{shots:d.teams.away.total,players:d.teams.away.players.size,passes:d.teams.away.attempts},metrics:r.spatialMetrics.length,playerHeatBytes:JSON.stringify(r.spatialMetrics.map(x=>x.playerHeat)).length}));
