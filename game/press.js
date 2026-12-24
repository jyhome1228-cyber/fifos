"use strict";
(function(root){
 const clamp=n=>Math.max(0,Math.min(100,n));
 const answers=[
  ["선수들이 끝까지 최선을 다했습니다.",3,-1],
  ["결과는 제 책임입니다. 다음 경기로 보여드리겠습니다.",1,2],
  ["기대에 맞게 선발 경쟁을 강화하겠습니다.",-2,4]
 ];
 function answer(c,key,index,t){
  const [h,...rest]=c.press||[],option=answers[index];
  if(!h||h.key!==key||h.reply!=null||!option)throw Error("이미 종료된 기자회견입니다.");
  const [,morale,support]=option,mindset={...c.mindset};
  for(const p of t.players){
   const m=root.FIFOSMindset.info(c,p);
   mindset[p.id]={morale:clamp(m.morale+morale),trust:m.trust,satisfaction:m.satisfaction,reason:"기자회견 · "+option[0]};
  }
  const fans=clamp(c.fans+support);
  return {...c,mindset,fans,press:[{...h,reply:index,fans},...rest]};
 }
 function trade(c,l,n){
  const R=root.FIFOSRoster,teams=R.withLeague(c,l).teams.filter(t=>t.id!==c.clubId);
  const past=c.leagueDeals||[],moved=new Set([...past,...(c.sales||[])].map(x=>x.player.id));
  for(const allowStarter of [false,true])for(let i=0;i<teams.length;i++){
   const buyer=teams[(i+n*5)%teams.length];
   if(buyer.players.length>=32)continue;
   const starters=buyer.players.filter(p=>buyer.startingXI.includes(p.id)&&p.position!=="GK").sort((a,b)=>a.overall-b.overall);
   for(const weak of starters){
    let best;
    for(const seller of teams){
     if(seller===buyer||seller.players.length<=18)continue;
     const group=seller.players.filter(p=>p.position===weak.position);
     if(group.length<2)continue;
     for(const p of group){
      const gain=p.overall-weak.overall;
      if(gain<(allowStarter?1:2)||gain>12||moved.has(p.id)||c.bids?.[p.id])continue;
      const starter=seller.startingXI.includes(p.id);
      const cover=starter?group.filter(x=>!seller.startingXI.includes(x.id)).sort((a,b)=>b.overall-a.overall)[0]:null;
      if(starter&&(!allowStarter||!cover||cover.overall<p.overall-5))continue;
      const fee=R.quote(c,seller,p)?.price;
      if(!fee||fee>Math.max(1300,(weak.overall-40)**2*6))continue;
      if(!best||gain>best.gain)best={gain,fee,p,seller,cover:cover?.id};
     }
    }
    if(!best)continue;
    const {seller,p,fee,gain}=best;
    let shirtNumber=1;while(buyer.players.some(q=>q.shirtNumber===shirtNumber))shirtNumber++;
    const deal={cover:best.cover,seller:seller.id,buyer:buyer.id,player:{...p,clubId:buyer.id,shirtNumber},fee,gain,replaces:weak.id,round:n};
    return {...c,leagueDeals:[...past,deal]};
   }
  }
  return c;
 }
 function settle(c,l,f,key,cup){
  if(!c.matchRewards?.[key]||c.press?.some(x=>x.key===key))return c;
  const home=f.home===c.clubId,goals=home?f.homeGoals:f.awayGoals,against=home?f.awayGoals:f.homeGoals;
  const r=f.penaltyWinner?(f.penaltyWinner===c.clubId?1:-1):Math.sign(goals-against);
  const fans=clamp((c.fans??60)+(r>0?(home?4:5):r<0?(home?-5:-3):home?-1:1));
  const goalsList=(f.report?.timeline||f.report?.events||[]).filter(e=>e.type==="goal");
  const last=goalsList.at(-1),own=last?.side===(home?"home":"away");
  const story=last?.playerName?last.minute+"분 "+(own?"우리 팀":"상대 팀")+" "+last.playerName+"의 골이 경기 마지막 득점이었다.":goals+against===0?"양 팀 모두 무실점으로 경기를 마쳤다.":"";
  const h={story,key,opponent:home?f.away:f.home,home,goals,against,r,fans,cup,round:f.round,pens:!!f.penaltyWinner};
  const next={...c,fans,press:[h,...(c.press||[])]};
  return !cup&&f.round%3===2&&!c.completedSeason?trade(next,l,f.round):next;
 }
 root.LeaguePress={answers,settle,answer};
})(globalThis);
