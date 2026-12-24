"use strict";
(function(root){
 const MAX_REMOVALS=2, YELLOW_LIMIT=5;
 const status=(state,id)=>state?.[id]||{}, blocked=(state,id)=>(status(state,id).injury||0)>0||(status(state,id).ban||0)>0;
 function label(state,id){const s=status(state,id);return [s.injury>0?"부상 "+s.injury+"경기":"",s.ban>0?"정지 "+s.ban+"경기":"",s.yellows>0?"경고 "+s.yellows+"/"+YELLOW_LIMIT:""].filter(Boolean).join(" · ")||"출전 가능";}
 function eligible(team,state){return {...team,players:team.players.filter(p=>!blocked(state,p.id))};}
 function plan(team,previous,state,fitness){const L=root.FIFOSLineup,t=eligible(team,state);if(previous&&!previous.ids.some(id=>blocked(state,id))){const bench=previous.bench.filter(id=>!blocked(state,id));for(const p of t.players.slice().sort((a,b)=>b.overall-a.overall||a.id.localeCompare(b.id)))if(bench.length<previous.bench.length&&!previous.ids.includes(p.id)&&!bench.includes(p.id))bench.push(p.id);return L.validate(t,{...previous,bench});}
  if(!previous&&!team.startingXI.some(id=>blocked(state,id)))return L.defaultPlan(t);
  const formation=previous?.formation||team.formation||"4-3-3";return L.auto(t,Object.hasOwn(L.F,formation)?formation:"4-3-3",null,false,fitness);
 }
 function removed(events,id,minute){return (events||[]).some(e=>e.playerId===id&&e.minute<=minute&&(e.type==="red"||e.type==="injury"));}
 function activeMinutes(events,id,after,minutes){const e=(events||[]).find(e=>e.playerId===id&&(e.type==="red"||e.type==="injury"));return e?Math.max(0,Math.min(minutes,e.minute-after)):minutes;}
 function incidents(team,model,detail,tactic,seed,side,after,prior=[]){const F=root.FIFOSFitness,events=prior.slice(),players=team.startingXI.map(id=>team.players.find(p=>p.id===id)).filter(p=>p&&p.position!=="GK"&&p.role!=="GK");for(let minute=after+1;minute<=90;minute++){
  const active=players.filter(p=>!removed(events,p.id,minute-1));if(!active.length)break;const rng=root.FIFOSMatch.rng(seed+"|discipline|"+side+"|"+minute),roll=rng(),pool=active.filter(p=>!events.some(e=>e.playerId===p.id&&e.type==='yellow')||rng()<.55),choices=pool.length?pool:active,p=choices[Math.floor(rng()*choices.length)],f=F.value(F.at(model,minute-after-1),p.id),high=detail.pressing==="high"?1.18:detail.pressing==="low"?.8:1,canRemove=events.filter(e=>e.type==="red"||e.type==="injury").length<MAX_REMOVALS;let event=null;
  const name=p.nameKo||p.name,base={minute,side,playerId:p.id,playerName:name};if(canRemove&&roll<.0012*(f<65?1.4:1)*high){const r=rng();event={...base,type:"injury",games:r<.76?1:r<.97?2:4};}else if(canRemove&&roll<.0012*(f<65?1.4:1)*high+.0004*high){event={...base,type:"red",reason:"direct",games:2};}else if(roll<.021*high){const yellow=events.some(e=>e.playerId===p.id&&e.type==="yellow");if(yellow){if(canRemove)event={...base,type:"red",reason:"second-yellow",games:1};}else event={...base,type:"yellow"};}
  if(event)events.push(event);
 }return events;}
 function recover(previous,teams,fixtures,round){const next={};for(const t of teams)for(const p of t.players){const s=status(previous,p.id),n={injury:Math.max(0,(s.injury||0)-1),ban:Math.max(0,(s.ban||0)-1),yellows:s.yellows||0};if(n.injury||n.ban||n.yellows)next[p.id]=n;}
 for(const f of fixtures.filter(f=>f.round===round))for(const e of f.report?.incidents||[]){const n=next[e.playerId]||{injury:0,ban:0,yellows:0};if(e.type==="injury")n.injury=Math.max(n.injury,e.games);if(e.type==="red")n.ban=Math.max(n.ban,e.games);if(e.type==="yellow"){n.yellows++;if(n.yellows>=YELLOW_LIMIT){n.yellows=0;n.ban=Math.max(n.ban,1);}}next[e.playerId]=n;}return next;}
 root.FIFOSDiscipline={YELLOW_LIMIT,MAX_REMOVALS,blocked,label,eligible,plan,removed,activeMinutes,incidents,recover};
})(globalThis);
