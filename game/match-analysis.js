"use strict";
(function(root){
 const S=["home","away"],A="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/",TYPES=new Set(["goal","save","miss","on-target","blocked"]);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const n=v=>Number.isFinite(Number(v))?Number(v):0, clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),sum=(arr,fn)=>arr.reduce((v,x)=>v+n(fn(x)),0),pct=(a,b)=>b?Math.round(a/b*100):null,fmt=(v,d=0)=>v==null?"—":Number(v).toFixed(d);
 const teamName=(t,side)=>t?.nameKo||t?.name||(side==="home"?"홈":"원정");
 function metricList(r,minute){
  // The engine already folds stoppage time into regulation-minute metrics.
  return (r.spatialMetrics||[]).slice(0,minute);
 }
 function read(r,minute=90){
  const events=(r.timeline||[]).filter(e=>S.includes(e.side)&&TYPES.has(e.type)&&e.minute<=minute);
  const metrics=metricList(r,minute),pos=(r.possessions||[]).slice(0,minute);
  // The half-ending entry is an average including stoppage time. Expand
  // the recorded samples in its place rather than counting them twice.
  for(const [m,key] of [[90,"second"],[45,"first"]])if(minute>=m&&pos.length>=m&&r.addedTime?.[key]?.possessionSamples?.length)pos.splice(m-1,1,...r.addedTime[key].possessionSamples);
  const data={events,metrics,minute,teams:{}};
  for(const side of S){
   const shots=events.filter(e=>e.side===side),known=Array.isArray(r.timeline),report=minute===90?r[side]:null,total=known?shots.length:report?.shots??null,
    pass=metrics.filter(m=>m[side]&&Number.isFinite(m[side].passes)),attempts=sum(pass,m=>m[side].passes),completed=sum(pass,m=>m[side].completedPasses),
    cells=Array(40).fill(0),players=new Map(),orders={mark:0,press:0,foot:0};
   for(const m of metrics){
    const code=m.heat?.[side];if(typeof code==="string")for(let i=0;i<code.length;i++)cells[i%40]+=Math.max(0,A.indexOf(code[i]));
    for(const [id,code] of m.playerHeat?.[side]||[]){if(typeof code!=="string")continue;const h=players.get(id)||Array(40).fill(0);for(const c of code){const i=A.indexOf(c);if(i>=0&&i<40)h[i]++;}players.set(id,h);}
    for(const k of Object.keys(orders))orders[k]+=n(m.orders?.[side]?.[k]);
   }
   const possession=pos.length?Math.round(sum(pos,v=>side==="home"?v:100-v)/pos.length):report?.possession??null;
   const located=shots.map(e=>{if(e.origin?.x==null||e.origin?.y==null)return null;const x=Number(e.origin.x),y=Number(e.origin.y);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return null;const forward=(side==="home")===(e.minute<=45);return {...e,x:forward?x:1-x,y:forward?y:1-y};}).filter(Boolean);
   const lanes=[0,0,0];for(const e of located)lanes[Math.min(2,Math.floor(e.y*3))]++;
   data.teams[side]={shots,total,located,lanes,xg:known?sum(shots,e=>e.xg):report?.xg??null,onTarget:known?shots.filter(e=>["goal","save","on-target"].includes(e.type)).length:report?.onTarget??null,goals:known?shots.filter(e=>e.type==="goal").length:report?.goals??null,possession,attempts,completed,passRate:pass.length?pct(completed,attempts):null,tackles:pass.length?sum(pass,m=>m[side].tackles):null,interceptions:pass.length?sum(pass,m=>m[side].interceptions):null,cells,players,orders};
  }
  return data;
 }
 const field='<rect x=".25" y=".25" width="104.5" height="67.5" rx=".15"/><path d="M52.5 0V68M0 13.84H16.5V54.16H0M105 13.84H88.5V54.16H105M0 24.84H5.5V43.16H0M105 24.84H99.5V43.16H105"/><circle cx="52.5" cy="34" r="9.15"/><path d="M16.5 26.7a9.15 9.15 0 0 1 0 14.6M88.5 26.7a9.15 9.15 0 0 0 0 14.6"/><circle cx="11" cy="34" r=".45" fill="currentColor"/><circle cx="94" cy="34" r=".45" fill="currentColor"/><circle cx="52.5" cy="34" r=".45" fill="currentColor"/>';
 const pitch=(content,cls,label)=>'<svg class="fa-pitch '+cls+'" viewBox="-2 -2 109 72" role="img" aria-label="'+esc(label)+'"><rect x="0" y="0" width="105" height="68" fill="#173447"/>'+content+'<g class="fa-field" fill="none" stroke="currentColor" stroke-width=".24">'+field+'</g></svg>';
 function density(cells){
  const count=sum(cells,v=>v);if(!count)return {values:cells.map(()=>0),count};
  // Normalize by number of samples, then smooth adjacent bins on the original 8x5 resolution.
  const values=cells.map((_,i)=>{let v=0,w=0;const x=i%8,y=Math.floor(i/8);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=8||yy<0||yy>=5)continue;const weight=Math.exp(-(dx*dx+dy*dy)/1.15);v+=cells[yy*8+xx]*weight;w+=weight;}return v/w/count;});
  return {values,count};
 }
 const stops=[[0,[18,39,57]],[.28,[25,79,105]],[.55,[55,159,165]],[.76,[235,194,90]],[1,[255,238,172]]];
 function color(v){v=clamp(v,0,1);let i=1;while(i<stops.length-1&&v>stops[i][0])i++;const [lo,a]=stops[i-1],[hi,b]=stops[i],t=(v-lo)/(hi-lo);return a.map((c,j)=>Math.round(c+(b[j]-c)*t));}
 function heatURL(cells,peak){
  const {values}=density(cells),canvas=document.createElement("canvas");canvas.width=210;canvas.height=136;
  const ctx=canvas.getContext("2d");if(!ctx)return "";
  const img=ctx.createImageData(canvas.width,canvas.height),smooth=t=>t*t*(3-2*t),max=peak||Math.max(1e-9,...values);
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
   const gx=clamp((x+.5)/canvas.width*8-.5,0,7),gy=clamp((y+.5)/canvas.height*5-.5,0,4),ix=Math.floor(gx),iy=Math.floor(gy),tx=smooth(gx-ix),ty=smooth(gy-iy),jx=Math.min(7,ix+1),jy=Math.min(4,iy+1);
   const v=(values[iy*8+ix]*(1-tx)+values[iy*8+jx]*tx)*(1-ty)+(values[jy*8+ix]*(1-tx)+values[jy*8+jx]*tx)*ty;
   const rgb=color(v/max),k=(y*canvas.width+x)*4;img.data[k]=rgb[0];img.data[k+1]=rgb[1];img.data[k+2]=rgb[2];img.data[k+3]=255;
  }
  ctx.putImageData(img,0,0);return canvas.toDataURL("image/png");
 }
 const label=(name,side)=>'<div class="fa-team-label"><b>'+esc(name)+'</b><span>공격 방향 →</span></div>';
 const empty=msg=>'<div class="fa-empty">'+esc(msg)+'</div>';
 function heatTeam(t,name,resolve,peak){
  if(!sum(t.cells,v=>v))return '<div>'+label(name)+empty("위치 표본이 기록되지 않은 경기입니다.")+'</div>';
  const options=[...t.players].filter(([id,c])=>sum(c,v=>v)>0).sort((a,b)=>resolve(a[0]).localeCompare(resolve(b[0]),"ko"));
  const option=(name,c,p)=>'<option value="'+esc(name)+'" data-cells="'+c.join(",")+'" data-peak="'+p+'">'+esc(name)+'</option>';
  return '<div class="fa-heat-team">'+label(name)+pitch('<image class="fa-heat-image" x="0" y="0" width="105" height="68" href="'+heatURL(t.cells,peak)+'"/>',"fa-heat-pitch",name+" 활동 밀도")+'<div class="fa-heat-controls">'+(options.length?'<label>활동 범위 <select class="fa-player-heat">'+option("팀 전체",t.cells,peak)+options.map(([id,c])=>option(resolve(id),c,0)).join("")+'</select></label>':'<small>개인 위치 기록이 없는 이전 경기</small>')+'<span class="fa-heat-scale">양 팀 공통 밀도 기준</span></div></div>';
 }
 function shotTeam(t,name){
  if(!t.located.length)return '<div>'+label(name)+empty(t.total===0?"기록된 슈팅이 없습니다.":"슈팅 위치가 기록되지 않은 경기입니다.")+'</div>';
  const points=t.located.map(e=>{const goal=e.type==="goal",target=["save","on-target"].includes(e.type),x=e.x*105,y=e.y*68,r=1.05+Math.sqrt(clamp(n(e.xg),0,1))*2.7,fill=goal?"#f9d36c":target?"#7bd5ee":"#173447",stroke=goal?"#fff":target?"#d7f7ff":"#bdd0d8";return '<g><title>'+esc((e.playerName||"선수")+" · "+e.minute+"분 · xG "+fmt(n(e.xg),2)+" · "+(goal?"득점":target?"유효":"실패"))+'</title><circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+r.toFixed(2)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".5"/>'+(goal?'<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r=".65" fill="#173447"/>':"")+'</g>';}).join("");
  const lane=t.lanes.map((v,i)=>'<div><span>'+["좌측","중앙","우측"][i]+'</span><b>'+fmt(pct(v,t.located.length))+'%</b><i style="--p:'+pct(v,t.located.length)+'%"></i></div>').join("");
  return '<div>'+label(name)+pitch(points,"fa-shot-pitch",name+" 슈팅 위치")+'<div class="fa-lanes">'+lane+'</div><small>좌·중·우 슈팅 위치 비중 · '+t.located.length+'회 표본</small></div>';
 }
 function momentum(d,names){
  if(!d.events.length)return empty("기록된 슈팅이 없어 공격 위협을 표시할 수 없습니다.");
  const bins=Array.from({length:Math.ceil(d.minute/5)},()=>({home:0,away:0}));for(const e of d.events){const i=clamp(Math.ceil(e.minute/5)-1,0,bins.length-1);bins[i][e.side]+=n(e.xg);}
  const max=Math.max(.01,...bins.flatMap(x=>[x.home,x.away]));
  return '<div class="fa-momentum"><div class="fa-momentum-legend"><span><i class="fa-blue"></i>'+esc(names.home)+'</span><span><i class="fa-gold"></i>'+esc(names.away)+'</span></div><div class="fa-momentum-bars" role="img" aria-label="5분 구간별 양 팀 기대 득점">'+bins.map((b,i)=>'<div class="fa-moment" title="'+(i*5+1)+'–'+Math.min((i+1)*5,d.minute)+'분 · '+esc(names.home)+' '+fmt(b.home,2)+' / '+esc(names.away)+' '+fmt(b.away,2)+'"><div><i style="height:'+b.home/max*100+'%"></i></div><div><i style="height:'+b.away/max*100+'%"></i></div></div>').join("")+'</div><div class="fa-time">'+[0,15,30,45,60,75,90].filter(m=>m<=d.minute).map(m=>'<span>'+m+'′</span>').join("")+'</div></div>';
 }
 function coach(d,side,names){
  const own=d.teams[side],opp=d.teams[side==="home"?"away":"home"],good=[],fix=[],recommend=[];
  if(own.xg!=null&&opp.xg!=null){const diff=own.xg-opp.xg;if(diff>.25)good.push("상대보다 기대 득점이 "+fmt(diff,2)+" 높아 더 좋은 득점 기회를 만들었습니다.");else if(diff<-.25){fix.push("상대 기대 득점이 "+fmt(-diff,2)+" 높았습니다.");recommend.push("수비 간격을 좁히고 상대의 슈팅 공간을 먼저 제한해 보세요.");}else good.push("양 팀 기대 득점 차이가 "+fmt(Math.abs(diff),2)+"로 비슷했습니다.");}
  if(own.passRate!=null){if(own.passRate>=80)good.push("패스 성공률 "+own.passRate+"%로 연결이 안정적이었습니다.");else if(own.attempts>=10){fix.push("패스 성공률 "+own.passRate+"% ("+own.completed+"/"+own.attempts+")입니다.");recommend.push("가까운 지원을 늘리고 짧은 패스 중심의 전개를 검토하세요.");}}
  if(own.total>=4&&own.onTarget!=null&&pct(own.onTarget,own.total)<35){fix.push("유효 슈팅 "+own.onTarget+"/"+own.total+"회로 정확도가 낮았습니다.");recommend.push("무리한 중거리 슈팅보다 박스 안에서 마무리할 기회를 만들어 보세요.");}
  if(own.located.length>=5){const dominant=own.lanes.indexOf(Math.max(...own.lanes));if(own.lanes[dominant]/own.located.length>=.7){fix.push(["좌측","중앙","우측"][dominant]+"에서 전체 슈팅의 "+pct(own.lanes[dominant],own.located.length)+"%가 발생했습니다.");recommend.push("반대 측면이나 중앙을 활용해 공격 경로를 다변화해 보세요.");}}
  const item=(title,rows,fallback,cls)=>'<div class="fa-coach-item '+cls+'"><h4>'+title+'</h4><ul>'+((rows.length?rows:[fallback]).slice(0,3).map(x=>'<li>'+esc(x)+'</li>').join(""))+'</ul></div>';
  return '<div class="fa-coach-grid">'+item("잘한 점",good,"뚜렷한 우세 지표가 확인되지 않았습니다.","good")+item("개선할 점",fix,"현재 기록에서 뚜렷한 취약 지표는 확인되지 않았습니다.","fix")+item("다음 경기 제안",recommend,"현재 전술을 유지하며 다음 경기 데이터를 비교해 보세요.","next")+'</div>';
 }
 function statRow(label,h,a,format=v=>fmt(v)){
  const total=h!=null&&a!=null?h+a:0,div=total?h/total*100:0;
  return '<div class="fa-stat-row"><b>'+esc(format(h))+'</b><div><span>'+label+'</span><div class="fa-stat-bar"><i style="width:'+div+'%"></i><i style="width:'+(total?100-div:0)+'%"></i></div></div><b>'+esc(format(a))+'</b></div>';
 }
 function networkPitch(r,side,team,minute,resolve){
  const adjusted={...r,spatialMetrics:metricList(r,minute)},net=root.FIFOSTactics?.passNetwork(adjusted,side,adjusted.spatialMetrics.length);if(!net?.total)return empty("성공 패스 연결 위치 기록이 없습니다.");
  const map=new Map(net.nodes.map(p=>[p.id,p])),edges=net.edges.slice(0,12).filter(e=>map.has(e.from)&&map.has(e.to)),visible=new Set(edges.flatMap(e=>[e.from,e.to])),xy=p=>({x:3+99*clamp(p.x/100,0,1),y:3+62*clamp(p.y/100,0,1)}),max=edges[0]?.count||1;
  const links=edges.map(e=>{const a=xy(map.get(e.from)),b=xy(map.get(e.to));return '<path d="M'+a.x+' '+a.y+'L'+b.x+' '+b.y+'" stroke="#67b7d0" stroke-width="'+(.4+2.2*e.count/max)+'" opacity=".78"><title>'+esc(resolve(e.from)+" → "+resolve(e.to)+" · "+e.count+"회")+'</title></path>';}).join("");
  const nodes=net.nodes.filter(p=>visible.has(p.id)).map(p=>{const pt=xy(p),player=team?.players?.find(v=>v.id===p.id),num=player?.shirtNumber||String(p.id).split("-").at(-1).slice(-2);return '<g><title>'+esc(resolve(p.id)+" · "+p.touches+"회 관여")+'</title><circle cx="'+pt.x+'" cy="'+pt.y+'" r="2.3" fill="#eafaFF" stroke="#58a6c2" stroke-width=".4"/><text x="'+pt.x+'" y="'+(pt.y+.65)+'" font-size="2.1" text-anchor="middle" fill="#183447" font-weight="700">'+esc(num)+'</text></g>';}).join("");
  return pitch(links+nodes,"fa-pass-pitch",teamName(team,side)+" 실제 패스 연결")+'<div class="fa-top-links">'+edges.slice(0,3).map(e=>'<div><span>'+esc(resolve(e.from)+" → "+resolve(e.to))+'</span><b>'+e.count+'회</b></div>').join("")+'</div><small>성공 패스 '+net.total+'회 · 상위 12개 연결</small>';
 }
 const section=(title,sub,content)=>'<section class="fa-section"><div class="fa-section-head"><h4>'+title+'</h4>'+(sub?'<small>'+sub+'</small>':"")+'</div>'+content+'</section>';
 function render(r,side,h,a,minute=90,resolvePlayer,extra=""){
  const d=read(r,minute),names={home:teamName(h,"home"),away:teamName(a,"away")},teams={home:h,away:a},resolve=s=>id=>String(resolvePlayer?.(teams[s],id)||teams[s]?.players?.find(p=>p.id===id)?.nameKo||id),t=d.teams,own=t[side],opp=t[side==="home"?"away":"home"],peak=Math.max(1e-9,...S.flatMap(s=>density(t[s].cells).values));
  const kpi=(label,value,note)=>'<div><small>'+label+'</small><b>'+value+'</b><span>'+note+'</span></div>',xgdiff=own.xg!=null&&opp.xg!=null?own.xg-opp.xg:null;
  return '<section class="dash-card match-analysis-report fa-report"><div class="fa-heading"><h3>경기 분석 리포트</h3><small>'+minute+'분 경기 기록</small></div><div class="fa-kpis">'+kpi("기대 득점 차이",xgdiff==null?"—":(xgdiff>0?"+":"")+fmt(xgdiff,2),"우리 팀 기준")+kpi("유효 슈팅",fmt(own.onTarget)+(own.total!=null?' <small>/ '+own.total+'</small>':""),"전체 슈팅 대비")+kpi("점유율",own.possession==null?"—":own.possession+"%","우리 팀 평균")+kpi("패스 성공률",own.passRate==null?"—":own.passRate+"%",own.attempts?own.completed+" / "+own.attempts+"회":"패스 기록 없음")+'</div>'+
   section("경기 흐름","5분 구간별 xG",momentum(d,names))+
   section("팀 비교","홈 · 원정",'<div class="fa-compare-head"><b>'+esc(names.home)+'</b><b>'+esc(names.away)+'</b></div>'+statRow("기대 득점",t.home.xg,t.away.xg,v=>fmt(v,2))+statRow("슈팅",t.home.total,t.away.total)+statRow("유효 슈팅",t.home.onTarget,t.away.onTarget)+statRow("점유율",t.home.possession,t.away.possession,v=>v==null?"—":v+"%")+statRow("패스 성공률",t.home.passRate,t.away.passRate,v=>v==null?"—":v+"%")+statRow("태클",t.home.tackles,t.away.tackles)+statRow("가로채기",t.home.interceptions,t.away.interceptions))+
   section("활동 범위","실제 필드 선수 위치 표본",'<div class="fa-pair">'+S.map(s=>heatTeam(t[s],names[s],resolve(s),peak)).join("")+'</div><div class="fa-legend"><span>낮음</span><i></i><span>높음</span><small>위치 표본을 부드럽게 보간 · 공격 방향 통일</small></div>')+
   section("슈팅 분석","점 크기 = 기대 득점",'<div class="fa-pair">'+S.map(s=>shotTeam(t[s],names[s])).join("")+'</div><div class="fa-shot-legend"><span><i class="fa-gold"></i>득점</span><span><i class="fa-blue"></i>유효 슈팅</span><span><i class="fa-outline"></i>실패 / 차단</span></div>')+
   section("패스 네트워크","성공 패스 관여 위치",'<div class="fa-pair">'+S.map(s=>'<article>'+label(names[s])+networkPitch(r,s,teams[s],minute,resolve(s))+'</article>').join("")+'</div>')+
   section("수석코치 경기 분석","기록 기반 전술 제안",coach(d,side,names))+
   section("상대 지시 수행 기록","시뮬레이션 시간",'<div class="fa-orders">'+Object.entries({mark:"집중 마크",press:"강한 압박",foot:"약한 발 유도"}).map(([k,v])=>'<div><span>'+v+'</span><b>'+Math.round(own.orders[k]/10)+'초</b></div>').join("")+'</div>')+extra+'</section>';
 }
 if(typeof document!=="undefined")document.addEventListener("change",e=>{
  const select=e.target;if(!select.matches?.(".fa-player-heat"))return;
  const option=select.selectedOptions[0],team=select.closest(".fa-heat-team");if(!option||!team)return;
  const cells=option.dataset.cells.split(",").map(Number),peak=n(option.dataset.peak),image=team.querySelector(".fa-heat-image");
  if(image)image.setAttribute("href",heatURL(cells,peak));
  team.querySelector(".fa-heat-scale").textContent=peak?"양 팀 공통 밀도 기준":"선수 개인 최대 밀도 기준";
 });
 root.ForzaMatchAnalysis={read,density,render};
})(globalThis);
