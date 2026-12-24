"use strict";
(function(root){
 const W=1040,H=620,G={left:46,right:994,top:35,bottom:585},clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
 const validColor=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
 const color=t=>validColor(t?.crest?.primaryColor)?t.crest.primaryColor:validColor(t?.primaryColor)?t.primaryColor:"#24486c";
 const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
 function colors(home,away){const h=color(home),a=color(away),distance=Math.hypot(...rgb(h).map((v,i)=>v-rgb(a)[i]));return {home:h,away:distance<100?(rgb(h).reduce((n,v)=>n+v,0)>420?"#172a45":"#f3f6f9"):a};}
 function contrast(c){const [r,g,b]=rgb(c);return .299*r+.587*g+.114*b>155?"#102139":"#ffffff";}
 function seedNumber(s){let n=2166136261;for(const c of String(s)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return (n>>>0)/4294967296;}
 function team(s,side){return (side==="home")===s.ownHome?s.team:s.opponent;}
 function positions(s,side,minute,sourceMinute=minute){
  const tr=s.trace.findLast(x=>x.minute<=sourceMinute)||s.trace[0],ids=(side==="home"?tr.homeModel:tr.awayModel).map(x=>x.id),
  formation=s.fixture.report[side+"Formation"],slots=root.FIFOSLineup.slots(formation),shape=root.FIFOSLineup.F[formation],dir=(side==="home"?1:-1)*(minute>45?-1:1),t=team(s,side),by=new Map(t.players.map(p=>[p.id,p]));
  const removed=new Set((s.fixture.report.incidents||[]).filter(e=>e.side===side&&e.minute<=sourceMinute&&(e.type==="red"||e.type==="injury")).map(e=>e.playerId));
  return ids.map((id,i)=>{const p=by.get(id),slot=slots[i];if(!p||!slot||removed.has(id))return null;
   const row=slot.row,depth=row===0?.065:.22+(row-1)*(.47/Math.max(1,shape.length-2)),x=dir>0?depth:1-depth;
   const columns=shape[row].length,y=columns===1?.5:.18+slot.index/(columns-1)*.64;
   return {id,side,index:i,position:slot.position,number:p.shirtNumber??i+1,name:p.nameKo||p.name,x,y,dir};}).filter(Boolean);
 }
 function ordinaryBall(s,minute){const moved=Math.max(0,minute),pos=moved>0?(s.fixture.report.possessions?.[moved-1]??50):50,r=seedNumber(s.fixture.home+"|"+s.fixture.away+"|"+moved),side=r<pos/100?"home":"away",dir=(side==="home"?1:-1)*(moved>45?-1:1),x=clamp(.5+dir*(.11+.14*Math.sin(moved*1.33)),.12,.88),y=.5+.28*Math.sin(moved*1.71+1.7);return {x,y,side};}
 function eventPath(s,e){const dir=(e.side==="home"?1:-1)*(e.minute>45?-1:1),r=seedNumber(e.playerId+"|"+e.minute+"|"+e.type),shooter={x:dir>0?.80+r*.075:.20-r*.075,y:.31+r*.38},goalX=dir>0?1.006:-.006,goalY=.45+r*.10;
  const end=e.type==="goal"?{x:goalX,y:goalY}:e.type==="save"||e.type==="on-target"?{x:dir>0?.955:.045,y:goalY}:{x:goalX,y:r>.5?.71:.29};
  return {dir,shooter,end};}
 function frame(s,minute,event=null,progress=1){
  const m=clamp(minute,0,90),q=smooth(clamp(progress,0,1)),old=ordinaryBall(s,Math.max(0,m-1)),next=ordinaryBall(s,m),path=event?eventPath(s,event):null,side=event?.side||next.side,ball=path?(progress<.53?{x:lerp(old.x,path.shooter.x,smooth(progress/.53)),y:lerp(old.y,path.shooter.y,smooth(progress/.53))}:{x:lerp(path.shooter.x,path.end.x,smooth((progress-.53)/.47)),y:lerp(path.shooter.y,path.end.y,smooth((progress-.53)/.47))}):{x:lerp(old.x,next.x,q),y:lerp(old.y,next.y,q)};
  const sourceMinute=event?Math.max(0,m-1):m;
  const players=[...positions(s,"home",m,sourceMinute),...positions(s,"away",m,sourceMinute)].map(p=>{
   const keeper=p.position==="GK",key=seedNumber(p.id)*Math.PI*2,wave=Math.sin((m+q)*1.25+key),step=Math.cos((m+q)*.95+key);
   const isAtt=p.side===side,shift=keeper?.008:((ball.x-.5)*.17+(isAtt?.04*p.dir:-.03*p.dir)),x=clamp(p.x+shift+wave*(keeper?.003:.024),.04,.96),y=clamp(p.y+(ball.y-.5)*(keeper?.13:.20)+step*(keeper?.012:.036),.055,.945);
   if(path&&p.id===event.playerId){const k=smooth(clamp(progress/.53,0,1));return {...p,x:lerp(x,path.shooter.x,k),y:lerp(y,path.shooter.y,k),active:true};}
   if(path&&p.id===event.keeperId){const k=smooth(clamp((progress-.35)/.65,0,1));return {...p,x:lerp(x,path.dir>0?.955:.045,k),y:lerp(y,clamp(path.end.y,.44,.56),k),active:true};}
   return {...p,x,y,active:false};
  });
  return {minute:m,players,ball:{...ball,side},event,eventProgress:progress,colors:colors(team(s,"home"),team(s,"away"))};
 }
 function xy(p){return [G.left+p.x*(G.right-G.left),G.top+p.y*(G.bottom-G.top)];}
 function draw(ctx,model){
  ctx.clearRect(0,0,W,H);ctx.fillStyle="#12372d";ctx.fillRect(0,0,W,H);
  const fieldW=G.right-G.left,fieldH=G.bottom-G.top;ctx.fillStyle="#2b7254";ctx.fillRect(G.left,G.top,fieldW,fieldH);
  for(let i=0;i<12;i++){ctx.fillStyle=i%2===0?"#ffffff08":"#00000009";ctx.fillRect(G.left+i*fieldW/12,G.top,fieldW/12,fieldH);}
  ctx.strokeStyle="#d8efdfb7";ctx.lineWidth=1.8;ctx.strokeRect(G.left,G.top,fieldW,fieldH);ctx.beginPath();ctx.moveTo(W/2,G.top);ctx.lineTo(W/2,G.bottom);ctx.stroke();ctx.beginPath();ctx.arc(W/2,H/2,75,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#d8efdf";ctx.beginPath();ctx.arc(W/2,H/2,3,0,Math.PI*2);ctx.fill();
  for(const dir of [1,-1]){const x=dir===1?G.left:G.right,sign=dir;ctx.strokeStyle="#d8efdfb7";ctx.strokeRect(Math.min(x,x+sign*150),H/2-151,150,302);ctx.strokeRect(Math.min(x,x+sign*54),H/2-72,54,144);ctx.fillStyle="#d8efdf";ctx.beginPath();ctx.arc(x+sign*105,H/2,2.8,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#cfe6d8";ctx.lineWidth=2.5;ctx.strokeRect(Math.min(x,x-sign*22),H/2-42,22,84);ctx.lineWidth=.7;ctx.strokeStyle="#d6e8de55";for(let i=1;i<6;i++){ctx.beginPath();ctx.moveTo(x,H/2-42+i*14);ctx.lineTo(x-sign*22,H/2-42+i*14);ctx.stroke();}for(let i=1;i<3;i++){ctx.beginPath();ctx.moveTo(x-sign*i*7,H/2-42);ctx.lineTo(x-sign*i*7,H/2+42);ctx.stroke();}}
  const [bx,by]=xy(model.ball);if(model.event&&model.eventProgress>.53){const p=eventPath({},{...model.event}),[sx,sy]=xy(p.shooter);ctx.strokeStyle="#ffffffb0";ctx.lineWidth=2.5;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(bx,by);ctx.stroke();ctx.setLineDash([]);}
  for(const p of model.players){const [x,y]=xy(p),c=model.colors[p.side];ctx.fillStyle="#071d1770";ctx.beginPath();ctx.ellipse(x+2,y+5,14,10,0,0,Math.PI*2);ctx.fill();if(p.active){ctx.strokeStyle="#ffec98";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,20,0,Math.PI*2);ctx.stroke();}
   ctx.fillStyle=c;ctx.strokeStyle=p.side==="home"?"#ffffff":"#c2d6e5";ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(x,y,14.5,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=contrast(c);ctx.font="bold 13px Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(p.number),x,y+.5);
   if(p.active){ctx.font="bold 12px Arial,sans-serif";const label=String(p.name).slice(0,18),width=Math.min(150,ctx.measureText(label).width+12);ctx.fillStyle="#142439de";ctx.fillRect(x-width/2,y+21,width,19);ctx.fillStyle="#fff";ctx.fillText(label,x,y+30);}
  }
  ctx.fillStyle="#071d1766";ctx.beginPath();ctx.ellipse(bx+2,by+4,6,4,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.strokeStyle="#243449";ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(bx,by,6,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#243449";ctx.beginPath();ctx.arc(bx,by,2.1,0,Math.PI*2);ctx.fill();
 }
 function mount(canvas,onSelect){
  const ctx=canvas?.getContext?.("2d");if(!ctx)return null;canvas.width=W;canvas.height=H;let raf=null,last=null,stopped=false,current=null;
  const reduce=root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,now=()=>root.performance?.now?.()??Date.now(),request=fn=>root.requestAnimationFrame(fn),cancel=id=>root.cancelAnimationFrame(id);
  function render(s,m,e,q){current=frame(s,m,e,q);last=s;draw(ctx,current);}
  function stop(){if(raf!==null){cancel(raf);raf=null;}}
  function play(s,events=[],speed=1,onEvent=()=>{}){
   stop();if(stopped)return 0;const scenes=events.length?events:[null],durations=scenes.map(e=>reduce?0:(e?.type==="goal"?1350:e?950:500)/speed),total=durations.reduce((a,b)=>a+b,0);let start=now(),index=-1;
   function tick(ts){if(stopped)return;let elapsed=Math.max(0,ts-start),i=0;while(i<scenes.length-1&&elapsed>=durations[i]){elapsed-=durations[i];i++;}if(i!==index){index=i;onEvent(scenes[i]);}const q=durations[i]?clamp(elapsed/durations[i],0,1):1;render(s,s.minute,scenes[i],q);if(i===scenes.length-1&&q>=1){raf=null;return;}raf=request(tick);}
   if(reduce||!root.requestAnimationFrame){const e=scenes.at(-1);onEvent(e);render(s,s.minute,e,1);return 0;}
   tick(start);return total;
  }
  function select(e){if(!current||!last||!onSelect)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height,own=last.ownHome?"home":"away",target=current.players.filter(p=>p.side===own).map(p=>({p,d:Math.hypot(x-xy(p)[0],y-xy(p)[1])})).sort((a,b)=>a.d-b.d)[0];if(target&&target.d<26)onSelect(target.p.id);}
  canvas.addEventListener("click",select);
  return {play,show(s){stop();render(s,s.minute,null,1);},destroy(){stop();stopped=true;canvas.removeEventListener("click",select);}};
 }
 root.FIFOSPitch={frame,mount,colors,eventPath};
})(globalThis);
