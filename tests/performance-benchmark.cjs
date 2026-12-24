for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","match","live","enhancement","growth","roster"])require("../game/"+name+".js");
// Six pairings, 24 shared seeds per pairing, alternating home and away.
const teams=require("../data/england-division-3.json").teams,L=FIFOSLineup;
function prepare(t,delta){
 const players=t.players.map(p=>({...p,stats:Object.fromEntries(Object.entries(p.stats).map(([k,v])=>[k,Math.max(1,Math.min(99,v+delta))]))}));
 return L.apply({...t,players},L.defaultPlan(t));
}
for(const [delta,condition] of [[0,100],[10,100],[-10,100],[0,55]]){
 let wins=0,losses=0,goals=0,against=0,shots=0;
 for(let k=0;k<6;k++){
  const x=prepare(teams[k*2],delta),y=prepare(teams[k*2+1],0);
  const fitness=Object.fromEntries(x.startingXI.map(id=>[id,condition]));
  for(let i=0;i<24;i++){
   const side=i%2?"away":"home";
   const r=FIFOSMatch.simulate(i%2?y:x,i%2?x:y,{spatial:true,seed:"batch"+k+"-"+i,[side+"Fitness"]:fitness});
   const f=i%2?r.awayGoals:r.homeGoals,o=i%2?r.homeGoals:r.awayGoals;
   wins+=f>o;losses+=o>f;goals+=f;against+=o;shots+=r.report[side].shots;
  }
 }
 console.log({delta,condition,wins,draws:144-wins-losses,losses,goals,against,shots});
}
