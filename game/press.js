"use strict";
(function(root){
 const clamp=n=>Math.max(0,Math.min(100,n));
 const answers=[
  ["선수들이 끝까지 최선을 다했습니다.",3,-1],
  ["결과는 제 책임입니다. 다음 경기로 보여드리겠습니다.",1,2],
  ["기대에 맞게 선발 경쟁을 강화하겠습니다.",-2,4]
 ];
 function interview(c,l,f,h,deal){
  const choices=[],old=c.press||[],side=h.home?"home":"away";
  const club=id=>l.teams.find(t=>t.id===id)?.nameKo||id;
  const team=root.FIFOSRoster.withTeam(c,l.teams.find(t=>t.id===c.clubId));
  const player=id=>team.players.find(p=>p.id===id)?.nameKo;
  const add=(id,label,context,question,a,b,d)=>choices.push({id,label,context,question,text:[a,b,d]});
  const last=old[0],sales=c.sales||[],signings=c.signings||[];
  const sale=sales.at(-1),buy=signings.at(-1);
  if(sale&&sales.length>(last?.sales??Math.max(0,sales.length-1))&&(!last||last.sales!=null||sale.week>=c.market?.week-1))add("sale","이적 완료",sale.player.nameKo+" · "+club(sale.buyer)+" 이적","떠난 선수의 빈자리를 어떻게 채울 계획인가요?","기다려 온 후보들에게 먼저 기회를 주겠습니다.","포지션에 얽매이지 않고 역할을 나눌 겁니다.","이적료를 활용해 대체자를 찾겠습니다.");
  if(buy&&signings.length>(last?.signings??Math.max(0,signings.length-1))&&(!last||last.signings!=null||buy.week>=c.market?.week-1))add("buy","신규 영입",buy.player.nameKo+" · "+buy.player.position,"새로 합류한 "+buy.player.nameKo+" 선수에게 어떤 역할을 기대하시나요?","적응할 시간을 주고 동료들과 호흡부터 맞추겠습니다.","훈련에서 가장 잘 맞는 조합을 찾겠습니다.","빠르게 주전 경쟁에 투입할 생각입니다.");
  for(const [id,o] of Object.entries(c.market?.offers||{})){
   if(!player(id)||old.some(x=>x.qa?.offer===id+"-"+o.until))continue;
   add("offer","영입 제안",club(o.buyer)+" · "+o.fee.toLocaleString("ko-KR")+" EP 제안",player(id)+" 선수의 이적설에 대해 팬들에게 해줄 말이 있나요?","선수의 생각을 먼저 듣겠습니다.","대체할 선수가 있는지부터 검토하겠습니다.","구단의 장기적인 이익을 우선하겠습니다.");
   choices.at(-1).offer=id+"-"+o.until;break;
  }
  const rows=f.report?.ratings&&root.FIFOSRatings?root.FIFOSRatings.rows(f.report,side):[];
  const star=rows.filter(x=>x.goals>=2).sort((a,b)=>b.goals-a.goals)[0],keeper=rows.find(x=>x.saves>=5),mom=f.report?.ratings?.mom;
  if(h.pens)add("pens","승부차기",h.r>0?"승부차기 승리":"승부차기 패배","마지막 키커까지 압박이 컸을 텐데, 선수들에게 어떤 말을 해주셨나요?","책임은 감독에게 있다고 했습니다.","루틴을 지키는 데만 집중하라고 했습니다.","다음에는 정규 시간 안에 끝내자고 했습니다.");
  if(star&&player(star.id))add("goals","다득점",player(star.id)+" · "+star.goals+"골","한 경기에서 "+star.goals+"골을 기록한 비결이 뭘까요?","골문 앞에서 침착했던 "+player(star.id)+" 선수에게 박수를 보냅니다.","동료들이 수비를 끌어낸 덕분입니다.","다음에는 다른 공격수들에게도 기회가 가야 합니다.");
  if(keeper&&player(keeper.id))add("saves","골키퍼 활약",player(keeper.id)+" · 선방 "+keeper.saves+"회","골키퍼가 바빴습니다. 수비진을 어떻게 평가하십니까?","끝까지 집중한 수문장이 자랑스럽습니다.","수비 라인과 골키퍼의 거리를 조정하겠습니다.","상대에게 슈팅을 너무 많이 허용했습니다.");
  const goals=(f.report?.timeline||f.report?.events||[]).filter(e=>e.type==="goal"),end=goals.at(-1);
  if(end?.minute>=85){
   const own=end.side===side;
   add(own?"late":"concede","경기 막판",end.minute+"분 "+(end.playerName||"")+" · "+(own?"득점":"실점"),own?"막판까지 공격을 이어간 원동력은 무엇인가요?":"막판 실점 장면에서 무엇을 바꿀 수 있었을까요?",own?"끝까지 뛴 선수들의 의지입니다.":"누구 한 명에게 책임을 묻지 않겠습니다.",own?"공간이 열리는 순간을 기다렸습니다.":"교체 시점을 다시 살펴보겠습니다.",own?"이 집중력을 초반부터 보여줘야 합니다.":"수비 조직을 다시 점검하겠습니다.");
  }
  if(mom?.side===side&&player(mom.id))add("mom","경기 최우수 선수",player(mom.id)+" · 평점 "+mom.rating,"오늘 "+player(mom.id)+" 선수가 가장 돋보인 이유는 뭔가요?","자기 역할을 묵묵히 해낸 선수입니다.","동료들과의 호흡이 잘 맞았습니다.","이제 중요한 경기마다 이런 활약을 기대합니다.");
  if(deal)add("deal","리그 이적",deal.player.nameKo+" · "+club(deal.buyer)+" 합류",club(deal.buyer)+"의 전력 보강에 어떻게 대응하시겠습니까?","우리 선수들을 믿습니다.","새로 바뀐 상대 선발 조합을 분석하겠습니다.","우리도 약한 포지션을 보강할 필요가 있습니다.");
  const score=h.goals+"–"+h.against;
  if(h.against===0&&h.goals>0)add("clean","무실점 승리",score,"상대에게 한 골도 내주지 않았습니다. 누구의 공이 컸나요?","전방부터 수비에 가담한 선수들 덕분입니다.","센터백과 골키퍼의 호흡이 좋았습니다.","이 수비력을 매 경기 보여줘야 합니다.");
  if(h.against>=3)add("defense","수비 점검",h.against+"실점","실점을 줄이기 위해 가장 먼저 바꿀 부분은 뭔가요?","수비진이 자신감을 되찾도록 돕겠습니다.","중원에서 역습을 차단하는 훈련을 하겠습니다.","수비진 선발 경쟁을 다시 열겠습니다.");
  const streak=1+old.findIndex(x=>x.r!==h.r);
  if(last?.r===h.r)add("run","최근 흐름",(streak||old.length+1)+(h.r>0?"연승":h.r<0?"연패":"경기 연속 무승부"),"최근 흐름이 선수단에 어떤 영향을 주고 있나요?","서로를 믿고 뛸 수 있도록 격려하고 있습니다.","체력과 경기력을 함께 살피고 있습니다.","이름값보다 최근 경기력으로 선발하겠습니다.");
  if(h.r>0)add("win","승리 분석",score,"승부를 가른 결정적인 차이는 무엇입니까?","선수들의 판단을 믿은 게 주효했습니다.","공수 전환 속도가 좋았습니다.","이제 더 높은 목표를 바라보겠습니다.");
  if(h.r<0)add("loss","패배 분석",score,"오늘 패배 후 라커룸에서 가장 먼저 무슨 말을 하셨나요?","고개를 들고 다시 시작하자고 했습니다.","경기 영상을 함께 돌려보기로 했습니다.","같은 실수는 반복하지 말자고 했습니다.");
  if(!h.r)add("draw","무승부",score,"오늘 무승부를 어떻게 받아들이십니까?","끝까지 포기하지 않은 점을 칭찬하고 싶습니다.","마지막 패스의 정확도를 높여야 합니다.","다음 경기에는 더 과감하게 승부를 걸겠습니다.");
  add("next","다음 과제",club(h.opponent)+"전","오늘 경기를 마친 선수단에 무엇이 가장 필요한가요?","우선 충분한 휴식을 주겠습니다.","세트피스 완성도를 높이겠습니다.","경쟁을 통해 팀에 긴장감을 주겠습니다.");
  add("line","선발 경쟁",score,"오늘 경기로 선발 구상에 변화가 생겼나요?","기존 선수들에게 믿음을 주고 싶습니다.","상대 전술에 맞춰 결정하겠습니다.","후보들에게도 출전 기회를 열겠습니다.");
  const q=choices.find(x=>!old.slice(0,3).some(y=>y.qa?.id===x.id))||choices.find(x=>x.id!==last?.qa?.id)||choices[0];
  const effects=["offer","sale","buy","deal"].includes(q.id)?[[2,-1],[1,1],[-2,3]]:
   ["mom","goals","saves","clean","late"].includes(q.id)?[[4,0],[2,1],[-1,3]]:
   h.r<0?[[3,-2],[1,2],[-3,4]]:[[3,-1],[1,2],[-2,4]];
  const {text,...meta}=q;
  return {...meta,options:text.map((a,i)=>[a,...effects[i]])};
 }
 function answer(c,key,index,t){
  const [h,...rest]=c.press||[],option=(h?.qa?.options||answers)[index];
  if(!h||h.key!==key||h.reply!=null||!option)throw Error("이미 종료된 기자회견입니다.");
  const [,morale,support]=option,mindset={...c.mindset};
  for(const p of t.players){
   const m=root.FIFOSMindset.info(c,p);
   mindset[p.id]={morale:clamp(m.morale+morale),trust:m.trust,satisfaction:m.satisfaction,reason:"기자회견 · "+option[0]};
  }
  const fans=clamp(c.fans+support);
  return {...c,mindset,fans,press:[{...h,reply:index,fans,fanDelta:fans-c.fans},...rest]};
 }
 function trade(c,l,n){
  const R=root.FIFOSRoster,teams=R.withLeague(c,l).teams.filter(t=>t.id!==c.clubId);
  const past=c.leagueDeals||[],moved=new Set([...past,...(c.sales||[])].map(x=>x.player.id));
  if(teams.every(t=>t.players.length<=18)){
   const deals=R.aiExchange(c,teams,n*5,n,()=>1300);
   return deals.length?{...c,leagueDeals:[...past,...deals]}:c;
  }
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
  const out=!root.FIFOSCareerDevelopment&&!cup&&f.round%3===2&&!c.completedSeason?trade(next,l,f.round):next;
  h.sales=c.sales?.length||0;h.signings=c.signings?.length||0;
  h.qa=interview(c,l,f,h,out.leagueDeals!==c.leagueDeals?out.leagueDeals.at(-1):null);
  return out;
 }
 root.LeaguePress={answers,settle,answer};
})(globalThis);
