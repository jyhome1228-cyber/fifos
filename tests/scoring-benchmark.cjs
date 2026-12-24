for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","match","live","enhancement","growth","roster"])require("../game/"+name+".js");
// Run from the repository root. Same fixtures for live and background games.
const assert=require("node:assert/strict");
const C=FIFOSCore,L=FIFOSLineup;
const leagues=C.world(C.FILES.map(name=>require("../data/"+name+".json"))).filter(l=>l.ready);
const live=[],cpu=[];
for(let i=0;i<600;i++){
 const league=leagues[i%leagues.length],teams=league.teams,index=Math.floor(i/leagues.length);
 const home=teams[index%teams.length],away=teams[(index+1+i*7%(teams.length-1))%teams.length];
 const c=C.createCareer("Coach",league,home.id,"calibration"+i);
 const fixture={home:home.id,away:away.id,round:1},plan=L.defaultPlan(home);
 for(const [clubId,results] of [[home.id,live],["cpu",cpu]]){
  const r=FIFOSAI.run(home,away,{...c,clubId},fixture,plan,"balanced",{},[],false).result;
  results.push(r.homeGoals+r.awayGoals);
  if(results===live)assert(r.report.timeline.every(e=>Number.isFinite(e.end.x)&&Number.isFinite(e.end.y)));
 }
}
for(const results of [live,cpu]){
 const mean=results.reduce((a,b)=>a+b,0)/results.length;
 console.log(results===live?"live":"background",mean,results.reduce((bins,n)=>{bins[n]=(bins[n]||0)+1;return bins},{}));
 assert(mean>=2.5&&mean<=3);
 assert(results.some(n=>n<=1)&&results.some(n=>n>=8&&n<=10));
}
// Isolate finishing skill while keeping the same striker, opponents and seeds.
const teams=require("../data/england-division-1.json").teams;
const goals={70:0,90:0},attempts={70:0,90:0};
for(let i=0;i<120;i++){
 const t=teams[i%teams.length],other=teams[(i+3)%teams.length];
 const a=L.apply(t,L.defaultPlan(t)),b=L.apply(other,L.defaultPlan(other));
 const id=a.startingXI.find(id=>a.players.find(p=>p.id===id).position==="ST");
 if(!id)continue;
 for(const shooting of [70,90]){
  const h={...a,players:a.players.map(p=>p.id===id?{...p,stats:{...p.stats,shooting}}:p)};
  const result=FIFOSMatch.simulate(h,b,{spatial:true,seed:"shotpair"+i});
  const shots=result.report.timeline.filter(e=>e.playerId===id);
  attempts[shooting]+=shots.length;
  goals[shooting]+=shots.filter(e=>e.type==="goal").length;
 }
}
console.log({goals,attempts});
assert(goals[90]>goals[70]);
