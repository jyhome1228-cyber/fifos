"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
const stats={parries:0,second:0,forward:0,byline:0,attacker:0,defender:0,turns:0,runs:0,cover:0,goals:0};
for(let i=0;i<10;i++){
 const c=C.createCareer("전환 QA",league,home.id,"phase3-"+i);
 const {frames,result}=A.run(home,away,c,fixture,plan,"balanced",{},[],true);
 stats.goals+=result.homeGoals+result.awayGoals;
 let rebound,prev;
 for(const packet of frames)for(const f of packet){
  if(!f.step)continue;
  const b=f.ball,p=f.players.find(p=>p.id===b.carrierId);
  if(f.phase==="골키퍼 쳐내기"&&prev?.phase!==f.phase){
   stats.parries++;
   rebound={x:b.x,side:b.side,dir:b.x<.5?1:-1,age:0};
  }
  if(f.phase==="세컨드볼 확보"&&prev?.phase!==f.phase&&p)stats.second++;
  if(rebound){
   if((b.x-rebound.x)*rebound.dir>.012&&!rebound.out){stats.forward++;rebound.out=true;}
   if(f.restart||p){
    if(f.restart?.kind==="corner")stats.byline++;
    if(p)stats[p.side===rebound.side?"defender":"attacker"]++;
    rebound=null;
   }else assert.ok(++rebound.age<=25,"parried ball still unclaimed after five seconds");
  }
  if(p&&p.row&&prev?.ball.carrierId===p.id){
   const old=prev.players.find(q=>q.id===p.id);
   if(old&&Math.abs((p.vy-old.vy)*68)>.65)stats.turns++;
   if((p.dir>0?p.x:1-p.x)>.45){
    if(f.players.some(q=>q.side===p.side&&q.row>=3&&q.id!==p.id&&(q.x-p.x)*p.dir>0&&q.vx*p.dir*105>3))stats.runs++;
    if(f.players.filter(q=>q.side!==p.side&&q.row===1&&(q.x-p.x)*p.dir>0).length>=2)stats.cover++;
   }
  }
  prev=f;
 }
}
assert.ok(stats.parries>10&&stats.byline>0&&stats.forward>0,"parries should allow both corners and live rebounds");
assert.ok(stats.second>0,"live parry recovered in play");
assert.ok(stats.attacker>0&&stats.defender>0,"both teams can recover parries");
assert.ok(stats.runs>0&&stats.turns>0&&stats.cover>0,"exercise breaks, changes of direction and defensive cover");
console.log(stats);
