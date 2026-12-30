"use strict";
(function(root){
 const VERSION=3,ALPHABET="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",IDS=["finisher","distance-shot","curl-shot","volley","aerial","off-ball","dribbler","trickster","first-step","composure","vision","creative-pass","lob-pass","crossing","link-play","space","tempo","hold-ball","two-footed","adaptable","anticipation","tackle","marking","shot-stopper","reflex","strength","endurance","sprinter","durable","balance","consistent","leader","big-game","hard-worker","late-bloomer","gifted","loyal","football-iq","competitive","team-player","injury-prone","low-stamina","volatile","fragile-mentality","hothead","individualist","lazy-training","transfer-ambition","early-decline","low-defence"];
 // Conservative coefficients; grade weights are 0.50/0.75/1.00. All effects
 // are temporary match or rate modifiers. No catalog OVR, card, save or legacy PT changes.
 const rules={
  "finisher":{shot:{close:1.6},stats:{shooting:.7},text:"골문 근처 마무리 정확도 향상"},
  "distance-shot":{shot:{long:1.8},stats:{shooting:.4},text:"18m 이상 슈팅 정확도 향상"},
  "curl-shot":{shot:{curl:1.5},stats:{shooting:.4},text:"각도 있는 슈팅 정확도·감아차기 시도 보정"},
  "volley":{shot:{volley:2},stats:{shooting:.3},text:"발리 슈팅 정확도 향상"},
  "aerial":{shot:{header:1.6},stats:{physical:1.3},text:"공중 경합·헤더 타점 처리 보정"},
  "off-ball":{stats:{pace:1.3,dribbling:.6},text:"침투와 공간 이동에 필요한 주행 능력 보정"},
  "dribbler":{stats:{dribbling:2},text:"볼 운반과 드리블 경합 보정"},
  "trickster":{stats:{dribbling:1.7,pace:.5},text:"개인기·방향 전환의 볼 컨트롤 보정"},
  "first-step":{stats:{pace:1.8},text:"가속 및 짧은 거리 돌파 보정"},
  "composure":{shot:{close:1.5},stats:{shooting:.5},text:"골문 앞 압박 상황 마무리 보정"},
  "vision":{stats:{passing:1.7},text:"전진 패스 선택 및 연결 보정"},
  "creative-pass":{stats:{passing:1},pass:{through:1.5},text:"침투 패스의 정확도 보정"},
  "lob-pass":{stats:{passing:.8,kicking:1.5},pass:{long:1.5},text:"긴 패스·골키퍼 킥 연결 보정"},
  "crossing":{stats:{passing:.6},pass:{cross:2},text:"측면 크로스 정확도 향상"},
  "link-play":{stats:{passing:1},pass:{short:1.5},text:"짧은 패스·원터치 연계 정확도 보정"},
  "space":{stats:{dribbling:1.2,passing:.7},text:"공간 활용과 연계 수행 보정"},
  "tempo":{stats:{passing:1.6},text:"중원 패스 및 경기 조율 보정"},
  "hold-ball":{stats:{dribbling:1.4,physical:.7},text:"압박과 경합 중 볼 소유 보정"},
  "two-footed":{stats:{dribbling:.6,passing:.6},weakFoot:.50,text:"약발 압박으로 인한 정확도 손실 완화"},
  "adaptable":{stats:{passing:.7,defending:.7,positioning:.7},learning:.025,text:"전술 수행·학습 속도 소폭 향상"},
  "anticipation":{stats:{defending:1.7,positioning:1.6},text:"필드에서는 길목을 먼저 지키며 패스를 차단하고, 골키퍼는 위치를 더 잘 잡습니다"},
  "tackle":{stats:{defending:2},text:"태클할 때 공을 빼앗을 확률이 높아집니다"},
  "marking":{stats:{defending:1.8},text:"상대가 공을 짧게 잡으면 거리를 유지하며 돌파를 견제합니다"},
  "shot-stopper":{stats:{diving:1.6,handling:.6},text:"골키퍼 선방·볼 처리 보정"},
  "reflex":{stats:{reflexes:2},text:"골키퍼 근거리 반응 보정"},
  "strength":{stats:{physical:2},text:"몸싸움·경합에 필요한 피지컬 보정"},
  "endurance":{drain:-.10,text:"체력 소모가 적고 상대를 더 적극적으로 압박합니다"},
  "sprinter":{stats:{pace:2},text:"직선 질주 속도 보정"},
  "durable":{injury:-.18,recovery:.07,text:"부상 위험 감소·경기 후 체력 회복 향상"},
  "balance":{stats:{dribbling:1,physical:.7,handling:1.4},text:"접촉·방향 전환과 골키퍼 볼 처리 보정"},
  "consistent":{form:.45,text:"경기별 컨디션 편차 완화"},
  "leader":{morale:-.20,trust:-.12,text:"패배·미출전 시 사기와 신뢰 하락 완화"},
  "big-game":{big:1.4,text:"컵·플레이오프·라이벌 경기에서 기술 수행 보정"},
  "hard-worker":{learning:.09,text:"훈련과 실전에서 더 빨리 배우며 압박에 적극적입니다"},
  "late-bloomer":{late:.08,text:"24세 이후 실전·집중 훈련 학습률 향상"},
  "gifted":{learning:.11,text:"실전·집중 훈련 학습률 향상"},
  "loyal":{trust:-.25,ambition:-.15,text:"미출전 시 감독 신뢰·만족도 하락 완화"},
  "football-iq":{stats:{passing:.8,defending:.7,positioning:1},learning:.035,text:"전술 판단과 학습률 향상"},
  "competitive":{stats:{physical:.8,defending:.6},text:"경합에 강하고 상대에게 먼저 붙어 공을 빼앗으려 합니다"},
  "team-player":{stats:{passing:1.1,defending:.4},text:"동료와 패스를 주고받고 압박에 가담하는 데 능합니다"},
  "injury-prone":{injury:.35,recovery:-.025,text:"기존 부상 이력에 따른 필드 선수 부상 위험·체력 회복 관리 부담 증가"},
  "low-stamina":{drain:.13,text:"체력이 빨리 떨어지고 압박에 덜 가담합니다"},
  "volatile":{volatile:1.7,text:"경기별 기술 수행 편차 증가"},
  "fragile-mentality":{morale:.25,stats:{shooting:-.6,passing:-.5,handling:-.5},text:"압박 대응 및 패배 후 사기 회복에 불리"},
  "hothead":{foul:.22,text:"압박에 빨리 뛰어들며 파울과 경고 위험이 높습니다"},
  "individualist":{stats:{passing:-1.1,defending:-.4},text:"동료와 연계 및 수비 협력에 불리"},
  "lazy-training":{learning:-.12,text:"실전·집중 훈련 학습률 감소"},
  "transfer-ambition":{ambition:.30,text:"미출전 시 출전 만족도 하락 증가"},
  "early-decline":{decline:true,drain:.07,recovery:-.07,learning:-.06,text:"29세 이후 체력 소모·회복·학습률에 불리"},
  "low-defence":{stats:{defending:-1.8},text:"상대에게 늦게 붙고 공을 빼앗는 데 어려움을 겪습니다"}
 };
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),cache=new Map(),empty=Object.freeze([]),
  sourceId=p=>String(typeof p==="string"?p:p?.id??"").replace(/^PACK-/,"");
 let cachedIndex;
 function entries(p){
  const id=sourceId(p),index=root.FORZAPlayerTraitIndex;if(!index)return empty;
  if(cachedIndex!==index){cache.clear();cachedIndex=index;}
  if(cache.has(id))return cache.get(id);
  const m=/^([A-Z]{3}\d-[A-Z])-(\d{2})$/.exec(id),encoded=m&&root.FORZAPlayerTraitIndex[m[1]]?.[m[2]];
  if(typeof encoded!=="string")return empty;
  const values=[];for(let i=0;i+1<encoded.length;i+=2){
   const key=IDS[ALPHABET.indexOf(encoded[i])],level=Number(encoded[i+1]);
   if(rules[key]&&level>=1&&level<=3)values.push(Object.freeze({id:key,level}));
  }
  const found=Object.freeze(values);cache.set(id,found);return found;
 }
 const scale=n=>[0,.5,.75,1][n]||0;
 function eligible(r,p){return !r.decline||Number(p?.age)>=29;}
 function sum(p,key){let out=0;for(const t of entries(p)){const r=rules[t.id];if(eligible(r,p)&&Number.isFinite(r[key]))out+=r[key]*scale(t.level);}return out;}
 function action(p,key,type,existingBonus=0){let out=0;for(const t of entries(p)){const r=rules[t.id];if(Number.isFinite(r[key]?.[type])&&eligible(r,p))out+=r[key][type]*scale(t.level);}return clamp(out,0,2)*(existingBonus>0?.55:1);}
 const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;};
 const matchSeed=(seed,id)=>hash("story-traits-v1|"+seed+"|"+sourceId(id));
 function projectPlayer(p,seed,important=false){
  const list=entries(p);if(!list.length)return p;
  const changes={},delta=(k,v)=>{if(Number.isFinite(p.stats?.[k]))changes[k]=(changes[k]||0)+v;};
  const form=(matchSeed(seed,p)*2-1),consistent=sum(p,"form"),volatile=sum(p,"volatile");
  const fluctuation=form*(.45*(1-consistent)+volatile)-(volatile?.20:0);
  const big=important?sum(p,"big"):0;
  for(const key of ["shooting","passing","dribbling","defending","diving","handling","reflexes","positioning"])delta(key,fluctuation+big);
  for(const t of list){const r=rules[t.id];if(eligible(r,p))for(const [k,n] of Object.entries(r.stats||{}))delta(k,n*scale(t.level));}
  if(!Object.values(changes).some(Boolean))return {...p,storyTraitProjected:VERSION,storyTraitImportant:!!important};
  // Limit combined positives separately from negatives, so a weakness
  // cannot finance extra bonuses. Keep fractional grade effects in lineups.
  const bounded=Object.fromEntries(Object.entries(changes).map(([k,n])=>[k,clamp(n,-2.6,2.6)]));
  const positive=Object.values(bounded).reduce((s,n)=>s+Math.max(0,n),0);
  const budget=Math.min(1,6/Math.max(positive,1));
  const stats={...p.stats};for(const [k,n] of Object.entries(bounded)){
   const delta=n>0?Math.floor(n*budget*10+1e-8)/10:Math.round(n*10)/10;
   stats[k]=clamp(Math.round((stats[k]+delta)*10)/10,1,109);
  }
  return {...p,stats,storyTraitProjected:VERSION,storyTraitImportant:!!important};
 }
 function projectTeam(team,seed,important=false){
  if(!team||team.storyTraitProjection===VERSION||!root.FORZAPlayerTraitIndex)return team;
  return {...team,storyTraitProjection:VERSION,players:team.players.map(p=>projectPlayer(p,seed,important))};
 }
 function important(f,home,away){
  const derby=(t,id)=>Array.isArray(t?.rivalries)&&t.rivalries.some(r=>typeof r==="string"?r.includes(id):r?.opponentTeamId===id||r?.opponentId===id||r?.teamId===id||r?.rivalClubId===id||r?.teamIds?.includes(id));
  return !!(f?.cup||f?.competition&&f.competition!=="league"||f?.playoff||f?.stage||derby(home,away?.id)||derby(away,home?.id));
 }
 const drain=p=>clamp(1+sum(p,"drain"),.88,1.16),recovery=p=>clamp(1+sum(p,"recovery"),.90,1.10),injury=p=>clamp(1+sum(p,"injury"),.82,1.35),foul=p=>clamp(1+sum(p,"foul"),1,1.22);
 const learning=p=>clamp(1+sum(p,"learning")+(Number(p?.age)>=24?sum(p,"late"):0),.90,1.12);
 const mood=(p,key)=>clamp(1+sum(p,key),.75,1.30);
 const weakFoot=p=>clamp(1-sum(p,"weakFoot"),.5,1);
 const describe=id=>rules[id]?.text||"";
 root.FIFOSPlayerTraits=Object.freeze({VERSION,ids:Object.freeze(IDS),entries,projectPlayer,projectTeam,important,drain,recovery,injury,foul,learning,mood,weakFoot,action,describe});
})(globalThis);
