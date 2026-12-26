"use strict";
(function(root){
 // Coordinates in the choreography are metres. The simulation stays on the
 // first restart sample until the official releases the kicker.
 const W=105,H=68,clamp=t=>Math.max(0,Math.min(1,t)),mix=(a,b,t)=>a+(b-a)*t;
 const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
 const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*ease(t);
 const metres=p=>({x:p.x*W,y:p.y*H});
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const angle=(a,b,fallback)=>dist(a,b)<.01?fallback:Math.atan2(b.x-a.x,b.y-a.y);
 const offset=(p,yaw,d)=>({x:p.x+d*Math.sin(yaw),y:p.y+d*Math.cos(yaw)});
 const labels={approach:"페널티킥 선언",pickup:"페널티킥 준비",carry:"페널티킥 준비",place:"공 배치",retreat:"도움닫기 준비",wait:"주심 신호 대기",signal:"주심 휘슬"};
 function locate(s,event){
  if(!s.frames||event.type!=="penalty")return null;
  // A whistle can precede the restart in the next packet, even in added time.
  for(let minute=event.minute;minute<=event.minute+1;minute++){
   const frames=s.frames[minute-1],steps=frames?.at(-1)?.step;
   if(!steps||minute===46&&event.minute===45)break;
   for(const frame of frames){
    const progress=frame.step/steps;
    if(minute===event.minute&&progress+1e-7<event.at)continue;
    if(frame.restart?.kind==="penalty"&&frame.restart.takerId===event.playerId)
     return {event,minute,progress,steps};
   }
  }
  return null;
 }
 // Short acceleration and braking ramps with an even stride in between.
 function walk(p,a,b,t,ms){
  const r=.21,d=Math.min(t,1-t),u=d<r?d*d/(2*r):d-r/2;
  const f=t<.5?u/(1-r):1-u/(1-r),v=Math.min(1,d/r)*1000/(ms*(1-r));
  p.x=mix(a.x,b.x,f)/W;p.y=mix(a.y,b.y,f)/H;
  p.vx=(b.x-a.x)*v/W;p.vy=(b.y-a.y)*v/H;
 }
 function create(s,pending){
  const {event,minute,progress,steps}=pending;
  const frame=q=>root.FIFOSPitch.spatialFrame(s,minute,q);
  const prior=progress>0?frame(progress-.01/steps):root.FIFOSPitch.spatialFrame(s,minute-1,1);
  const end=frame(Math.min(1,progress+.00001/steps));
  const takerId=event.playerId,runner=end.players.find(p=>p.id===takerId);
  const prev=new Map(prior.players.map(p=>[p.id,p]));
  if(!runner||!prev.has(takerId)||end.restart?.kind!=="penalty")return null;
  const spot=metres(end.ball),dir=spot.x>W/2?1:-1,forward=dir*Math.PI/2;
  const ball=metres(prior.ball),back=metres(runner),start=metres(prev.get(takerId));
  const pickupYaw=angle(start,ball,forward),pickup=offset(ball,pickupYaw,-.54);
  // In a wide shot the designated taker may still be at halfway. Join
  // his final strides at the foul, keeping the ball where play stopped.
  const approach=dist(start,pickup)>7?offset(pickup,pickupYaw,-7):start;
  const place=offset(spot,forward,-.54),carryYaw=angle(pickup,place,forward);
  const timings={approach:Math.max(660,dist(approach,pickup)*200),pickup:1080,
   carry:Math.max(720,dist(pickup,place)*305),place:1130,retreat:1330,wait:520,signal:820};
  const durationMs=Object.values(timings).reduce((n,v)=>n+v,0);
  const ref={x:spot.x-dir*2.6,y:spot.y-5.6};
  const refStart=prior.official?metres(prior.official):{...ref};
  if(dist(refStart,ref)>10)Object.assign(refStart,offset(ref,angle(ref,refStart,-forward),10));
  // Clear the area while the ball is collected. Separate the two opponents
  // at the foul even if their recorded positions were almost identical.
  const moves=new Map(),line=[];
  for(const p of end.players){
   if(p.id===takerId)continue;
   const a=metres(prev.get(p.id)||p),b=metres(p);
   if(p.row&&dir*(b.x-spot.x)>-9.5&&Math.abs(b.y-34)<21){
    b.x=spot.x-dir*9.6;
    while(line.some(q=>dist(q,b)<1.55))b.x-=dir*1.6;
    line.push(b);
   }
   moves.set(p.id,{a,b,ms:Math.min(durationMs-1350,Math.max(650,dist(a,b)*215))});
  }
  const scene={...pending,takerId,dir,forward,spot,ball,approach,pickup,pickupYaw,carryYaw,place,back,
   ref,refStart,moves,end,timings,durationMs,elapsedMs:0};
  advance(scene,0);
  return scene;
 }
 function advance(scene,dt){
  scene.elapsedMs=Math.min(scene.durationMs,scene.elapsedMs+dt);
  let left=scene.elapsedMs;
  for(const phase in scene.timings){
   const ms=scene.timings[phase];
   if(left<ms||phase==="signal"){
    scene.phase=phase;scene.phaseT=clamp(left/ms);scene.label=labels[phase];break;
   }
   left-=ms;
  }
  return scene.elapsedMs>=scene.durationMs;
 }
 function sample(scene){
  const {end,takerId,dir,forward,spot,approach,pickup,pickupYaw,carryYaw,place,back,ref,refStart,
   phase,phaseT:t,elapsedMs:ms,timings}=scene;
  const official={spotX:spot.x/W,point:0,whistle:0};
  walk(official,refStart,ref,clamp(ms/3000),3000);
  const players=end.players.map(p=>{
   const q={...p,active:p.id===takerId};
   const move=scene.moves.get(p.id);
   if(move)walk(q,move.a,move.b,clamp(ms/move.ms),move.ms);
   return q;
  });
  const taker=players.find(p=>p.id===takerId);
  let yaw=forward,crouch=0,hold=0,grip=0;
  const ball={...end.ball,carrierId:null,visibility:1,height:0};
  if(phase==="approach"||phase==="pickup"){
   walk(taker,approach,pickup,phase==="approach"?t:1,timings.approach);
   yaw=pickupYaw;
   if(phase==="pickup"){
    hold=ease((t-.44)/.46);grip=ease(t/.39);crouch=ease(t/.41)-hold;
    yaw=turn(yaw,carryYaw,(t-.77)/.42);
   }
   ball.x=scene.ball.x/W;ball.y=scene.ball.y/H;
  }else if(phase==="carry"){
   walk(taker,pickup,place,t,timings.carry);
   yaw=turn(pickupYaw,carryYaw,(.23+t*.98)/.42);
   yaw=turn(yaw,forward,(t-.68)/.32);
   hold=grip=1;
  }else{
   walk(taker,place,back,phase==="place"?0:phase==="retreat"?t:1,timings.retreat);
   // Turn slightly towards the keeper as the final backward step settles.
   yaw=turn(forward,angle(back,spot,forward),phase==="place"?0:phase==="retreat"?t:1);
   if(phase==="place"){
    hold=1-ease(t/.45);grip=1-ease((t-.55)/.35);crouch=1-hold-ease((t-.56)/.44);
   }else if(phase==="wait"){
    official.whistle=ease((t-.42)/.58);
   }else if(phase==="signal"){
    official.point=ease(t/.28);official.whistle=1-ease((t-.55)/.42);
   }
  }
  if(hold){
   const b=offset(metres(taker),yaw,.54-.12*hold);
   ball.x=b.x/W;ball.y=b.y/H;ball.height=4*1.03*hold;
  }
  const penalty={takerId,dir,phase,phaseT:t,elapsed:ms/1000,staging:true,yaw,crouch,hold,grip,
   spotX:spot.x/W,spotY:spot.y/H,x:taker.x,y:taker.y,refX:official.x,refY:official.y};
  return {...end,players,official,ball,penalty,phase:scene.label,challenge:null,contact:null,release:null,trail:null};
 }
 function run(scene,model,progress,stepsNow){
  // Resume the real run-up, foot contact and ball flight. The referee
  // lowers the pointing arm while the outfield players stay outside.
  const {takerId,dir,spot,ref,minute,steps}=scene;
  const sec=((model.minute===minute?progress-scene.progress:1-scene.progress)*steps+
   (model.minute===minute?0:progress*stepsNow))*.1;
  const p=model.players.find(p=>p.id===takerId);
  if(!p||sec<0||sec>6||model.minute>minute+1)return model;
  const shot=scene.resultClock!=null||(model.release?.restart==="penalty"?model.release.age>=-1e-6:model.trail?.shot);
  // Hold the same formation at the goal line. Blend out after a live save
  // so the referee and markers do not snap back on the catch frame.
  const after=scene.after||0,recover=ease(after/3),base=model.official;
  const o=model.official={x:mix(ref.x/W,base?.x??ref.x/W,recover),y:mix(ref.y/H,base?.y??ref.y/H,recover),
   vx:(base?.vx||0)*recover,vy:(base?.vy||0)*recover,point:1-ease(sec/.36),spotX:spot.x/W};
  for(const q of model.players){
   const m=scene.moves.get(q.id);
   if(!m||!q.row||q.id===model.ball.carrierId||q.id===model.release?.playerId)continue;
   const f=ease(after/1.95);
   q.x=mix(m.b.x/W,q.x,f);q.y=mix(m.b.y/H,q.y,f);q.vx*=f;q.vy*=f;
  }
  if(after)return model;
  model.penalty={takerId,dir,phase:shot?"shot":"run",phaseT:shot?1:clamp((dist(scene.back,spot)-dist(metres(p),spot))/(dist(scene.back,spot)-.8)),
   elapsed:scene.durationMs/1000+sec,spotX:spot.x/W,spotY:spot.y/H,x:p.x,y:p.y,refX:o.x,refY:o.y};
  return model;
 }
 root.FIFOSPenalty={locate,create,advance,sample,run};
})(globalThis);
