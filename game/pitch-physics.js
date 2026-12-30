"use strict";
(function(root){
 // Continuous 105 x 68 metre pitch, deterministic 25 Hz simulation.
 // The career report remains authoritative for official scoring/referee events.
 const L=105,W=68,DT=.04,DRAG=2.25,MAX_SPEED=29,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const hash=s=>{let n=2166136261;for(const c of String(s)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return (n>>>0)/4294967296;};
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),unit=(x,y)=>{const d=Math.hypot(x,y)||1;return {x:x/d,y:y/d};};
 const role={
  keeper:{push:.02,drop:.03,range:8},centreback:{push:.17,drop:.25,range:13},fullback:{push:.32,drop:.31,range:18},
  anchor:{push:.25,drop:.34,range:17},midfield:{push:.39,drop:.37,range:20},creator:{push:.44,drop:.29,range:21},
  wing:{push:.46,drop:.28,range:24},striker:{push:.43,drop:.21,range:22}
 };
 const metres=p=>({x:p.x*L,y:p.y*W});
 const normalized=p=>({x:p.x/L,y:p.y/W});
 const closest=(ps,b)=>ps.reduce((best,p)=>!best||dist(p,b)<dist(best,b)?p:best,null);
 const enemy=(s,p)=>s.players.filter(q=>q.side!==p.side);
 const pressure=(s,p)=>dist(closest(enemy(s,p),p)||{x:-100,y:-100},p);
 function create(base,previous,config={}){
  const old=new Map((previous?.players||[]).map(p=>[p.id,p])),same=previous&&(previous.minute>45)===(config.minute>45);
  const roster=base.map(p=>{
   const a=metres(p),q=same&&old.get(p.id),pos=q?metres(q):a;
   return {...p,...pos,ax:a.x,ay:a.y,vx:q?.vx||0,vy:q?.vy||0,tx:pos.x,ty:pos.y,
    reaction:.12+hash(p.id+"reaction")*.28,think:hash(p.id+"think")*.30,hold:0,job:"shape",
    speed:clamp(3.9+(p.pace||70)*.040,4.9,8.1)*(.72+.28*(p.stamina||100)/100)};
  });
  const pball=same&&previous.ball,b=pball?metres(pball):{x:L/2,y:W/2},owner=roster.find(p=>p.id===pball?.carrierId);
  const initial=!pball?closest(roster.filter(p=>p.side===(config.side||"home")&&p.group!=="keeper"),b):null;
  const carrier=owner||initial;
  const state={players:roster,ball:{...b,vx:pball?.vx||0,vy:pball?.vy||0,z:pball?.z||0,vz:pball?.vz||0,owner:carrier?.id||null,
    side:carrier?.side||pball?.side||config.side||"home",last:carrier?.id||pball?.last||null,receiver:pball?.receiver||null,lock:0,
    origin:pball?.origin||null,flight:pball?.flight||null},time:0,minute:config.minute||0,seed:config.seed||"pitch",
    phase:carrier?"볼 소유":"루즈볼",restart:0,stats:{passes:0,completed:0,interceptions:0,recoveries:0,tackles:0,restarts:0},script:null};
  if(carrier)attach(state,carrier);
  return state;
 }
 function attach(s,p){
  const b=s.ball,ux=Math.abs(p.vx)+Math.abs(p.vy)>.25?unit(p.vx,p.vy):{x:p.dir,y:0};
  b.x=clamp(p.x+ux.x*.75,.4,L-.4);b.y=clamp(p.y+ux.y*.65,.4,W-.4);
  b.vx=p.vx;b.vy=p.vy;b.z=0;b.vz=0;b.owner=p.id;b.side=p.side;b.last=p.id;b.flight=null;b.receiver=null;b.origin=null;
 }
 function take(s,p,kind){
  const b=s.ball,from=b.side,wasPass=b.flight==="pass";
  if(wasPass&&from===p.side)s.stats.completed++;
  if(from!==p.side){if(kind==="tackle")s.stats.tackles++;else s.stats.interceptions++;}
  else if(!wasPass)s.stats.recoveries++;
  attach(s,p);p.hold=.35+hash(p.id+"hold")*.45;b.lock=.25;
  s.phase=kind==="tackle"?"태클 · 소유권 전환":from!==p.side?"인터셉트":wasPass?"패스 연결":"볼 회수";
 }
 function kick(s,p,target,kind="pass",receiver=null,seconds=null,loft=false){
  const b=s.ball,dx=target.x-b.x,dy=target.y-b.y,d=Math.hypot(dx,dy),u=unit(dx,dy),
   v=seconds?d/seconds+DRAG*seconds/2:kind==="shot"?clamp(d*1.1+13,19,MAX_SPEED):clamp(Math.sqrt(2*DRAG*d)+4.0,7,24);
  b.vx=u.x*v;b.vy=u.y*v;b.owner=null;b.last=p.id;b.side=p.side;b.receiver=receiver?.id||null;
  b.z=0;b.vz=loft?Math.min(5.2,1.6+d*.075):0;b.lock=.18;b.origin={x:b.x,y:b.y};b.flight=kind;
  if(kind==="pass")s.stats.passes++;
  s.phase=kind==="shot"?"슈팅":loft?"롱패스":"패스 전개";
 }
 function laneClear(s,p,target){
  const dx=target.x-p.x,dy=target.y-p.y,d2=dx*dx+dy*dy||1;let clearance=12;
  for(const q of enemy(s,p)){
   const t=clamp(((q.x-p.x)*dx+(q.y-p.y)*dy)/d2,.05,.98);
   clearance=Math.min(clearance,Math.hypot(q.x-p.x-dx*t,q.y-p.y-dy*t));
  }
  return clearance;
 }
 function choosePass(s,p){
  const t=p.tactics||{},max=t.passing==="short"?24:t.passing==="direct"?54:37,near=pressure(s,p);let best=null;
  for(const q of s.players){
   if(q.id===p.id||q.side!==p.side||q.group==="keeper"&&p.group!=="centreback")continue;
   const d=dist(p,q);if(d<4||d>max)continue;
   const lead={x:clamp(q.x+q.vx*.26,1,L-1),y:clamp(q.y+q.vy*.26,1,W-1)};
   const clear=laneClear(s,p,lead),open=pressure(s,q),forward=(q.x-p.x)*p.dir;
   const score=clear*1.12+Math.min(13,open)*.74+forward*(t.passing==="direct"?.30:.18)-d*.14+(near<5&&d<16?2:0)+hash(s.seed+p.id+q.id+Math.floor(s.time*3))*1.6;
   if(!best||score>best.score)best={q,lead,score,clear,d};
  }return best;
 }
 function assignments(s){
  const b=s.ball,carrier=s.players.find(p=>p.id===b.owner),side=carrier?.side||b.side;
  const pressers=new Map(),support=new Map(),chasers=new Map();
  for(const team of ["home","away"]){
   const candidates=s.players.filter(p=>p.side===team&&p.group!=="keeper").sort((a,c)=>dist(a,b)-dist(c,b));
   if(!carrier){const expected=s.players.find(p=>p.id===b.receiver&&p.side===team);
    const prediction={x:clamp(b.x+b.vx*.35,1,L-1),y:clamp(b.y+b.vy*.35,1,W-1)};
    const nearest=candidates.slice().sort((a,c)=>dist(a,prediction)-dist(c,prediction))[0];
    chasers.set(team,expected&&dist(expected,prediction)<20?expected:nearest);}
   if(carrier&&team!==side){
    const near=candidates.filter(p=>dist(p,b)<(p.tactics?.pressing==="high"?30:p.tactics?.pressing==="low"?9:22));
    const pick=near.sort((a,c)=>(dist(a,b)+(a.group==="centreback"?4:0))-(dist(c,b)+(c.group==="centreback"?4:0)))[0];
    if(pick)pressers.set(team,pick);
    // Close the inside passing lane without pulling a second centre-back out.
    if(pick?.tactics?.pressing==="high"){
     const second=near.find(q=>q!==pick&&q.group!=="centreback"&&dist(q,b)<19);
     if(second)support.set(team,second);
    }
   }
  }return {carrier,side,pressers,support,chasers};
 }
 function target(s,p,a){
  const b=s.ball,t=p.tactics||{},r=role[p.group]||role.midfield,own=p.side===a.side,depth=p.dir>0?b.x:L-b.x,baseDepth=p.dir>0?p.ax:L-p.ax;
  const line=t.line==="high"?6:t.line==="deep"?-6:0,wide=t.width==="wide"?1.16:t.width==="narrow"?.84:1;
  const bias=clamp((depth-50)*(own?r.push:r.drop),-16,19),x=p.dir>0?baseDepth+bias+line:L-baseDepth-bias-line;
  let y=W/2+(p.ay-W/2)*wide+(b.y-W/2)*(own?.12:.25),tx=x,ty=y,job="shape";
  const script=s.script;
  if(script){
   if(p.id===script.shooter.id&&!script.shot){return {x:script.spot.x-p.dir*.8,y:script.spot.y,job:"shot"};}
   if(script.keeper?.id===p.id){const end=script.target;return {x:script.keeperX,y:script.shot?end.y+(script.event.type==="goal"?2.2:0):W/2,job:"keeper"};}
   if(script.penalty&&!script.shot)return {x:p.ax,y:p.ay,job:"set piece"};
  }
  if(p.group==="keeper"){
   const goal=p.dir>0?0:L,advance=clamp((depth-7)*.105,2,9);
   tx=goal+p.dir*advance;ty=clamp(W/2+(b.y-W/2)*.22,25,43);job="keeper";
   if(!a.carrier&&dist(p,b)<5&&b.z<1.5){tx=b.x;ty=b.y;job="recover";}
  }else if(a.carrier?.id===p.id){
   const nearest=closest(enemy(s,p),p),avoid=nearest&&dist(nearest,p)<6?(p.y>nearest.y?1:-1):0;
   tx=clamp(p.x+p.dir*(p.group==="centreback"?7:10),3,L-3);ty=clamp(p.y+avoid*4+(W/2-p.y)*.08,4,W-4);job="dribble";
  }else if(a.chasers.get(p.side)?.id===p.id&&!a.carrier){
   tx=clamp(b.x+b.vx*.24,1,L-1);ty=clamp(b.y+b.vy*.24,1,W-1);job=p.id===b.receiver?"receive":"recover";
  }else if(a.pressers.get(p.side)?.id===p.id&&a.carrier){
   tx=b.x+p.dir*.35;ty=b.y;job="press";
  }else if(a.support.get(p.side)===p){
   tx=b.x-p.dir*2.4;ty=b.y+(b.y<W/2?2.6:-2.6);job="screen";
  }else if(!own){
   // Each defender selects his own nearby threat, instead of all pursuing the ball.
   const threats=enemy(s,p).filter(q=>q.group!=="keeper"&&dist(q,{x:tx,y:ty})<r.range*.72);
   const mark=closest(threats,{x:tx,y:ty});
   if(mark){tx=tx*.59+(mark.x-p.dir*2.1)*.41;ty=ty*.58+mark.y*.42;job="mark";}
  }else{
   // Off-ball support, different depth and lane for each role and player.
   const lane=p.ay<W/2?-1:1,run=(p.group==="wing"||p.group==="striker")&&depth>39&&hash(s.seed+p.id+Math.floor(s.time/2.5))>.46;
   if(run){tx+=p.dir*(4+hash(p.id)*5);ty+=lane*2;job="run";}
   else if(dist(p,b)<r.range&&p.group!=="centreback"){tx=tx*.69+(b.x-p.dir*(p.group==="anchor"?8:2))* .31;ty=ty*.71+clamp(b.y+lane*9,5,W-5)*.29;job="support";}
  }
  return {x:clamp(tx,2,L-2),y:clamp(ty,2,W-2),job};
 }
 // Cancel an obsolete chase immediately. Brake with the normal acceleration
 // limit and wait for this player's next reaction to choose a new target.
 function dropPressure(p){
  p.job="shape";p.tx=p.x;p.ty=p.y;
 }
 function move(s,p,dt,a){
  p.think-=dt;p.hold=Math.max(0,p.hold-dt);
  if(p.job==="press"&&a.pressers.get(p.side)!==p||p.job==="screen"&&a.support.get(p.side)!==p)
   dropPressure(p);
  if(p.think<=0){
   const next=target(s,p,a);p.tx=next.x;p.ty=next.y;p.job=next.job;p.think+=p.reaction;
   if(a.carrier?.id===p.id&&!s.script&&!p.hold&&s.ball.lock<=0){
    const pass=choosePass(s,p),near=pressure(s,p),tempo=p.tactics?.tempo==="fast"?.15:p.tactics?.tempo==="slow"?.85:.42;
    if(pass&&(near<5||p.group==="keeper"||p.x<5||p.x>L-5||pass.score>7&&hash(s.seed+p.id+Math.floor(s.time*4))>tempo)){
     kick(s,p,pass.lead,"pass",pass.q,null,pass.d>34&&pass.clear<2.5);p.hold=.62;
    }
   }
  }
  const d=dist(p,{x:p.tx,y:p.ty}),u=unit(p.tx-p.x,p.ty-p.y),urgent=["dribble","press","screen","recover","receive","run","shot"].includes(p.job);
  let max=p.speed*(urgent?1:p.job==="keeper"?.5:.58),v=Math.min(max,Math.sqrt(Math.max(0,d-.4)*5));
  if(d<.62)v=0;
  let vx=u.x*v,vy=u.y*v;
  // Soft local collision avoidance: no global synchronized spread or teleport.
  for(const q of s.players){if(q===p)continue;const dx=p.x-q.x,dy=p.y-q.y,sep=Math.hypot(dx,dy);
   if(sep<3.15&&sep>1e-4){const strength=(3.15-sep)*1.75*(q.side===p.side?1:.65);vx+=dx/sep*strength;vy+=dy/sep*strength;}
  }
  const desire=Math.hypot(vx,vy);if(desire>max){vx*=max/desire;vy*=max/desire;}
  const delta=unit(vx-p.vx,vy-p.vy),acc=Math.min(Math.hypot(vx-p.vx,vy-p.vy),(urgent?5.5:4.0)*dt);
  p.vx+=delta.x*acc;p.vy+=delta.y*acc;
  p.x=clamp(p.x+p.vx*dt,1,L-1);p.y=clamp(p.y+p.vy*dt,1,W-1);
 }
 function restart(s){
  const b=s.ball,side=b.side==="home"?"away":"home",x=clamp(b.x,2,L-2),y=clamp(b.y,2,W-2),receiver=closest(s.players.filter(p=>p.side===side),{x,y});
  if(!receiver)return;
  // Restart at a legal, stationary location once the taker has reached it.
  b.x=x;b.y=y;b.vx=0;b.vy=0;b.z=0;b.vz=0;b.owner=null;b.side=side;b.lock=.10;b.receiver=receiver.id;b.flight=null;b.origin=null;
  s.restart=.35;s.stats.restarts++;s.phase="아웃 오브 플레이 · 재개";
 }
 function advanceBall(s,dt){
  const b=s.ball;b.lock=Math.max(0,b.lock-dt);
  if(s.restart>0){s.restart=Math.max(0,s.restart-dt);return;}
  const owner=s.players.find(p=>p.id===b.owner);
  if(owner){
   attach(s,owner);
   if(!s.script&&b.lock<=0){
    const tackler=closest(enemy(s,owner),b);
    if(tackler&&tackler.group!=="keeper"&&dist(tackler,b)<1.38&&tackler.hold<=0&&
       hash(s.seed+tackler.id+owner.id+Math.floor(s.time*5))<.32){take(s,tackler,"tackle");owner.hold=.9;}
   }return;
  }
  const ox=b.x,oy=b.y,speed=Math.hypot(b.vx,b.vy),friction=b.z>.05?.35:DRAG,u=unit(b.vx,b.vy),next=Math.max(0,speed-friction*dt);
  b.x+=u.x*(speed+next)*.5*dt;b.y+=u.y*(speed+next)*.5*dt;b.vx=u.x*next;b.vy=u.y*next;
  if(b.z>0||b.vz>0){b.z+=b.vz*dt-4.905*dt*dt;b.vz-=9.81*dt;if(b.z<0){b.z=0;b.vz=Math.abs(b.vz)>2?-b.vz*.24:0;}}
  if(s.script)return; // official highlight cannot produce a conflicting score
  if(b.x<0||b.x>L||b.y<0||b.y>W){restart(s);return;}
  if(b.lock>0||b.z>1.35)return;
  const dx=b.x-ox,dy=b.y-oy,len=dx*dx+dy*dy||1;
  const hits=s.players.map(p=>{const t=clamp(((p.x-ox)*dx+(p.y-oy)*dy)/len,0,1);return {p,t,d:Math.hypot(p.x-ox-dx*t,p.y-oy-dy*t)};})
   .filter(h=>h.d<(h.p.group==="keeper"?1.55:1.12)&&!(h.p.id===b.last&&b.flight&&speed>3)).sort((a,c)=>a.t-c.t||a.d-c.d);
  if(hits.length){const p=hits[0].p;if(speed<24||p.group==="keeper"||p.id===b.receiver)take(s,p,"touch");
   else{b.vx*=.58;b.vy*=.58;b.lock=.15;s.phase="볼 경합";}}
 }
 function step(s,dt=DT){
  s.time+=dt;
  const a=assignments(s);
  for(const p of s.players)move(s,p,dt,a);
  advanceBall(s,dt);
  // A pass or tackle can remove the carrier during this very step.
  if(a.carrier&&s.ball.owner!==a.carrier.id)
   for(const p of s.players)if(p.job==="press"||p.job==="screen")dropPressure(p);
  return s;
 }
 function snapshot(s){
  const b=s.ball,owner=s.players.find(p=>p.id===b.owner);
  return {players:s.players.map(({ax,ay,tx,ty,think,reaction,hold,speed,job,...p})=>({...p,...normalized(p),motion:job,active:p.id===b.owner||!!(s.script?.shot&&p.id===s.script.shooter.id)})),
   ball:{...normalized(b),side:b.side,carrierId:b.owner,vx:b.vx,vy:b.vy,z:b.z,vz:b.vz,last:b.last,receiver:b.receiver,flight:b.flight,origin:b.origin,height:b.z*5},
   phase:s.phase,trail:b.flight&&b.origin?{...normalized(b.origin),shot:b.flight==="shot"}:null,stats:{...s.stats}};
 }
 // A recorded official event is a highlight cut, not a second score generator.
 // All agents continue their local movement; the official shot uses actual ball velocity.
 function setupHighlight(scene,base){
  const event=scene.event,penalty=event.restart==="penalty",stages=scene.stages,shotIndex=stages.findIndex(p=>p.kind==="shot"),pose=stages[Math.max(0,shotIndex-1)],
   result=stages[shotIndex],shooter=pose.players.find(p=>p.id===event.playerId)||pose.players.find(p=>p.side===event.side&&p.group==="striker"),
   keeper=pose.players.find(p=>p.id===event.keeperId)||pose.players.find(p=>p.side!==event.side&&p.group==="keeper");
  if(!shooter||!result)return null;
  const spot=penalty?metres(pose.ball):metres(shooter),target=metres(result.ball),seconds=penalty?6.4:event.type==="goal"?7.2:6.4;
  // Cut into the attacking third at the beginning of a report-driven highlight.
  const seed=stages[Math.max(0,shotIndex-2)],lineup=seed.players.map(p=>p.id===shooter.id?{...p,x:(spot.x-shooter.dir*(penalty?2.6:3.2))/L,y:spot.y/W}:p),
   initial={minute:scene.minute,players:lineup,ball:{x:spot.x/L,y:spot.y/W,side:event.side,carrierId:penalty?null:shooter.id}},
   state=create(base,initial,{minute:scene.minute,side:event.side,seed:scene.minute+"|"+event.playerId});
  if(penalty){state.ball.owner=null;state.ball.x=spot.x;state.ball.y=spot.y;state.ball.vx=0;state.ball.vy=0;}
  const keeperX=keeper?metres(keeper).x:target.x;
  const launchAt=seconds*scene.outcomeAt-.94;
  state.script={event,penalty,shooter,keeper,spot,target,keeperX,launchAt,finishAt:seconds*scene.outcomeAt,shot:false,finished:false};
  if(penalty)for(const p of state.players){p.ax=p.x;p.ay=p.y;}
  state.phase=penalty?"페널티킥 준비":"공격 전개";
  return {state,seconds};
 }
 function sequence(scene,base,previous){
  const highlight=scene.event?setupHighlight(scene,base):null;
  const s=highlight?.state||create(base,previous,{minute:scene.minute,side:scene.stages[0].ball.side,seed:scene.minute+"|"+base.map(p=>p.id).join("|")});
  const seconds=highlight?.seconds||5.0,frames=[snapshot(s)],n=Math.ceil(seconds/DT);
  for(let i=1;i<=n;i++){
   const script=s.script;
   if(script&&!script.shot&&s.time+DT>=script.launchAt){
    const p=s.players.find(p=>p.id===script.shooter.id);
    if(p){if(!script.penalty)attach(s,p);
     const duration=Math.max(.25,script.finishAt-s.time);kick(s,p,script.target,"shot",null,duration,false);
     script.shot=true;}
   }
   step(s,Math.min(DT,seconds-(i-1)*DT));
   if(script?.shot&&!script.finished&&s.time+1e-7>=script.finishAt){
    script.finished=true;const b=s.ball;b.x=script.target.x;b.y=script.target.y;b.vx=b.vy=b.vz=b.z=0;b.flight=null;b.origin=null;
    if(script.event.type==="save"||script.event.type==="on-target"){
     const keeper=s.players.find(p=>p.id===script.keeper?.id);if(keeper)attach(s,keeper);s.phase="골키퍼 선방";
    }else s.phase=script.event.type==="goal"?"GOAL!":"골문을 벗어납니다";
   }
   // The ball remains at the settled shot outcome until the official restart.
   if(script?.finished&&script.event.type==="goal")s.phase="득점 세리머니";
   frames.push(snapshot(s));
  }
  if(scene.event?.type==="goal"||scene.event?.type==="miss"){
   const end=scene.stages.at(-1),reset=create(base,{minute:scene.minute,players:end.players,ball:end.ball},{minute:scene.minute,side:end.ball.side,seed:s.seed});
   reset.phase=end.label;const f=snapshot(reset);f.stats={...s.stats};frames[frames.length-1]=f;
  }
  return {frames,seconds,stats:{...s.stats},cut:!!highlight,step:DT};
 }
 function sample(sequence,q){
  const fs=sequence.frames,x=clamp(q,0,1)*(fs.length-1),i=Math.floor(x),a=fs[i],b=fs[Math.min(i+1,fs.length-1)],t=x-i;
  if(!t)return a;
  if(i===fs.length-2&&b.phase.includes("준비")&&a.phase!==b.phase)return a; // restart is a cut, not a teleporting pan
  const players=a.players.map((p,j)=>{const v=b.players[j]||p;return {...p,x:p.x+(v.x-p.x)*t,y:p.y+(v.y-p.y)*t};}),
   ball={...a.ball,x:a.ball.x+(b.ball.x-a.ball.x)*t,y:a.ball.y+(b.ball.y-a.ball.y)*t,height:a.ball.height+(b.ball.height-a.ball.height)*t};
  return {...a,players,ball};
 }
 root.FIFOSPitchPhysics={create,step,snapshot,sequence,sample,choosePass,DT,DRAG};
})(typeof window!=="undefined"?window:globalThis);
