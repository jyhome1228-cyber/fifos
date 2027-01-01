"use strict";
(function(root){
 const VERSION=1, START=3;
 // Historical pool IDs are retained only to preserve draw weights and saved cards.
 const SPECIAL=["red","legend","lost-nations","moment","pioneers","ballon"].map(id=>({id}));
 const LEGEND={id:"legend",name:"레전드",color:"#ae7b20",range:"90–99"};
 const PACKS=[
  {id:"starter",name:"50",label:"50팩",cost:1,chance:0.5,range:"50–59",color:"#272a2d",metal:"#b9bec4",weights:[45,25,15,10,4,1]},
  {id:"standard",name:"60",label:"60팩",cost:2,chance:1,range:"60–69",color:"#96542f",metal:"#efb68d",material:"BRONZE",weights:[45,25,15,10,4,1],feature:"red"},
  {id:"premium",name:"70",label:"70팩",cost:5,chance:3,range:"70–79",color:"#63798c",metal:"#dce8f2",material:"SILVER",weights:[25,25,20,16,9,5],feature:"legend"},
  {id:"legendary",name:"80",label:"80팩",cost:10,chance:5,range:"80–89",color:"#987018",metal:"#ffe084",material:"GOLD",weights:[0,0,25,30,25,20],feature:"ballon"}
 ];
 // High-end packs are paid extras, not part of the existing 14-pack welcome bundle.
 const HIGH_PACKS=[
  {id:"elite85",name:"85",label:"85팩",cost:20,chance:6,range:"85–99",minOverall:85,color:"#394e65",metal:"#d0e8f7",material:"ELITE",weights:[0,0,25,30,25,20]},
  {id:"special85",name:"85+",label:"85+ 스페셜팩",cost:30,chance:7,range:"85–99",minOverall:85,color:"#232d45",metal:"#efca89",material:"SPECIAL",weights:[0,0,25,30,25,20]}
 ];
 const EP_PACKS=[
  {id:"all-ep",name:"ALL",label:"ALL 선수팩",ep:700,chance:1,range:"50–99",tier:"ALL POSITIONS",color:"#176846",metal:"#a1e3b8",weights:[45,25,15,10,4,1]},
  {id:"attack-ep",name:"ALL",label:"ALL 공격수·미드필더 팩",ep:900,chance:2,range:"50–99",tier:"FORWARDS / MIDFIELDERS",group:"attack",color:"#25496c",metal:"#a9cae5",weights:[35,25,18,12,7,3]},
  {id:"defence-ep",name:"ALL",label:"ALL 수비수·골키퍼 팩",ep:900,chance:2,range:"50–99",tier:"DEFENDERS / GOALKEEPERS",group:"defence",color:"#444b56",metal:"#d4d9e0",weights:[35,25,18,12,7,3]},
  {id:"ticket-box",name:"TICKET",label:"티켓 랜덤박스 (노멀)",ep:600,range:"1–5",tier:"NORMAL",color:"#4b4333",metal:"#e9ce87",box:true}
 ];
 const BOX_ODDS=[50,30,15,4,1];
 // Each range band distributes its probability evenly over the integer outcomes.
 const band=(lo,hi,probability)=>Array.from({length:hi-lo+1},(_,i)=>({tickets:lo+i,probability:probability/(hi-lo+1)}));
 const TICKET_BOXES=[
  {...EP_PACKS.find(k=>k.box),payouts:BOX_ODDS.map((probability,i)=>({tickets:i+1,probability}))},
  {id:"ticket-box-bronze",name:"TICKET",label:"티켓 랜덤박스 (브론즈)",ep:1200,range:"1–10",tier:"BRONZE",color:"#805032",metal:"#f4ba88",box:true,payouts:[26,20,16,12,9,6,4,3,2,2].map((probability,i)=>({tickets:i+1,probability}))},
  {id:"ticket-box-silver",name:"TICKET",label:"티켓 랜덤박스 (실버)",ep:2400,range:"1–20",tier:"SILVER",color:"#576c7d",metal:"#e6f0f6",box:true,payouts:[...band(1,5,35),...band(6,10,35),...band(11,15,22),...band(16,19,7),...band(20,20,1)]},
  {id:"ticket-box-gold",name:"TICKET",label:"티켓 랜덤박스 (골드)",ep:6000,range:"10–40",tier:"GOLD",color:"#866017",metal:"#ffe18c",box:true,payouts:[...band(10,19,50),...band(20,29,35),...band(30,39,13),...band(40,40,2)]},
  {id:"ticket-box-premium",name:"TICKET",label:"티켓 랜덤박스 (프리미엄)",ep:12000,range:"30–100",tier:"PREMIUM",color:"#172b46",metal:"#f7d79a",box:true,payouts:[...band(30,49,45),...band(50,69,35),...band(70,89,12),...band(90,99,3),...band(100,100,5)]}
 ];
 const CHALLENGER_PACK={id:"star-challenger",name:"88–98",label:"스타 챌린저 전용팩",cost:200,range:"88–98",color:"#263e59",metal:"#c3e2f7",material:"STAR CHALLENGER",weights:[]};
 const SC_ID="star-challenger";
 const BLUE=[60,70,80].map((n,i)=>({id:"sc"+n,name:n+"+",label:"스타 챌린저 "+n+"+",cost:[3,6,12][i],chance:2+i*2,minOverall:n,range:n+"+",material:"STAR CHALLENGER",blue:true,color:["#185293","#103e99","#06216b"][i],metal:["#8fd9ff","#62c6ff","#56edff"][i]}));
 const SHOP_PACKS=[...PACKS,...HIGH_PACKS,CHALLENGER_PACK,...BLUE],SHOP_EP_PACKS=[...EP_PACKS.filter(k=>!k.box),...TICKET_BOXES];
 const positionGroup=p=>["GK","CB","LB","RB","LWB","RWB","SW","DF"].includes(p.position)?"defence":"attack";
 function boxRecords(career){const rows=career.packBoxes||[];if(!Array.isArray(rows)||rows.some(r=>{
  const k=TICKET_BOXES.find(k=>k.id===(r?.packId??"ticket-box"));
  return !k||r.ep!==k.ep||!Number.isInteger(r.tickets)||!k.payouts.some(x=>x.tickets===r.tickets);
 }))throw Error("티켓 구매 기록 오류");return rows;}
 // Preserve the original pack receipt key and add permanent, separately numbered bonus packs.
 // Existing claims receive only the increased ticket entitlement and the new pack keys.
 const AWARD_PRIZES={
  first:[35,"standard",{legendary:2}],invincible:[80,"premium",{elite85:2}],rise:[120,"legendary",{special85:3}],
  treble:[150,"legendary",{special85:4}],europe:[200,"legendary",{special85:5}],world:[350,"legendary",{special85:10}]
 };
 function prizeIds(c){return [...new Set(Array.isArray(c.managerPrizes)?c.managerPrizes:[])].filter(id=>Object.hasOwn(AWARD_PRIZES,id));}
 function awardReward(id){
  const [tickets,original,extra]=AWARD_PRIZES[id];
  return {tickets,packs:{[original]:1,...extra}};
 }
 function rewardLabel(reward){
  return ["티켓 "+reward.tickets+"장",...Object.entries(reward.packs).map(([id,n])=>pack(id).label+" "+n+"개")].join(" · ");
 }
 function packQuantity(reward){return Object.values(reward.packs).reduce((sum,n)=>sum+n,0);}
 function seasonReward({season,league,rank,promoted}){
  const tier=Number(league?.slice(3)),valid=Object.hasOwn(root.FIFOSCore?.NAMES||{},league)&&Number.isInteger(rank)&&rank>0;
  if(!valid||!/^\d{4}\/\d{2}$/.test(season))return null;
  const champion=[null,{tickets:100,packs:{special85:2}},{tickets:75,packs:{elite85:2}},{tickets:60,packs:{legendary:2}},{tickets:45,packs:{legendary:1}}][tier];
  const standing=rank===1?champion:rank<=4?{tickets:30,packs:{legendary:1}}:rank<=8?{tickets:20,packs:{premium:1}}:{tickets:10,packs:{standard:1}};
  if(!standing)return null;
  const parts=[{id:"rank",label:rank===1?"리그 우승":rank+"위 시즌 보상",...standing}];
  if(promoted&&tier>1)parts.push({id:"promotion",label:"승격 보너스",tickets:20,packs:{legendary:1}});
  const packs={};
  for(const part of parts)for(const [id,n] of Object.entries(part.packs))packs[id]=(packs[id]||0)+n;
  return {season,league,rank,promoted,parts,tickets:parts.reduce((n,p)=>n+p.tickets,0),packs};
 }
 // Immutable career snapshots: re-use the season entitlements during the multiple ledger/UI reads.
 // Cache the expensive live league ranking by fixture array, not the entire career.
 const rankCache=new WeakMap();
 function seasonRewards(c){
  if(c.qaScenario)return [];
  const rows=new Map();
  const add=input=>{const r=seasonReward(input);if(r&&!rows.has(r.season))rows.set(r.season,r);};
  for(const h of c.seasonHistory||[]){
   const row=h.tables?.[h.ownLeague]?.find(r=>r.id===c.clubId);
   if(row)add({season:h.season,league:h.ownLeague,rank:row.rank,promoted:Number(h.newLeague?.slice(3))<Number(h.ownLeague?.slice(3))});
  }
  if(c.completedSeason&&c.fixtures?.length&&root.FIFOSWorldSeason?.leagueRewardResult){
   const cached=rankCache.get(c.fixtures);
   let result;
   if(cached?.season===c.season&&cached.clubId===c.clubId&&cached.extraMatches===c.extraMatches)result=cached.result;
   else{
    result=root.FIFOSWorldSeason.leagueRewardResult(c);
    rankCache.set(c.fixtures,{season:c.season,clubId:c.clubId,extraMatches:c.extraMatches,result});
   }
   if(result)add(result);
  }
  return [...rows.values()];
 }
 function prizeKeys(c,packId){
  const keys=[];
  for(const id of prizeIds(c)){
   const [,original,bonus]=AWARD_PRIZES[id];
   if(original===packId)keys.push("achievement/"+id);
   for(let i=1;i<=(bonus[packId]||0);i++)keys.push("achievement/"+id+"/bonus/"+packId+"/"+i);
  }
  for(const season of seasonRewards(c))for(const part of season.parts)
   for(let i=1;i<=(part.packs[packId]||0);i++)keys.push("season-prize/"+season.season+"/"+season.league+"/"+part.id+"/"+packId+"/"+i);
  if(packId==="star-challenger")keys.push(...(root.FIFOSSpecialCompetitionRewards?.packKeys(c)||[]));
  keys.push(...(root.FIFOSOnboardingMissions?.packKeys(c,packId)||[]));
  return keys;
 }
 function welcomeKeys(c,id){
  return c.welcomeBundle===1&&[...PACKS,...EP_PACKS].some(k=>k.id===id&&!k.box)?["welcome/"+id+"/1","welcome/"+id+"/2"]:[];
 }
 function welcomePack(c,h){return welcomeKeys(c,h.packId).includes(h.matchKey)}
 function purchaseSpent(career){return boxRecords(career).reduce((n,r)=>n+r.ep,0)+(career.specialPacks?.history||[]).reduce((n,r)=>{const k=EP_PACKS.find(k=>k.id===r.packId&&!k.box);if(k&&r.epCost===0&&(welcomePack(career,r)||prizeKeys(career,r.packId).includes(r.matchKey)||career.matchRewards?.[r.matchKey]?.packId===r.packId))return n;if(k&&r.epCost!==k.ep)throw Error("EP 팩 구매 기록 오류");if(!k&&r.epCost!==undefined)throw Error("EP 팩 구매 기록 오류");return n+(k?.ep||0);},0);}
 const statNames={pace:"스피드",shooting:"슈팅",passing:"패스",dribbling:"드리블",defending:"수비",physical:"피지컬",diving:"다이빙",handling:"볼 처리",kicking:"킥",reflexes:"반사 신경",positioning:"위치 선정",stamina:"지구력",leadership:"리더십"};
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const meta=id=>SPECIAL.some(c=>c.id===id)?LEGEND:CLASSES.find(c=>c.id===id);
 const pack=id=>[...SHOP_PACKS,...SHOP_EP_PACKS].find(p=>p.id===id);
 function validate(data){
  if(!data||data.playerCount!==148||!Array.isArray(data.players)||data.players.length!==148||new Set(data.players.map(p=>p.id)).size!==148)throw Error("특별 선수 데이터가 올바르지 않습니다.");
  const counts={red:48,legend:24,"lost-nations":24,moment:24,pioneers:10,ballon:18};
  if(SPECIAL.some(c=>data.players.filter(p=>p.collection===c.id).length!==counts[c.id]))throw Error("컬렉션 데이터가 올바르지 않습니다.");
  for(const p of data.players){if(!meta(p.collection)||!Number.isInteger(p.overall)||p.overall<90||p.overall>99||typeof p.nameKo!=="string"||typeof p.position!=="string"||!p.stats||Object.values(p.stats).some(v=>!Number.isInteger(v)||v<1||v>99))throw Error("특별 선수 능력치 오류");}
  const atlasSlots=new Set();
  for(const p of data.players){
   const date=String(p.birthDate||""),birth=new Date(date+"T00:00:00Z"),validBirth=/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(birth.getTime())&&birth.toISOString().slice(0,10)===date;
   if(!p.nationality?.trim()||!Number.isInteger(p.age)||p.age<55||p.age>106||!validBirth||Number(date.slice(0,4))<1920||Number(date.slice(0,4))>1970||!Number.isFinite(p.heightCm)||p.heightCm<150||p.heightCm>220||!Number.isFinite(p.weightKg)||p.weightKg<45||p.weightKg>125||!["L","R","B"].includes(p.preferredFoot)||!p.profileEra)throw Error("특별 선수 프로필 오류: "+p.id);
   if(root.FORZAPlayerProfiles&&root.FORZAPlayerProfiles.ageAt(date,data.profileReferenceDate)!==p.age)throw Error("특별 선수 나이 오류: "+p.id);
   const f=p.face||{},src=f.path||f.url,k=src+"|"+f.x+"|"+f.y;
   const local=typeof f.path==="string"&&/^public\/assets\/players\/[a-z0-9_./-]+$/i.test(f.path)&&!f.path.includes("..");
   if(!local)throw Error("특별 선수 초상 경로 오류: "+p.id);
   if(![f.cols,f.rows].every(n=>Number.isInteger(n)&&n>=1&&n<=8)||![f.x,f.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||!Number.isInteger(f.x*(f.cols-1)/100)||!Number.isInteger(f.y*(f.rows-1)/100)||atlasSlots.has(k))throw Error("특별 선수 초상 슬롯 오류: "+p.id);
   atlasSlots.add(k);
  }
  return data.players;
 }
 function ledger(career,players){
  const s=career.specialPacks;
  if(s===undefined)return {version:VERSION,spent:0,owned:[],history:[]};
  if(!s||s.version!==VERSION||!Number.isSafeInteger(s.spent)||s.spent<0||!Array.isArray(s.owned)||!Array.isArray(s.history)||new Set(s.owned).size!==s.owned.length)throw Error("선수팩 저장 데이터 오류");
  const known=new Set(players.map(p=>p.id)),ids=new Set(),traded=new Set(),soldCards=new Set((career.cardSales||[]).map(s=>s.cardId));
  const redeemed=new Set(),prizeKeyCache=new Map();
  const hasPrize=(packId,key)=>{if(!prizeKeyCache.has(packId))prizeKeyCache.set(packId,new Set(prizeKeys(career,packId)));return prizeKeyCache.get(packId).has(key);};
  const history=[];let spent=0;for(const [index,h] of s.history.entries()){
   const cardId='card-'+(index+1);if(h.cardId!==undefined&&h.cardId!==cardId)throw Error('카드 고유번호 오류');
   if(h.packId==="trade"){
    const inputs=h.tradeInputs;
    if(h.cost!==0||h.epCost!==undefined||h.matchKey!==undefined||!known.has(h.playerId)||!Array.isArray(inputs)||inputs.length!==5||new Set(inputs.map(x=>x.cardId)).size!==5||!Number.isInteger(h.tradeOVR)||h.tradeOVR<1||h.tradeOVR>99)throw Error("트레이드 저장 기록 오류");
    for(const item of inputs){
     const j=Number(String(item.cardId).slice(5))-1;
     if(!Number.isInteger(j)||j<0||j>=index||item.cardId!=="card-"+(j+1)||traded.has(item.cardId)||soldCards.has(item.cardId)||!Number.isInteger(item.overall)||item.overall<1||item.overall>99)throw Error("트레이드 재료 기록 오류");
     traded.add(item.cardId);
    }
    const range=tradeRange(inputs.map(x=>x.overall));
    if(h.tradeRule===2){
     const result=players.find(p=>p.id===h.playerId);
     if(h.tradeLegend!==isLegend(result)||h.tradeOVR!==result.overall||(!h.tradeLegend&&(h.tradeOVR<range.min||h.tradeOVR>range.max)))throw Error("트레이드 결과 OVR 오류");
    }else if(h.tradeOVR<range.min||h.tradeOVR>range.max)throw Error("트레이드 결과 OVR 오류");
    ids.add(h.playerId);history.push({...h,cardId});continue;
   }
   const free=h.packId!=="reward"&&h.matchKey!==undefined;
   if(free){
    if(redeemed.has(h.matchKey)||(!welcomePack(career,h)&&!hasPrize(h.packId,h.matchKey)&&career.matchRewards?.[h.matchKey]?.packId!==h.packId))throw Error("보상 팩 개봉 기록 오류");
    redeemed.add(h.matchKey);
   }
   // Preserve historical debits without repricing existing careers.
   const oldStarPrice=h.packId===CHALLENGER_PACK.id&&!free&&h.cost===25&&(h.priceVersion===undefined||h.priceVersion===2);
   const k=h.packId==="reward"&&career.matchRewards?.[h.matchKey]?.playerId===h.playerId?{cost:0}:pack(h.packId);if(!k||k.box||(k.ep&&h.epCost!==(free?0:k.ep))||(!k.ep&&h.epCost!==undefined)||!known.has(h.playerId)||h.cost!==(free||k.ep?0:k.cost)&&!oldStarPrice&&!(h.priceVersion===undefined&&!free&&h.cost===({standard:1,premium:3,legendary:6})[h.packId]))throw Error("선수팩 개봉 기록 오류");if(k.blue&&!players.some(p=>p.id===h.playerId&&(p.collection===SC_ID||p.collection.startsWith("base")&&p.overall>=k.minOverall)))throw Error("스타 팩 기록 오류");if(!k.blue&&(h.packId==="star-challenger")!==(players.find(p=>p.id===h.playerId)?.collection==="star-challenger"))throw Error("스타 챌린저 카드 출처 오류");ids.add(h.playerId);spent+=h.cost;history.push({...h,cardId});}
  if(spent!==s.spent||s.owned.length!==ids.size||s.owned.some(id=>!ids.has(id)))throw Error("선수팩 보유 기록 오류");
  return {...s,history};
 }
 // One-time operational recall. Keep immutable acquisition/financial/match
 // ledgers: only ownership and active squad membership are revoked. Use exact
 // catalogue families, not OVR or card colour (blue challengers stay intact).
 const RECALL_LIMITS={BALLON:18,MOMENT:24,PIONEERS:10,LEGEND:24,RED:48,"LOST-NATIONS":24};
 function isRecallLegendId(id){
  const m=/^(?:PACK-)?ELEVOS-(BALLON|MOMENT|PIONEERS|LEGEND|RED|LOST-NATIONS)-(\d{3})$/.exec(id||"");
  return !!m&&Number(m[2])>=1&&Number(m[2])<=RECALL_LIMITS[m[1]];
 }
 function activeSignings(c){const revoked=new Set(c.legendRecallV1?.signingIndices||[]);return (c.signings||[]).filter((_,i)=>!revoked.has(i));}
 function activeSales(c){const revoked=new Set(c.legendRecallV1?.saleIndices||[]);return (c.sales||[]).filter((_,i)=>!revoked.has(i));}
 function recallLegends(c,rawTeam,now=()=>new Date().toISOString()){
  if(c.legendRecallV1?.version===1)return c;
  const cardIds=(c.specialPacks?.history||[]).flatMap((h,i)=>isRecallLegendId(h.playerId)?["card-"+(i+1)]:[]);
  const indices=records=>(records||[]).flatMap((x,i)=>isRecallLegendId(x.player?.id)?[i]:[]);
  const removed={},next={...c};
  for(const field of ["recruits","cardArchive","freeAgents"]){
   if(!Array.isArray(c[field]))continue;
   const list=c[field].filter(p=>isRecallLegendId(p.id));
   if(list.length){removed[field]=list;next[field]=c[field].filter(p=>!isRecallLegendId(p.id));}
  }
  const signingIndices=indices(c.signings),saleIndices=indices(c.sales);
  next.legendRecallV1={version:1,at:now(),cardIds,signingIndices,saleIndices,removed};
  // Do not bill a recalled squad member or keep an outstanding offer.
  const partition=map=>Object.fromEntries(Object.entries(map||{}).filter(([id])=>!isRecallLegendId(id)));
  if(c.contracts){removed.contracts=Object.fromEntries(Object.entries(c.contracts).filter(([id])=>isRecallLegendId(id)));next.contracts=partition(c.contracts);}
  if(c.market){next.market={...c.market};for(const k of ["offers","list","wait"])if(c.market[k]&&typeof c.market[k]==="object"&&!Array.isArray(c.market[k]))next.market[k]=partition(c.market[k]);}
  // Repair only affected lineups; preserve the formation and unaffected players.
  if(c.lineup&&[...(c.lineup.ids||[]),...(c.lineup.bench||[])].some(isRecallLegendId)){
   removed.lineup=c.lineup;
   if(rawTeam){
    const roster=root.FIFOSRoster.withTeam(next,rawTeam);
    try{next.lineup=root.FIFOSDiscipline.plan(roster,c.lineup,c.discipline,c.fitness);}
    catch{next.lineup=null;} // insufficient eligible players: use the normal lineup editor
   }else next.lineup=null;
  }
  return next;
 }
 // Market acquisitions are squad members, not consumed pack copies. Later
 // duplicate cards remain available to sell or trade without removing the player.
 function marketInSquad(career,id){
  return activeSignings(career).some(x=>x.player?.id===id&&x.player.specialOrigin==="market")&&
   !(career.sales||[]).some(x=>x.player?.id===id)&&!(career.cardArchive||[]).some(p=>p.id===id)&&!(career.freeAgents||[]).some(p=>p.id===id);
 }
 function cardCopies(career,log=career.specialPacks){
  const revoked=new Set(career.legendRecallV1?.cardIds||[]),sold=new Map(),disposed=new Set([...(career.cardSales||[]),...(career.starAttempts||[])].map(x=>x.cardId)),traded=new Set((log?.history||[]).flatMap(h=>h.packId==="trade"?(h.tradeInputs||[]).map(x=>x.cardId):[])),registered=new Set((career.recruits||[]).map(p=>p.id));
  for(const sale of career.sales||[]){const id=sale.player?.id;if(id&&sale.player.specialOrigin!=="market")sold.set(id,(sold.get(id)||0)+1);}
  return (log?.history||[]).map((record,index)=>{
   const id=record.playerId,cardId=record.cardId||"card-"+(index+1);
   let state="storage";
   if(traded.has(cardId))state="traded";
   else if(disposed.has(cardId))state="sold";
   else if((sold.get(id)||0)>0){state="sold";sold.set(id,sold.get(id)-1);}
   else if(revoked.has(cardId))state="revoked";
   else if(registered.delete(id))state="registered";
   return {...record,cardId,state};
  });
 }
 // Sale records preserve pack history and ticket spend. Only storage copies may be sold.
 function legacySalePrice(p){const n=p.overall;return n>=90?1000+(n-90)*100:n>=80?400+(n-80)*20:n>=70?220+(n-70)*10:n>=60?120+(n-60)*5:60+Math.max(0,n-50)*5;}
 function salePrice(p){
  const n=p.overall;
  return n>=90?5000+(n-90)*500:n>=80?1250+(n-80)*125:n>=70?550+(n-70)*50:n>=60?220+(n-60)*20:n>=50?100+(n-50)*8:60;
 }
 function saleIncome(c){
  const list=c.cardSales||[],ids=new Set(),history=c.specialPacks?.history||[],traded=new Set(history.flatMap(h=>h.packId==="trade"?(h.tradeInputs||[]).map(x=>x.cardId):[]));
  if(!Array.isArray(list))throw Error("카드 판매 기록 오류");
  return list.reduce((sum,r)=>{
   const idx=Number(String(r.cardId).slice(5))-1,h=history[idx];
   if(!h||r.cardId!=="card-"+(idx+1)||h.playerId!==r.playerId||ids.has(r.cardId)||traded.has(r.cardId)||!Number.isInteger(r.overall)||r.overall<1||r.overall>99||r.ep!==(r.priceVersion===undefined?legacySalePrice({overall:r.overall}):r.priceVersion===2?salePrice({overall:r.overall}):NaN))throw Error("카드 판매 기록 오류");
   ids.add(r.cardId);return sum+r.ep;
  },0);
 }
 function sell(c,players,cardId){
  const log=ledger(c,players),card=cardCopies(c,log).find(x=>x.cardId===cardId);
  if(!card||card.state!=="storage")throw Error("보관 중인 카드만 판매할 수 있습니다.");
  const p=players.find(p=>p.id===card.playerId);
  const record={cardId,playerId:p.id,overall:p.overall,ep:salePrice(p),priceVersion:2};
  const next={...c,cardSales:[...(c.cardSales||[]),record]};
  if(!cardCopies(next,log).some(x=>x.playerId===p.id&&["storage","registered"].includes(x.state)))next.cardArchive=(c.cardArchive||[]).filter(x=>x.id!==p.id||x.specialOrigin!=="pack");
  return {next,record,player:p};
 }
 // A trade consumes five individual storage copies, never a registered player.
 function tradeRange(values){
  if(values.length!==5||values.some(v=>!Number.isInteger(v)||v<1||v>99))throw Error("선수카드 5장을 선택해 주세요.");
  const average=values.reduce((n,v)=>n+v,0)/5;
  return {average,min:Math.max(1,Math.ceil(average-3)),max:Math.min(99,Math.floor(average+10))};
 }
 function tradeSelection(career,players,ids=[]){
  if(!Array.isArray(ids)||ids.length>5||new Set(ids).size!==ids.length)throw Error("서로 다른 카드 5장을 선택해 주세요.");
  const log=ledger(career,players),lookup=new Map(players.map(p=>[p.id,p]));
  const stored=cardCopies(career,log).filter(c=>c.state==="storage").map(c=>({...c,player:lookup.get(c.playerId)}));
  const byId=new Map(stored.map(c=>[c.cardId,c]));
  const selected=ids.map(id=>byId.get(id));
  if(selected.some(c=>!c?.player))throw Error("이미 사용했거나 선수단에 등록된 카드는 트레이드할 수 없습니다.");
  const range=selected.length===5?tradeRange(selected.map(c=>c.player.overall)):null;
  const pool=range?players.filter(p=>!p.retiredFromPacks&&!isLegend(p)&&p.collection!=="star-challenger"&&Number.isInteger(p.overall)&&p.overall>=range.min&&p.overall<=range.max):[];
  const legends=players.filter(p=>isLegend(p)&&Number.isInteger(p.overall));
  return {log,stored,selected,range,pool,legends};
 }
 function tradeCards(career,players,ids,rng=random,now=()=>new Date().toISOString()){ throw Error("카드 트레이드가 종료되었습니다.");
  const q=tradeSelection(career,players,ids);
  if(!q.range)throw Error("선수카드 5장을 선택해 주세요.");
  if(!q.pool.length)throw Error("이 OVR 범위에 획득 가능한 선수가 없습니다.");
  // Equal chance for each available integer OVR, then a random player at that OVR.
  const draw=q.legends.length?Number(rng()):1;
  if(q.legends.length&&(!Number.isFinite(draw)||draw<0||draw>=1))throw Error("난수 오류");
  const legendary=draw<.05,eligible=legendary?q.legends:q.pool;
  const ratings=[...new Set(eligible.map(p=>p.overall))].sort((a,b)=>a-b);
  const rating=pick(ratings,rng()),player=pick(eligible.filter(p=>p.overall===rating),rng());
  const record={cardId:"card-"+(q.log.history.length+1),priceVersion:2,packId:"trade",playerId:player.id,cost:0,tradeInputs:q.selected.map(c=>({cardId:c.cardId,overall:c.player.overall})),tradeOVR:player.overall,tradeRule:2,tradeLegend:legendary,openedAt:now()};
  const next={...career,specialPacks:{version:VERSION,spent:q.log.spent,owned:[...new Set([...q.log.owned,player.id])],history:[...q.log.history,record]}};
  const active=new Set(cardCopies(next).filter(c=>c.state==="storage"||c.state==="registered").map(c=>c.playerId));
  if(career.cardArchive)next.cardArchive=career.cardArchive.filter(p=>p.specialOrigin!=="pack"||active.has(p.id));
  ledger(next,players);
  return {next,player,record,range:q.range};
 }
 function tradeCard(p,base){
  const g=grade(p);
  return '<span class="trade-player-card" data-grade="'+g.id+'" style="--trade-tier:'+g.color+'"><span class="trade-player-visual">'+(base?face(p,base,false,preview(p,base,{})):"")+'<span class="trade-player-rating"><b>'+p.overall+'</b><small>'+esc(p.position)+'</small></span></span><span class="trade-player-name"><strong>'+esc(p.nameKo)+'</strong><small>'+g.name+'</small></span></span>';
 }
 function tradeMarkup(career,players,ids=[],error="",base){
  const q=tradeSelection(career,players,ids),selected=new Set(ids),full=ids.length===5,r=q.range;
  const cards=q.stored.slice().sort((a,b)=>a.player.overall-b.player.overall||a.player.nameKo.localeCompare(b.player.nameKo)||a.cardId.localeCompare(b.cardId));
  return '<header class="card-trade-head"><div><h2 id="card-trade-title">선수카드 트레이드</h2><p>카드 5장으로 신규 선수 획득</p></div><button class="pack-btn" type="button" data-card-trade-close aria-label="닫기">×</button></header>'+
   '<div class="card-trade-summary"><div><small>선택 카드</small><strong>'+ids.length+' / 5</strong></div><div><small>평균 OVR</small><strong>'+(r?r.average.toFixed(1):ids.length?(q.selected.reduce((n,c)=>n+c.player.overall,0)/ids.length).toFixed(1):"—")+'</strong></div><div><small>일반 획득 OVR</small><strong>'+(r?r.min+"–"+r.max:"—")+'</strong></div></div>'+
   '<div class="card-trade-selection">'+Array.from({length:5},(_,i)=>{const c=q.selected[i];return '<div class="card-trade-slot">'+(c?'<button type="button" data-card-trade-pick="'+esc(c.cardId)+'" aria-label="'+esc(c.player.nameKo)+' 선택 해제">'+tradeCard(c.player,base)+'<span class="trade-remove" aria-hidden="true">×</span></button>':'<span class="trade-slot-placeholder"><b>+</b><small>선택</small></span>')+'</div>';}).join("")+'</div>'+
   '<div class="card-trade-pool"><div class="card-trade-pool-head"><b>보관 선수카드 '+cards.length+'장</b><small>낮은 OVR순</small></div>'+
   (cards.length?'<div class="card-trade-list">'+cards.map(c=>'<button type="button" data-card-trade-pick="'+esc(c.cardId)+'" aria-label="'+esc(c.player.nameKo)+' OVR '+c.player.overall+'" aria-pressed="'+selected.has(c.cardId)+'" '+(full&&!selected.has(c.cardId)?'disabled':'')+'>'+tradeCard(c.player,base)+'<span class="trade-check" aria-hidden="true">✓</span></button>').join("")+'</div>':'<p>트레이드할 보관 카드가 없습니다.</p>')+'</div>'+
   '<footer><div class="trade-odds"><b>레전드 '+(q.legends.length?'5%':'0%')+'</b><span>일반 '+(q.legends.length?'95%':'100%')+' · 선택한 5장은 소모됩니다.</span></div>'+(r&&!q.pool.length?'<p class="pack-error">일반 선수 획득 범위에 해당하는 선수가 없습니다.</p>':"")+(error?'<p class="pack-error" role="alert">'+esc(error)+'</p>':"")+'<button type="button" class="pack-btn primary" data-card-trade-confirm '+(!full||!q.pool.length?'disabled':'')+'>5장 트레이드</button></footer>';
 }
 // Manager experience is derived from completed fixtures and the historic reward ledger.
 // Stable career/level rolls prevent refreshes or replays from rerolling requirements or tickets.
 function managerRoll(career,level,salt,range){
  const seed=String(career.id??career.clubId)+"|manager|"+salt+"|"+level;
  let h=2166136261;
  for(let i=0;i<seed.length;i++)h=Math.imul(h^seed.charCodeAt(i),16777619);
  h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);
  return ((h^(h>>>16))>>>0)%range;
 }
 function managerProgress(career,excludeKey,includeXP=false){
  const keys=new Set();
  for(const f of (root.FIFOSJourney?.managed(career)?.map(x=>x.f)||career.fixtures||[])){
   if(!Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals)||(!root.FIFOSJourney&&![f.home,f.away].includes(career.clubId)))continue;
   const key=career.season+"|league|"+(f.id??f.round)+"|"+f.home+"|"+f.away;
   if(key!==excludeKey)keys.add(key);
  }
  for(const [key,r] of Object.entries(career.matchRewards||{})){
   const parts=key.split("|");
   if(key!==excludeKey&&(!career.seasonCarry||parts[0]===career.season)&&(r?.ticket===1||r?.careerMatch===true)&&parts.length===5&&["league","cup"].includes(parts[1])&&(career.journey?.history?.length||parts.slice(3).includes(career.clubId)))keys.add(key);
  }
  const played=keys.size+(career.seasonCarry?.managerMatches||0),xp=keys.size+Array.from(keys).reduce((n,k)=>n+(career.finances?.[k]?.xp||0),0)+(career.seasonCarry?.managerXP||0);
  let level=1,progress=xp,tickets=0,required=7+managerRoll(career,level,"matches",4);
  while(progress>=required){
   progress-=required;
   level++;
   tickets+=4+managerRoll(career,level,"tickets",7);
   required=7+managerRoll(career,level,"matches",4);
  }
  return {level,played,progress,required,tickets,...(includeXP?{xp}: {})};
 }
 function earned(career){const played=root.FIFOSJourney?.managed(career)?.map(x=>x.f)||(career.fixtures||[]).filter(f=>(f.home===career.clubId||f.away===career.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals));const cupRecords=Object.entries(career.matchRewards||{}).filter(([key,r])=>key.startsWith(career.season+"|cup|")&&(r.ticket===1||r.careerMatch===true)),cups=cupRecords.filter(([,r])=>r.ticket===1).length;
  const prior=career.seasonCarry?.matches||0,priorTickets=career.seasonCarry?.ticketMatches??prior;const starts=career.welcomeBundle===1?(career.welcomeLate?START+50:50):START;return {starts,matches:prior+played.length+cupRecords.length,total:starts+priorTickets+prizeIds(career).reduce((sum,id)=>sum+AWARD_PRIZES[id][0],0)+seasonRewards(career).reduce((sum,r)=>sum+r.tickets,0)+boxRecords(career).reduce((n,r)=>n+r.tickets,0)+(career.weekendTickets||0)+(career.eventCampaigns?.weekendTickets||0)+(career.eventCampaigns?.burningTickets||0)+(career.giftTickets||0)+played.length+cups+(career.legacyWinTickets||0)+managerProgress(career).tickets+(root.FIFOSSpecialCompetitionRewards?.totals(career).ticket||0)+(root.FIFOSOnboardingMissions?.totals(career).tickets||0)};
 }
 // Display tiers follow the original collection, never a trained player's current OVR.
 const CHALLENGER_GRADE={id:"star-challenger",name:"스타 챌린저",range:"88–98",color:"#81b2d5",light:"#cae9ff",ms:3900,hit:2100};
 const GRADES=[
  {id:"normal",name:"노멀",range:"50–69",color:"#647890",light:"#d7e6f5",ms:2150,hit:930},
  {id:"special",name:"스페셜",range:"70–79",color:"#146eb2",light:"#65ddff",ms:2750,hit:1450},
  {id:"elite",name:"엘리트",range:"80–89",color:"#af392a",light:"#ff9574",ms:3400,hit:1830},
  {...LEGEND,light:"#ffda84",ms:4100,hit:2260},CHALLENGER_GRADE
 ];
 function grade(p){
  if(isLegend(p))return GRADES[3];
  if(p?.collection==="star-challenger")return CHALLENGER_GRADE;
  return GRADES[p.collection==="base80"?2:p.collection==="base70"?1:0];
 }
 const CLASSES=[LEGEND,CHALLENGER_GRADE,...PACKS.map(k=>({id:"base"+k.name,name:grade({collection:"base"+k.name}).name+" "+k.name,color:k.color,range:k.range}))];
 function gradeOdds(rows){
  return GRADES.map(g=>({...g,probability:rows.filter(r=>grade({collection:r.id})===g).reduce((sum,r)=>sum+r.probability,0)}));
 }
 // Weights are conditional on drawing a regular card within an OVR tier.
 // Restricted packs normalize across the roles they actually allow.
 const roles=[
  {id:"GK",name:"골키퍼",weight:10},
  {id:"DF",name:"수비수",weight:35},
  {id:"MF",name:"미드필더",weight:30},
  {id:"FW",name:"공격수",weight:25}
 ];
 function role(p){
  if(p.position==="GK")return "GK";
  if(positionGroup(p)==="defence")return "DF";
  return ["CM","CDM","CAM","RM","LM","DM","AM","MF"].includes(p.position)?"MF":"FW";
 }
 const catalogGroups=new WeakMap();
 function catalog(legends,leagues,challengers=[]){
  const cards=new Map(),extra=[];
  function add(p,k){
   const f=p.portrait,id="PACK-"+p.id;
   cards.set(id,{...p,id,collection:"base"+k.name,collectionName:"일반 "+k.name,
    face:f?{path:f.path,cols:f.cols||3,rows:f.rows||3,x:f.column*50,y:f.row*50}:{}});
  }
  for(const league of leagues)for(const team of league.teams){
   for(const k of PACKS){
    const pool=team.players.filter(p=>Math.floor(p.overall/10)*10===Number(k.name));
    if(!pool.length)continue;
    // Retain the complete legacy catalog, including its IDs and iteration order.
    const picks=new Set([pool[0],...["attack","defence"].map(g=>pool.find(p=>positionGroup(p)===g))].filter(Boolean));
    for(const p of picks)add(p,k);
    // Rotate through missing outfield roles by club, avoiding a systematic
    // preference for the first shirt number in each position.
    const covered=new Set([...picks].map(role));
    for(const {id} of roles){
     if(id==="GK"||covered.has(id))continue;
     const options=pool.filter(p=>role(p)===id);
     if(!options.length)continue;
     const index=String(team.id||"").split("").reduce((n,c)=>n*31+c.charCodeAt(0)>>>0,Number(k.name));
     extra.push([options[index%options.length],k]);
    }
   }
  }
  for(const [p,k] of extra)add(p,k);
  const result=legends.concat([...cards.values()],challengers);catalogGroups.set(result,new Map());return result;
 }
 // Preserve the issued reserve card IDs while keeping historical mirrored
 // Dutch/Star Challenger artwork out of all new draws. Merwede's original
 // independent players are normal cards, not Challenger aliases.
 function careerCatalog(legends,leagues,challengers=[]){
  const dutch=leagues.find(l=>l.id==="NED1");
  if(!dutch)return catalog(legends,leagues,challengers);
  const filtered=leagues.map(l=>l.id==="NED1"?{...l,teams:l.teams.map(t=>({...t,players:t.players.filter(p=>p.rosterExpansion===true&&!p.legacySourceId)}))}:l);
  const current=catalog(legends,filtered,challengers),known=new Set(current.map(p=>p.id));
  const standalone=catalog([], [{...dutch,teams:dutch.teams.map(t=>({...t,players:t.players.filter(p=>!p.rosterExpansion&&!p.legacySourceId)}))}]);
  for(const p of standalone)if(!known.has(p.id)){current.push(p);known.add(p.id);}
  // Keep all old PACK-NED1 IDs resolvable for receipts, registered squad
  // cards and transfers. Archived IDs have zero draw and trade probability.
  for(const t of dutch.teams)for(const p of t.players){
   const id="PACK-"+p.id,k=PACKS.find(k=>Math.floor(p.overall/10)*10===Number(k.name));
   if(known.has(id)||!k)continue;
   const f=p.portrait;
   current.push({...p,id,collection:"base"+k.name,collectionName:"일반 "+k.name,retiredFromPacks:true,
    face:f?{path:f.path,cols:f.cols||3,rows:f.rows||3,x:f.column*50,y:f.row*50}:p.face});
   known.add(id);
  }
  return current;
 }
 function positionGroups(tier){
  const buckets=new Map(roles.map(r=>[r.id,[]]));
  for(const p of tier.players)buckets.get(role(p)).push(p);
  const active=roles.filter(r=>buckets.get(r.id).length);
  const total=active.reduce((sum,r)=>sum+r.weight,0);
  return active.map(r=>({id:tier.id,position:r.id,weight:tier.weight*r.weight/total,players:buckets.get(r.id)}));
 }
 function eligible(players,owned,packId){
  const cache=catalogGroups.get(players);
  if(cache?.has(packId))return cache.get(packId);
  const groups=buildEligible(players,packId);
  if(cache)cache.set(packId,groups);
  return groups;
 }
 function buildEligible(players,packId){
  players=players.filter(p=>!p.retiredFromPacks);
  const k=pack(packId);if(!k||k.box)throw Error("알 수 없는 팩입니다.");
  if(k.id==="star-challenger"){const pool=players.filter(p=>p.collection==="star-challenger");return pool.length?[{id:"star-challenger",weight:100,players:pool}]:[];}
  const fits=p=>(!k.group||positionGroup(p)===k.group)&&(!k.minOverall||p.overall>=k.minOverall);
  if(k.blue){
   const stars=players.filter(p=>p.collection===SC_ID),tiers=["base60","base70","base80"].map(id=>({id,players:players.filter(p=>p.collection===id&&fits(p))})).filter(g=>g.players.length);
   if(!stars.length||!tiers.length)return [];
   const count=tiers.reduce((n,g)=>n+g.players.length,0);
   return [{id:SC_ID,players:stars,weight:k.chance},...tiers.map(g=>({...g,weight:(100-k.chance)*g.players.length/count}))];
  }
  const rare=SPECIAL.map((c,i)=>({id:c.id,weight:k.weights[i],players:players.filter(p=>p.collection===c.id&&fits(p))})).filter(c=>c.weight>0&&c.players.length>0);
  if(!k.ep&&!players.some(p=>p.collection.startsWith("base")))return rare;
  const tiers=k.ep?PACKS.map((v,i)=>({id:"base"+v.name,weight:[50,34,13,3][i]})):[{id:k.minOverall?"base80":"base"+k.name,weight:100}];
  const regular=tiers.map(c=>({...c,players:players.filter(p=>p.collection===c.id&&fits(p))})).filter(c=>c.players.length);
  if(!regular.length)return [];
  const total=rare.reduce((sum,c)=>sum+c.weight,0),normal=regular.reduce((sum,c)=>sum+c.weight,0),chance=total?k.chance:0;
  return [...regular.flatMap(c=>positionGroups({...c,weight:(100-chance)*c.weight/normal})),...rare.map(c=>({...c,weight:chance*c.weight/total}))];
 }
 function odds(players,owned,packId){const e=eligible(players,owned,packId),sum=e.reduce((s,c)=>s+c.weight,0);return CLASSES.map(c=>({id:c.id,name:c.name,probability:sum?100*e.filter(v=>meta(v.id)?.id===c.id).reduce((weight,v)=>weight+v.weight,0)/sum:0}));}
 // Include the original legend series in displayed position totals.
 function positionOdds(groups){
  const weights=new Map(roles.map(r=>[r.id,0]));
  const total=groups.reduce((sum,g)=>sum+g.weight,0);
  for(const g of groups)for(const p of g.players){
   const key=role(p);
   weights.set(key,weights.get(key)+g.weight/g.players.length);
  }
  return roles.map(r=>({id:r.id,name:r.name,probability:total?100*weights.get(r.id)/total:0}));
 }
 // Display rates use exactly the same weighted groups as the actual draw.
 function cardOdds(players,owned,packId){
  const groups=eligible(players,owned,packId),sum=groups.reduce((s,g)=>s+g.weight,0),rates=new Map();
  for(const g of groups)for(const p of g.players)rates.set(p.id,sum?100*g.weight/sum/g.players.length:0);
  return players.map(p=>({id:p.id,probability:rates.get(p.id)||0}));
 }
 // Displayed percentages are bounded by 100, so locale grouping is unnecessary.
 function pct(n){return Number(n.toFixed(6))+"%";}
 const products=[...SHOP_PACKS,...EP_PACKS.filter(k=>!k.box)];
 function oddsRows(players,owned){
  const maps=products.map(k=>new Map(cardOdds(players,owned,k.id).map(p=>[p.id,p.probability])));
  const sorted=players.slice().sort((a,b)=>b.overall-a.overall||String(a.nameKo).localeCompare(String(b.nameKo),"ko")||a.id.localeCompare(b.id));
  return sorted.map(p=>'<tr data-odds-row data-search="'+esc([p.nameKo,p.name,p.position,grade(p).name,p.overall].join(" ").toLowerCase())+'"><td><strong>'+esc(p.nameKo)+'</strong><small>'+esc(p.position)+' · '+p.overall+'</small></td><td class="'+(isLegend(p)?'odds-legend':'')+'">'+esc(grade(p).name)+'</td>'+maps.map(m=>{const chance=m.get(p.id)||0;return '<td class="'+(chance?'':'odds-zero')+'">'+pct(chance)+'</td>'}).join("")+'</tr>').join("");
 }
 function oddsTable(players,owned,lazy){
  const rows=lazy?"":oddsRows(players,owned);
  return '<details class="pack-all-odds"'+(lazy?' data-load-odds':'')+'><summary><span><strong>선수별 획득 확률</strong><small>전체 '+players.length+'명 · 중복 획득 가능</small></span><span>확률표 보기</span></summary><div class="pack-odds-panel"><p>보유 여부와 무관하게 동일한 확률로 추첨합니다. 해당 팩에서 나오지 않는 카드는 0%입니다.</p><div class="pack-odds-search"><label for="pack-odds-search">선수 검색</label><input type="search" id="pack-odds-search" data-pack-odds-search placeholder="선수 이름, 포지션, 등급, OVR" autocomplete="off"><span data-odds-count aria-live="polite">'+players.length+'명</span></div><div class="pack-odds-scroll" tabindex="0" aria-label="선수별 획득 확률 표"><table><thead><tr><th scope="col">선수</th><th scope="col">등급</th>'+products.map(k=>'<th scope="col">'+k.label+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table></div></div></details>';
 }
 root.document?.addEventListener?.("input",event=>{
  const field=event.target;if(!field?.matches?.("[data-pack-odds-search]"))return;
  const panel=field.closest(".pack-odds-panel"),query=field.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let count=0;
  for(const row of panel.querySelectorAll("[data-odds-row]")){row.hidden=!query.every(q=>row.dataset.search.includes(q));if(!row.hidden)count++;}
  panel.querySelector("[data-odds-count]").textContent=count+"명";
 });
 function random(){if(root.crypto?.getRandomValues){const a=new Uint32Array(1);root.crypto.getRandomValues(a);return a[0]/4294967296;}return Math.random();}
 function pick(array,randomValue){const v=Number(randomValue);if(!Number.isFinite(v)||v<0||v>=1)throw Error("난수 오류");return array[Math.min(array.length-1,Math.floor(v*array.length))];}
 function inventory(career,log,id){
  const used=new Set(log.history.map(h=>h.matchKey));
  return [...welcomeKeys(career,id),...prizeKeys(career,id),...Object.keys(career.matchRewards||{}).filter(key=>career.matchRewards[key].packId===id)].filter(key=>!used.has(key));
 }
 function freeCount(career,id){
  return inventory(career,{history:career.specialPacks?.history||[]},id).length;
 }
 function batchQuote(career,id){
  return quoteFor(career,id,freeCount(career,id));
 }
 function quoteFor(career,id,available){
  const k=pack(id);
  if(!k)throw Error("알 수 없는 팩입니다.");
  const free=k.box?0:Math.min(10,available),paid=10-free;
  const balance=k.ep?root.FIFOSEnhancement.ledger(career).balance:earned(career).total-(career.specialPacks?.spent||0);
  const cost=paid*(k.ep||k.cost);
  return {id,free,paid,balance,cost,after:balance-cost,unit:k.ep?"EP":"티켓",allowed:!k.box&&paid===0};
 }
 // Ownership affects duplicate labels, never the draw weights. Validate the
 // snapshot and build the pool once, then append records to a private copy.
 function drawCards(career,players,k,keys,count,rng,now){
  const log=ledger(career,players),groups=eligible(players,log.owned,k.id);
  if(!groups.length)throw Error("이 팩에서 획득할 수 있는 선수가 없습니다.");
  const total=groups.reduce((sum,g)=>sum+g.weight,0),owned=new Set(log.owned);
  const history=log.history.slice(),draws=[];
  let spent=log.spent;
  for(let i=0;i<count;i++){
   const n=Number(rng());if(!Number.isFinite(n)||n<0||n>=1)throw Error("난수 오류");
   let v=n*total,selected=groups.at(-1);
   for(const g of groups){v-=g.weight;if(v<0){selected=g;break;}}
   const player=pick(selected.players,rng()),matchKey=keys[i];
   const record={cardId:"card-"+(history.length+1),priceVersion:k.id===CHALLENGER_PACK.id?3:2,playerId:player.id,packId:k.id,
    ...(matchKey?{matchKey,cost:0,...(k.ep?{epCost:0}:{})}:k.ep?{cost:0,epCost:k.ep}:{cost:k.cost}),openedAt:now()};
   spent+=record.cost;history.push(record);owned.add(player.id);draws.push({player,record});
  }
  return {next:{...career,specialPacks:{version:VERSION,spent,owned:[...owned],history}},draws};
 }
 function openTen(career,players,id,rng=random,now=()=>new Date().toISOString()){
  const k=pack(id),keys=inventory(career,career.specialPacks||{history:[]},id);
  if(!k||k.box||keys.length<10)throw Error("보유 보상팩 10개가 필요합니다. 신규 판매는 종료되었습니다.");
  const quote=quoteFor(career,id,keys.length);
  if(!quote.allowed)throw Error(quote.unit+" 잔액이 부족합니다.");
  const {next,draws}=drawCards(career,players,k,keys,10,rng,now);
  const seen=new Set(cardCopies(career).filter(c=>["storage","registered"].includes(c.state)).map(c=>c.playerId)),items=[];
  for(const {player:p,record} of draws){
   items.push({playerId:p.id,cardId:record.cardId,overall:p.overall,duplicate:seen.has(p.id)});
   seen.add(p.id);
  }
  items.sort((a,b)=>b.overall-a.overall);
  return {next,quote,items,player:draws.find(d=>d.record.cardId===items[0].cardId).player,pack:k};
 }
 function currency(q,n){return q.unit==="EP"?n.toLocaleString("ko-KR")+" EP":"티켓 "+n.toLocaleString("ko-KR")+"장";}
 function replayButton(){
  return '<button type="button" data-pack-replay="1" aria-label="개봉 연출 다시 보기" title="개봉 연출 다시 보기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 10a8.5 8.5 0 1 1 1.6 7M3.5 5v5.5H9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path fill="currentColor" d="M10 8.5v7l5.5-3.5z"/></svg></button>';
 }
 function batchDialog(r,lookup,base,error){
  const q=r.quote,k=pack(q.id),review=r.phase==="review";
  const replay=review?"":replayButton();
  const head='<header><h2 id="pack-dialog-title">'+esc(k.label)+' · <span>'+(review?'10개 개봉':'선수 카드 10장')+'</span></h2>'+replay+'<button type="button" aria-label="닫기" data-pack-close="1">×</button></header>';
  let content;
  if(review){
   const line=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
   content='<div class="ten-cost"><div class="ten-foil">'+foil(k,base)+'</div><dl>'+
    (k.box?"":line("보유 팩 사용",q.free+"개"))+line(k.box?"박스 구매":"추가 구매",q.paid+"개")+line("결제 금액",currency(q,q.cost))+
    line("현재 보유",currency(q,q.balance))+line(q.allowed?"개봉 후 잔액":"부족한 금액",currency(q,Math.abs(q.after)))+
    '</dl></div><p>'+ (k.box?'박스마다 '+k.range+'장을 독립 추첨합니다. 총 '+(k.payouts[0].tickets*10)+'~'+(k.payouts.at(-1).tickets*10)+'장이 즉시 지급됩니다.':'각 팩의 확률은 1개 개봉과 같습니다. 같은 선수가 여러 번 나올 수 있습니다.')+'</p>'+
    '<footer>'+btn("취소",'data-pack-close="1"')+btn(q.allowed?"10개 개봉 확정":"잔액 부족",'data-ten-confirm="'+k.id+'"',"primary",!q.allowed)+'</footer>';
  }else{
   // Keep openTen's order, including ties and duplicate copies, for the detail links.
   const cards=r.items.map(i=>({p:lookup.get(i.playerId),duplicate:i.duplicate}));
   const fresh=cards.filter(i=>!i.duplicate).length;
   const totals=GRADES.map(g=>{
    const count=cards.filter(i=>grade(i.p).id===g.id).length;
    return '<span style="--tier:'+g.light+'" data-count="'+count+'">'+g.name+' <b>'+count+'장</b></span>';
   }).join("");
   const bestStats=p=>Object.entries(p.stats||{}).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([key,value])=>
    '<span><span>'+esc(statNames[key]||key)+'</span><i aria-hidden="true" style="--value:'+Math.min(100,value)+'%"></i><b>'+esc(value)+'</b></span>').join("");
   const spent=[q.free?'보유 팩 '+q.free+'개':'',q.cost?currency(q,q.cost):''].filter(Boolean).join(' + ');
   content='<div class="ten-summary"><b>신규 '+fresh+'장 · 중복 '+(cards.length-fresh)+'장</b><div class="ten-grades" role="group" aria-label="등급별 획득 수량">'+totals+'</div></div>'+
    '<div class="ten-grid" data-series="'+((k.blue||k.id===SC_ID)?"challenger":"standard")+'" data-instant="'+!!r.instant+'">'+cards.map(({p,duplicate},index)=>{
     const g=grade(p),status=duplicate?'중복':'신규',top=index===0;
     const badge=top?'<span class="ten-best"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 1l3.1 6.7 7.4 1.1-5.4 5.1 1.3 7.4L12 18l-6.4 3.3 1.3-7.4-5.4-5.1 7.4-1.1z"/></svg>최고 OVR</span>':'';
     const label=(top?"최고 OVR · ":"")+esc(p.nameKo)+" OVR "+p.overall+" · "+g.name+" · "+status+" · 상세 보기";
     return '<button type="button" data-ten-index="'+index+'" aria-label="'+label+'" style="--n:'+index+';--tier:'+g.light+';--ink:'+g.color+'">'+
      badge+batchTile(p,base,cards[0].p)+'<span class="ten-status"><b>'+g.name+'</b>'+status+'</span>'+
      (top?'<span class="ten-stats">'+bestStats(p)+'</span>':'')+'</button>';
    }).join("")+'</div><footer><div><small>'+spent+' 사용</small><b>잔액 '+currency(q,q.after)+'</b></div>'+btn("확인",'data-pack-close="1"',"primary")+'</footer>';
  }
  return '<dialog id="pack-reveal" class="ten-dialog '+(review?'ten-review':'ten-results')+'" aria-labelledby="pack-dialog-title">'+head+content+(error?'<p role="alert">'+esc(error)+'</p>':'')+'</dialog>';
 }
 function rollTicketBox(k,rng,now){
  const n=Number(rng());if(!Number.isFinite(n)||n<0||n>=1)throw Error("난수 오류");
  let v=n*100,selected=k.payouts.at(-1);for(const row of k.payouts){v-=row.probability;if(v<0){selected=row;break;}}
  return {ep:k.ep,tickets:selected.tickets,openedAt:now(),...(k.id==="ticket-box"?{}:{packId:k.id})};
 }
 // Paid purchases remain disabled; already-earned packs are always redeemable.
 function open(career,players,packId,rng=random,now=()=>new Date().toISOString()){
  const k=pack(packId);if(!k||k.box)throw Error("선수팩 판매가 종료되었습니다.");
  const matchKey=inventory(career,{history:career.specialPacks?.history||[]},k.id)[0];
  const guide=packId==="starter"&&root.FIFOSOperationsGuide?.drawAllowed(career);
  if(!matchKey&&!guide)throw Error("선수팩 판매가 종료되었습니다. 보유 보상팩만 개봉할 수 있습니다.");
  if(!matchKey&&earned(career).total-(career.specialPacks?.spent||0)<k.cost)throw Error("선수팩 티켓이 부족합니다.");
  const {next,draws}=drawCards(career,players,k,[matchKey],1,rng,now);
  return {next:guide?{...next,postMatchTour:{...career.postMatchTour,packOpened:true}}:next,pack:k,...draws[0]};
 }
 // Calendar events use Korean dates, including week/year rollover.
 function eventCalendar(now=Date.now()){
  const kst=new Date(now+9*3600000),day=kst.toISOString().slice(0,10),dow=kst.getUTCDay();
  kst.setUTCDate(kst.getUTCDate()-(dow+6)%7);
  return {day,week:kst.toISOString().slice(0,10),weekend:dow===0||dow===6};
 }
 function campaignStatus(career,now=Date.now()){
  const cal=eventCalendar(now),e=career.eventCampaigns||{};
  return {...cal,weekendPaid:!!e.weekendDay&&e.weekendDay>=cal.day,games:e.burningWeek===cal.week?Math.min(20,e.burningGames||0):0};
 }
 function weekendAccess(career,now=Date.now()){
  const c=campaignStatus(career,now);if(!c.weekend||c.weekendPaid)return career;
  const e=career.eventCampaigns||{};
  return {...career,eventCampaigns:{...e,weekendDay:c.day,weekendTickets:(e.weekendTickets||0)+10}};
 }
 function burningResult(career,now){
  const {week,games}=campaignStatus(career,now),e=career.eventCampaigns||{};
  if(e.burningWeek>week||games>=20)return null;
  const count=games+1,gained=count===10?10:count===20?20:0;
  return {state:{...e,burningWeek:week,burningGames:count,burningTickets:(e.burningTickets||0)+gained},record:{week,games:count,tickets:gained}};
 }
 function weekendSummary(career,now=Date.now()){
  const c=campaignStatus(career,now);
  return (c.games<20?'<div class="weekend-summary"><b>플레이 버닝!</b><span>'+c.games+'/'+(c.games<10?10:20)+'경기 · 다음 보상 '+(c.games<10?10:20)+'장</span></div>':'')+(c.weekend&&!c.weekendPaid?'<div class="weekend-summary"><b>주말 접속 보상</b><span>오늘 접속 티켓 10장</span></div>':'');
 }
 function reward(career,players,f,key,rng=random,now=Date.now()){
  if(!f||!Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals)||![f.home,f.away].includes(career.clubId)||career.matchRewards?.[key])return career;
  const win=f.penaltyWinner?f.penaltyWinner===career.clubId:(f.homeGoals-f.awayGoals)*(f.home===career.clubId?1:-1)>0;
  const specialBonus=root.FIFOSSpecialCompetitionRewards?.forMatch(career,f,key);
  const record={ticket:specialBonus?1:0,careerMatch:true,ep:win?450:300,...(specialBonus?{specialBonus}:{})},out={...career,matchRewards:{...career.matchRewards,[key]:record}};
  const progress=null;
  if(progress){record.burning=progress.record;out.eventCampaigns=progress.state;}
  const before=managerProgress(career,key),after=managerProgress(out);
  if(after.level>before.level){
   record.managerLevel=after.level;
   record.managerTickets=0;
  }
  return out;
 }
 function faceSource(p,base){
  const f=p.face||{},local=typeof f.path==="string"&&/^public\/assets\/players\/[a-z0-9_./-]+$/i.test(f.path)&&!f.path.includes("..");
  // Older saves may still carry the original atlas URL.
  const legacy=String(f.url||"").match(/^https:\/\/nineworksdatabase\.planus253\.workers\.dev\/cdn\/uncategorized\/([a-z0-9-]+\.webp)$/i);
  const path=local?f.path:legacy?"public/assets/players/legends/"+legacy[1]:"";
  const url=path?new URL(path,base).href:"";
  const valid=url&&Number.isInteger(f.cols)&&f.cols>=1&&f.cols<=8&&Number.isInteger(f.rows)&&f.rows>=1&&f.rows<=8&&[f.x,f.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100);
  if(!valid)return "";
  if(path.endsWith("/star-challenger/sc-04-01.webp"))return url+"?v=portrait418-neretti1";
  if(path.includes("/red-elite/"))return url+"?v=portrait418-red18";
  return url+(/\/(legends|legend-elite|star-challenger)\//.test(path)?"?v=portrait418":"");
 }
 // Keep the lead portrait at full resolution. The other nine slots are
 // small on every layout. Reuse the lead sheet when it already has this face.
 function preview(p,base,lead){
  const atlas=root.ForzaPackThumbs,slot=atlas?.slots[p.id];
  if(!Number.isInteger(slot)||faceSource(p,base)===faceSource(lead,base))return null;
  const n=atlas.side,file=atlas.files[Math.floor(slot/(n*n))];
  if(!file)return null;
  return {url:new URL("public/assets/pack-previews/"+file,base).href,
   style:faceStyle(n,n,slot%n,Math.floor(slot/n)%n)};
 }
 function faceStyle(cols,rows,x,y){
  return "width:"+cols*100+"%;height:"+rows*100+"%;left:-"+x*100+"%;top:-"+y*100+"%";
 }
 function face(p,base,eager=false,thumb=null){
  // League catalog and saved packs share the squad and directory framing.
  const id=String(p.id||"").replace(/^PACK-/,"");
  if(p.portrait&&/^[A-Z]{3}\d-/.test(id)&&root.FIFOSPlayerCards){
   const audit=typeof careerPortraitAudit==="undefined"?{}:careerPortraitAudit;
   const frame=root.FIFOSPlayerCards.portraitFrame(p.portrait,id,base,audit);
   if(frame){
    const {width,height,sheetW,sheetH,cropX,cropY}=frame;
    const style="width:"+100*sheetW/width+"%;height:"+100*sheetH/height+"%;left:"+(-100*cropX/width)+"%;top:"+(-100*cropY/height)+"%";
    return '<span class="pack-face atlas-guard" style="'+frame.guard+'" aria-hidden="true"><img loading="'+(eager?'eager':'lazy')+'" decoding="async" alt="" draggable="false" src="'+esc(frame.url)+'" style="'+style+'"></span>';
   }
  }
  const f=p.face||{},url=faceSource(p,base);
  const style=faceStyle(f.cols,f.rows,Math.round(f.x*(f.cols-1)/100),Math.round(f.y*(f.rows-1)/100));
  const fallback=thumb?' data-pack-full="'+esc(url)+'" data-full-style="'+style+'"':"";
  // The challenger thumbnail and its full-size face share one local silhouette.
  const shared=p.collection===SC_ID&&p.portrait&&root.FIFOSPlayerCards?.portraitFrame(p.portrait,id,base);
  const guard=shared?.guard?.startsWith("clip-path:")?' style="'+shared.guard+'"':f.path==="public/assets/players/R-01.webp"&&f.cols===3&&f.rows===3&&f.x===50&&f.y===50?' style="clip-path:inset(4.5% 0 0);"' :"";
  return '<span class="pack-face"'+guard+' aria-hidden="true">'+(url?'<img loading="'+(eager?'eager':'lazy')+'" decoding="async" '+(eager&&!thumb?'fetchpriority="high" ':"")+'alt="" draggable="false" src="'+esc(thumb?.url||url)+'" style="'+(thumb?.style||style)+'"'+fallback+'>':'')+'</span>';
 }
 // All receipt cards use the same grade rails, without a second
 // vector frame, hidden collection line or full-size profile controls.
 function batchTile(p,base,lead){
  const thumb=root.FIFOSPlayerCards?.edition(p)?null:preview(p,base,lead),g=grade(p);
  // Premium receipts reuse the full collector frame while keeping the small
  // atlas thumbnails; standard batch cards keep the lightweight renderer.
  if(root.FIFOSPlayerCards?.edition(p))return '<span class="pack-player-card unified-pack-card" data-grade="'+g.id+'" style="--rarity:'+g.color+'">'+root.FIFOSPlayerCards.art(p,null,base,{portraitHtml:face(p,base,true,thumb),caption:g.name})+'</span>';
  return '<span class="pack-player-card unified-pack-card" data-grade="'+g.id+'" style="--rarity:'+g.color+'">'+
   '<span class="card-art fe-card"><span class="card-portrait card-face-custom">'+face(p,base,true,thumb)+'</span>'+(root.FIFOSGrowth?.badge?.(p.id)||'')+
   '<span class="card-rating"><strong>'+esc(p.overall)+'</strong><span class="card-position">'+esc(p.position)+'</span></span>'+
   '<span class="card-crest card-crest-fallback">FE</span><span class="card-name"><strong>'+esc(p.nameKo||p.name)+'</strong></span></span></span>';
 }
 function playerCard(p,base,withStats=false,eager=false){
  if(!meta(p.collection))return "";const c=grade(p);
  if(root.FIFOSPlayerCards)return '<article class="pack-player-card unified-pack-card" data-grade="'+c.id+'" style="--rarity:'+c.color+'">'+root.FIFOSPlayerCards.art(p,null,base,{portraitHtml:face(p,base,eager),caption:c.name})+(withStats?'<div class="pack-attributes">'+Object.entries(p.stats).map(([key,value])=>'<span>'+esc(statNames[key]||key)+'<b>'+value+'</b></span>').join("")+'</div>':'')+'</article>';
  return '<article class="pack-player-card" style="--rarity:'+c.color+'"><div class="pack-card-top"><div><b>'+p.overall+'</b><span>'+esc(p.position)+'</span></div><span class="pack-card-emblem" aria-hidden="true">FE</span></div>'+face(p,base,eager)+'<div class="pack-card-signature"><small>'+esc(c.name)+'</small><strong>'+esc(p.nameKo)+'</strong><span>'+esc(p.nationality)+'</span></div>'+(withStats?'<div class="pack-attributes">'+Object.entries(p.stats).map(([key,value])=>'<span>'+esc(statNames[key]||key)+'<b>'+value+'</b></span>').join("")+'</div>':'')+'</article>';
 }
 function foil(k,base){
  // Art direction only. Reuse 3×3 portrait atlases of players in each pool.
  const covers={sc60:[["star-challenger/sc-01-01",4]],sc70:[["star-challenger/sc-02-01",5]],sc80:[["star-challenger/sc-03-02",1]],
   starter:[["eng4/A-02",6]], standard:[["T-01",1]], premium:[["B-01",4]], legendary:[["A-01",4]],
   "all-ep":[["B-01",0],["T-01",4],["T-01",5]], "attack-ep":[["T-01",5],["B-01",5]],
   "defence-ep":[["T-01",1],["A-01",0]],elite85:[["A-01",4]],special85:[["A-01",4],["B-01",4]],"star-challenger":[["star-challenger/sc-15-01",8],["star-challenger/sc-14-02",0]]
  };
  const faces=covers[k.id]||[],brand=esc(new URL("game/forza-eleven-wordmark.svg",base).href);
  const portraits=faces.map(([sheet,slot])=>{
   const path=esc(new URL("public/assets/players/"+sheet+".webp",base).href);
   return '<span class="fe-athlete"><img src="'+path+'" decoding="async" draggable="false" alt="" style="left:-'+(slot%3)*100+'%;top:-'+Math.floor(slot/3)*100+'%"></span>';
  }).join("");
  const stub='<i class="fe-ticket-art" aria-hidden="true"></i>';
  const title=k.box?k.range:k.group==="attack"?"FW+MF":k.group==="defence"?"DF+GK":k.name;
  const caption=k.box?k.tier+" TICKET BOX":k.ep?"PLAYER PACK":(k.material||"BASE")+" PACK";
  return '<div class="pack-foil kit-foil shop-foil fe-wrapper'+(k.ep?' ep-foil':'')+(k.box?' box-foil':'')+(k.id==='ticket-box-premium'?' long-box-range':'')+(k.group?' position-foil':'')+'" data-finish="'+k.id+'" style="--foil:'+k.color+';--metal:'+k.metal+'" aria-hidden="true">'+
   '<div class="pack-seal"></div><div class="pack-foil-content">'+
   '<img class="pack-brand" src="'+brand+'" alt="FORZA ELEVEN" draggable="false">'+
   '<div class="fe-cover" data-cast="'+faces.length+'">'+(k.box?'<div class="fe-stubs">'+stub.repeat(3)+'</div>':portraits)+'</div>'+
   '<div class="shop-series">'+title+'</div><div class="shop-type">'+caption+'</div>'+
   '<div class="pack-foil-bottom"><span>26/27</span><span>'+(k.box?'1 BOX':'1 PLAYER')+'</span></div></div><div class="pack-seal bottom"></div></div>';
 }
 function btn(label,attr,cls="",disabled=false){return '<button type="button" '+attr+' class="pack-btn '+cls+'" '+(disabled?"disabled":"")+'>'+esc(label)+'</button>';}
 function emptyCollection(players,base,filter,shop){
  if(filter!=="all")return '<div class="pack-empty"><p>이 등급에 보유한 카드가 없습니다.</p>'+btn("전체 등급 보기",'data-pack-filter="all"')+'</div>';
  if(!shop)return '<div class="pack-empty"><div><h3>보관 중인 선수 카드가 없습니다</h3>'+btn("선수단 보기",'data-tab="squad"',"primary")+'</div></div>';
  const preview=["base60","base70","base80"].map(id=>players.find(p=>p.collection===id)).filter(Boolean);
  return '<div class="pack-empty"><div class="album-sample" aria-hidden="true">'+preview.map(p=>playerCard(p,base)).join("")+'</div><div><h3>첫 선수를 영입하세요</h3><p>선수팩에서 획득한 카드를 여기에 모아 두고<br>선수단에 등록하거나 EP로 판매할 수 있습니다.</p>'+btn("선수팩 개봉하기",'data-tab="packs"',"primary")+'</div></div>';
 }
 function packOpeningMode(fast){
  const sound=root.ForzaPackSound?.enabled!==false;
  // The system and game motion settings take priority over this per-session preference.
  return '<div class="pack-opening-mode">'+
   '<div role="radiogroup" aria-label="개봉 방식">'+
    '<label><input type="radio" name="pack-reveal-mode" value="movie"'+(fast?'':' checked')+'>'+
     '<span><svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5 13 8l-9 5.5Z"/></svg>연출 보기</span></label>'+
    '<label><input type="radio" name="pack-reveal-mode" value="fast" data-pack-fast'+(fast?' checked':'')+'>'+
     '<span><svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1 2.5 8 8l-7 5.5ZM8 2.5 15 8l-7 5.5Z"/></svg>즉시 공개</span></label>'+
   '</div><small>모션 줄이기 적용 중 · 즉시 공개</small><button type="button" data-pack-sound="1" aria-pressed="'+sound+'">효과음 '+(sound?'켬':'끔')+'</button></div>';
 }
 function view(career,players,base,ui={}){
  if(ui.surface==="shop")ui={...ui,surface:"collection"};
  // Payment was already validated and committed. The animation and batch
  // summary only need the drawn cards, never the entire collection or history.
  const r=ui.reveal;
  if(ui.dialogOnly&&r?.boxTickets)return r.phase==="opening"?openingDialog(pack(r.packId)||TICKET_BOXES[0],base,null,r.boxTickets,{boxAmounts:r.boxAmounts}):ticketResult(r.boxTickets,earned(career).total-(career.specialPacks?.spent||0),r);
  if(ui.dialogOnly&&r&&!r.detail&&!r.boxTickets&&(r.phase==="opening"||r.quote)){
   const lookup=new Map(players.map(p=>[p.id,p]));
   if(r.phase!=="opening")return batchDialog(r,lookup,base,ui.error);
   const raw=lookup.get(r.playerId);
   return raw?openingDialog(pack(r.packId),base,r.quote?raw:effectivePlayer(career,raw),null,r,lookup):"";
  }
  const s=ledger(career,players),e=earned(career),left=e.total-s.spent,copies=cardCopies(career,s),active=copies.filter(c=>["storage","registered"].includes(c.state)),stored=copies.filter(c=>c.state==="storage"),counts=new Map(),storageCounts=new Map(),owned=new Set(active.map(c=>c.playerId)),registered=new Set([...(career.recruits||[]).map(p=>p.id),...[...owned].filter(id=>marketInSquad(career,id))]),lookup=new Map(players.map(p=>[p.id,p])),filter=GRADES.find(g=>g.id===ui.filter)?.id||meta(ui.filter)?.id||"all",mode=["all","duplicates"].includes(ui.collectionMode)?ui.collectionMode:"owned";
  // The dialog does not need the shop, probability tables, or collection grid.
  if(ui.dialogOnly)return ui.reveal?revealDialog(ui.reveal,lookup,base,owned,registered,ui.error,career,ui.rosterIds||[],left):"";
  for(const c of active)counts.set(c.playerId,(counts.get(c.playerId)||0)+1);
  for(const c of stored)storageCounts.set(c.playerId,(storageCounts.get(c.playerId)||0)+1);
  const enhance=root.FIFOSEnhancement,upgradeLog=enhance?.ledger(career),effective=p=>{const trained=root.FIFOSGrowth?.hasAllocations(career)?root.FIFOSGrowth.apply(career,p):p;return upgradeLog?enhance.player(career,trained,upgradeLog):trained;},availableOwned=new Set(stored.map(c=>c.playerId));
  const duplicates=new Set([...availableOwned].filter(id=>counts.get(id)>1));
  const poolIds=mode==="duplicates"?duplicates:availableOwned;
  const byPrice=ui.cardSort==="price"&&mode!=="all";
  const price=p=>salePrice(lookup.get(p.id));
  const candidates=ui.surface==="shop"?[]:players.filter(p=>(poolIds.has(p.id)||!p.retiredFromPacks)&&(mode==="all"||poolIds.has(p.id))&&(filter==="all"||grade(p).id===filter||p.collection===filter)).map(effective).sort((a,b)=>(byPrice?price(b)-price(a):0)||b.overall-a.overall||a.id.localeCompare(b.id));
  const last=active.at(-1),lastPlayer=last&&lookup.get(last.playerId);
  const money=upgradeLog?.balance??0,number=n=>n.toLocaleString("ko-KR");
  const offer=k=>{
   const pool=k.box?[]:eligible(players,s.owned,k.id),probabilities=k.box?k.payouts.map(({tickets,probability})=>({name:"티켓 "+tickets+"장",probability})):gradeOdds(odds(players,s.owned,k.id)),legendChance=probabilities.find(c=>c.id===(k.blue?SC_ID:"legend"))?.probability||0,available=k.box||pool.length>0,count=inventory(career,s,k.id).length,disabled=!available||(!count&&(k.ep?money<k.ep:left<k.cost))||(ui.surface==="guide"&&!root.FIFOSOperationsGuide?.drawAllowed(career));
   const label=ui.surface==="guide"&&career.postMatchTour?.packOpened?"개봉 완료":!available?"획득 가능 선수 없음":count?(k.id===CHALLENGER_PACK.id?"보유 팩 개봉":"1개 개봉"):k.ep?(money<k.ep?number(k.ep-money)+" EP 부족":k.box?"1개 개봉":"EP로 개봉"):left<k.cost?"티켓 "+(k.cost-left)+"장 부족":"팩 개봉";
   return '<article class="pack-offer" data-inventory="'+count+'" style="--finish:'+k.color+';--alloy:'+k.metal+'"><div class="pack-display"><svg class="fe-stage-lines" viewBox="0 0 400 240" aria-hidden="true" fill="none" stroke="currentColor" preserveAspectRatio="xMidYMid slice"><path d="M-40 178L200 222L440 178 M-40 154L200 198L440 154 M-40 166L200 210L440 166 M-20 88L200 14L420 88"/><path stroke-width="2" d="M-40 172L200 216L440 172"/></svg>'+foil(k,base)+'</div><div class="pack-info"><div class="pack-offer-meta"><div><h3>'+esc(k.label)+'</h3><span>'+(k.box?"티켓 "+k.range+"장":'OVR '+k.range+(count&&k.id===CHALLENGER_PACK.id?'<br>보유 '+count+'개':' · 1명'))+'</span></div><b>'+(count&&k.id!==CHALLENGER_PACK.id?'보유 '+count+'개':k.ep?number(k.ep)+' <small>EP</small>':'<span class="fe-ticket-art fe-ticket-icon" aria-hidden="true"></span><small>티켓</small> '+k.cost+'장')+'</b></div><details class="pack-odds"><summary><span><svg aria-hidden="true" class="fe-prize-icon" viewBox="0 0 18 18" fill="currentColor"><path d="M9 1L11 6L17 7L12.5 11L14 17L9 14L4 17L5.5 11L1 7L7 6Z"/></svg>'+(k.box?(k.id==='ticket-box-premium'?'100장 <strong>5%</strong>':'랜덤 지급'):k.id==='star-challenger'?'스타 챌린저 <strong>100%</strong>':(k.blue?'스타 챌린저':'레전드')+' <strong>'+Number(legendChance.toFixed(2))+'%</strong>')+'</span><span>상세 확률</span></summary><div>'+probabilities.filter(c=>c.probability).map(c=>'<span>'+esc(c.name)+' <b>'+c.probability.toFixed(2)+'%</b></span>').join("")+'</div>'+(k.box?'':'<div class="pack-role-odds"><strong>포지션별 확률</strong>'+positionOdds(pool).filter(r=>r.probability>0).map(r=>'<span>'+r.name+'<b>'+r.probability.toFixed(2)+'%</b></span>').join("")+'</div>')+'<small>'+(k.box?'지급된 티켓은 즉시 사용 가능합니다.':'이미 보유한 선수도 같은 확률로 획득할 수 있습니다.')+'</small></details>'+'<div class="draw-actions">'+btn(label,'data-pack-open="'+k.id+'"',"primary",disabled)+(ui.surface==="guide"?"":btn("10개 개봉",'data-ten-review="'+k.id+'"',"ten-open",!available))+'</div></div></article>';
  };
  if(ui.surface==="guide"){
   return '<section class="pack-workspace fe-catalog" aria-label="기본 선수팩 개봉"><header class="pack-head"><div><h2>기본 선수팩</h2><p>티켓으로 기본 50팩을 개봉하고 획득 선수를 보관할 수 있습니다.</p></div><div class="pack-balance"><span class="fe-ticket-label">보유 티켓</span><strong>'+left+'</strong></div></header>'+(ui.error?'<p class="pack-error" role="alert">'+esc(ui.error)+'</p>':"")+packOpeningMode(ui.fast)+'<div class="pack-offers ticket-shop coach-pack-offer">'+offer(PACKS[0])+'</div><div class="pack-collection-link"><span>카드 '+active.length+'장 · 등록 '+registered.size+'명</span>'+btn("보유 카드 보기",'data-tab="cards"')+'</div></section>';
  }
  const cards=ui.surface==="collection"?"":SHOP_PACKS.filter(k=>!k.blue&&k.id!=="star-challenger").map(offer).join(""),epCards=ui.surface==="collection"?"":SHOP_EP_PACKS.filter(k=>!k.box).map(offer).join(""),boxCards=ui.surface==="collection"?"":TICKET_BOXES.map(offer).join("");
  const rewardPacks=[...SHOP_PACKS,...SHOP_EP_PACKS].filter(k=>!k.box).map(k=>({k,count:inventory(career,s,k.id).length})).filter(x=>x.count>0);
  const rewardVault=rewardPacks.length?'<section class="reward-pack-vault" aria-label="보유 보상팩"><header><div><h3>보유 보상팩</h3><p>획득한 팩은 추가 비용 없이 개봉할 수 있습니다.</p></div><b>'+rewardPacks.reduce((n,x)=>n+x.count,0)+'개</b></header><div class="reward-pack-grid">'+rewardPacks.map(({k,count})=>'<article class="reward-pack-item" style="--reward-alloy:'+k.metal+'"><div><strong>'+esc(k.label)+'</strong><span>보유 '+count+'개</span></div>'+'<div class="reward-pack-actions">'+btn("개봉",'data-pack-open="'+k.id+'"',"primary",!eligible(players,s.owned,k.id).length)+(count>=10?btn("10개",'data-ten-review="'+k.id+'"',"",!eligible(players,s.owned,k.id).length):"")+'</div></article>').join("")+'</div></section>':"";
  const remaining=career.welcomeBundle===1?[...PACKS,...EP_PACKS].reduce((n,k)=>n+inventory(career,s,k.id).filter(key=>key.startsWith("welcome/")).length,0):0;
  const shop=ui.surface!=="collection",collection=ui.surface!=="shop";
  // A new manager has no inventory to filter. Preserve past sales and any open dialogs.
  if(!shop&&!rewardPacks.length&&!active.length&&!registered.size&&!saleIncome(career)&&!ui.reveal&&!ui.error){
   if(root.FIFOSRoster?.clubCards(career).length)return "";
   return '<section class="pack-workspace"><div class="vault-empty"><h2>보관 중인 선수가 없습니다</h2><p>선수단에서 보관함으로 보낸 선수는 이곳에서 다시 등록할 수 있습니다.</p>'+btn("선수단 보기",'data-tab="squad"',"primary")+'</div></section>';
  }
  return '<section class="pack-workspace'+(shop?' fe-catalog':'')+'"><header class="pack-head"><div><h2 data-motion-text="title">'+(shop?"선수팩":"기존 선수 보관함")+'</h2><p data-motion-text="body">'+(shop?remaining?"가입 선물 "+remaining+"개 남음 · 보유 팩부터 무료로 개봉합니다.":"경기마다 티켓 1장 · 감독 레벨업 시 4~10장 · 중복 획득 가능":"보유 선수는 등록하거나 판매하고, 이미 획득한 보상팩은 무료로 개봉할 수 있습니다.")+'</p></div><div class="pack-balance" style="display:none"><span class="fe-ticket-label"><span class="fe-ticket-art fe-ticket-icon" aria-hidden="true"></span>보유 티켓</span><strong>'+left+'</strong>'+(shop?'<span class="fe-ep-balance">보유 EP</span><strong>'+number(money)+'</strong>':'<small>경기당 1장 · 레벨업 4~10장</small>')+'</div>'+
   (shop?packOpeningMode(ui.fast)+weekendSummary(career):'')+'</header>'+
   (ui.error?'<p class="pack-error" role="alert">'+esc(ui.error)+'</p>':'')+
   rewardVault+
   (shop?'<div class="grade-guide" aria-label="카드 등급별 기본 OVR">'+GRADES.map(g=>'<span data-grade="'+g.id+'" style="--tier:'+g.color+'"><b>'+g.name+'</b> '+g.range+'</span>').join("")+'</div><div class="shop-section-heading"><h3>티켓 선수팩</h3></div><div class="pack-offers ticket-shop">'+cards+'</div><div class="shop-section-heading"><h3>스타 챌린저</h3><span>스타 선수 270명</span></div><div class="pack-offers ticket-shop">'+BLUE.map(offer).join("")+offer(CHALLENGER_PACK)+'</div><div class="shop-section-heading"><h3>EP 상점</h3><strong>'+number(money)+' <small>EP</small></strong></div><div class="pack-offers ep-shop">'+epCards+'</div><div class="shop-section-heading"><h3>티켓 랜덤박스</h3></div><div class="pack-offers ep-shop ticket-box-shop">'+boxCards+'</div>'+oddsTable(players,s.owned,ui.lazyOdds)+(ui.surface==="shop"?'<div class="pack-collection-link"><span>카드 '+active.length+'장 · 등록 '+registered.size+'명</span>'+btn("보유 카드 보기",'data-tab="cards"',"primary")+(lastPlayer?btn("최근 획득 선수",'data-pack-last="1"'):"")+'</div>':""):"")+(collection?'<section class="pack-collection"><header><div><h3>선수 보관함</h3><span>'+stored.length+'장 보관 · '+registered.size+'명 등록 </span></div><div class="pack-filter-group">'+btn("보유 카드",'data-pack-mode="owned"',mode==="owned"?"active":"")+btn("중복 "+duplicates.size+"명",'data-pack-mode="duplicates"',mode==="duplicates"?"active":"")+(lastPlayer?btn("최근 획득",'data-pack-last="1"'):"")+'</div></header><div class="pack-sale-summary"><span>카드 판매 수익 <b>+'+number(saleIncome(career))+' EP</b></span>'+(mode==="all"?"":'<div class="vault-order">'+["ovr","price"].map((key,i)=>'<button type="button" data-card-sort="'+key+'" aria-pressed="'+(byPrice===!!i)+'">'+(i?"판매가순":"OVR순")+'</button>').join("")+'</div>')+'</div><div class="pack-progress"><i style="width:'+owned.size/players.length*100+'%"></i></div><div class="pack-filter-group pack-class-filters">'+btn("전체",'data-pack-filter="all"',filter==="all"?"active":"")+GRADES.map(c=>btn(c.name+' '+players.filter(p=>grade(p).id===c.id&&(mode==="all"?owned:poolIds).has(p.id)).length+'/'+players.filter(p=>grade(p).id===c.id).length,'data-pack-filter="'+c.id+'"',filter===c.id?"active":"")).join("")+'</div><div class="pack-collection-grid">'+(candidates.length?candidates.map(p=>'<button type="button" class="pack-owned-item '+(owned.has(p.id)?"":"unowned")+'" data-pack-player="'+esc(p.id)+'" data-search="'+esc([p.nameKo,p.name,p.position,p.overall].join(" "))+'" aria-label="'+esc(p.nameKo)+' 상세 보기">'+playerCard(p,base)+(counts.get(p.id)>1?'<b class="pack-copy-count" aria-label="보유 '+counts.get(p.id)+'장">×'+counts.get(p.id)+'</b>':"")+'<span class="pack-owned-label '+(registered.has(p.id)?"registered":"")+'">'+(registered.has(p.id)?(storageCounts.get(p.id)?'등록 · 보관 '+storageCounts.get(p.id)+'장':"선수단 등록 완료"):owned.has(p.id)?'영입 후보'+(storageCounts.get(p.id)>1?' · '+storageCounts.get(p.id)+'장':""):"미획득")+'</span>'+(storageCounts.get(p.id)?'<span class="pack-sale-value">장당 '+number(salePrice(lookup.get(p.id)))+' EP</span>':'')+'</button>').join(""):(mode==="duplicates"&&filter==="all"?'<div class="pack-empty"><p>중복 보관 중인 선수가 없습니다.</p>'+btn("보유 카드 보기",'data-pack-mode="owned"')+'</div>':mode==="owned"&&owned.size>0&&availableOwned.size===0?'<div class="pack-empty"><div><h3>보관 중인 선수 카드가 없습니다</h3><p>획득한 선수는 모두 선수단에 등록되어 있습니다.</p>'+btn("선수단 보기",'data-tab="squad"',"primary")+'</div></div>':emptyCollection(players,base,filter,shop)))+'</div></section>':"")+'<p class="pack-note">'+(shop?"게임 내 티켓 및 EP 사용 · 시작 티켓 "+START+"개 · 중복 획득 가능":"같은 선수는 한 명만 등록할 수 있습니다. 보관 중인 카드는 판매할 수 있습니다.")+'</p>'+(ui.reveal?revealDialog(ui.reveal,lookup,base,owned,registered,ui.error,career,ui.rosterIds||[],left):"")+'</section>';
 }
 function playerProfile(p,base,career,sale=""){
  const profiles=root.FORZAPlayerProfiles,date=profiles?.profileDate(career),facts=profiles?.facts(p,date)||[],note=profiles?.profileNote(p)||"";
  const marks=isLegend(p)
   ? '<svg viewBox="0 0 84 26" width="84" height="26" aria-hidden="true"><path fill="currentColor" d="M42 1l3.9 7.9 8.7 1.3-6.3 6.1 1.5 8.7-7.8-4.1-7.8 4.1 1.5-8.7-6.3-6.1 8.7-1.3Z"/><g stroke="currentColor" fill="none" stroke-width="1.3"><path d="M29 23Q15 22 9 8m46 15Q69 22 75 8M22 21l-11-2m5-3L6 11m8 2 1-9m6 16 1-9m40 10 11-2m-5-3 10-5m-8 2-1-9m-6 16-1-9"/></g></svg>'
   : '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 3h18v10c0 4-6 8-9 9-3-1-9-5-9-9Z M3 11h18M12 3v18" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>';
  const identity='<div class="pack-profile-name"><div class="pack-profile-class">'+marks+'<span>'+esc(grade(p).name)+'</span>'+(p.title?'<span class="pack-profile-title">'+esc(p.title)+'</span>':"")+'</div><h3>'+esc(p.nameKo)+'</h3><p class="pack-profile-roman">'+esc(p.name)+'</p><div class="pack-profile-ovr"><span>OVR</span><b>'+esc(p.overall)+'</b></div></div>';
  const bio='<dl class="pack-profile-facts">'+facts.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join("")+'</dl>';
  const stats='<section class="pack-profile-stats"><h4>능력치</h4>'+Object.entries(p.stats).map(([key,value],i)=>'<div><span>'+esc(statNames[key]||key)+'</span><span class="pack-profile-track" aria-hidden="true"><i style="width:'+Math.min(100,value)+'%;--stat-index:'+i+'"></i></span><b>'+esc(value)+'</b></div>').join("")+'</section>';
  return '<div class="pack-profile-layout" tabindex="0" role="region" aria-label="선수 정보 및 능력치"><div class="pack-showcase"><div class="pack-result-card">'+playerCard(p,base,false,true)+'</div></div><div class="pack-profile-main">'+identity+bio+stats+(root.FORZAPlayerStories?.render(p,career)||"")+(note?'<p class="pack-profile-note">'+esc(note)+'</p>':"")+sale+'</div></div>';
 }
 function isLegend(p){return SPECIAL.some(c=>c.id===p?.collection);}
 // The opening duration is shared with the controller and the progress animation.
 function revealMs(player,box){return box?1850:grade(player).ms;}
 function ticketAward(tickets,preview=false){
  const visible=Math.min(5,tickets);
  const leaves=Array.from({length:visible},(_,i)=>'<div class="fe-admit" style="--foil-turn:'+((i-Math.floor(visible/2))*(visible===2?10:6))+'deg;--foil-order:'+i+'"></div>');
  // Keep the printed ticket on top, even in a full five-ticket fan.
  leaves.push(leaves.splice(Math.floor(visible/2),1)[0]);
  return '<div class="fe-winnings'+(preview?' is-preview':'')+'"><div class="fe-fan" aria-hidden="true">'+leaves.join("")+'</div><div class="fe-prize-count"><b class="fe-prize-value">+'+tickets+'</b><span>장</span></div></div>';
 }
 function ticketResult(tickets,balance,r={}){
  const k=pack(r.packId)||TICKET_BOXES[0];
  const number=n=>n.toLocaleString("ko-KR");
  return '<dialog class="pack-dialog ticket-result fe-ticket-result" id="pack-reveal" aria-labelledby="pack-dialog-title" aria-describedby="fe-credit">'+
   '<div class="fe-ticket-bowl"><div class="fe-ticket-lights" aria-hidden="true"></div>'+
   '<header><div>'+esc(k.label)+(r.boxAmounts?' · 10개 개봉':'')+'</div><h2 id="pack-dialog-title">티켓 획득</h2></header>'+
   ticketAward(tickets)+'<span id="fe-credit">보유 티켓에 '+tickets+'장이 추가되었습니다.</span></div>'+
   '<footer>'+(r.boxAmounts?'<div class="fe-box-breakdown" aria-label="박스별 티켓 획득 수량">'+r.boxAmounts.map((n,i)=>'<div aria-label="'+(i+1)+'번째 박스 티켓 '+n+'장"><span class="fe-ticket-art" aria-hidden="true"></span><b>+'+n+'장</b></div>').join("")+'</div><div class="fe-ticket-balance"><span>사용 EP</span><div><b>−'+number(r.quote.cost)+' EP</b><small>잔액 '+number(r.quote.after)+' EP</small></div></div>':'')+'<div class="fe-ticket-balance"><span class="fe-ticket-label"><span class="fe-ticket-art fe-ticket-icon" aria-hidden="true"></span>보유 티켓</span><div><s>'+number(balance-tickets)+'장</s><svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true"><path d="M1 7h17m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.6"/></svg><strong>'+number(balance)+'장</strong></div></div>'+
   btn("확인",'data-pack-close="1"',"primary")+'</footer></dialog>';
 }
 // Everything on the reverse comes from the awarded card. The sound
 // effects and the turn share the same cue, even when a draw is replayed.
 function walkoutArt(p,g,featured=false){
  const legend=g.id==="legend",elite=g.id==="elite";
  const country=root.FORZAPlayerProfiles?.nationalityLabel?.(p.nationality)||p.nationality||"";
  const rating='<b class="walk-overall">'+esc(p.overall)+'</b>';
  const position='<span class="walk-position">'+esc(p.position)+'</span>';
  const reverse=g.id==="normal"?"":'<div class="walk-reverse">'+
   '<div class="walk-reverse-seal"><i></i><div>'+
   (legend?'<span class="walk-country">'+esc(country)+'</span>':'')+position+
   (elite||legend||featured?rating:"")+'</div><i></i></div></div>';
  const title=legend&&p.title?p.title:country;
  return reverse+'<div class="walk-badge'+(legend?' pack-legend-stamp':'')+'">'+
    '<b>'+g.id.toUpperCase()+'</b></div>'+
    (title?'<div class="walk-caption"><span>'+esc(title)+'</span></div>':'');
 }
 function openingDialog(k,base,p,tickets,r={},lookup){
  const legend=isLegend(p),duration=revealMs(p,k.box),prize=k.box?ticketAward(tickets,true):playerCard(p,base,false,true);
  const featured=!!r.quote&&(k.blue||k.id===SC_ID);
  const wrapper=foil(k,base),g=k.box?null:grade(p);
  // The turn is lit by the stadium. Only legends get a brief sweep of gold dust.
  const dust=legend?'<div class="walk-dust"><i></i><i></i></div>':"";
  const status=(r.boxAmounts?" · 10개 개봉":r.quote?" · 10장 중 최고 OVR":"")+(r.replay?" · 다시 보기":r.quote?"":" 개봉 중");
  // Multiple cards may share an atlas. The hero is already requested at high priority.
  const sheets=new Set(r.items?.slice(1).map(i=>{
   const card=lookup.get(i.playerId);
   return preview(card,base,p)?.url||faceSource(card,base);
  }));
  if(p)sheets.delete(faceSource(p,base));
  const warm=[...sheets].filter(Boolean).map(src=>'<img hidden data-pack-sheet alt="" decoding="async" fetchpriority="low" data-src="'+esc(src)+'">').join("");
  return '<dialog class="'+(r.quote?'ten-dialog ten-staging':'pack-dialog pack-cinematic')+' fe-walkout'+(k.box?' box-reveal':'')+'" id="pack-reveal" aria-labelledby="pack-dialog-title">'+
   '<div class="pack-reveal opening'+(legend?' legend-prize':'')+(featured?' sc-featured':'')+'" '+(g?'data-grade="'+g.id+'" ':'')+'style="--draw-metal:'+(g?.light||k.metal)+';--entry:'+(g?.hit||830)+'ms;--sequence-ms:'+duration+'ms">'+
    '<header class="walk-status"><h2 id="pack-dialog-title">'+esc(k.label)+status+'</h2>'+btn("건너뛰기",'data-pack-skip="1"',"skip")+'</header>'+
    '<div class="walk-stage" aria-hidden="true">'+
     '<div class="walk-stands"></div><div class="walk-pitch"></div>'+
     '<div class="walk-lights"><i></i></div><div class="walk-lights away"><i></i></div>'+
     '<div class="walk-wrapper"><div class="pack-scene-film film-cap" style="--foil:'+k.color+';--metal:'+k.metal+'"></div><div class="pack-scene-film film-body">'+wrapper+'</div><i></i></div>'+
     '<div class="walk-prize"><div class="walk-radiance"></div><div class="walk-rim"></div>'+dust+
     (g?walkoutArt(p,g,featured):"")+'<div class="pack-opening-prize"><div class="walk-face">'+prize+'</div></div></div>'+
    '</div><div class="pack-opening-progress" aria-hidden="true"><i></i></div>'+warm+
   '</div></dialog>';
 }
 function effectivePlayer(career,raw){
  return root.FIFOSRoster?.effective(career,raw)||(root.FIFOSEnhancement?root.FIFOSEnhancement.player(career,raw):raw);
 }
 function revealDialog(r,lookup,base,owned,registered,error,career,rosterIds=[],balance){
  if(r.boxTickets)return r.phase==="opening"?openingDialog(pack(r.packId)||TICKET_BOXES[0],base,null,r.boxTickets,{boxAmounts:r.boxAmounts}):ticketResult(r.boxTickets,balance,r);
  if(r.quote&&(r.phase==="review"||r.phase==="revealed")&&!r.detail)return batchDialog(r,lookup,base,error);
  const raw=lookup.get(r.playerId);if(!raw)return "";const p=effectivePlayer(career,raw),c=meta(p.collection),k=pack(r.packId)||PACKS[0],concealed=r.phase==="opening";
  const originalInSquad=p.id.startsWith("PACK-")&&rosterIds.includes(p.id.slice(5));
  if(r.confirmRegister&&!concealed&&owned.has(p.id)&&!registered.has(p.id)&&!originalInSquad){
   return '<dialog class="pack-dialog recruit-confirm-dialog'+(isLegend(p)?" recruit-legend":"")+'" id="pack-reveal" aria-labelledby="pack-dialog-title"><div class="recruit-confirm"><header><h2 id="pack-dialog-title">선수단에 등록할까요?</h2><button type="button" data-pack-register-cancel="1" class="recruit-confirm-close" aria-label="취소">×</button></header><div class="recruit-confirm-body"><div class="recruit-confirm-card">'+playerCard(p,base,false,true)+'</div><div><strong>'+esc(p.nameKo||p.name)+'</strong><p>'+esc(p.position)+' · OVR '+p.overall+'</p>'+(root.ClubDesk?'<p>'+((career.contracts?.[p.id]?.expired)?'만료 후 재계약 · 3시즌 · 계약금과 연봉 각 '+root.ClubDesk.terms(career,p).demand:(career.contracts?.[p.id]?.years||3)+'시즌 · 연봉 '+root.ClubDesk.terms(career,p).wage)+' EP</p>':'')+'<p><b>예비 명단</b>에 추가됩니다. 기존 선발과 후보 명단은 유지됩니다.</p></div></div>'+(error?'<p class="pack-error" role="alert">'+esc(error)+'</p>':'')+'<footer>'+btn("취소",'data-pack-register-cancel="1"')+btn("예비 명단에 등록",'data-pack-register-confirm="'+esc(p.id)+'"',"primary")+'</footer></div></dialog>';
  }
  const legend=isLegend(p),copies=cardCopies(career).filter(x=>x.playerId===p.id&&["storage","registered"].includes(x.state)),stored=copies.filter(x=>x.state==="storage").length,sold=career.sales?.some(x=>x.player.id===p.id);
  // A batch ranks the original cards, before any squad training bonuses.
  if(concealed)return openingDialog(k,base,r.quote?raw:p,null,r,lookup);
  const tier=grade(p);
  const registeredRole=career.lineup?.ids.includes(p.id)?"선발":career.lineup?.bench.includes(p.id)?"후보":"예비";
  const message=registered.has(p.id)?"선수단 "+registeredRole+" 명단에 등록되어 있습니다."+(stored?" 추가 카드 "+stored+"장이 보관함에 있습니다.":" 전술에서 직접 배치할 수 있습니다."):owned.has(p.id)?'보관함에 카드 '+stored+'장이 저장되었습니다.'+(sold?" 이미 이적한 선수입니다.":originalInSquad||!r.detail?"":" 등록 후 전술에서 배치하세요."):"아직 획득하지 않은 선수입니다.";
  const saleCard=copies.slice().reverse().find(x=>x.state==="storage"),duplicate=copies.length>1&&saleCard,marketRegistered=marketInSquad(career,p.id);
  const extra=duplicate?'<div class="copy-strip"><div><strong>동일 카드 '+copies.length+'장</strong><small>'+(marketRegistered?'이적 영입 선수 등록':'선수단 '+(copies.length-stored)+'장')+' · 보관함 '+stored+'장</small></div>'+btn("1장 판매 · "+salePrice(raw).toLocaleString("ko-KR")+" EP",'data-pack-sell="'+esc(saleCard.cardId)+'"')+'</div>':"";
  const sale= saleCard?'<div class="pack-sale-note"><span>판매 가능 '+stored+'장 · 1장당 <b>'+salePrice(raw).toLocaleString("ko-KR")+' EP</b></span><small>등록한 선수는 판매되지 않습니다.</small>'+btn("카드 1장 판매",'data-pack-sell="'+esc(saleCard.cardId)+'"')+'</div>':"";
  // The result belongs to this draw only. Opening a profile never offers another draw.
  const record=career.specialPacks?.history?.at(-1);
  const current=!r.detail&&record?.cardId===r.cardId&&r.cardId&&record.playerId===p.id&&record.packId===k.id;
  const left=current?freeCount(career,k.id):0;
  const receipt=!current?"":record.matchKey?"보유 팩 1개 사용 · "+left+"개 남음":record.epCost?
   record.epCost.toLocaleString("ko-KR")+" EP 사용 · 잔액 "+root.FIFOSEnhancement.ledger(career).balance.toLocaleString("ko-KR")+" EP":
   "티켓 "+record.cost+"장 사용 · "+balance+"장 남음";
  const repeat=false?btn("보유 팩 한 번 더",'data-pack-repeat="'+esc(k.id)+'" data-draw-id="'+esc(r.cardId)+'"',"repeat-free"):"";
  const actions=(registered.has(p.id)?btn("전술에서 배치",'data-pack-tactics="'+esc(p.id)+'"',"primary"):owned.has(p.id)&&!sold&&!originalInSquad?btn("선수단 등록",'data-pack-register="'+esc(p.id)+'"',"primary"):"")+btn(r.quote?"결과로":"확인",'data-pack-close="1"',owned.has(p.id)?"":"primary");
  let header='<h2 id="pack-dialog-title">'+(r.origin==="trade"?"트레이드 획득 선수":"선수 상세정보")+'</h2>';
  if(!r.detail){
   const emblem={
    normal:"M14 15h12v3H14zm0 6h12v2H14z",
    special:"m20 10 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2-4.5-4.4 6.2-.9Z",
    elite:"m10 12 10 4 10-4-2 5-8 3-8-3zm2 8 8 3 8-3-2 5-6 3-6-3z",
    legend:"m9 12 7 5 4-7 4 7 7-5-3 10H12zm4 12h14v2H13Z","star-challenger":"m20 8 3 8 9 1-7 6 2 9-7-5-7 5 2-9-7-6 9-1Z"
   };
   header='<header class="award-banner">'+
    '<svg aria-hidden="true" class="award-emblem" viewBox="0 0 40 40" fill="currentColor"><path d="M4 7 20 3l16 4v11c0 9-9 15-16 19C13 33 4 27 4 18Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="'+emblem[tier.id]+'"/></svg>'+
    '<h2 id="award-title" tabindex="-1" autofocus><b lang="en">'+tier.id.toUpperCase()+'</b>'+(copies.length>1?"추가 카드 획득":"새로운 선수 획득")+'</h2>'+
    '<span class="pack-award-source"><span>'+esc(k.label)+'</span>'+(receipt?'<small class="draw-receipt">'+esc(receipt)+'</small>':"")+'</span>'+
    replayButton()+'</header>';
  }
  return '<dialog class="pack-dialog'+(legend?" legend-draw":"")+(!r.detail?" pack-award":"")+' pack-profile-dialog" id="pack-reveal" aria-labelledby="'+(r.detail?'pack-dialog-title':'award-title')+'">'+
   '<div class="pack-reveal revealed pack-profile-reveal" data-grade="'+tier.id+'" '+(r.detail?'':'data-instant="'+!!r.instant+'" ')+'style="--rarity:'+tier.color+';--draw-metal:'+tier.light+'">'+
   '<div class="pack-reveal-inner">'+header+playerProfile(p,base,career,duplicate?"":sale)+
   '<div class="pack-profile-footer">'+(extra||'<p>'+message+(originalInSquad?' 동일 선수가 이미 등록되어 있습니다.':'')+'</p>')+(error?'<p class="pack-error" role="alert">'+esc(error)+'</p>':"")+'<div class="pack-recruit-actions">'+repeat+actions+'</div></div></div></div></dialog>';
 }
 root.FIFOSPlayerPacks={recallLegends,isRecallLegendId,activeSignings,activeSales,AWARD_PRIZES,prizeIds,awardReward,rewardLabel,packQuantity,seasonRewards,VERSION,START,CLASSES,PACKS,EP_PACKS,HIGH_PACKS,TICKET_BOXES,SHOP_PACKS,SHOP_EP_PACKS,BOX_ODDS,purchaseSpent,salePrice,saleIncome,sell,marketInSquad,tradeRange,tradeSelection,tradeCards,tradeMarkup,GRADES,grade,gradeOdds,isLegend,revealMs,catalog,careerCatalog,validate,ledger,cardCopies,earned,managerProgress,eligible,odds,positionOdds,cardOdds,oddsRows,freeCount,batchQuote,openTen,open,reward,weekendSummary,campaignStatus,weekendAccess,face,playerCard,view};
})(globalThis);

