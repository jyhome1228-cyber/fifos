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
 const EP_PACKS=[
  {id:"all-ep",name:"ALL",label:"ALL 선수팩",ep:700,chance:1,range:"50–99",tier:"ALL POSITIONS",color:"#176846",metal:"#a1e3b8",weights:[45,25,15,10,4,1]},
  {id:"attack-ep",name:"ALL",label:"ALL 공격수·미드필더 팩",ep:900,chance:2,range:"50–99",tier:"FORWARDS / MIDFIELDERS",group:"attack",color:"#25496c",metal:"#a9cae5",weights:[35,25,18,12,7,3]},
  {id:"defence-ep",name:"ALL",label:"ALL 수비수·골키퍼 팩",ep:900,chance:2,range:"50–99",tier:"DEFENDERS / GOALKEEPERS",group:"defence",color:"#444b56",metal:"#d4d9e0",weights:[35,25,18,12,7,3]},
  {id:"ticket-box",name:"TICKET",label:"티켓 랜덤박스",ep:600,range:"1–5",tier:"RANDOM BOX",color:"#4b4333",metal:"#e9ce87",box:true}
 ];
 const BOX_ODDS=[50,30,15,4,1];
 const positionGroup=p=>["GK","CB","LB","RB","LWB","RWB","SW","DF"].includes(p.position)?"defence":"attack";
 function boxRecords(career){const rows=career.packBoxes||[];if(!Array.isArray(rows)||rows.some(r=>r?.ep!==600||!Number.isInteger(r.tickets)||r.tickets<1||r.tickets>5))throw Error("티켓 구매 기록 오류");return rows;}
 function purchaseSpent(career){return boxRecords(career).reduce((n,r)=>n+r.ep,0)+(career.specialPacks?.history||[]).reduce((n,r)=>{const k=EP_PACKS.find(k=>k.id===r.packId&&!k.box);if(k&&r.epCost!==k.ep)throw Error("EP 팩 구매 기록 오류");if(!k&&r.epCost!==undefined)throw Error("EP 팩 구매 기록 오류");return n+(k?.ep||0);},0);}
 const statNames={pace:"스피드",shooting:"슈팅",passing:"패스",dribbling:"드리블",defending:"수비",physical:"피지컬",diving:"다이빙",handling:"볼 처리",kicking:"킥",reflexes:"반사 신경",positioning:"위치 선정",stamina:"지구력",leadership:"리더십"};
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const meta=id=>SPECIAL.some(c=>c.id===id)?LEGEND:CLASSES.find(c=>c.id===id);
 const pack=id=>[...PACKS,...EP_PACKS].find(p=>p.id===id);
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
  const known=new Set(players.map(p=>p.id)),ids=new Set();
  const redeemed=new Set();
  const history=[];let spent=0;for(const [index,h] of s.history.entries()){
   const cardId='card-'+(index+1);if(h.cardId!==undefined&&h.cardId!==cardId)throw Error('카드 고유번호 오류');
   const free=h.packId!=="reward"&&h.matchKey!==undefined;
   if(free){
    if(redeemed.has(h.matchKey)||career.matchRewards?.[h.matchKey]?.packId!==h.packId)throw Error("보상 팩 개봉 기록 오류");
    redeemed.add(h.matchKey);
   }
   const k=h.packId==="reward"&&career.matchRewards?.[h.matchKey]?.playerId===h.playerId?{cost:0}:pack(h.packId);if(!k||k.box||(k.ep&&h.epCost!==k.ep)||(!k.ep&&h.epCost!==undefined)||!known.has(h.playerId)||h.cost!==(free||k.ep?0:k.cost)&&!(h.priceVersion===undefined&&!free&&h.cost===({standard:1,premium:3,legendary:6})[h.packId]))throw Error("선수팩 개봉 기록 오류");ids.add(h.playerId);spent+=h.cost;history.push({...h,cardId});}
  if(spent!==s.spent||s.owned.length!==ids.size||s.owned.some(id=>!ids.has(id)))throw Error("선수팩 보유 기록 오류");
  return {...s,history};
 }
 function cardCopies(career,log=career.specialPacks){
  const sold=new Map(),disposed=new Set((career.cardSales||[]).map(x=>x.cardId)),registered=new Set((career.recruits||[]).map(p=>p.id));
  for(const sale of career.sales||[]){const id=sale.player?.id;if(id)sold.set(id,(sold.get(id)||0)+1);}
  return (log?.history||[]).map((record,index)=>{
   const id=record.playerId,cardId=record.cardId||"card-"+(index+1);
   let state="storage";
   if(disposed.has(cardId))state="sold";
   else if((sold.get(id)||0)>0){state="sold";sold.set(id,sold.get(id)-1);}
   else if(registered.delete(id))state="registered";
   return {...record,cardId,state};
  });
 }
 // Sale records preserve pack history and ticket spend. Only storage copies may be sold.
 function salePrice(p){const n=p.overall;return n>=90?1000+(n-90)*100:n>=80?400+(n-80)*20:n>=70?220+(n-70)*10:n>=60?120+(n-60)*5:60+Math.max(0,n-50)*5;}
 function saleIncome(c){
  const list=c.cardSales||[],ids=new Set(),history=c.specialPacks?.history||[];
  if(!Array.isArray(list))throw Error("카드 판매 기록 오류");
  return list.reduce((sum,r)=>{
   const idx=Number(String(r.cardId).slice(5))-1,h=history[idx];
   if(!h||r.cardId!=="card-"+(idx+1)||h.playerId!==r.playerId||ids.has(r.cardId)||!Number.isInteger(r.overall)||r.overall<1||r.overall>99||r.ep!==salePrice({overall:r.overall}))throw Error("카드 판매 기록 오류");
   ids.add(r.cardId);return sum+r.ep;
  },0);
 }
 function sell(c,players,cardId){
  const log=ledger(c,players),card=cardCopies(c,log).find(x=>x.cardId===cardId);
  if(!card||card.state!=="storage")throw Error("보관 중인 카드만 판매할 수 있습니다.");
  const p=players.find(p=>p.id===card.playerId);
  const record={cardId,playerId:p.id,overall:p.overall,ep:salePrice(p)};
  const next={...c,cardSales:[...(c.cardSales||[]),record]};
  if(!cardCopies(next,log).some(x=>x.playerId===p.id&&x.state!=="sold"))next.cardArchive=(c.cardArchive||[]).filter(x=>x.id!==p.id);
  return {next,record,player:p};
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
  for(const f of career.fixtures||[]){
   if(![f.home,f.away].includes(career.clubId)||!Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals))continue;
   const key=career.season+"|league|"+(f.id??f.round)+"|"+f.home+"|"+f.away;
   if(key!==excludeKey)keys.add(key);
  }
  for(const [key,r] of Object.entries(career.matchRewards||{})){
   const parts=key.split("|");
   if(key!==excludeKey&&(!career.seasonCarry||parts[0]===career.season)&&r?.ticket===1&&parts.length===5&&["league","cup"].includes(parts[1])&&parts.slice(3).includes(career.clubId))keys.add(key);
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
 function earned(career){const played=(career.fixtures||[]).filter(f=>(f.home===career.clubId||f.away===career.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals));const cups=Object.entries(career.matchRewards||{}).filter(([key,r])=>key.startsWith(career.season+"|cup|")&&r.ticket===1).length;
  const prior=career.seasonCarry?.matches||0;return {starts:START,matches:prior+played.length+cups,total:START+prior+boxRecords(career).reduce((n,r)=>n+r.tickets,0)+(career.giftTickets||0)+played.length+cups+(career.legacyWinTickets||0)+managerProgress(career).tickets};
 }
 const CLASSES=[LEGEND,...PACKS.map(k=>({id:"base"+k.name,name:"일반 "+k.name,color:k.color,range:k.range}))];
 function catalog(legends,leagues){
  const cards=new Map();
  for(const league of leagues)for(const team of league.teams){
   for(const k of PACKS){
    const pool=team.players.filter(p=>Math.floor(p.overall/10)*10===Number(k.name));
    const picks=new Set([pool[0],...["attack","defence"].map(g=>pool.find(p=>positionGroup(p)===g))].filter(Boolean));
    for(const p of picks){
    const f=p.portrait,id="PACK-"+p.id;
    cards.set(id,{...p,id,collection:"base"+k.name,collectionName:"일반 "+k.name,
     face:f?{path:f.path,cols:f.cols||3,rows:f.rows||3,x:f.column*50,y:f.row*50}:{}});
    }
   }
  }
  return legends.concat([...cards.values()]);
 }
 function eligible(players,owned,packId){
  const k=pack(packId);if(!k||k.box)throw Error("알 수 없는 팩입니다.");
  const fits=p=>(!k.group||positionGroup(p)===k.group);
  const rare=SPECIAL.map((c,i)=>({id:c.id,weight:k.weights[i],players:players.filter(p=>p.collection===c.id&&fits(p))})).filter(c=>c.weight>0&&c.players.length>0);
  if(!k.ep&&!players.some(p=>p.collection.startsWith("base")))return rare;
  const tiers=k.ep?PACKS.map((v,i)=>({id:"base"+v.name,weight:[50,34,13,3][i]})):[{id:"base"+k.name,weight:100}];
  const regular=tiers.map(c=>({...c,players:players.filter(p=>p.collection===c.id&&fits(p))})).filter(c=>c.players.length);
  if(!regular.length)return [];
  const total=rare.reduce((sum,c)=>sum+c.weight,0),normal=regular.reduce((sum,c)=>sum+c.weight,0),chance=total?k.chance:0;
  return [...regular.map(c=>({...c,weight:(100-chance)*c.weight/normal})),...rare.map(c=>({...c,weight:chance*c.weight/total}))];
 }
 function odds(players,owned,packId){const e=eligible(players,owned,packId),sum=e.reduce((s,c)=>s+c.weight,0);return CLASSES.map(c=>({id:c.id,name:c.name,probability:sum?100*e.filter(v=>meta(v.id)?.id===c.id).reduce((weight,v)=>weight+v.weight,0)/sum:0}));}
 // Display rates use exactly the same weighted groups as the actual draw.
 function cardOdds(players,owned,packId){
  const groups=eligible(players,owned,packId),sum=groups.reduce((s,g)=>s+g.weight,0),rates=new Map();
  for(const g of groups)for(const p of g.players)rates.set(p.id,sum?100*g.weight/sum/g.players.length:0);
  return players.map(p=>({id:p.id,probability:rates.get(p.id)||0}));
 }
 function pct(n,digits=6){return Number(n.toFixed(digits)).toLocaleString("en-US",{maximumFractionDigits:digits})+"%";}
 function oddsTable(players,owned){
  const products=[...PACKS,...EP_PACKS.filter(k=>!k.box)];
  const maps=products.map(k=>new Map(cardOdds(players,owned,k.id).map(p=>[p.id,p.probability])));
  const sorted=players.slice().sort((a,b)=>b.overall-a.overall||String(a.nameKo).localeCompare(String(b.nameKo),"ko")||a.id.localeCompare(b.id));
  const rows=sorted.map(p=>'<tr data-odds-row data-search="'+esc([p.nameKo,p.name,p.position,meta(p.collection)?.name,p.overall].join(" ").toLowerCase())+'"><td><strong>'+esc(p.nameKo)+'</strong><small>'+esc(p.position)+' · '+p.overall+'</small></td><td class="'+(isLegend(p)?'odds-legend':'')+'">'+esc(meta(p.collection)?.name)+'</td>'+maps.map(m=>{const chance=m.get(p.id)||0;return '<td class="'+(chance?'':'odds-zero')+'">'+pct(chance)+'</td>'}).join("")+'</tr>').join("");
  return '<details class="pack-all-odds"><summary><span><strong>선수별 획득 확률</strong><small>전체 '+players.length+'명 · 중복 획득 가능</small></span><span>확률표 보기</span></summary><div class="pack-odds-panel"><p>보유 여부와 무관하게 동일한 확률로 추첨합니다. 해당 팩에서 나오지 않는 카드는 0%입니다.</p><div class="pack-odds-search"><label for="pack-odds-search">선수 검색</label><input type="search" id="pack-odds-search" data-pack-odds-search placeholder="선수 이름, 포지션, 등급, OVR" autocomplete="off"><span data-odds-count aria-live="polite">'+players.length+'명</span></div><div class="pack-odds-scroll" tabindex="0" aria-label="선수별 획득 확률 표"><table><thead><tr><th scope="col">선수</th><th scope="col">등급</th>'+products.map(k=>'<th scope="col">'+k.label+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table></div></div></details>';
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
  return Object.keys(career.matchRewards||{}).filter(key=>career.matchRewards[key].packId===id&&!used.has(key));
 }
 function open(career,players,packId,rng=random,now=()=>new Date().toISOString()){
  const k=pack(packId);if(!k)throw Error("알 수 없는 팩입니다.");
  if(k.ep){
   if(!root.FIFOSEnhancement||root.FIFOSEnhancement.ledger(career).balance<k.ep)throw Error("EP가 부족합니다.");
   if(k.box){const n=Number(rng());if(!Number.isFinite(n)||n<0||n>=1)throw Error("난수 오류");let v=n*100,i=0;for(;i<BOX_ODDS.length-1;i++){v-=BOX_ODDS[i];if(v<0)break;}const record={ep:k.ep,tickets:i+1,openedAt:now()};return {next:{...career,packBoxes:[...boxRecords(career),record]},pack:k,boxTickets:record.tickets,record};}
  }
  const s=ledger(career,players),e=eligible(players,s.owned,k.id),tickets=earned(career).total-s.spent,matchKey=k.ep?undefined:inventory(career,s,k.id)[0];if(!k.ep&&!matchKey&&tickets<k.cost)throw Error("선수팩 티켓이 부족합니다.");if(!e.length)throw Error("이 팩에서 획득할 수 있는 선수가 없습니다.");
  const n=Number(rng());if(!Number.isFinite(n)||n<0||n>=1)throw Error("난수 오류");
  let v=n*e.reduce((a,c)=>a+c.weight,0),selected=e.at(-1);for(const c of e){v-=c.weight;if(v<0){selected=c;break;}}
  const player=pick(selected.players,rng()),record={cardId:"card-"+(s.history.length+1),priceVersion:2,playerId:player.id,packId:k.id,...(k.ep?{cost:0,epCost:k.ep}:matchKey?{matchKey,cost:0}:{cost:k.cost}),openedAt:now()};
  const next={...career,specialPacks:{version:VERSION,spent:s.spent+record.cost,owned:[...new Set([...s.owned,player.id])],history:[...s.history,record]}};
  return {next,player,pack:k,record};
 }
 function reward(career,players,f,key,rng=random){
  if(!f||!Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals)||![f.home,f.away].includes(career.clubId)||career.matchRewards?.[key])return career;
  const win=f.penaltyWinner?f.penaltyWinner===career.clubId:(f.homeGoals-f.awayGoals)*(f.home===career.clubId?1:-1)>0;
  const record={ticket:1,ep:win?450:300},out={...career,matchRewards:{...career.matchRewards,[key]:record}};
  const before=managerProgress(career,key),after=managerProgress(out);
  if(after.level>before.level){
   record.managerLevel=after.level;
   record.managerTickets=after.tickets-before.tickets;
  }
  return out;
 }
 function face(p,base,eager=false){
  const f=p.face||{},local=typeof f.path==="string"&&/^public\/assets\/players\/[a-z0-9_./-]+$/i.test(f.path)&&!f.path.includes("..");
  // Older saves may still carry the original atlas URL.
  const legacy=String(f.url||"").match(/^https:\/\/nineworksdatabase\.planus253\.workers\.dev\/cdn\/uncategorized\/([a-z0-9-]+\.webp)$/i);
  const path=local?f.path:legacy?"public/assets/players/legends/"+legacy[1]:"";
  const url=path?new URL(path,base).href:"";
  const valid=url&&Number.isInteger(f.cols)&&f.cols>=1&&f.cols<=8&&Number.isInteger(f.rows)&&f.rows>=1&&f.rows<=8&&[f.x,f.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100);
  const x=f.cols===1?0:(Math.round(f.x*(f.cols-1)/100)*100),y=f.rows===1?0:(Math.round(f.y*(f.rows-1)/100)*100);
  return '<span class="pack-face" aria-hidden="true">'+(valid?'<img loading="'+(eager?'eager':'lazy')+'" decoding="async" alt="" draggable="false" src="'+esc(url)+'" style="width:'+f.cols*100+'%;height:'+f.rows*100+'%;left:-'+x+'%;top:-'+y+'%">':'')+'</span>';
 }
 function playerCard(p,base,withStats=false,eager=false){
  const c=meta(p.collection);if(!c)return "";
  if(root.FIFOSPlayerCards)return '<article class="pack-player-card unified-pack-card" style="--rarity:'+c.color+'">'+root.FIFOSPlayerCards.art(p,null,base,{portraitHtml:face(p,base,eager),caption:c.name})+(withStats?'<div class="pack-attributes">'+Object.entries(p.stats).map(([key,value])=>'<span>'+esc(statNames[key]||key)+'<b>'+value+'</b></span>').join("")+'</div>':'')+'</article>';
  return '<article class="pack-player-card" style="--rarity:'+c.color+'"><div class="pack-card-top"><div><b>'+p.overall+'</b><span>'+esc(p.position)+'</span></div><span class="pack-card-emblem" aria-hidden="true">FE</span></div>'+face(p,base,eager)+'<div class="pack-card-signature"><small>'+esc(c.name)+'</small><strong>'+esc(p.nameKo)+'</strong><span>'+esc(p.nationality)+'</span></div>'+(withStats?'<div class="pack-attributes">'+Object.entries(p.stats).map(([key,value])=>'<span>'+esc(statNames[key]||key)+'<b>'+value+'</b></span>').join("")+'</div>':'')+'</article>';
 }
 function foil(k,base){
  const brand=esc(new URL("game/forza-eleven-wordmark.svg",base).href);
  return '<div class="pack-foil kit-foil shop-foil'+(k.ep?' ep-foil':'')+(k.box?' box-foil':'')+(k.group?' position-foil':'')+'" style="--foil:'+k.color+';--metal:'+k.metal+'"><div class="pack-seal"></div><div class="pack-foil-content"><div class="shop-brand"><img class="pack-brand" src="'+brand+'" alt="FORZA ELEVEN"></div><div class="shop-foil-art"><span class="shop-series">'+(k.box?'TICKET':k.name)+'</span><span class="shop-type">'+(k.box?'1–5':k.ep?'PLAYER':k.material?k.material+' PACK':'PLAYER PACK')+'</span></div><div class="kit-tier">'+(k.tier||"OVR "+k.range)+'</div><div class="pack-foil-bottom"><span>2026/27</span><span>'+(k.box?'1 BOX':'1 PLAYER')+'</span></div></div><div class="pack-seal bottom"></div></div>';
 }
 function btn(label,attr,cls="",disabled=false){return '<button type="button" '+attr+' class="pack-btn '+cls+'" '+(disabled?"disabled":"")+'>'+esc(label)+'</button>';}
 function emptyCollection(players,base,filter){
  if(filter!=="all")return '<div class="pack-empty"><p>이 등급에 보유한 카드가 없습니다.</p>'+btn("전체 등급 보기",'data-pack-filter="all"')+'</div>';
  const preview=["base60","base70","base80"].map(id=>players.find(p=>p.collection===id)).filter(Boolean);
  return '<div class="pack-empty"><div class="album-sample" aria-hidden="true">'+preview.map(p=>playerCard(p,base)).join("")+'</div><div><h3>첫 선수를 영입하세요</h3><p>선수팩에서 획득한 카드를 여기에 모아 두고<br>선수단에 등록하거나 강화할 수 있습니다.</p>'+btn("선수팩 개봉하기",'data-tab="packs"',"primary")+'</div></div>';
 }
 function view(career,players,base,ui={}){
  const s=ledger(career,players),e=earned(career),left=e.total-s.spent,copies=cardCopies(career,s),active=copies.filter(c=>c.state!=="sold"),stored=copies.filter(c=>c.state==="storage"),counts=new Map(),storageCounts=new Map(),owned=new Set(active.map(c=>c.playerId)),registered=new Set((career.recruits||[]).map(p=>p.id)),lookup=new Map(players.map(p=>[p.id,p])),filter=meta(ui.filter)?.id||"all",mode=ui.collectionMode==="all"?"all":"owned";
  for(const c of active)counts.set(c.playerId,(counts.get(c.playerId)||0)+1);
  for(const c of stored)storageCounts.set(c.playerId,(storageCounts.get(c.playerId)||0)+1);
  const enhance=root.FIFOSEnhancement,upgradeLog=enhance?.ledger(career),effective=p=>{const trained=root.FIFOSGrowth?.hasAllocations(career)?root.FIFOSGrowth.apply(career,p):p;return upgradeLog?enhance.player(career,trained,upgradeLog):trained;},availableOwned=new Set(stored.map(c=>c.playerId));
  const candidates=players.filter(p=>(mode==="all"||availableOwned.has(p.id))&&(filter==="all"||meta(p.collection)?.id===filter)).map(effective).sort((a,b)=>b.overall-a.overall||a.id.localeCompare(b.id));
  const last=active.at(-1),lastPlayer=last&&lookup.get(last.playerId);
  const money=upgradeLog?.balance??0,number=n=>n.toLocaleString("ko-KR");
  const offer=k=>{
   const pool=k.box?[]:eligible(players,s.owned,k.id),probabilities=k.box?BOX_ODDS.map((probability,i)=>({name:"티켓 "+(i+1)+"장",probability})):odds(players,s.owned,k.id),legendChance=probabilities.find(c=>c.id==="legend")?.probability||0,available=k.box||pool.length>0,count=k.ep?0:inventory(career,s,k.id).length,disabled=!available||(k.ep?money<k.ep:!count&&left<k.cost);
   const label=!available?"획득 가능 선수 없음":k.ep?(money<k.ep?number(k.ep-money)+" EP 부족":k.box?"박스 개봉":"EP로 개봉"):count?"기존 지급 팩 개봉 · "+count+"개":left<k.cost?"티켓 "+(k.cost-left)+"장 부족":"팩 개봉";
   return '<article class="pack-offer" style="--finish:'+k.color+'"><div class="pack-display">'+foil(k,base)+'</div><div class="pack-info"><div class="pack-offer-meta"><div><h3>'+esc(k.label)+'</h3><span>'+(k.box?"티켓 1–5장":'OVR '+k.range+' · 1명')+'</span></div><b>'+(k.ep?number(k.ep)+' <small>EP</small>':'<small>티켓</small> '+k.cost+'장')+'</b></div><details class="pack-odds"><summary><span>'+(k.box?'랜덤 지급':'레전드 <strong>'+Number(legendChance.toFixed(2))+'%</strong>')+'</span><span>상세 확률</span></summary><div>'+probabilities.filter(c=>c.probability).map(c=>'<span>'+esc(c.name)+' <b>'+c.probability.toFixed(2)+'%</b></span>').join("")+'</div><small>'+(k.box?'지급된 티켓은 즉시 사용 가능합니다.':'이미 보유한 선수도 같은 확률로 획득할 수 있습니다.')+'</small></details>'+btn(label,'data-pack-open="'+k.id+'"',"primary",disabled)+'</div></article>';
  };
  const cards=PACKS.map(offer).join(""),epCards=EP_PACKS.map(offer).join("");
  const shop=ui.surface!=="collection",collection=ui.surface!=="shop";
  return '<section class="pack-workspace"><header class="pack-head"><div><h2 data-motion-text="title">'+(shop?"선수팩":"카드관리")+'</h2><p data-motion-text="body">'+(shop?"경기에서 받은 티켓으로 선수팩을 개봉하세요. 같은 선수도 여러 장 획득할 수 있습니다.":"보관 카드는 선수단에 등록하거나 EP로 판매할 수 있습니다.")+'</p></div><div class="pack-balance"><span class="desk-ticket">보유 티켓</span><strong>'+left+'</strong><small>경기당 1장 · 레벨업 4~10장</small></div></header>'+(ui.error?'<p class="pack-error" role="alert">'+esc(ui.error)+'</p>':'')+(shop?'<div class="shop-section-heading"><h3>티켓 선수팩</h3></div><div class="pack-offers ticket-shop">'+cards+'</div><div class="shop-section-heading"><h3>EP 상점</h3><strong>'+number(money)+' <small>EP</small></strong></div><div class="pack-offers ep-shop">'+epCards+'</div>'+oddsTable(players,s.owned)+(ui.surface==="shop"?'<div class="pack-collection-link"><span>카드 '+active.length+'장 · 등록 '+registered.size+'명</span>'+btn("보유 카드 보기",'data-tab="cards"',"primary")+(lastPlayer?btn("최근 획득 선수",'data-pack-last="1"'):"")+'</div>':""):"")+(collection?'<section class="pack-collection"><header><div><h3>선수 보관함</h3><span>'+stored.length+'장 보관 · '+registered.size+'명 등록 · 도감 '+owned.size+' / '+players.length+'명</span></div><div class="pack-filter-group">'+btn("보유 카드",'data-pack-mode="owned"',mode==="owned"?"active":"")+btn("전체 도감",'data-pack-mode="all"',mode==="all"?"active":"")+(lastPlayer?btn("최근 획득",'data-pack-last="1"'):"")+'</div></header><div class="pack-sale-summary"><span>카드 판매 수익 <b>+'+number(saleIncome(career))+' EP</b></span><span>보관 카드 상세에서 한 장씩 판매할 수 있습니다.</span></div><div class="pack-progress"><i style="width:'+owned.size/players.length*100+'%"></i></div><div class="pack-filter-group pack-class-filters">'+btn("전체",'data-pack-filter="all"',filter==="all"?"active":"")+CLASSES.map(c=>btn(c.name+' '+players.filter(p=>meta(p.collection)?.id===c.id&&(mode==="all"?owned:availableOwned).has(p.id)).length+'/'+players.filter(p=>meta(p.collection)?.id===c.id).length,'data-pack-filter="'+c.id+'"',filter===c.id?"active":"")).join("")+'</div><div class="pack-collection-grid">'+(candidates.length?candidates.map(p=>'<button type="button" class="pack-owned-item '+(owned.has(p.id)?"":"unowned")+'" data-pack-player="'+esc(p.id)+'" aria-label="'+esc(p.nameKo)+' 상세 보기">'+playerCard(p,base)+(counts.get(p.id)>1?'<b class="pack-copy-count" aria-label="보유 '+counts.get(p.id)+'장">×'+counts.get(p.id)+'</b>':"")+'<span class="pack-owned-label '+(registered.has(p.id)?"registered":"")+'">'+(registered.has(p.id)?(storageCounts.get(p.id)?'등록 · 보관 '+storageCounts.get(p.id)+'장':"선수단 등록 완료"):owned.has(p.id)?'영입 후보'+(storageCounts.get(p.id)>1?' · '+storageCounts.get(p.id)+'장':""):"미획득")+'</span>'+(storageCounts.get(p.id)?'<span class="pack-sale-value">판매 '+number(salePrice(lookup.get(p.id)))+' EP / 장</span>':'')+'</button>').join(""):(mode==="owned"&&owned.size>0&&availableOwned.size===0?'<div class="pack-empty"><div><h3>보관 중인 선수 카드가 없습니다</h3><p>획득한 선수는 모두 선수단에 등록되어 있습니다.</p>'+btn("선수단 보기",'data-tab="squad"',"primary")+'</div></div>':emptyCollection(players,base,filter)))+'</div></section>'+(ui.surface==="collection"&&candidates.length?'<div class="pack-collection-link">'+btn("선수팩 개봉하기",'data-tab="packs"',"primary")+'</div>':""):"")+'<p class="pack-note">'+(shop?"게임 내 티켓 및 EP 사용 · 시작 티켓 "+START+"개 · 중복 획득 가능":"동일 선수는 1명만 등록할 수 있으며 보관 카드는 판매할 수 있습니다.")+'</p>'+(ui.reveal?revealDialog(ui.reveal,lookup,base,owned,registered,ui.error,career,ui.rosterIds||[]):"")+'</section>';
 }
 function playerProfile(p,base,career){
  const profiles=root.FORZAPlayerProfiles,date=profiles?.profileDate(career),facts=profiles?.facts(p,date)||[],note=profiles?.profileNote(p)||"";
  return '<div class="pack-profile-layout"><div class="pack-showcase"><div class="pack-result-card">'+playerCard(p,base,false,true)+'</div></div><div class="pack-profile-main"><div class="pack-profile-name"><span class="pack-profile-class">'+esc(meta(p.collection)?.name||p.collectionName)+'</span><h3>'+esc(p.nameKo)+'</h3><p class="pack-profile-roman">'+esc(p.name)+'</p>'+(p.title?'<p class="pack-profile-title">'+esc(p.title)+'</p>':"")+'</div><dl class="pack-profile-facts">'+facts.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join("")+'</dl>'+(note?'<p class="pack-profile-note">'+esc(note)+'</p>':"")+'<section class="pack-profile-stats"><h4>능력치</h4>'+Object.entries(p.stats).map(([key,value])=>'<div><span>'+esc(statNames[key]||key)+'</span><span class="pack-profile-track" aria-hidden="true"><i style="width:'+Math.min(100,value)+'%"></i></span><b>'+value+'</b></div>').join("")+'</section></div></div>';
 }
 function isLegend(p){return SPECIAL.some(c=>c.id===p?.collection);}
 // The opening duration is shared with the controller and the progress animation.
 function revealMs(player,box){return box?1550:isLegend(player)?4100:1850;}
 function ticketAward(tickets,preview=false){
  return '<div class="ticket-award"><div class="ticket-stack" aria-hidden="true">'+Array.from({length:Math.min(3,tickets)},(_,i)=>'<i style="--ticket-index:'+i+'"></i>').join("")+'</div><div class="ticket-count"><span>보유 티켓</span><strong>+'+tickets+'</strong><b>장</b></div>'+(preview?"":'<small>보유 티켓에 '+tickets+'장이 추가되었습니다.</small>')+'</div>';
 }
 function openingDialog(k,base,p,tickets){
  const legend=isLegend(p),duration=revealMs(p,k.box),prize=k.box?ticketAward(tickets,true):playerCard(p,base,false,true);
  return '<dialog class="pack-dialog pack-cinematic'+(k.box?' box-reveal':'')+'" id="pack-reveal" aria-labelledby="pack-dialog-title"><div class="pack-reveal opening" style="--draw-metal:'+k.metal+';--sequence-ms:'+duration+'ms"><div class="pack-cinematic-inner"><header class="pack-cinematic-head"><h2 id="pack-dialog-title">'+esc(k.label)+' 개봉 중</h2><span>'+(k.box?"티켓 1–5장":"선수 1명")+'</span></header><div class="pack-opening-scene'+(legend?' legend-prize':'')+'" aria-hidden="true"><div class="pack-scene-glow"></div><div class="pack-scene-wrap"><div class="pack-scene-film film-cap">'+foil(k,base)+'</div><div class="pack-scene-film film-body">'+foil(k,base)+'</div></div><div class="pack-seam-beam"></div><div class="pack-opening-prize">'+prize+'</div>'+(legend?'<div class="ops-rays"></div><div class="ops-sparks">'+Array.from({length:32},(_,i)=>'<i style="--a:'+i*11.25+'deg;--r:'+(100+i%7*23)+'px"></i>').join("")+'</div><div class="pack-legend-stamp">LEGEND</div>':"")+'</div><footer class="pack-cinematic-footer"><div class="pack-opening-progress" aria-hidden="true"><i></i></div>'+btn("건너뛰기",'data-pack-skip="1"',"skip")+'</footer></div></div></dialog>';
 }
 function revealDialog(r,lookup,base,owned,registered,error,career,rosterIds=[]){
  if(r.boxTickets){const k=pack("ticket-box");if(r.phase==="opening")return openingDialog(k,base,null,r.boxTickets);return '<dialog class="pack-dialog pack-cinematic box-reveal ticket-result" id="pack-reveal" aria-labelledby="pack-dialog-title"><div class="pack-reveal revealed" style="--draw-metal:'+k.metal+'"><div class="pack-cinematic-inner"><header class="pack-cinematic-head"><h2 id="pack-dialog-title">티켓 획득</h2><span>티켓 랜덤박스</span></header><div class="ticket-result-stage">'+ticketAward(r.boxTickets)+'</div><footer class="pack-cinematic-footer">'+btn("확인",'data-pack-close="1"',"primary")+'</footer></div></div></dialog>';}
  const raw=lookup.get(r.playerId);if(!raw)return "";const p=root.FIFOSRoster?.effective(career,raw)||(root.FIFOSEnhancement?root.FIFOSEnhancement.player(career,raw):raw),c=meta(p.collection),k=pack(r.packId)||PACKS[0],concealed=r.phase==="opening";
  const originalInSquad=p.id.startsWith("PACK-")&&rosterIds.includes(p.id.slice(5));
  if(r.confirmRegister&&!concealed&&owned.has(p.id)&&!registered.has(p.id)&&!originalInSquad){
   return '<dialog class="pack-dialog recruit-confirm-dialog" id="pack-reveal" aria-labelledby="pack-dialog-title"><div class="recruit-confirm"><header><h2 id="pack-dialog-title">선수단에 등록할까요?</h2><button type="button" data-pack-register-cancel="1" class="recruit-confirm-close" aria-label="취소">×</button></header><div class="recruit-confirm-body"><div class="recruit-confirm-card">'+playerCard(p,base)+'</div><div><strong>'+esc(p.nameKo||p.name)+'</strong><p>'+esc(p.position)+' · OVR '+p.overall+'</p>'+(root.ClubDesk?'<p>'+((career.contracts?.[p.id]?.expired)?'만료 후 재계약 · 3시즌 · 계약금과 연봉 각 '+root.ClubDesk.terms(career,p).demand:(career.contracts?.[p.id]?.years||3)+'시즌 · 연봉 '+root.ClubDesk.terms(career,p).wage)+' EP</p>':'')+'<p>등록하면 <b>예비 명단</b>에 추가됩니다. 기존 선발 및 후보 명단은 그대로 유지됩니다.</p></div></div>'+(error?'<p class="pack-error" role="alert">'+esc(error)+'</p>':'')+'<footer>'+btn("취소",'data-pack-register-cancel="1"')+btn("예비 명단에 등록",'data-pack-register-confirm="'+esc(p.id)+'"',"primary")+'</footer></div></dialog>';
  }
  const legend=isLegend(p),copies=cardCopies(career).filter(x=>x.playerId===p.id&&x.state!=="sold"),stored=copies.filter(x=>x.state==="storage").length,sold=career.sales?.some(x=>x.player.id===p.id);
  if(concealed)return openingDialog(k,base,p);
  const heading=r.detail?"선수 상세정보":(legend?"레전드 · ":"")+(copies.length>1?"추가 카드 획득":"새로운 선수 획득");
  const registeredRole=career.lineup?.ids.includes(p.id)?"선발":career.lineup?.bench.includes(p.id)?"후보":"예비";
  const message=registered.has(p.id)?"선수단 "+registeredRole+" 명단에 등록되어 있습니다."+(stored?" 추가 카드 "+stored+"장이 보관함에 있습니다.":" 전술에서 직접 배치할 수 있습니다."):owned.has(p.id)?'영입 후보 보관함에 '+stored+'장 저장되었습니다.'+(sold?" 이미 이적한 선수입니다.":" 등록하면 경기에 출전할 수 있습니다."):"아직 획득하지 않은 선수입니다.";
  const saleCard=copies.find(x=>x.state==="storage"),sale= saleCard?'<div class="pack-sale-note"><span>판매 가능 '+stored+'장 · 1장당 <b>'+salePrice(raw).toLocaleString("ko-KR")+' EP</b></span><small>보관 카드 한 장만 판매되며 등록된 선수는 유지됩니다.</small>'+btn("카드 1장 판매",'data-pack-sell="'+esc(saleCard.cardId)+'"')+'</div>':"";
  const actions=(owned.has(p.id)&&!sold&&root.FIFOSEnhancement?btn("선수 강화",'data-upgrade-go="'+esc(p.id)+'"'):"")+(registered.has(p.id)?btn("전술에서 배치",'data-pack-tactics="'+esc(p.id)+'"',"primary"):owned.has(p.id)&&!sold&&!originalInSquad?btn("선수단 등록",'data-pack-register="'+esc(p.id)+'"',"primary"):"")+btn("확인",'data-pack-close="1"',owned.has(p.id)?"":"primary");
  return '<dialog class="pack-dialog'+(legend?" legend-draw":"")+(!r.detail?" pack-award":"")+' pack-profile-dialog" id="pack-reveal" aria-labelledby="pack-dialog-title"><div class="pack-reveal revealed pack-profile-reveal" style="--rarity:'+c.color+';--draw-metal:'+(legend?"#ffce69":k.metal)+'"><div class="pack-reveal-inner"><h2 id="pack-dialog-title">'+heading+(!r.detail?'<span class="pack-award-source">'+esc(k.label)+'</span>':"")+'</h2>'+playerProfile(p,base,career)+'<div class="pack-profile-footer"><p>'+message+(originalInSquad?' 동일 선수가 이미 등록되어 있습니다.':'')+'</p>'+sale+(error?'<p class="pack-error" role="alert">'+esc(error)+'</p>':"")+'<div class="pack-recruit-actions">'+actions+'</div></div></div></div></dialog>';
 }
 root.FIFOSPlayerPacks={VERSION,START,CLASSES,PACKS,EP_PACKS,BOX_ODDS,purchaseSpent,salePrice,saleIncome,sell,isLegend,revealMs,catalog,validate,ledger,cardCopies,earned,managerProgress,eligible,odds,cardOdds,open,reward,face,playerCard,view};
})(globalThis);
