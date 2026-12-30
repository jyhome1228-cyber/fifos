"use strict";
(function(root){
 // One vector source for the scouting panel, pitch and match report.
 const paths={
  tackle:"M3 5l7 8 9 1 2 4H7l-5-6M8 18v2m6-2v2M14 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  aerial:"M3 15l9-9 9 9M6 20l6-6 6 6M12 6v5",
  read:"M2 12Q12-2 22 12 12 26 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  escape:"M2 6l5 6-5 6M22 6l-5 6 5 6M12 21V3m-3 3 3-3 3 3",
  through:"M6 3v6m0 6v6M18 3v6m0 6v6M2 12h20l-3-3m3 3-3 3",
  sprint:"M3 6l6 6-6 6m7-12 6 6-6 6m7-12 5 6-5 6",
  finish:"M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 2v6m0 8v6M2 12h6m8 0h6m-10 0h.1",
  volley:"M3 19l8-9 5 3 5-2-2 5-9 1-3 4M3 6h5m-3-3 3 3-3 3M13 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  rebound:"M2 5l8 13L21 4m-7 1 7-1v7M3 21h18",
  reflex:"M14 2 4 14h7l-1 8 10-13h-7Z",
  catch:"M7 20l-4-7q-1-4 2-2l3 2V5q1-3 3 0v5-7q2-2 3 0v7-6q2-2 3 1v6-4q2-2 3 1v7l-3 5Z",
  rush:"M3 4v16M7 12h10m-5-5 5 5-5 5M19 3l3 9-3 9",
  kick:"M2 18Q8-3 22 9l-6 1m6-1-2-6M7 20h14",
  dive:"M3 15l8-6 6 2 5-6M2 20l9-6 5 1 6-5M11 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  penaltySave:"M2 16V5h20v11M7 10l5-2 5 2v5l-5 6-5-6Z",
  short:"M2 12h19l-5-5m5 5-5 5M3 7v10",
  long:"M2 17 21 5l-7-1m7 1-2 7M3 11l5-3M9 19l5-3",
  switchPlay:"M2 8h19l-5-5M22 16H3l5 5",
  cross:"M3 20V3l7 3-7 3M7 20Q8 9 21 11l-4-4m4 4-4 4",
  wall:"M3 20 16 12 3 4m0 7V4h6M21 3v18",
  shield:"M12 2 3 6v6q1 7 9 10 8-3 9-10V6ZM12 7v10m-4-5h8",
  feint:"M7 21C22 14 0 11 17 3m-7 0h7v7M3 14l2-2 2 2m10 4 2-2 2 2",
  touch:"M3 18q9 6 18 0M12 3v12l-4-4m4 4 4-4M4 6l2 3m14-3-2 3",
  recover:"M10 3 3 9l7 6M3 9h11a6 6 0 0 1 0 12H8",
  block:"M4 3v18M9 3v18M22 12H13l4-4m-4 4 4 4",
  distance:"M3 20 19 4m-9 0h9v9M2 13l4-4m5 13 4-4M3 4h2",
  header:"M6 21v-5q-6-8 4-9l4 3v3l2 3h-3v4H9M15 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  freeKick:"M2 19Q9-4 22 6l-5-4m5 4-5 3M11 14v6m5-6v6m5-6v6",
  penalty:"M2 13V4h20v9M12 15l6-8h-5m5 0v5M9 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  scissorsKick:"M3 19 17 7M4 7l14 12M16 3a2 2 0 1 0 4 0 2 2 0 0 0-4 0M4 21h16",
  bicycle:"M3 17Q2 5 14 5l-3-3m3 3-3 3M7 20l7-8 6 4m-6-4 3-4M18 4h3",
  curl:"M4 20C20 20 22 5 7 5m4-3L7 5l4 3M3 13h4",
  knuckle:"M3 19l7-7-2-4 6 1 7-6m-7 0h7v7M3 13l2-2m9 8 3-3",
  chip:"M2 18Q9-8 22 16l-6-2m6 2-1-6M13 21v-7",
  outsideShot:"M20 5Q4 3 6 19m-4-5 4 5 5-4M14 19l6-6m-4 0h4v4",
  elastico:"M4 20Q22 17 11 12T18 4m-5-1 5 1-2 5",
  doubleTouch:"M3 20l8-8H5l9-9M11 20l8-8h-6l8-8",
  roulette:"M3 9a9 9 0 1 1 3 10M3 3v6h6M9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0",
  bodyFeint:"M4 21l5-9-4-7M9 12l8-3-4-6m3 13 5 4M3 12h2",
  rainbow:"M3 19C3-2 21-2 21 19M7 19C7 3 17 3 17 19M10 17h4",
  nutmeg:"M3 20 8 4h8l5 16M12 21V10m-3 3 3-3 3 3",
  oneTouch:"M2 18l8-7-3-6M10 11l11 7m-1-6 1 6-6 1",
  lobThrough:"M3 20v-6m6 6V9m6 11v-6M2 10Q12-5 22 9l-5-1m5 1-1-5",
  outsidePass:"M3 8q10 0 11 6t7 1m-5 0h5v5M5 12l-2 4 5 2",
  noLook:"M2 8Q9 1 16 8 9 15 2 8M9 8h1M6 18h16l-4-4m4 4-4 4",
  heel:"M4 3v10l4 4h12l-2-4-7-3V3M4 21h10m-7-3-3 3",
  goalLine:"M2 20V4h20v16M3 18h18M7 14l10-6m-5-1 5 1-1 5",
  sweep:"M2 6v12h5M8 12h12m-6-6 6 6-6 6M5 8h4M5 16h4",
  lastCorner:"M3 21V3l7 3-7 3M6 18q4-9 13-8l-3-3m3 3-3 3M14 20l5-4 3 4",
  tight:"M3 3v17h18ZM3 11q9 0 9 9"
 };
 const icon=(key,color="currentColor")=>'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="'+color+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" style="vertical-align:middle;margin-right:5px"><path d="'+paths[key]+'"/></svg>';
 const icons=new Map();
 function drawIcon(ctx,key,x,y){
  if(!icons.has(key))icons.set(key,new Path2D(paths[key]));
  ctx.save();ctx.translate(x,y);ctx.scale(.75,.75);ctx.lineWidth=2.4;ctx.lineCap=ctx.lineJoin="round";ctx.strokeStyle="#89eaff";ctx.stroke(icons.get(key));ctx.restore();
 }
 function report(r,side,rows,name){
  if(!r?.spatialMetrics?.some(m=>m.activations))return "";
  const players=new Map(rows.map(row=>[row.id,{...row,events:new Map(),total:0}]));
  let total=0;
  r.spatialMetrics.forEach((m,i)=>{
   for(const [id,key,extra] of m.activations||[]){
    const p=players.get(id);if(!p||!skills[key])continue;
    if(!p.events.has(key))p.events.set(key,[]);
    p.events.get(key).push((i+1)+(extra?"+"+extra:"")+"′");
    p.total++;total++;
   }
  });
  if(!players.size)return "";
  const ordered=[...players.values()].sort((a,b)=>b.total-a.total||b.rating-a.rating);
  return '<section class="hs-log" data-total="'+total+'"><header><b>우리 팀 히든 스킬</b><span>'+ordered.filter(p=>p.total).length+'명 발동 · 총 '+total+'회</span></header>'+
   ordered.map((p,i)=>{
    const stats=[p.minutes+"분","평점 "+Number(p.rating).toFixed(1),p.goals&&p.goals+"골",p.assists&&p.assists+"도움",p.shots&&"슈팅 "+p.shots,p.saves&&"선방 "+p.saves].filter(Boolean).join(" · ");
    return '<details '+(!i&&total?"open":"")+'><summary><b>'+esc(name(p.id)||p.id)+'</b><small>'+esc(stats)+'</small><strong>'+p.total+'회</strong></summary>'+
     ([...p.events].map(([k,t])=>'<div>'+icon(k)+'<b>'+skills[k][0]+' × '+t.length+'</b><span>'+[...new Set(t)].map(min=>{const n=t.filter(v=>v===min).length;return n>1?min+" ×"+n:min}).join(" · ")+'</span></div>').join("")||'<div>기록된 발동이 없습니다.</div>')+'</details>';
   }).join("")+'</section>';
 }
 // Read only completed reports in this season. Never count the current loadout retroactively.
 function seasonLog(c,id){
  const same=t=>t?.season===c.season?t:null;
  const rounds=t=>same(t)?.rounds?.flatMap(r=>r.fixtures||[])||[];
  const sources=[["리그",c.fixtures||[]],["컵",rounds(c.crownCup)],["기타 대회",Object.values(c.extraMatches||{})],
   ["스타 챌린저",same(c.starChallengerLeague)?.fixtures||[]],["레전더리",rounds(c.legendaryLeague)]];
  const totals=new Map(),games=[],seen=new Set();
  let count=0,unknown=0,minutes=0;
  for(const [label,list] of sources)for(const f of list){
   if(!f?.report||f.season!=null&&f.season!==c.season)continue;
   const side=f.home===c.clubId?"home":f.away===c.clubId?"away":null;
   if(!side)continue;
   const uid=JSON.stringify([f.competition||label,f.id??f.round,f.leg,f.home,f.away]);
   if(seen.has(uid))continue;
   const row=root.FIFOSRatings.rows(f.report,side).find(p=>p.id===id);
   if(!row)continue;
   seen.add(uid);
   const metrics=f.report.spatialMetrics;
   if(!metrics?.some(m=>m.activations)){unknown++;continue}
   const keys=new Map();
   for(const m of metrics)for(const [pid,k] of m.activations||[]){
    if(pid!==id||!Object.hasOwn(skills,k))continue;
    count++;keys.set(k,(keys.get(k)||0)+1);totals.set(k,(totals.get(k)||0)+1);
   }
   minutes+=row.minutes;
   games.push({label:f.cup||label,round:f.round,opponent:side==="home"?f.away:f.home,row,keys});
  }
  return {count,minutes,unknown,games,totals:[...totals].sort((a,b)=>b[1]-a[1])};
 }
 function seasonPanel(c,id,clubName){
  const {count,minutes,unknown,games,totals}=seasonLog(c,id);
  const rows=games.map(({label,round,opponent,row,keys})=>{
   const stats=[row.minutes+"분","평점 "+Number(row.rating).toFixed(1),row.goals&&row.goals+"골",row.assists&&row.assists+"도움",row.shots&&"슈팅 "+row.shots,row.saves&&"선방 "+row.saves].filter(Boolean);
   return '<li><b>'+esc([label,round?round+"R":"",clubName(opponent)||opponent].filter(Boolean).join(" · "))+'</b><span>'+esc(stats.join(" · "))+'</span><span>'+([...keys].map(([k,n])=>skills[k][0]+" "+n+"회").join(" · ")||"발동 없음")+'</span></li>';
  }).join("");
  return '<div class="hs-season" data-count="'+count+'"><div><b>시즌 히든 스킬</b><strong>'+count+'회</strong></div>'+
   '<p>전 대회 · '+games.length+'경기'+(minutes?' · 90분당 '+(count*90/minutes).toFixed(1)+'회':'')+'</p>'+
   totals.map(([k,n])=>'<div><span>'+icon(k)+skills[k][0]+'</span><b>'+n+'회</b></div>').join("")+
   (rows?'<details><summary>경기별 활약 기록</summary><ol>'+rows+'</ol></details>':'<p>경기 후 발동 기록을 확인할 수 있습니다.</p>')+
   (unknown?'<p>발동 기록이 없는 이전 경기 '+unknown+'건은 집계에서 제외했습니다.</p>':'')+'</div>';
 }
 const skills={
  tackle:["슬라이딩 마스터","정면 태클과 슬라이딩 차단","수비 +4"], aerial:["공중 지배","크로스 경합","피지컬 +4"],
  read:["예측 차단","패스 길목 차단","수비 +3"], escape:["압박 탈출","두 명 이상 압박 시 첫 터치","드리블 +4"],
  through:["침투 패스","침투하는 동료에게 스루패스","패스 +4"], sprint:["치고 달리기","돌파 직후 1초","스피드 +3"],
  finish:["침착한 마무리","골키퍼와 일대일","슈팅 +3"], volley:["발리 스페셜리스트","발리 슈팅","슈팅 +4"],
  rebound:["세컨드 볼","선방 후 2.5초 내 재슈팅","슈팅 +4"], reflex:["반사 신경","근거리 슈팅 방어","반응 +5"],
  catch:["철벽 캐칭","정면 슈팅 처리","핸들링 +4"], rush:["일대일 수호자","일대일 방어","위치 선정 +4"],
  kick:["롱킥 배급","경기 중 롱킥 · 골킥 제외","킥 +4"], dive:["다이빙 마스터","골문 구석 슈팅 방어","다이빙 +4"],
  penaltySave:["승부사","페널티킥 방어","반응 +5"],
  short:["패스 장인","15m 이내 연결","패스 +2"],long:["롱패스 장인","30m 이상 패스","패스 +3"],
  switchPlay:["전환의 달인","좌우 22m 이상 전환","패스 +3"],cross:["핀포인트 크로스","오픈 플레이 크로스","패스 +4"],
  wall:["원투 마스터","원투패스","패스 +4"],shield:["볼 키핑","등진 상태 또는 몸으로 공 보호","피지컬 +4"],
  feint:["시저스 페인트","헛다리 동작 중 경합","드리블 +5"],touch:["퍼스트 터치","18m 이상 또는 빠른 12m 이상 지상 패스","드리블 +2"],
  recover:["복귀 본능","수비 진영 복귀 질주","스피드 +2"],block:["육탄 방어","슈팅 차단","수비 +5"],
  distance:["중거리 포","18m 이상 중거리 슛","슈팅 +3"],header:["파워 헤더","헤더 슈팅","피지컬 +4"],
  freeKick:["프리킥 스페셜리스트","직접 프리킥","슈팅 +4"],penalty:["강심장","페널티킥","슈팅 +3"],
  scissorsKick:["시저스 킥","공간이 열린 박스에서 옆으로 몸을 눕혀 슈팅","슈팅 +4"],
  bicycle:["바이시클 킥","등 뒤로 떨어지는 공을 오버헤드킥으로 마무리","슈팅 +4"],
  curl:["감아차기","측면 또는 중거리에서 휘어 차는 슛","슈팅 +4"],
  knuckle:["무회전 슈팅","20m 이상에서 흔들리는 궤적의 슛","슈팅 +4"],
  chip:["칩샷","일대일에서 전진한 키퍼 위로 띄우기","슈팅 +4"],
  outsideShot:["아웃프런트 슈팅","사선에서 발등 바깥으로 휘어 차기","슈팅 +4"],
  elastico:["플립플랩","한 발로 바깥쪽을 속이고 안쪽으로 꺾기","드리블 +5"],
  doubleTouch:["더블 터치","양발로 공을 옮겨 압박 벗어나기","드리블 +5"],
  roulette:["마르세유 턴","몸을 회전하며 수비수 피하기","드리블 +5"],
  bodyFeint:["바디 페인트","어깨를 내린 뒤 반대로 가속","드리블 +5"],
  rainbow:["레인보우 플릭","공을 띄워 앞선 수비수 넘기기","드리블 +5"],
  nutmeg:["너트메그","수비수 다리 사이로 공 밀어 넣기","드리블 +5"],
  oneTouch:["원터치 패스","공을 받자마자 동료에게 연결","패스 +3"],
  lobThrough:["로빙 스루패스","수비 뒤로 침투하는 동료에게 띄워 주기","패스 +4"],
  outsidePass:["아웃프런트 패스","발 바깥쪽으로 사선 패스","패스 +3"],
  noLook:["노룩 패스","시선 반대편 동료에게 연결","패스 +3"],
  heel:["힐 패스","뒤따라오는 동료에게 뒤꿈치로 연결","패스 +3"],
  goalLine:["골라인 세이브","골라인 앞에서 골문으로 향하는 슛 걷어내기","수비 +5"],
  sweep:["골키퍼 돌격","박스 안으로 들어오는 땅볼 선점","스피드 +4"],
  lastCorner:["막판 코너킥 가담","90분부터 한 골 뒤질 때 상대 골문 앞 헤딩 경합","피지컬 +4"],
  tight:["각도 파괴자","측면 사각 슈팅","슈팅 +4"]
 };
 function legacyPool(p){
  if(p.position==="GK")return ["reflex","catch","rush","kick","dive"];
  const shared=["escape","through","sprint","aerial"];
  if(/^(CB|RB|LB|RWB|LWB|DM|CDM|DF|SW)$/.test(p.position))return [...shared,"tackle","read"];
  const attack=["finish","volley","rebound"];
  return /^(ST|CF|FW|LW|RW|SS)$/.test(p.position)?[...shared,...attack]:[...shared,"read","tackle",...attack];
 }
 function pool(p){
  const original=legacyPool(p);
  if(p.position==="GK")return [...original,"penaltySave","sweep","lastCorner"];
  const extras=["short","long","switchPlay","cross","wall","shield","feint","touch",
   "oneTouch","lobThrough","outsidePass","noLook","heel","bodyFeint","doubleTouch"];
  if(original.includes("tackle"))extras.push("recover","block","goalLine");
  if(original.includes("finish"))extras.push("distance","header","freeKick","penalty","tight",
   "scissorsKick","bicycle","curl","knuckle","chip","outsideShot","elastico","roulette","rainbow","nutmeg");
  return original.concat(extras);
 }
 function signature(p){
  if(root.FIFOSPlayerCards.edition(p)!=="legend")return null;
  let n=0;for(const ch of p.id)n=(Math.imul(n,31)+ch.charCodeAt(0))>>>0;
  const keys=legacyPool(p.naturalPosition?{...p,position:p.naturalPosition}:p);return keys[n%keys.length];
 }
 function inspect(c,p,matches=root.FIFOSPlayerPacks.earned(c).matches){
  const book=c.hiddenSkills||{spent:0,players:{}},row=book.players[p.id]||{};
  const fixed=signature(p),size=fixed||root.FIFOSGrowth.trait(c,p.id)?2:1;
  const slots=Array.from({length:size},(_,i)=>i===0&&fixed?fixed:row.slots?.[i]||null);
  const balance=3+Math.floor(matches/5)-book.spent;
  return {fixed,slots,balance,remaining:5-matches%5,pending:row.pending,book};
 }
 const rerollCost=()=>root.FIFOSEnhancement.HIDDEN_REROLL_COST;
 function sample(choices,count,random){const ids=[];while(ids.length<count&&choices.length)ids.push(choices.splice(Math.min(choices.length-1,Math.floor(random()*choices.length)),1)[0]);return ids;}
 function change(c,p,slot,action,key,random=Math.random){
  const {fixed,slots,balance,pending,book}=inspect(c,p);
  if(!Number.isInteger(slot)||slot<0||slot>=slots.length||fixed&&slot===0)throw Error("변경할 수 없는 슬롯입니다.");
  let spent=book.spent,rerolls=book.rerolls??0,next;
  if(action==="draw"){
   if(pending)throw Error("먼저 남은 후보를 선택하세요.");
   const cost=slots[slot]?1:0;
   if(balance<cost)throw Error("히든 스카우트권이 부족합니다.");
   const choices=pool(p).filter(k=>!slots.includes(k));
   if(choices.length<3)throw Error("후보가 부족합니다.");
   spent+=cost;next={slot,ids:sample(choices,3,random)};
  }else if(action==="reroll"){
   if(!pending||pending.slot!==slot)throw Error("다시 뽑을 후보가 없습니다.");
   if(root.FIFOSEnhancement.ledger(c).balance<rerollCost())throw Error("보유 EP가 부족합니다.");
   const choices=pool(p).filter(k=>!slots.includes(k));
   const fresh=choices.filter(k=>!pending.ids.includes(k));
   if(!fresh.length||choices.length<3)throw Error("다시 뽑을 후보가 부족합니다.");
   // Prefer new candidates; limited GK pools can require one previous candidate.
   const ids=sample(fresh,3,random);
   ids.push(...sample(choices.filter(k=>pending.ids.includes(k)&&!ids.includes(k)),3-ids.length,random));
   next={slot,ids};rerolls++;
  }else{
   if(!pending||pending.slot!==slot)throw Error("이미 처리한 후보입니다.");
   if(action==="equip"&&pending.ids.includes(key)&&!slots.includes(key))slots[slot]=key;
   else if(action!=="keep"||!slots[slot])throw Error("선택할 수 없는 스킬입니다.");
  }
  const record=next?{slots,pending:next}:{slots};
  return {...c,hiddenSkills:{...book,version:1,spent,rerolls,players:{...book.players,[p.id]:record}}};
 }
 const esc=s=>String(s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 function trigger(c,p,matches,roster=false){
  const s=inspect(c,p,matches),names=s.slots.filter(Boolean).map(k=>icon(k)+skills[k][0]);
  if(roster){
   const state=s.pending?"pending":names.length?"equipped":"empty";
   const title=s.pending?"스킬 후보 선택 중":names.length?names.map(name=>'<span class="hs-equipped-name">'+name+'</span>').join(" "):"첫 장착 무료";
   return '<button type="button" class="hs-open" data-hidden-player="'+esc(p.id)+'">'+
    '<span class="hs-skill-status" data-hs-state="'+state+'"><span class="hs-sr">'+esc(p.nameKo||p.name)+' 히든 스킬 </span>'+title+'</span>'+
    '<strong>'+names.length+' / '+s.slots.length+'</strong></button>';
  }
  return '<button type="button" class="hs-open" data-hidden-player="'+esc(p.id)+'"><b>히든 스킬</b><span class="hs-skill-status"'+(s.pending?' data-pending="true"':'')+'>'+ (s.pending?"후보 선택 중":names.join(" · ")||"첫 장착 무료")+'</span><strong>'+names.length+' / '+s.slots.length+' ›</strong></button>';
 }
 function wallet(c){const matches=root.FIFOSPlayerPacks.earned(c).matches;return {tickets:3+Math.floor(matches/5)-(c.hiddenSkills?.spent||0),ep:root.FIFOSEnhancement.ledger(c).balance};}
 const symbols={
  start:"M4 3h16v18H4zM4 12h16M9 3v4h6V3M9 21v-4h6v4M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  bench:"M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M2 9v4m-2-2h4M22 9v4m-2-2h4",
  reserve:"M9 3a3 3 0 0 0 6 0l6 3 1 5-4 1-1-2v11H7V10l-1 2-4-1 1-5z",
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6",
  ticket:"M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 5v2m0 4v2m0 4v2",
  coins:"M20 7c0 4-16 4-16 0s16-4 16 0v10c0 4-16 4-16 0V7m0 5c0 4 16 4 16 0"
 };
 const mark=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[k]+'"/></svg>';
 function walletHtml(c){
  const w=wallet(c);
  return '<span>'+mark("ticket")+'히든 스카우트권 <b>'+w.tickets+'장</b></span><span>'+mark("coins")+'보유 EP <b>'+w.ep.toLocaleString("ko-KR")+' EP</b></span>';
 }
 function view(c,groups,portrait,badge){
  const matches=root.FIFOSPlayerPacks.earned(c).matches;
  const keys=["start","bench","reserve"];
  const total=groups.reduce((n,[,ps])=>n+ps.length,0);
  const tab=(key,name,n)=>'<button type="button" data-hs-filter="'+key+'" aria-pressed="'+(key==="all")+'">'+name+' <b>'+n+'</b></button>';
  const player=p=>{
   const label=esc(p.nameKo||p.name),position=esc(p.position);
   return '<article class="hs-roster-row" data-hs-name="'+label+' '+position+'">'+
    '<span class="hs-roster-photo">'+portrait(p)+'</span><div class="hs-roster-name"><strong>'+label+'</strong><small><b>'+position+'</b> · OVR '+Number(p.overall)+'</small></div>'+
    trigger(c,p,matches,true)+'</article>';
  };
  const group=([name,players],i)=>'<section class="hs-group" data-hs-group="'+keys[i]+'" aria-labelledby="hs-'+keys[i]+'">'+
   '<h2 id="hs-'+keys[i]+'">'+mark(keys[i])+name+' <span>'+players.length+'명</span></h2>'+
   '<div class="hs-roster">'+players.map(player).join("")+'</div><p class="hs-empty"'+(players.length?' hidden':'')+'>등록된 '+name+' 선수가 없습니다.</p></section>';
  return '<section class="hs-management" data-hs-current="all">'+
   '<header><div class="hs-heading">'+badge+'<h1>히든 스킬</h1></div><div class="hs-page-wallet" data-hs-wallet>'+walletHtml(c)+'</div></header>'+
   '<div class="hs-tools"><div class="hs-filters" role="group" aria-label="선수 명단 구분">'+tab("all","전체",total)+groups.map(([name,ps],i)=>tab(keys[i],name,ps.length)).join("")+'</div>'+
   '<label class="hs-search">'+mark("search")+'<input type="search" data-hs-search aria-label="선수 이름 또는 포지션 검색" placeholder="선수 이름 또는 포지션" autocomplete="off"></label></div>'+
   '<div class="hs-groups">'+groups.map(group).join("")+'</div><p class="hs-empty" data-hs-result role="status" hidden>검색 결과가 없습니다.</p></section>';
 }
 function filter(control){
  const panel=control.closest(".hs-management");
  if(!panel)return;
  const active=control.dataset.hsFilter||panel.dataset.hsCurrent;
  panel.dataset.hsCurrent=active;
  const normalize=text=>text.normalize("NFC").toLowerCase().replace(/\s/g,"");
  const term=normalize(panel.querySelector("[data-hs-search]").value);
  for(const tab of panel.querySelectorAll("[data-hs-filter]"))tab.setAttribute("aria-pressed",String(tab.dataset.hsFilter===active));
  let found=0;
  for(const group of panel.querySelectorAll("[data-hs-group]")){
   const show=active==="all"||group.dataset.hsGroup===active;
   group.hidden=!show;
   if(!show)continue;
   let count=0;
   for(const row of group.querySelectorAll("[data-hs-name]")){
    row.hidden=!!term&&!normalize(row.dataset.hsName).includes(term);
    if(!row.hidden)count++;
   }
   group.querySelector("h2 span").textContent=count+"명";
   group.hidden=!!term&&!count;found+=count;
  }
  panel.querySelector("[data-hs-result]").hidden=!term||found>0;
 }
 function guide(p){
  const available=pool(p);
  const groups=p.position==="GK"?[["골키퍼",available]]:[
   ["슈팅",["header","scissorsKick","bicycle","volley","distance","curl","knuckle","chip","outsideShot","finish","rebound","tight","penalty","freeKick"]],
   ["드리블",["elastico","doubleTouch","roulette","bodyFeint","feint","rainbow","nutmeg","sprint","shield","touch","escape"]],
   ["패스",["oneTouch","through","lobThrough","cross","outsidePass","noLook","heel","wall","short","long","switchPlay"]],
   ["수비",["tackle","aerial","read","block","recover","goalLine"]]
  ];
  return '<details class="hs-guide"><summary>이 선수가 배울 수 있는 스킬 · '+available.length+'종</summary>'+
   (p.position==="GK"?'<p>한 골 뒤진 팀은 90분부터 코너킥에 키퍼까지 올라갑니다. 1차전은 제외하며, 공을 빼앗기면 골문이 빕니다.</p>':'')+
   groups.map(([label,keys])=>{
    const rows=keys.filter(k=>available.includes(k));
    return rows.length?'<h3>'+label+'</h3>'+rows.map(k=>'<div><b>'+icon(k)+skills[k][0]+'</b><span>'+skills[k][1]+' · '+skills[k][2]+'</span></div>').join(""):"";
   }).join("")+'</details>';
 }
 function open(p,get,save){
  const dialog=document.createElement("dialog"),careerId=get().id;
  dialog.className="hs-dialog";dialog.setAttribute("aria-labelledby","hs-title");document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  const desc=k=>'<strong>'+icon(k)+skills[k][0]+'</strong><small>'+skills[k][1]+' · '+skills[k][2]+'</small>';
  let confirmReroll=false;
  function paint(note=""){
   const c=get(),s=inspect(c,p),q=s.pending,ep=wallet(c).ep;
   dialog.innerHTML='<header><div><small>'+esc(p.position)+' · OVR '+Number(p.overall)+'</small><h2 id="hs-title">'+esc(p.nameKo||p.name)+' · 히든 스킬</h2></div><button aria-label="닫기" data-close>×</button></header>'+
    '<section><div class="hs-wallet"><div><b>히든 스카우트권 '+s.balance+'장</b><span>'+s.remaining+'경기 후 1장 지급</span></div><div><span>보유 EP</span><b>'+ep.toLocaleString("ko-KR")+' EP</b></div></div>'+
    s.slots.map((k,i)=>{
     const lock=i===0&&s.fixed;
     return '<div class="hs-slot"><b>0'+(i+1)+'</b><div>'+(k?desc(k):'<strong>빈 슬롯</strong><small>첫 장착 무료</small>')+'</div>'+
      (lock?'<em>레전드 고유</em>':q?'<em>'+(i===q.slot?'선택 중':'')+'</em>':'<button data-draw="'+i+'" '+(k&&s.balance<1?'disabled':'')+'>'+(k?'교체 · 1장':'무료 뽑기')+'</button>')+'</div>';
    }).join("")+
    (q?'<h3>후보 3개 중 하나를 선택하세요</h3><div class="hs-choices">'+q.ids.map(k=>'<button data-equip="'+k+'">'+desc(k)+'<b>'+(s.slots[q.slot]?'교체하기':'장착하기')+'</b></button>').join("")+'</div>'+
     (confirmReroll?'<div class="hs-reroll-confirm"><span>현재 후보 3개를 다시 구성하고 '+rerollCost()+' EP를 사용합니다.'+(p.position==="GK"?' 골키퍼는 일부 후보가 다시 등장할 수 있습니다.':'')+'</span><button type="button" data-reroll-confirm>다시 뽑기 확정</button><button type="button" data-reroll-cancel>취소</button></div>':'<div class="hs-reroll"><span>'+(ep<rerollCost()?'EP가 부족합니다.':'후보 3개를 다시 구성합니다.')+'</span><button type="button" data-reroll '+(ep<rerollCost()?'disabled':'')+'>다시 뽑기 · '+rerollCost()+' EP</button></div>')+
     (s.slots[q.slot]?'<button class="hs-keep" data-keep>기존 유지 · 후보 포기</button>':'')+'<p>닫아도 후보가 저장됩니다. 선택하면 나머지 후보는 사라집니다.</p>':
     '<p>슬롯마다 첫 뽑기는 무료입니다. 교체 후보를 뽑으면 1장이 사용되며 기존 스킬을 유지해도 반환되지 않습니다. 공식 리그·컵 합산 5경기마다 1장을 받습니다.</p>')+
    guide(p)+'<p>경기 상황에 따라 동작을 선택합니다. 장착한 스킬은 해당 동작의 성공을 돕고, 발동 기록에 남습니다.</p><output role="status">'+esc(note)+'</output></section>';
  }
  dialog.onclick=e=>{
   const b=e.target.closest("button");if(!b||b.disabled||!dialog.contains(b))return;
   const d=b.dataset;if("close" in d)return dialog.close();
   if(e.detail>1)return;
   try{
    const c=get();if(c?.id!==careerId)return dialog.close();
    if("reroll" in d){confirmReroll=true;paint();dialog.querySelector("[data-reroll-confirm]")?.focus();return;}
    if("rerollCancel" in d){confirmReroll=false;paint();dialog.querySelector("[data-reroll]")?.focus();return;}
    const draw="draw" in d,keep="keep" in d,reroll="rerollConfirm" in d;
    if(reroll&&!confirmReroll)return;
    const next=change(c,p,draw?Number(d.draw):inspect(c,p).pending?.slot,draw?"draw":reroll?"reroll":keep?"keep":"equip",d.equip);
    save(c,next);confirmReroll=false;paint(draw?"후보 저장 완료":reroll?"새 후보 3개 저장 완료 · "+rerollCost()+" EP 차감":keep?"기존 스킬을 유지했습니다.":skills[d.equip][0]+" 장착 완료");
    dialog.querySelector("[data-equip],[data-close]:only-child")?.focus({preventScroll:true});
   }catch(error){dialog.querySelector("output").textContent=error.message}
  };
  paint();dialog.showModal();
 }
 root.ForzaHidden={seasonLog,seasonPanel,icon,drawIcon,paths,report,skills,pool,signature,inspect,change,trigger,open,view,filter,walletHtml};
})(globalThis);
