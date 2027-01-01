"use strict";
// Deterministic fixed-step football. One authoritative ball, one decision loop per
// player. The viewer only interpolates samples; it cannot create a goal or pass.
(function(root){
 const W=105,H=68,DT=.10,STEPS=50,STRIDE=2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
 const rate=p=>1-Math.pow(1-clamp(p,0,1),DT/.20);
 const blank=()=>({passes:0,completedPasses:0,interceptions:0,tackles:0,tackleAttempts:0,presses:0,contains:0,hurriedPasses:0,heavyTouches:0,takeOns:0,chainDribbles:0,creativePasses:0,oneTouchPasses:0,overlapRuns:0,overlapPasses:0,surpriseShots:0,readInterceptions:0,superSaves:0}),metrics=()=>({home:blank(),away:blank()}),count=(w,side,key)=>{if(w.metrics?.[side])w.metrics[side][key]++;};
 function completed(w,f,p){
  count(w,p.side,"completedPasses");
  // Judge a completed pass by actual reception, not the intended target.
  // State is replaced rather than mutated so cached tactical segments stay isolated.
  const attack=w.attack;
  if(attack?.side===p.side&&f?.origin){
   const x=depth(p,p.dir),gain=x-depth(f.origin,p.dir);
   const progress=x>attack.peak+3,switchPlay=Math.abs(p.y-f.origin.y)>21&&gain> -5;
   w.attack={...attack,passes:attack.passes+1,stale:progress||switchPlay?0:attack.stale+1,
    peak:progress?x:attack.peak,advanced:progress||switchPlay?w.time:attack.advanced};
  }
  if(!w.metrics?.network||!f?.playerId||f.playerId===p.id||f.side!==p.side||!f.origin)return;
  const n=w.metrics.network[p.side],key=f.playerId+"|"+p.id,d=f.dir||p.dir,xy=(x,y)=>d>0?[Math.round(clamp(x/W,0,1)*100),Math.round(clamp(y/H,0,1)*100)]:[Math.round(clamp(1-x/W,0,1)*100),Math.round(clamp(1-y/H,0,1)*100)];
  const a=xy(f.origin.x,f.origin.y),b=xy(p.x,p.y),v=n[key]||[f.playerId,p.id,0,0,0,0,0];
  v[2]++;v[3]+=a[0];v[4]+=a[1];v[5]+=b[0];v[6]+=b[1];n[key]=v;
 }

 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),other=s=>s==="home"?"away":"home",dir=(s,m)=>(s==="home"?1:-1)*(m>45?-1:1),depth=(p,d)=>d>0?p.x:W-p.x,fx=(x,d)=>d>0?x:W-x;
 const stat=(p,k)=>clamp(Number(p.stats?.[k]??p.overall??65),1,109);
 // Small changes in control, acceleration and anticipation matter on short
 // runs where almost nobody reaches top speed. Bound extremes for poor fits.
 const skillDelta=(skill,center=75)=>clamp(skill-center,-28,26);
 // Exceptional ratings remain better, but their marginal gains in a single
 // duel or shot diminish; pace, control and strength must not compound into
 // an almost guaranteed dribble or finish.
 const eliteSkill=skill=>skill<=82?skill:82+(skill-82)*.52;
 const finishSkill=skill=>skill<=86?eliteSkill(skill):eliteSkill(86)+(skill-86)*.28;
 const dangerousCarrier=p=>p&&p.row>0&&(p.shoot*.60+p.dribble*.40>=86||p.shotCount>=4&&p.shoot>=80);
 const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return(h>>>0)/4294967296};
 // Personal form is a bounded execution modifier (not another OVR or
 // team-strength bonus). It applies to all players, including older saves
 // without trait metadata. Independent local draws cannot advance match RNG.
 function mentalProfile(p,seed,side){
  const traits=root.FIFOSPlayerTraits?.entries(p)||[],level=id=>[0,.5,.75,1][traits.find(t=>t.id===id)?.level||0]||0;
  const random=root.FIFOSMatch.rng(seed+"|mental-v1|"+side+"|"+p.id);
  const consistency=clamp(1-.45*level("consistent")+.38*level("volatile"),.55,1.38);
  const form=(random()+random()-1)*consistency;
  const experience=Number.isFinite(p.age)?clamp((p.age-24)*.018,-.16,.14):0;
  const composure=clamp(.54+experience+(random()-.5)*.16+.24*level("composure")+.15*level("football-iq")+
   (p.storyTraitImportant?.12:0)*level("big-game")+.08*level("leader")-.22*level("fragile-mentality")-.10*level("hothead"),.12,.94);
  return {form,composure};
 }
 // Space, fatigue and a recent imperfect action can briefly change focus.
 // The same skill remains better in the same context; confidence recovers
 // with time and is never a permanent attribute or a forced result.
 function mentalFor(p,w,space,stakes=0){
  const m=p.mental||{form:0,composure:.54};
  const press=clamp((5-space)/4,0,1),fatigue=clamp((90-(p.fatigue??100))/55,0,1);
  const recent=clamp(1-(w.time-(p.errorAt??-1000))/14,0,1);
  const late=w.situation&&Math.abs(flow(w,p.side).diff)<=1?clamp((w.time-340)/110,0,1):0;
  const load=clamp(press*.70+stakes*.32+late*.16,0,1);
  const mood=flow(w,p.side);
  const nerves=((mood.shock||0)*.15+(mood.coasting||0)*.095)*(1-m.composure);
  const focus=clamp(.68-nerves+.18*m.form-.17*fatigue-load*.28*(1-m.composure)-recent*.12*(1-m.composure),.16,.93);
  return {focus,press,error:clamp(1+(.61-focus)*.42,.86,1.20),
   risk:clamp((1.05-focus)*(.9+(1-m.composure)*.46),.18,1.05),
   hesitation:clamp((.61-focus)*.55,-.10,.20)};
 }
 // A single independent roll per actual ball action, not fifty rolls per
 // simulated minute while the player is standing still.
 function lapseRoll(w,p,kind){
  return root.FIFOSMatch.rng(w.attackSeed+"|mental-action-v1|"+p.side+"|"+p.id+"|"+Math.round(w.time/DT)+"|"+kind)();
 }
 function lapseRisk(p,w,space,skill,kind,load=1){
  const m=mentalFor(p,w,space);
  if(space>=5||w.time-(p.errorAt??-1000)<6)return 0;
  const technical=clamp(1-skillDelta(skill)*.018,.58,1.50);
  return clamp((kind==="touch"?.11:.058)*m.risk*m.press*technical*load,0,.11);
 }
 function markLapse(w,p,kind){
  p.errorAt=w.time;count(w,p.side,kind==="touch"?"heavyTouches":"hurriedPasses");
  w.lastLapse={id:p.id,side:p.side,time:w.time,kind};
 }
 // Distinguish the player's preferred football actions from raw ability.
 // Trait grade and existing hidden skills encourage attempts, not guaranteed
 // successes. Technical limits, space, fatigue and the tactical order remain.
 function styleProfile(p){
  const rows=root.FIFOSPlayerTraits?.entries(p)||[],tr=id=>[0,.5,.75,1][rows.find(t=>t.id===id)?.level||0]||0;
  const skills=p.matchSkills||[root.ForzaHidden?.signature(p)].filter(Boolean),has=(...keys)=>keys.some(k=>skills.includes(k))?1:0;
  const tricks=has("feint","bodyFeint","elastico","doubleTouch","roulette","rainbow","nutmeg");
  const tech=k=>clamp((stat(p,k)-57)/37,0,1);
  const pref=(base,bonus)=>clamp(base+bonus,0,1);
  return {
   carry:pref(tech("dribbling")*.36,Math.max(tr("dribbler")*.57,tr("trickster")*.50,(tricks||has("escape"))*.52)+tr("first-step")*.13),
   flair:pref(tech("dribbling")*.20,Math.max(tr("trickster")*.70,tricks*.65)),
   tight:pref(tech("dribbling")*.45,Math.max(tr("dribbler")*.55,has("escape")*.48)),
   directTouch:pref(tech("pace")*.42,Math.max(tr("first-step")*.54,has("sprint")*.51)),
   protect:pref(tech("physical")*.48,has("shield")*.50),
   vision:pref(tech("passing")*.34,Math.max(tr("creative-pass")*.60,tr("vision")*.54,has("through")*.55)+tr("football-iq")*.10),
   link:pref(tech("passing")*.30,Math.max(tr("link-play")*.65,tr("tempo")*.48,has("wall","short")*.55)+tr("team-player")*.11),
   delivery:pref((tech("passing")+tech("pace"))*.17,Math.max(tr("crossing")*.60,tr("off-ball")*.40,has("cross")*.55)+tr("endurance")*.11),
   run:pref(tech("pace")*.30,Math.max(tr("off-ball")*.59,tr("first-step")*.48,has("sprint")*.45)),
   distance:pref(tech("shooting")*.33,Math.max(tr("distance-shot")*.64,tr("curl-shot")*.50,has("distance")*.63)),
   // Willingness to step out is independent of tackling technique. Existing
   // cards with no relevant tendency still use the team's neutral approach.
   press:clamp(.5+tr("competitive")*.32+tr("hard-worker")*.24+tr("hothead")*.21+
    tr("endurance")*.10+tr("team-player")*.08+has("recover")*.14-
    tr("low-defence")*.31-tr("low-stamina")*.16-tr("marking")*.16-
    Math.max(tr("anticipation")*.18,has("read")*.13),0,1),
   read:pref(tech("defending")*.34,Math.max(tr("anticipation")*.61,tr("football-iq")*.45,has("read")*.56)),
   keeper:pref(tech("reflexes")*.32,Math.max(tr("shot-stopper")*.60,tr("reflex")*.60,has("dive","reflex")*.55))
  };
 }
 const affinity=(p,key)=>p.style?.[key]||0;
 function styleRoll(w,p,key){
  return root.FIFOSMatch.rng(w.attackSeed+"|playstyle-v1|"+p.side+"|"+p.id+"|"+Math.round((w.time-p.hold)/DT)+"|"+key)();
 }
 function styleEvent(w,p,key,extra={}){
  count(w,p.side,key);
  w.styleAction={id:p.id,side:p.side,key,time:w.time,...extra};
 }
 // Once per possession, not a new draw every frame. The selected player
 // may yet be tackled, intercepted, or miss; the animation never awards it.
 function styleRead(p,key){
  if(p.styleReads?.[key])return false;
  p.styleReads={...p.styleReads,[key]:true};return true;
 }
 const mindsets={ultraDefensive:-2,defensive:-1,balanced:0,attacking:1,ultraAttacking:2};
 const mentality=t=>mindsets[t]||0;
 const flankPreference=(detail,y,d)=>detail.direction==="left"?clamp((34-y)*d/20,-1,1):detail.direction==="right"?clamp((y-34)*d/20,-1,1):detail.direction==="center"?1-Math.abs(y-34)/17:0;
 const goal=(d)=>({x:d>0?W:0,y:H/2});
 const wing=p=>/^(LW|RW|LM|RM|LWB|RWB)$/.test(p.position),middle=p=>/^(CM|CAM|AM|CF|SS)$/.test(p.position),front=p=>p.row>=2&&p.position!=="CDM"&&p.position!=="DM";
 function clearSpace(p,opps){
  let gap=20;
  for(const q of opps)if(q.row>0&&Math.abs(p.x-q.x)<gap&&Math.abs(p.y-q.y)<gap)
   gap=Math.min(gap,distance(p,q));
  return gap;
 }
 // Game state influences decisions, never the ball, finishing probability or
 // outcome. Use only goals already awarded and the actual time remaining.
 // The manager's formation and explicit tempo/pressing/approach stay intact.
 function flowFor(side,minute,score,offset,goalEvent,time,tactic,detail,firstLeg=false){
  const rival=other(side),diff=(score[side]+offset[side])-(score[rival]+offset[rival]),ment=mentality(tactic);
  const late=clamp((minute-68)/22,0,1)*(firstLeg?.58:1);
  const recent=goalEvent?clamp(1-(time-goalEvent.time)/18,0,1):0;
  const wantsAttack=ment<0?.28:detail.approach==="possession"||detail.tempo==="slow"?.50:ment>0?1:.82;
  const wantsProtect=ment>0?.20:detail.approach==="counter"?.62:1;
  // A narrow deficit becomes more urgent later. Three goals down is not
  // an order to abandon every defender. An equalizer can spark a short spell.
  let chase=diff<0&&diff>=-2?late*(diff===-1?1:.78):0;
  if(goalEvent&&recent>0){
   if(goalEvent.side!==side&&diff<0&&diff>=-2)chase=Math.max(chase,.36*recent);
   if(goalEvent.side===side&&diff===0)chase=Math.max(chase,.27*recent);
  }
  let protect=diff>0?late*(diff===1?.80:diff===2?.56:.30):0;
  if(goalEvent?.side===side&&diff>0)protect=Math.max(protect,.16*recent);
  chase=clamp(chase*wantsAttack,0,1);protect=clamp(protect*wantsProtect,0,.8);
  const press=detail.pressing==="low"?0:chase*(detail.pressing==="high"?1:.66);
  return {diff,chase,protect,press,mode:chase>=.55?"chase":protect>=.40?"protect":chase>=.08?"response":"balanced"};
 }
 const neutralFlow=Object.freeze({diff:0,chase:0,protect:0,press:0,mode:"balanced"});
 const flow=(w,side)=>w?.situation?.[side]||neutralFlow;
 function refreshSituation(w,minute,players){
  const score=w.score||{home:0,away:0},offset=w.scoreOffset||{home:0,away:0};
  const forSide=side=>{
   const p=players.find(q=>q.side===side&&q.active);
   if(!p)return neutralFlow;
   const f=flowFor(side,minute,score,offset,w.lastGoal,w.time,p.tactic,p.detail,w.firstLeg);
   const ctx=w.matchContext||{},level=Math.abs(f.diff)<=1;
   const shock=w.lastGoal?.repeat&&w.lastGoal.side!==side?clamp(1-(w.time-w.lastGoal.time)/32,0,1):0;
   const coasting=ctx.complacent===side&&!score.home&&!score.away&&f.diff===0?clamp((19-minute)/18,0,1):0;
   // Home support reacts to a live chance. Match context affects
   // willingness to attack and press without predetermining outcomes.
   const crowd=level&&side==="home"&&!ctx.neutral&&w.homeChance!=null?
    clamp(1-(w.time-w.homeChance)/16,0,1):0;
   const lift=clamp(.18*crowd+(ctx.rivalry&&level?.12:0)+
    (ctx.underdog===side&&level&&minute>65?.10:0),0,.32);
   const positive=mentality(p.tactic)>=0&&p.detail.tempo!=="slow"&&p.detail.approach!=="possession";
   const response=positive&&f.diff<=0?lift*(f.diff===0?.55:1):0;
   const chase=clamp(f.chase+response,0,1);
   return {...f,shock,coasting,crowd,chase,mode:chase>=.55?"chase":chase>=.08?"response":f.mode,
    press:p.detail.pressing==="low"?0:clamp(f.press+lift*(1-f.protect),0,1)};
  };
  // Replace this object, so replay samples and cached segments are immutable.
  w.situation={score,aggregate:{home:score.home+offset.home,away:score.away+offset.away},home:forSide("home"),away:forSide("away")};
 }
 // A possession has a stable tactical intention, not a predetermined result.
 // The independent draw does not advance the ball/shot/referee RNG. A change
 // in formation, pressure, space or a turnover can still change the action.
 function refreshAttack(w,p){
  const x=depth(p,p.dir),a=w.attack;
  if(a?.side===p.side){
   if(x>a.peak+3)w.attack={...a,peak:x,stale:0,advanced:w.time};
   return;
  }
  const detail=p.detail,roll=hash(w.attackSeed+"|"+p.side+"|"+Math.round(w.time/DT)+"|route");
  const wide=detail.direction==="left"||detail.direction==="right"||detail.width==="wide";
  const center=detail.direction==="center",patient=detail.approach==="possession",direct=detail.approach==="counter"||detail.passing==="direct";
  let mode=patient?(roll<.67?"link":roll<.84?"carry":center?"vertical":"flank"):
   direct?(roll<.49?"vertical":roll<.77?"carry":center?"link":"flank"):
   wide?(roll<.50?"flank":roll<.75?"carry":roll<.91?"vertical":"link"):
   roll<.32?"carry":roll<.60&&!center?"flank":roll<.84?"vertical":"link";
  // Urgent teams prefer a forward lane over low-risk circulation, but
  // preserve a manager's explicit possession instruction or wide direction.
  if(mode==="link"&&flow(w,p.side).chase>.53&&!patient&&detail.tempo!=="slow")
   mode=wide&&!center?"flank":"vertical";
  const lane=detail.direction==="left"?-p.dir:detail.direction==="right"?p.dir:
   hash(w.attackSeed+"|"+p.side+"|"+Math.round(w.time/DT)+"|lane")<.5?-1:1;
  w.attack={side:p.side,mode,lane,started:w.time,advanced:w.time,peak:x,passes:0,stale:0};
 }
 function stalledAttack(w,p){
  const a=w?.attack;
  return a?.side===p.side&&p.detail.approach!=="possession"&&
   (a.stale>=2||a.passes>=3&&w.time-a.advanced>4.5);
 }
 // An actual forward gap must exist for a longer carry. Take a few more
 // strides, not a teleport or immunity to tackles. Stop if cover closes.
 function breakawayStride(p){
  return p.fatigue>58&&p.dribble>=67&&(p.pace>=78||affinity(p,"directTouch")>=.46);
 }
 function canChain(p){
  return p.duelCount===1&&p.fatigue>58&&p.hold<4&&p.detail.approach!=="possession"&&
   (p.dribble>=69&&affinity(p,"carry")>=.48||p.dribble>=78&&p.pace>=70&&p.detail.tempo!=="slow");
 }
 function driveWindow(w,p,opps,pressure,bd){
  const a=w.attack;
  // After a genuine escape, take another stride into a free channel.
  // Delay recycling only while the far shoulder is clear of cover.
  const escaped=p.duelTrail&&p.duelCount===1&&p.dribble>=68&&p.fatigue>55&&
   p.hold<3.45&&p.vx*p.dir>1.5&&bd>32&&bd<82&&pressure>2.1&&
   p.detail.approach!=="possession"&&p.detail.tempo!=="slow"&&
   beatMarker(p,p.duelTrail,opps.find(q=>q.id===p.duelTrail.marker));
  if(escaped&&clearSpace({x:p.x+p.dir*4.6,y:p.y+p.vy*.44},opps)>3.25)return true;
  // Let a quick wide player build up to the long touch rather than
  // recycling at the ordinary pass threshold just before the push.
  if(p.row>=2&&!p.duelRead&&!p.knock&&p.hold<1.08&&bd>32&&bd<71&&Math.abs(p.y-34)>14&&
     p.vx*p.dir>2.1&&pressure>5.4&&breakawayStride(p)&&p.detail.tempo!=="slow"&&
     p.detail.approach!=="possession"&&!w.lastPass?.wall&&
     clearSpace({x:p.x+p.dir*5.2,y:clamp(p.y+p.vy*.5,2,H-2)},opps)>4.4)return true;
  // A moving receiver can use a free stride before feeding a static outlet.
  // Honour a called run, a wall pass and deliberate changes of tempo.
  if(p.row>=2&&bd>30&&bd<78&&pressure>4.1&&p.hold<1.48&&p.vx*p.dir>1.25&&
     p.detail.approach!=="possession"&&p.detail.tempo!=="slow"&&p.detail.tempo!=="fast"&&
     a?.mode!=="vertical"&&!w.lastPass?.wall&&w.runPlan?.owner!==p.id&&
     clearSpace({x:p.x+p.dir*4.3,y:clamp(p.y+p.vy*.42,2,H-2)},opps)>3.1)return true;
  if(!a||p.row<2||bd<29||bd>76||pressure<4.5||p.vx*p.dir<-.5||p.hold>(affinity(p,"carry")>=.5&&p.duelCount===1?3.0:1.65)||
     p.detail.approach==="possession"||p.detail.tempo==="slow"&&a.mode!=="carry"||
     !(a.mode==="carry"||stalledAttack(w,p)||affinity(p,"carry")>=.55&&p.hold<2.25&&p.detail.tempo!=="fast"))return false;
  const lane={x:clamp(p.x+p.dir*5.2,2,W-2),y:clamp(p.y+p.vy*.48,3,H-3)};
  return clearSpace(lane,opps)>3.8&&!opps.some(q=>q.row&&
   (q.x-p.x)*p.dir>0&&(q.x-p.x)*p.dir<5.8&&Math.abs(q.y-p.y)<2.15);
 }
 // No per-runner temporary arrays or sorts on the hot path.
 function secondDefender(players,side,d){
  let first=-Infinity,second=-Infinity;
  for(const q of players)if(q.active&&q.side!==side){
   const x=depth(q,d);
   if(x>=first){second=first;first=x;}else if(x>second)second=x;
  }
  return Number.isFinite(second)?second:W;
 }
 // A runner's braking distance matters more than a fixed offside margin.
 // Forecast a stepping defence for the next two strides, but never treat
 // that forecast as the referee's actual line at the instant of release.
 function runLine(w,p,opps){
  const d=p.dir,now=secondDefender(opps,p.side,d);
  let first=-Infinity,second=-Infinity;
  for(const q of opps)if(q.active&&q.side!==p.side){
   const x=depth(q,d)+q.vx*d*.36;
   if(x>=first){second=first;first=x;}else if(x>second)second=x;
  }
  return Math.max(W/2,depth(w.ball,d),Math.min(now,Number.isFinite(second)?second:now));
 }
 function timedRunTarget(w,p,owner,run,opps){
  const d=p.dir,x=depth(p,d),line=runLine(w,p,opps);
  const speed=Math.max(0,p.vx*d),margin=clamp(.60+speed*.16+speed*speed/(2*Math.max(3.8,p.burst)),.68,5.2);
  const room=line-margin,age=w.time-run.start,turn=run.readyAt-run.start;
  // Angle away from the marker first; do not charge across the line
  // while the passer is settling a touch. Once ready, accelerate.
  const bend=ease((age+.1)/Math.max(.35,turn+.22));
  const ready=w.time>=run.readyAt&&owner.vx*d>-.8&&!chasingTouch(owner)&&
    !(owner.firstTouch&&owner.hold<Math.min(.4,owner.firstTouch.duration));
  const advance=ready?Math.min(91,room,Math.max(x+4,run.x+7)):Math.min(room,run.x+.65);
  return {x:fx(clamp(advance,1,104),d),y:clamp(lerp(run.fromY,run.y,bend),3,H-3),ready};
 }
 // Choose one runner during a turnover rather than sending the entire front
 // line forward. Read a real opening, then hold it for the next few strides.
 function planCounterRun(w,p,mates,opps){
  const d=p.dir,bd=depth(p,d),counter=w.counter;
  const fast=counter&&!counter.released&&counter.side===p.side&&w.time<counter.until;
  if(w.runPlan&&w.time>=w.runPlan.until)w.runPlan=null;
  if(w.offball||w.runPlan||w.time-(w.lastRunPlan??-20)<(fast?4:8)||
     p.row<1||bd<(fast?36:44)||bd>74||p.hold<.16||p.hold>.75||p.vx*d<-.5||
     p.duel?.duration||!fast&&(p.detail.approach==="possession"||clearSpace(p,opps)<4.5))return;
  const line=secondDefender(w.players,p.side,d);
  let best=null,value=0;
  for(const q of mates){
   const x=depth(q,d),gap=line-x,forward=x-bd,len=distance(q,p);
   if(q===p||!front(q)||!(rowRunner(q)||middle(q)&&q.role!=="deep")||gap<2.0||gap>17||forward<1||forward>18||
      len<7||len>29||q.vx*d<-.8||Math.abs(q.y-p.y)<3)continue;
   const side=Math.sign(q.y-34)||Math.sign(q.y-p.y)||d;
   const y=clamp(lerp(q.y,34+side*(wing(q)?10:6),.52),7,H-7);
   const runX=Math.min(90,line-.9,x+Math.min(8,gap-.6));
   const point={x:fx(runX,d),y};
   let space=20,clearance=20;
   const dx=point.x-p.x,dy=point.y-p.y,l2=dx*dx+dy*dy;
   for(const o of opps){
    const ox=o.x+o.vx*.42,oy=o.y+o.vy*.42;
    const u=clamp(((ox-p.x)*dx+(oy-p.y)*dy)/Math.max(1,l2),0,1);
    if(u>.12)clearance=Math.min(clearance,Math.hypot(ox-p.x-u*dx,oy-p.y-u*dy));
    space=Math.min(space,Math.hypot(ox-point.x,oy-point.y));
   }
   if(space<3.8||clearance<(p.pass>=72&&space>4.8?1.9:2.55))continue;
   const score=Math.min(space,10)+clearance*.5+forward*.12+skillDelta(q.pace)*.05+affinity(q,"run")*1.1-len*.08;
   if(score>value){value=score;
    const guide=fast&&p.detail.approach==="counter"&&p.detail.tempo==="fast"&&q.fatigue>=36;
    if(guide){
     const pause=clamp(.20+(p.firstTouch?.duration||0)*.25-affinity(q,"run")*.10,.10,.40);
     best={owner:p.id,runner:q.id,x,fromY:q.y,y,start:w.time,readyAt:w.time+pause,until:w.time+2.05};
    }else best={owner:p.id,runner:q.id,y,until:w.time+1.85};
   }
  }
  if(best){w.runPlan=best;w.lastRunPlan=w.time;}
 }
 const fullback=p=>/^(LB|RB|LWB|RWB)$/.test(p.position);
 function planOverlap(w,p,mates,opps){
  const d=p.dir,bd=depth(p,d);
  if(w.overlap){
   const old=w.overlap,runner=mates.find(q=>q.id===old.runner&&q.active&&q.detail.fullbacks!=="stay");
   if(!runner||old.side!==p.side||old.runner===p.id||w.time>=old.until||bd<39||bd>88||
      (p.y-34)*(old.y-34)<-12||p.detail.fullbacks==="stay"||mentality(p.tactic)<0)w.overlap=null;
   else if(old.owner!==p.id)w.overlap={...old,owner:p.id};
  }
  if(w.overlap||p.row<2||p.hold<.12||p.hold>.95||bd<40||bd>80||
     Math.abs(p.y-34)<8||Math.abs(p.y-34)>26||p.detail.fullbacks==="stay"||mentality(p.tactic)<0||
     p.detail.direction==="center"||p.detail.approach==="possession"&&p.detail.fullbacks!=="overlap"||
     w.time-(w.lastOverlap??-20)<5||!styleRead(p,"overlap"))return;
  const side=Math.sign(p.y-34),line=secondDefender(w.players,p.side,d);
  let best;
  for(const q of mates){
   if(q===p||!fullback(q)||Math.sign(q.ay-34)!==side||q.fatigue<55||q.detail.fullbacks==="stay")continue;
   const x=depth(q,d),gap=bd-x,explicit=q.detail.fullbacks==="overlap"||q.role==="overlap";
   if((!explicit&&affinity(q,"delivery")<.40)||gap< -4||gap>10||Math.abs(q.y-p.y)>15||q.vx*d<-.5)continue;
   if(mates.filter(a=>a!==q&&a.row===1&&depth(a,d)<bd-5).length<2)continue;
   const y=34+side*clamp(Math.max(Math.abs(p.y-34)+5,22),22,30);
   const point={x:fx(Math.min(91,line-1.0,bd+12,x+15),d),y};
   if(depth(point,d)<x+3.6||clearSpace(point,opps)<3.2)continue;
   if(!explicit&&styleRoll(w,p,"overlap")>.35+affinity(q,"delivery")*.48)continue;
   best={owner:p.id,runner:q.id,side:p.side,y,until:w.time+3.35,start:x};
   break;
  }
  if(best){w.overlap=best;w.lastOverlap=w.time;const q=mates.find(q=>q.id===best.runner);styleEvent(w,q,"overlapRuns",{ownerId:p.id});}
 }
 const rowRunner=q=>q.row===3||wing(q)||q.role==="box"||q.role==="inside";
 function chasingTouch(p){return !!p.knock&&p.hold<p.knock.start+p.knock.duration-1e-6;}
 // A defender tracking the ball exposes the opposite shoulder. Pick a
 // single runner before anyone moves, keeping a passing option underneath.
 function findBlindRun(w,p,mates,opps,line){
  const d=p.dir,bd=depth(p,d);
  let best=null,score=-Infinity;
  for(const q of mates){
   const x=depth(q,d),gap=line-x;
   if(q===p||!front(q)||!(rowRunner(q)||middle(q)&&q.role!=="deep")||q.role==="target"||q.followPass?.until>w.time||q.slipUntil>w.time||
      gap<.45||gap>11||x<bd-3||x>bd+19||q.vx*d< -1.7||distance(p,q)>31||
      Math.abs(q.y-p.y)<3||wing(q)&&w.attack?.mode==="flank"&&
      w.attack.lane*(q.y-34)>0&&bd<77&&p.detail.direction!=="center")continue;
   let o=null,dist=7.5;
   for(const a of opps)if(a.row===1){
    const range=distance(q,a);
    if(range<dist){o=a;dist=range;}
   }
   if(!o||depth(o,d)<x-1.25||Math.abs(o.y-p.y)<2.1)continue;
   const side=Math.sign(o.y-p.y),lat=(q.y-o.y)*side;
   if(lat< -3.6||lat>3.1)continue;
   // Run across the line of sight, never through the marker or the
   // adjacent centre back. Use the stride each has already committed to.
   const y=o.y+side*4.6+clamp(o.vy*.28,-.9,.9),end=Math.min(line-.7,x+6);
   if(y<6||y>62||(y-q.y)*side<1.5)continue;
   let room=9;
   for(const a of opps)if(a!==o)room=Math.min(room,Math.hypot(end-depth(a,d)-a.vx*d*.4,y-a.y-a.vy*.4));
   if(room<2.8||mates.some(a=>a!==q&&Math.hypot(end-depth(a,d),y-a.y)<3.8))continue;
   const value=room*.55+affinity(q,"run")*2+q.fatigue*.012-lat*.2+
    clamp(-o.vy*side,-2,2)*.45-Math.abs(gap-4)*.28;
   if(value>score){
    score=value;best={owner:p.id,runner:q.id,marker:o.id,side,x,y,start:w.time,
     checkY:q.y-side*1.55,turn:clamp(.27-affinity(q,"run")*.11-q.vy*side*.036,.14,.4)};
   }
  }
  if(!best)return null;
  // The trailing player opens the other side of the triangle. Don't
  // pull a holding midfielder out, or call back a wall-pass runner.
  let cost=23;
  for(const a of mates){
   if(a===p||a.id===best.runner||!front(a)||a.role==="deep"||a.followPass?.until>w.time)continue;
   const behind=best.x-depth(a,d),width=(best.y-a.y)*best.side;
   if(behind< -1.2||behind>21||width<.5||width>19||distance(a,p)<4)continue;
   const rank=Math.abs(behind-5)+Math.abs(width-8);
   if(rank<cost){
    cost=rank;best.partner=a.id;
    best.lane=a.y+clamp(best.y-best.side*8.5-a.y,-5,5);
    best.trail=depth(a,d);
   }
  }
  return best;
 }
 function blindRun(w,p,mates,opps){
  if(!p||!p.row||w.restart||w.receipt?.marginM>0||w.runPlan||w.overlap||p.vx*p.dir< -1.1||
     w.counter?.source&&w.counter.until>w.time&&!w.counter.released||w.lastPass?.wall&&w.time-w.lastPass.time<.7)return null;
  const d=p.dir,bd=depth(p,d);
  if(bd<48||bd>84)return null;
  let r=w.offball;
  if(!r&&(p.hold>1.25||w.time-(w.lastBlindRun??-20)<6||
     clearSpace(p,opps)<2.7))return null;
  const line=Math.max(W/2,depth(w.ball,d),secondDefender(opps,p.side,d));
  if(!r){
   r=findBlindRun(w,p,mates,opps,line);
   if(!r)return null;
   w.lastBlindRun=w.time;
  }
  const age=w.time-r.start,q=mates.find(a=>a.id===r.runner),o=opps.find(a=>a.id===r.marker);
  if(p.id!==r.owner||!q||!front(q)||!o||o.row!==1||age>=2.2||bd>depth(q,d)+3||
     (o.y-p.y)*r.side<0||distance(p,q)>31)return null;
  // Check towards the passer, open laterally, then release. A heavy
  // touch or a stepping defence keeps the runner curving along the line.
  const turn=age-r.turn,ready=turn>=.29&&p.vx*d>-.45&&!chasingTouch(p)&&
   !(p.firstTouch&&p.hold<p.firstTouch.duration)&&line-depth(q,d)>1.2;
  const phase=turn<0?"check":ready?"burst":"bend";
  const partner=r.partner&&mates.some(a=>a.id===r.partner&&front(a))?r.partner:null;
  const weight=ease((age+.1)/.24)*ease((2.2-age)/.32);
  const room=line-clamp(.65+Math.max(0,q.vx*d)*.29,.65,2.5);
  const tx=Math.min(95,room,lerp(r.x-1.45,r.x+1.1,ease((turn+.12)/.44))+
   (ready?6.2:0));
  const ty=lerp(r.checkY,r.y,ease((turn+.11)/.47));
  return {...r,partner,phase,weight,tx:fx(tx,d),ty,
   supportX:fx(Math.min(room-2,bd+6,r.x-4+3*ease((turn-.32)/.82),(r.trail??r.x)+7),d),
   supportY:clamp(r.lane??r.y,5,H-5)};
 }
 function attackRun(p,w,owner,bd,base){
  // Three distinct attacking lanes. Far-side wide players attack the far post,
  // near-side players offer the cutback, and the midfield joins the second wave.
  const d=p.dir,b=w.ball,wide=wing(p),far=(p.ay-34)*(b.y-34)<0,flank=Math.abs(b.y-34),lane=p.ay<34?-1:1,isCenter=p.position==="ST"||p.position==="CF",late=middle(p)&&p.position!=="CDM";
  const cycle=Math.sin(w.time*.24+p[movement].support*6.28),sideBias=owner&&Math.abs(owner.ay-34)>8?owner.ay:b.y;
  let x=base,y=p.ay;
  if(wide){
   if(bd>62&&flank>7){x=Math.min(96,bd+(far?10:1));y=far?34+lane*6:34+lane*15;}
   else if(bd>57){x=Math.min(93,bd+5+cycle*3);y=34+lane*(8+2*cycle);}
   else {x=Math.max(base,bd+5+cycle*4);y=34+lane*18;}
   // Keep a genuine wide receiving lane instead of both wingers immediately
   // converging on the same central channel. The opposite winger can still
   // attack the far post once a delivery develops.
   if(w.attack?.mode==="flank"&&w.attack.side===p.side&&lane===w.attack.lane&&bd<77&&p.detail.direction!=="center"){
    y=34+lane*(p.detail.width==="wide"?23:20);
    x=Math.max(base,Math.min(89,bd+6+cycle*3));
   }
  }else if(isCenter){
   x=Math.max(base,Math.min(93,bd+5+cycle*5));
   // Move away from the ball-side defender to open a lane for the winger.
   const split=Math.abs(p.ay-34)>15?lane:sideBias>34?-1:1;y=34+split*(bd>59?4+cycle*4:2.5+cycle*2);
   if(owner&&owner.row>=3&&bd>80){x=Math.min(94,Math.max(86,bd-2+cycle*3));y=34+split*6;}
  }else if(late){
   const support=owner&&owner.id!==p.id&&bd>54,run=support&&p.position!=="CDM";
   if(run){x=Math.max(base,Math.min(89,bd+(cycle>-.4?3:-4)));y=34+lane*(9+3*cycle);
    if(bd>81&&flank>13&&!far){x=clamp(bd-5,81,88);y=34+lane*6;}
   }
   else {x=Math.max(base,bd-8);y=34+lane*12;}
  }
  // Attack the channel opened by extra attention on the central forward.
  if(wide&&bd>55&&dangerousCarrier(owner)&&!wing(owner)&&p!==owner){
   x=Math.max(x,Math.min(93,bd+7));y=lerp(y,34+lane*6,.5);
   if(dangerousCarrier(p)){x=Math.min(94,bd+8);y=34+lane*(far?4:7);}
  }
  // A winger can cut across the weak-side fullback when the striker
  // draws the centre backs. Keep width on the ball side.
  if(bd>52&&owner!==p&&front(p)&&!w.restart){
   const draw=dangerousCarrier(owner)&&!wing(owner);
   if(wide&&draw&&bd>58){
    x=Math.max(x,Math.min(94,bd+(far?10:6)));
    y=lerp(y,34+lane*(far?4.5:7),.82);
   }else if(late&&!isCenter&&(p.position==="CAM"||!far||flank<4&&cycle>.28)){
    // Arrive behind the first wave, on the inside of the wide runner.
    x=Math.max(x,Math.min(91,bd+(bd<78?8:flank>12?-3:4)));
    y=lerp(y,34+lane*(flank>12?3.5:6),.78);
   }
  }
  // Send one central midfielder through the near half-space early
  // enough to meet a cutback. Keep the pivot behind the ball.
  if(late&&p.row===2&&owner!==p&&bd>41&&!w.restart&&
     (p.position==="CAM"||lane===(sideBias>34?1:-1))){
   x=Math.max(x,Math.min(91,bd+(bd<75?13:flank>12?1:7)));
   y=34+lane*(bd>70?3.8:7);
  }
  // Once the wide carrier commits, split the far-post run and cutback
  // lane. The pivot holds position and the usual offside checks below
  // still govern release. Do not chase an airborne delivery.
  if(w.ball.owner===owner.id&&!w.restart&&p!==owner&&wing(owner)&&
     bd>57&&flank>11&&owner.vx*d>2.3&&front(p)){
   const surge=ease((bd-57)/16)*ease((flank-11)/6);
   if(far&&wide){
    x=lerp(x,Math.min(96,bd+13),surge);
    y=lerp(y,34+lane*4.5,surge);
   }else if(late&&!isCenter&&p.row===2&&!far&&p.role!=="deep"){
    const join=surge*ease((bd-67)/14);
    x=lerp(x,Math.min(92,bd+5),join);
    y=lerp(y,34+lane*2.5,join);
   }
  }
  if(wide&&w.attack?.mode==="flank"&&w.attack.side===p.side&&lane===w.attack.lane&&bd<77&&p.detail.direction!=="center"){
   y=34+lane*(p.detail.width==="wide"?23:20);
  }
  const offside=secondDefender(w.players,p.side,d);
  // Stagger the near and far runs. Check the shoulder while the passer
  // settles, then accelerate into the gap as the passing lane opens.
  if(w.ball.owner===owner.id&&(isCenter||wide)&&bd>42&&bd<85){
   const delay=(far?.58:.32)+p[movement].break*.25+
    (owner.detail.tempo==="fast"?-.12:owner.detail.tempo==="slow"?.18:0)-affinity(p,"run")*.12;
   // Bend along the line until the passer can play the next ball.
   // The chase and the off-ball run use the same release instant.
   const settling=owner.firstTouch&&owner.hold<owner.firstTouch.duration||
    chasingTouch(owner);
   const ready=!settling&&owner.hold>=delay+(far&&owner.vx*d>2&&bd>60?-.09:0)&&owner.vx*d>-.5;
   if(!ready&&offside-depth(p,d)<6){
    y=lerp(y,clamp(p.y+lane*(far?2.6:1.7),5,H-5),.45);
    x=Math.min(x,offside-(owner.vx*d<-.5?3.1:1.6));
   }
   const cushion=clamp(1.4+Math.max(0,p.vx*d)*.24,.9,3);
   if(!ready)return {x:Math.min(x,Math.max(bd-1,offside-cushion)),y};
   const gap=offside-depth(p,d);
   if(gap>0&&gap<14&&depth(p,d)>bd-3){
    const runway=clamp(gap*.21+Math.max(0,owner.vx*d)*.16,.6,2.6);
    x=Math.max(x,Math.min(94,offside+runway*(far?1.15:1)));
    y=lerp(y,clamp(p.y+lane*3,8,H-8),.38);
   }
  }
  // With a marked No.9 checking short, let a different runner lead.
  if(isCenter&&dangerousCarrier(p)&&p!==owner&&bd>42&&bd<85&&
     (p.shotCount>=3||cycle>.15)&&w.players.some(o=>o.active&&o.side!==p.side&&o.row===1&&distance(o,p)<9)){
   x=Math.min(x,bd+2,offside-4);y=34-lane*3;
  }
  return {x:Math.min(x,Math.max(bd-.3,offside-.8+1.8*Math.max(0,cycle))),y};
 }
 // Corners and attacking free kicks share a setup cut, then a timed run-up.
 // Keep near central shots and routine restarts out of the crossing scheme.
 function freeKickPlan(point,d){
  const x=depth(point,d),wide=Math.abs(point.y-34);
  if(wide<=13.5&&Math.hypot(W-x,wide)<29)return "direct";
  return x>=59&&Math.hypot(95-x,wide)<=47?"delivery":"pass";
 }
 // Store ids and metre coordinates so a tactical replay can resume mid-run.
 function designated(players,key){return players.find(p=>p.active&&p.row>0&&p.setPieceTakers?.[key]===p.id)}
 function setDelivery(w,r,rng,minute){
  const {point,side,delivery}=r,sign=point.y<34?-1:1;
  const own=w.players.filter(p=>p.active&&p.side===side&&p.row);
  const opp=w.players.filter(p=>p.active&&p.side!==side&&p.row);
  const merit=p=>p.pass*.35+(wing(p)?4:0)-distance(p,point)*.32;
  const taker=delivery?restartTaker(r,own):designated(own,'corner')||own.sort((a,b)=>merit(b)-merit(a))[0],d=taker.dir;
  const at=(x,y)=>({x:fx(x,d),y:34+sign*y});
  const threat=p=>p.physical*.48+p.shoot*.25+p.heightCm*.28+p.row*3;
  const runners=own.filter(p=>p!==taker).sort((a,b)=>threat(b)-threat(a));
  // The same restart cut that places the other runners brings the GK into
  // the attacking third. The last 18–20 metres are a live run, not a jump
  // to the drop point. Keep row/position unchanged for the return sprint.
  const joining=!delivery&&minute>=90&&!w.firstLeg&&flow(w,side).diff===-1&&runners.length>=3&&
   w.players.find(p=>p.active&&!p.row&&p.side===side);
  if(joining)runners.splice(2,0,joining);
  const markers=opp.sort((a,b)=>(b.def-a.def)+(b.heightCm-a.heightCm)*.28+(a.row-b.row)*5);
  const starts={},pairs=[],lanes={},assign={};
  // Near post, penalty spot, far post, then two late runners for a clearance.
  // A tighter central delivery asks the keeper to decide whether to come out.
  const tight=rng()<.38;
  // A free kick has a live offside line. Start behind the last defender
  // and delay the final run on a deep ball so the runner meets the drop.
  const wait=delivery?clamp((distance(point,at(96,0))-24)*.025,0,.52):0;
  const routes=delivery?[
   [at(89.6,2),at(98.5,4.2),-.68+wait],
   [at(87.4,-1.2),tight?at(97.8,.6):at(94.9,.2),(tight?-.92:-.59)+wait],
   [at(88.6,-8.3),at(96.9,-4.7),-.51+wait],
   [at(85,2.5),at(87.5,7.1),.10],
   [at(84,-10.5),at(88,-6.8),.25]
  ]:[
   [at(90,2.1),at(99.6,4.5),-.54],
   [at(86,-1.2),tight?at(100.5,.6):at(94.7,.1),tight?-1.02:-.68],
   [at(joining?78:89,-8.5),tight?at(98.7,-4.4):at(96.5,-4.6),joining?-2.4:-.32],
   [at(82,11),at(87,6.5),.10],
   [at(82,-13),at(89,-7),.28]
  ];
  const spot=depth(point,d);
  for(const [i,p] of runners.entries()){
   if(i>=routes.length){
    starts[p.id]=delivery?(i===5?at(spot-6,Math.abs(point.y-34)-7):
     at(Math.min(spot-12,63)-(i===8?10:0),i===6?11:i===7?-11:0)):
     i===5?at(96,27):at(i===6?73:64,(i-7)*12-4);
    continue;
   }
   const [start,end,go]=routes[i],q=markers[i];
   // A preparatory check drags the marker away from the final lane.
   const check={x:start.x-.35*d,y:start.y+sign*(i%2?-.8:.75)};
   starts[p.id]=start;lanes[p.id]={check,end,go};
   if(!q)continue;
   starts[q.id]={x:start.x+d*1.18,y:start.y+sign*.55};
   pairs.push({markerId:q.id,runnerId:p.id});assign[q.id]=p.id;
  }
  // Leave a single screen in the line of the free kick, clear of the
  // 9.15 m arc. Keep a covering defender and two outlets behind the pairs.
  const reserve=delivery?[at(92.5,-1.5),at(85,-17),at(67,-21),at(49,-7)]:[at(92,20),at(98,9),at(94,-10),at(76,1),at(61,9)];
  if(delivery){
   const scale=9.75/distance(point,goal(d));
   reserve.splice(1,0,{x:lerp(point.x,goal(d).x,scale),y:lerp(point.y,34,scale)});
   // The broadcast cut ends the appeal. A marker must not walk back
   // towards the referee or replay an earlier fall during the new run.
   delete r.whistle;delete r.protest;w.challenge=null;
   w.phase="프리킥 · 세트피스 준비";
  }
  for(let i=routes.length;i<markers.length;i++)starts[markers[i].id]=reserve[i-routes.length];
  const keeper=w.players.find(p=>p.active&&p.side!==side&&!p.row);
  if(keeper)starts[keeper.id]=at(102.9,.85);
  const short=!delivery&&!joining&&!!runners[5]&&rng()<.085;
  const receiver=short?runners[5]:runners[Math.floor(rng()*Math.min(3,runners.length))];
  const target=short?starts[receiver.id]:lanes[receiver.id].end;
  const error=clamp(1.5-skillDelta(taker.pass)*.035,.62,2.4);
  const aim=short?target:{x:target.x+(rng()-.5)*error,y:target.y+(rng()-.5)*error};
  const yaw=Math.atan2(aim.x-point.x,aim.y-point.y);
  Object.assign(r,{takerId:taker.id,receiver:receiver.id,corner:{starts,lanes,pairs,assign},short,aim,yaw,run:false,left:2.4});
  for(const p of w.players){
   const mark=starts[p.id];
   if(!mark)continue;
   Object.assign(p,mark,{tx:mark.x,ty:mark.y,vx:0,vy:0,think:0,duel:null,firstTouch:null});
  }
  if(joining){
   r.corner.joiningId=joining.id;
   skillMotion(w,joining,"lastCorner",1.45,d*sign).stage="signal";
   w.phase="골키퍼 공격 가담";
  }
  deliveryStride(r,taker);
 }
 function deliveryStride(r,taker){
  const t=clamp(1-r.left,0,1),back=2.95-2.45*t*t;
  const dx=Math.sin(r.yaw),dy=Math.cos(r.yaw);
  const x=r.point.x-dx*back,y=r.point.y-dy*back;
  // The run starts outside the touchline. Keep the public lineup inside
  // its normalised pitch, with the actual walk-up carried by the restart.
  r.approach={x:x/W,y:y/H};r.run=t>0;
  taker.x=taker.tx=clamp(x,0,W);taker.y=taker.ty=clamp(y,0,H);
  taker.vx=dx*t*4.9;taker.vy=dy*t*4.9;
 }
 function cornerRestart(w,side,point,minute,index,decisions,rng){
  const decisionId=side+"-"+minute+(w.addedMinute?"+ "+w.addedMinute:"")+"-"+index+"-corner";
  restart(w,side,point,"corner",2.4,{decisionId});
  setDelivery(w,w.restart,rng,minute);
  const taker=w.players.find(p=>p.id===w.restart.takerId);
  decisions.push({minute,at:index/STEPS,side,type:"corner",decisionId,...(w.restart.corner.joiningId?{joiningId:w.restart.corner.joiningId}:{}),playerId:taker.id,playerName:taker.name,location:{x:point.x/W,y:point.y/H}});
 }
 function cornerTarget(p,w,plan){
  const f=w.ball.flight,t=f?f.age:-w.restart.left;
  const lane=plan.lanes[p.id],id=plan.assign[p.id];
  if(lane){
   // Show on one shoulder before cutting back across the marker.
   if(t<lane.go){
    const start=plan.starts[p.id],sell=ease((t-lane.go+1.25)/.56);
    return {x:lerp(start.x,lane.check.x,sell),y:lerp(start.y,lane.check.y,sell)};
   }
   return lane.end;
  }
  if(id){
   const runner=w.players.find(q=>q.id===id&&q.active);
   if(!runner)return plan.starts[p.id];
   const d=runner.dir,anticipate=clamp(.34+skillDelta(p.def)*.009,.13,.55);
   // Start goal-side and check the runner's shoulder. Attack the actual
   // dropping ball only late enough that a good run can beat the marker.
   const shade=1-ease((t-plan.lanes[id].go+.1)/.55);
   const inside=Math.sign(34-runner.y);
   const x=runner.x+d*(1.12-.16*shade)+runner.vx*anticipate;
   const y=runner.y+runner.vy*anticipate+inside*.42*shade;
   if(f?.cross&&f.receiver===id){
    const close=clamp((.78+anticipate-(f.travelTime-t))/.62,0,1);
    return {x:lerp(x,f.point.x+d*.42,close),y:lerp(y,f.point.y,close)};
   }
   return {x,y};
  }
  return plan.starts[p.id];
 }
 function takeDelivery(w,r,taker,rng){
  const len=distance(r.point,r.aim);
  const travelTime=r.short?arrival(len,w?.ball.decay):r.delivery?clamp(len/18.5,1.33,2.4):clamp(len/18,1.27,2.18);
  // Drive the near-post ball at forehead level and float a longer
  // delivery a little higher for the runner attacking the far post.
  const receiver=w.players.find(p=>p.id===r.receiver);
  const targetHeight=clamp(receiver.heightCm*.01+.08+(len-30)*.019,1.78,2.14);
  w.restart=null;
  kick(w,taker,r.aim,"pass",rng,{origin:r.point,receiver:r.receiver,travelTime,restart:r.kind,
   cross:!r.short,loft:!r.short,targetHeight,decisionId:r.decisionId,corner:r.corner});
  if(r.delivery){
   const b=w.ball;
   w.lastStrike.foot=taker.preferredFoot==="L"?"L":"R";
   // Bend transverse to the predominant direction of travel, including
   // a deep central pass with almost no lateral displacement.
   const across=Math.abs(b.vx)>Math.abs(b.vy);
   b.flight.bendAcross=across;
   const turn=w.lastStrike.foot==="R"?1:-1;
   bend(w,(across?Math.sign(b.vx):-Math.sign(b.vy))*turn*clamp(len*.045,.68,1.8));
   w.phase="프리킥 · 크로스";
  }else if(!r.short)bend(w,-taker.dir*(.85+rng()*.85));
 }
 // Motion is a record of the action, independent of equipped-skill bonuses.
 // A player owns one cue at a time. Never mutate arrays held by older frames.
 function skillMotion(w,p,key,duration,side=1,delay=0){
  const cue={id:p.id,key,time:w.time+delay,duration,side:side<0?-1:1};
  const live=w.motions?.filter(m=>m.id!==p.id&&m.time+m.duration>w.time);
  w.motions=live?.length?[...live,cue]:[cue];
  return cue;
 }
 // Skill bonuses live only for the current decision. No extra random draws.
 function proc(w,p,key,points){
  if(!p.skills?.includes(key))return 0;
  // Hold the bonus for the continuous action, without counting every tick.
  const ongoing=p.lastSkill===key&&w.time-(p.skillTick??-10)<.35;
  // A new ball action can trigger immediately. Continuous running stays one event.
  const repeatWindow=key==="recover"||key==="sprint"?3:key==="read"||key==="touch"?1.65:1.15;
  p.skillTick=w.time;
  if(!ongoing&&(p.lastSkill!==key||w.time-(p.skillAt??-10)>repeatWindow)){
   // Record at the start of each activation, independently of display sampling.
   (w.metrics.activations??=[]).push([p.id,key,w.addedMinute||0]);
   p.lastSkill=key;
   p.skillAt=w.time;
  }
  return points;
 }
 // These phases depend only on the player ID. Keep them private so a
 // worker snapshot never needs to serialize or restore the lookup table.
 const movement=Symbol("movement");
 function roles(team,side,m,old,base,tactic,detail,seed){
  const slots=root.FIFOSLineup.slots(team.formation||"4-3-3"),d=dir(side,m),by=new Map(team.players.map(p=>[p.id,p]));
  return team.startingXI.map((id,i)=>{const p=by.get(id),slot=slots[i],prev=old?.find(q=>q.id===id)||old?.find(q=>q.side===side&&q.index===i),geometry=root.FIFOSLineup.pitchSlot(team.formation||"4-3-3",slot),row=geometry.roleRow,
   x=fx(geometry.depth,d),lane=geometry.lane,y=d>0?lane:H-lane,e=root.FIFOSTactics.execution(p,slot.position,p.tacticalRole||"normal",detail,tactic),ability=k=>clamp(e.stat(k)+(["passing","defending"].includes(k)?team.tacticalContext?.bonus||0:0),1,109);
   const phases={id:hash(id),think:hash(id+"think"),support:hash(id+"support"),break:hash(id+"break"),
    control:hash(id+"control"),lane:hash(id+"lane"),run:hash(id+"run")};
   return {id,[movement]:phases,style:styleProfile(p),styleReads:prev?.id===id?prev.styleReads||{}:{},duelTrail:prev?.id===id?prev.duelTrail:null,shieldExit:prev?.id===id?prev.shieldExit:null,duelCount:prev?.id===id?prev.duelCount||0:0,mental:prev?.id===id&&prev.side===side&&prev.mental?prev.mental:mentalProfile(p,seed,side),errorAt:prev?.id===id&&prev.side===side?prev.errorAt??-1000:-1000,storyFoul:root.FIFOSPlayerTraits?.foul(p)??1,skills:p.matchSkills||[root.ForzaHidden?.signature(p)].filter(Boolean),side,index:i,setPieceTakers:team.setPieceTakers,row,role:e.role.role,roleFit:e.role.score,styleFit:e.style.score,roleExecution:e.role.execution,position:slot.position,preferredFoot:p.preferredFoot,number:p.shirtNumber??i+1,name:p.nameKo||p.name,dir:d,ax:x,ay:y,x:prev?.x??x,y:prev?.y??y,vx:prev?.vx??0,vy:prev?.vy??0,
    heightCm:Number.isFinite(p.heightCm)?clamp(p.heightCm,150,215):179,leadership:Number.isFinite(p.stats?.leadership)?ability("leadership"):75,pace:ability("pace"),burst:5.8+skillDelta(ability("pace"))*.045,pass:row===0?ability("kicking"):ability("passing"),shoot:ability("shooting"),dribble:ability("dribbling"),def:ability("defending"),physical:ability("physical"),reflexes:ability("reflexes"),handling:ability("handling"),keeper:ability("diving")*.28+ability("handling")*.20+ability("reflexes")*.32+ability("positioning")*.20,
    drain:root.FIFOSFitness.drain(p,detail,tactic),fatigue:root.FIFOSFitness.value(base,id),tactic,detail,think:prev?.id===id?prev.think:phases.id*.6,drive:prev?.id===id?prev.drive||0:0,slipUntil:prev?.id===id?prev.slipUntil:undefined,hold:prev?.id===id?prev.hold:0,burstUntil:prev?.id===id?prev.burstUntil:0,burstSide:prev?.id===id?prev.burstSide:0,burstStart:prev?.id===id?prev.burstStart:0,knock:prev?.id===id?prev.knock:null,roll:prev?.id===id?prev.roll:null,cutOffset:prev?.id===id?prev.cutOffset:0,evade:prev?.id===id?prev.evade:0,duel:prev?.id===id&&prev.duel?{...prev.duel}:null,duelRead:prev?.id===id?prev.duelRead:null,firstTouch:prev?.id===id?prev.firstTouch:null,runIn:prev?.id===id?prev.runIn||0:0,shotCount:prev?.id===id?prev.shotCount||0:0,lastShot:prev?.id===id?prev.lastShot??-100:-100,tx:prev?.tx??x,ty:prev?.ty??y,active:true};
  });
 }
 // Integrate the same decay used for receiver timing at fixed simulation steps.
 const rollDecay=Math.exp(-.205*DT);
 function rollSpeed(d){return clamp(8.6+.415*d,10,25);}
 // Short layoffs slow on the turf if the receiver misses the ball.
 // Apply the same rolling loss when predicting a loose-ball race.
 const rollingLoss=(b,f)=>(b.decay??rollDecay)*(f.overrun?0.9:1);
 // Keep prediction and integration on the same fixed-step surface.
 const surfaces={rain:[.169,.035,.34],downpour:[.232,.065,.30],snow:[.249,.025,.29],blizzard:[.285,.048,.25]};
 function arrival(d,rollDecay=Math.exp(-.205*DT)){
  const loss=clamp(d*(1-rollDecay)/(DT*rollSpeed(d)),0,.98);
  return DT*Math.log1p(-loss)/Math.log(rollDecay);
 }
 // Open-play touches. Each impulse chooses a ground line once, then
 // the ball rolls in pitch coordinates while the runner catches up.
 // Leave traps, special moves and longer knock-ons to their own contacts.
 // A close-control impulse has a finite speed. During a check-step
 // keep the previous world-space ball position and let it settle instead
 // of jumping to the attack-facing boot when velocity approaches zero.
 function cushionCarry(p,b,target,prev,limit=1.075){
  const speed=Math.hypot(p.vx,p.vy),dx=target.x-b.x,dy=target.y-b.y;
  const gap=Math.hypot(dx,dy),max=DT*(speed+2.5);
  const step=Math.min(1,max/Math.max(.001,gap));
  let sx=dx*step,sy=dy*step;
  // A small amount of the old roll survives the touch. Fade it when
  // the ball is already settled or would leave the playable envelope.
  if(prev&&gap>.035){
   const retain=.22*Math.min(1,gap/.22);
   const nx=lerp(sx,prev.vx*DT,retain),ny=lerp(sy,prev.vy*DT,retain);
   if(Math.hypot(b.x+nx-p.x,b.y+ny-p.y)<=limit){sx=nx;sy=ny;}
  }
  let x=clamp(b.x+sx,.12,W-.12),y=clamp(b.y+sy,.12,H-.12);
  const reach=Math.hypot(x-p.x,y-p.y);
  // The foot may already be stretched at the contact. Do not create a
  // new long touch purely by damping a legal control step.
  if(reach>limit&&Math.hypot(b.x-p.x,b.y-p.y)<=limit+.04){
   x=lerp(p.x,x,limit/reach);y=lerp(p.y,y,limit/reach);
  }
  return {at:p.hold,x,y,vx:(x-b.x)/DT*.82,vy:(y-b.y)/DT*.82,
   drag:.82,ticks:0,foot:prev?.foot||(p.preferredFoot==="L"?-1:1),age:DT,settling:true};
 }
 function carryRoll(p,w){
  const b=w.ball,trap=p.firstTouch,speed=Math.hypot(p.vx,p.vy);
  if(!p.row||p.duel||chasingTouch(p)||w.restart||b.z>.01)return null;
  const prior=p.roll;
  // A ball fed into the run can be pushed on as soon as it clears
  // the support leg. A check, cross-body turn or shield needs the full
  // cushion. Keep the roll in world space even if the hips turn later.
  const follow=trap?.roll&&!trap.exit&&p.hold>=trap.roll.coast+.085&&
   p.hold<trap.duration&&speed>2.15&&
   (trap.roll.vx*p.vx+trap.roll.vy*p.vy)>speed*speed*.72&&
   ((b.x-p.x)*p.vx+(b.y-p.y)*p.vy)>-.12*speed&&
   Math.abs((b.x-p.x)*p.vy-(b.y-p.y)*p.vx)<.41*speed;
  if(trap&&!follow&&!prior?.following&&p.hold-(trap.start||0)<trap.duration){
   // Preserve the measured impact and cushion in world coordinates,
   // including diagonal passes received while changing direction.
   if(!trap.incoming)return null;
   const target=controlFoot(p);
   const limit=1.05+Math.max(0,(trap.reach||0)-1.05)*(1-ease((p.hold-(trap.start||0))/DT));
   const pace=Math.hypot(target.x-b.x,target.y-b.y);
   // The cushioning foot can redirect a moving ball, not pull it
   // through the stance in a single step during a sharp change of heading.
   if(pace<=DT*(speed+(trap.roll?3.8:7.8)))return null;
   return cushionCarry(p,b,target,prior,limit);
  }
  if(trap?.roll&&!follow&&!prior&&p.hold<trap.duration+DT){
   // Brake or change feet over one control step instead of snapping to
   // the idle stance as soon as the reception animation ends.
   const target=controlFoot(p);
   if(distance(b,target)>DT*(speed+2.5))return cushionCarry(p,b,target,prior);
  }
  if(speed<1.05){
   if(trap?.roll&&p.hold<trap.duration+.55){
    // When checking the run, let the ball come to rest on the grass.
    // A small adjustment of the stance must not tow it backwards.
    const gap=distance(p,b);
    if(gap>.31&&gap<.80&&(b.x-p.x)*p.dir>-.08){
     const drag=.52;
     const vx=prior?.settling?prior.vx*drag:0,vy=prior?.settling?prior.vy*drag:0;
     const x=b.x+vx*DT,y=b.y+vy*DT;
     if(Math.hypot(x-p.x,y-p.y)<.82)
      return {at:p.hold,x:clamp(x,.12,W-.12),y:clamp(y,.12,H-.12),
       vx,vy,drag,ticks:0,foot:prior?.foot,age:DT,settling:true};
    }
   }
   if(!prior)return null;
   const target=runningFoot(p),gap=distance(b,target);
   // A stopped runner may still be turning across the previous roll.
   // Release to the idle stance only when it is one control step away.
   if(gap<=DT*(speed+2.5))return null;
   return cushionCarry(p,b,target,prior);
  }
  const ux=p.vx/speed,uy=p.vy/speed,dx=b.x-p.x,dy=b.y-p.y;
  // See a closing boot before committing to the next long stride.
  // Cushion across the body only when the ball is within playing reach.
  let room=1,shield=0;
  for(const q of w.players)if(q.active&&q.side!==p.side){
   const rx=q.x-b.x+.19*(q.vx-p.vx),ry=q.y-b.y+.19*(q.vy-p.vy);
   const d2=rx*rx+ry*ry;
   if(d2<16){
    const free=clamp((d2-1.44)/14,0,1);
    if(free<room){
     room=free;
     shield=clamp(uy*rx-ux*ry,-1,1)*(1-free);
    }
   }
  }
  const prev=p.roll;
  if(prev&&!prev.settling&&Math.abs(prev.at+DT-p.hold)<1e-7&&prev.ticks>0){
   const sx=prev.vx*DT,sy=prev.vy*DT;
   const lead=(dx+sx)*ux+(dy+sy)*uy;
   // A cut, a sudden brake, or catching up to the rolling ball calls
   // for a fresh control touch. Never rotate a free roll with the hips.
   if((room>.22||prev.ticks<=2)&&lead>.30&&(dx+sx)**2+(dy+sy)**2<1.07**2&&Math.abs((dx+sx)*uy-(dy+sy)*ux)<.44){
    return {at:p.hold,x:clamp(b.x+sx,.12,W-.12),y:clamp(b.y+sy,.12,H-.12),
     vx:prev.vx*prev.drag,vy:prev.vy*prev.drag,drag:prev.drag,ticks:prev.ticks-1,foot:prev.foot,age:prev.age+DT};
   }
  }
  const run=clamp((speed-1.45)/4,0,1),space=room*(.42+.58*run);
  // A skilled finisher takes an extra setup touch in the shooting lane.
  // Bias it to the preferred boot in space, away from pressure in traffic.
  const technique=clamp((Math.min(p.dribble,p.shoot)-86)/13,0,1);
  const finish=technique*ease((depth(p,p.dir)-72)/14)*ease((18-Math.abs(p.y-34))/8);
  const boot=p.preferredFoot==="L"?-1:1;
  const foot=prev?.foot?-prev.foot:trap?.roll&&p.hold<trap.duration+DT?trap.roll.foot:boot;
  const tight=affinity(p,"tight"),direct=affinity(p,"directTouch");
  const ticks=3+Math.round(3*space*(1-.7*finish)-.65*tight*(1-space));
  const along=dx*ux+dy*uy+speed*DT,across=dy*ux-dx*uy;
  // The first 100 ms include the push off the instep and a short skid.
  // Then the free roll loses pace more slowly. Solve both phases together
  // so the ball returns to the next stride without an extra correction.
  const drag=.936-.076*space;
  const tail=(1-drag**(ticks-1))/(1-drag),maxStep=speed*DT+.31;
  // At sprint pace the capped push must still cover one full cycle.
  const skid=Math.max(drag-.055-.045*(1-run),(ticks*speed*DT/maxStep-1)/tail);
  const gain=1/(1+skid*tail);
  const lead=.43+.055*run+.03*room+.05*(direct*space-tight*(1-space));
  const cross=clamp((lerp(foot*.105,boot*.20,finish)*room+(.24+.14*finish)*shield-across)*gain,-.16,.16);
  const stride=clamp((speed*DT*ticks+lead-along)*gain,.025,maxStep);
  const sx=ux*stride-uy*cross,sy=uy*stride+ux*cross;
  // After a knock-on, let the runner close the last gap before another
  // push. A full running stride here would leave the ball out in front.
  if((dx+sx)**2+(dy+sy)**2>1.075**2)
   return cushionCarry(p,b,{x:p.x+ux*lead-uy*across*.5,y:p.y+uy*lead+ux*across*.5},prev);
  return {at:p.hold,x:clamp(b.x+sx,.12,W-.12),y:clamp(b.y+sy,.12,H-.12),
   vx:sx/DT*skid,vy:sy/DT*skid,drag,ticks:ticks-1,foot,age:DT,...(follow?{following:true}:{})};
 }
 function foot(p){
  if(p.roll&&p.roll.at===p.hold)return {x:p.roll.x,y:p.roll.y};
  return controlFoot(p);
 }
 function controlFoot(p){
  const normal=runningFoot(p),touch=p.firstTouch;
  if(!touch||!Number.isFinite(touch.dx)||!Number.isFinite(touch.dy))return normal;
  const age=p.hold-(touch.start||0);
  // A receiver checking back can still be pivoting through the ball as
  // the cushion ends. Cover the first two control steps of that pivot.
  const guide=touch.instX!=null&&!touch.exit&&age<touch.duration+2*DT;
  if(age>=touch.duration&&!guide)return normal;
  const t=clamp(age/touch.duration,0,1),weight=1-t*t*(3-2*t);
  // The foot yields most quickly just after a driven pass hits it.
  const pulse=4*t*(1-t)*(1+(touch.absorb||0)*(1-2*t));
  let x=lerp(normal.x,p.x+touch.dx,weight)+pulse*(touch.push||0);
  let y=lerp(normal.y,p.y+touch.dy,weight)+pulse*(touch.open||0);
  // On a turn the direct line to the next stride can pass through the
  // standing leg. Roll around the instep chosen at contact, keeping both
  // endpoints and any deliberate escape from a press intact.
  if(touch.roll){
   const r=touch.roll,k=Math.min(age,r.coast);
   const travel=k*(1-.74*k)+(age-k)*(1-1.48*k);
   // Wait until the instep has yielded before seeking the next step.
   const blend=ease((age-r.coast)/(touch.duration-r.coast));
   x=lerp(r.x+r.vx*travel,normal.x,blend);
   y=lerp(r.y+r.vy*travel,normal.y,blend);
  }
  if(guide){
   const along=(x-p.x)*touch.instY-(y-p.y)*touch.instX;
   const across=(x-p.x)*touch.instX+(y-p.y)*touch.instY;
   const arc=ease((.53-Math.abs(along))/.31)*ease((age-.09)/.11)*ease((across+.32)/.32)*clamp(.29-across,0,.32);
   x+=arc*touch.instX;y+=arc*touch.instY;
  }
  // Draw an opposite-side reception around the planted leg. Both ends
  // of the arc are fixed at the measured touch and the next running step.
  if(touch.loft&&touch.dx*(normal.x-p.x)+touch.dy*(normal.y-p.y)<0){
   const bend=touch.bend*4*weight*(1-weight);
   x-=bend*touch.dy;y+=bend*touch.dx;
  }
  // A live pass can meet the receiving boot inside the usual 12 cm
  // dribble margin. Preserve its measured position on the contact tick
  // so the incoming path and the first possession sample meet exactly.
  const margin=age===0&&Number.isFinite(touch.reach)?0:.12;
  x=clamp(x,margin,W-margin);y=clamp(y,margin,H-margin);
  // Incoming momentum and the side-step can add up on a diagonal touch.
  // Preserve that direction, but keep a controlled ball within one stride.
  const reach=Math.hypot(x-p.x,y-p.y);
  // A stretched boot already touched the ball at this distance. Draw
  // it in over the plant instead of snapping the ball to a second point.
  const draw=touch.incoming?1-ease(age/DT):weight;
  const limit=1.05+Math.max(0,(touch.reach||0)-1.05)*draw;
  if(reach>limit)return {x:lerp(p.x,x,limit/reach),y:lerp(p.y,y,limit/reach)};
  return {x,y};
 }
 // One longer touch after close control. Its line is chosen at contact;
 // a defender arriving during the chase can still intercept the ball.
 function pushLane(p,w,target){
  if(p.knock||p.row<2||p.hold<.75||p.hold>3.3||w.receipt?.marginM>0||
    p.fatigue<31||w.lastPass?.wall||p.duel?.kind==="shield"||w.restart)return;
  const depthM=depth(p,p.dir),wide=Math.abs(p.y-34)>14;
  if(depthM<22||depthM>(wide?84:71))return;
  if(p.duelTrail){
   const marker=w.players.find(q=>q.id===p.duelTrail.marker&&q.active);
   if(!beatMarker(p,p.duelTrail,marker)||(p.x-marker.x)*p.dir<.85||
     p.duel&&p.hold-p.duel.start<p.duel.duration*.75)return;
  }else{
   if(!wide||p.duel||p.detail.approach==="possession"||p.detail.tempo==="slow")return;
   const quick=depthM<76&&breakawayStride(p);
   if(p.hold<(quick?.9:1.15)||p.vx*p.dir<(quick?4.2:4.6))return;
  }
  const speed=Math.hypot(p.vx,p.vy);
  if(speed<3.55||p.vx*p.dir<speed*.72)return;
  const dx=target.x-p.x,dy=target.y-p.y,len=Math.hypot(dx,dy);
  if(len<4.6||(p.vx*dx+p.vy*dy)<speed*len*.88)return;
  const ux=dx/len,uy=dy/len;
  // Look along the full path, including the covering defender's run.
  const duration=speed>5.25?.7:.8,travel=speed*duration+1;
  if(Math.min(p.y+uy*travel,H-p.y-uy*travel)<1.2)return;
  for(const q of w.players){
   if(!q.active||q===p)continue;
   const x=q.x-p.x,y=q.y-p.y,along=x*ux+y*uy;
   if(along<-.65||along>travel+5)continue;
   const rx=x-.65*ux,ry=y-.65*uy;
   const vx=q.vx-ux*(speed+1.25),vy=q.vy-uy*(speed+1.25);
   const at=clamp(-(rx*vx+ry*vy)/Math.max(.01,vx*vx+vy*vy),0,duration);
   if((rx+vx*at)**2+(ry+vy*at)**2<(q.side===p.side?.8:2.05)**2)return;
  }
  // Immutable so an in-flight touch survives an orders resimulation.
  p.knock={start:p.hold,duration,ux,uy,reach:clamp(.62+.14*(speed-3)+.16*affinity(p,"directTouch"),.62,1.12)};
  skillMotion(w,p,"sprint",duration,Math.sign(uy)*p.dir||1);
 }
 function runningFoot(p){
  const speed=Math.hypot(p.vx,p.vy),move=p.duel;
  // Keep a short touch while changing feet. Push ahead on the exit stride.
  const run=clamp((speed-1)/4.8,0,1),cut=Math.min(1,Math.abs(p.cutOffset||0)/5);
  // Short inside touch, then extend on the exit stride without a hard switch.
  const stride=Math.sin(p.hold*10.5)*run*(1-cut*.72);
  const exit=clamp(((p.burstUntil||0)-p.hold)/.22,0,1);
  const touch=(affinity(p,"directTouch")*.07-affinity(p,"tight")*.08)*run;
  const reach=.54+(p.drive||0)*(.064+.04*stride)+.26*run-.14*cut+.09*exit+.105*stride+touch;
  // Cushion a slowing touch. Do not snap the ball from the moving
  // foot to the other side of the body on the 1 m/s threshold.
  const moving=clamp((speed-.2)/1.15,0,1);
  let dx=lerp(p.dir,p.vx/Math.max(.2,speed),moving)*reach,dy=p.vy/Math.max(.2,speed)*moving*reach;
  dy+=.046*stride*p.vx/Math.max(1,speed);
  dx-=.046*stride*p.vy/Math.max(1,speed);
  if(move){
   dx=lerp(dx,move.dx,move.weight);
   dy=lerp(dy,move.dy,move.weight);
  }
  const k=p.knock;
  if(k&&p.hold>=k.start&&p.hold<k.start+k.duration){
   const t=(p.hold-k.start)/k.duration;
   // The boot sends the ball ahead, the runner closes the lead over
   // two steps. Taper at catch-up instead of dragging it back on a turn.
   const extension=6.75*t*(1-t)*(1-t)*k.reach;
   const blend=ease(t*4)*ease((1-t)*4);
   dx=lerp(dx,k.ux*.63,blend)+k.ux*extension;
   dy=lerp(dy,k.uy*.63,blend)+k.uy*extension;
  }
  return {x:clamp(p.x+dx,.12,W-.12),y:clamp(p.y+dy,.12,H-.12)};
 }
 // Form up from the CURRENT XI. Keep substitutions, dismissals, tactical
 // slots, fatigue and the match clock. Never chase the centre spot from a goal.
 function placeTeams(players,side){
  const eligible=players.filter(p=>p.active&&p.side===side&&p.row>0);
  const taker=eligible.slice().sort((a,b)=>b.row-a.row||Math.abs(a.ay-34)-Math.abs(b.ay-34))[0];
  for(const p of players){
   const d=p.dir,y=p.ay,base=depth({x:p.ax},d);
   const gap=p.side===side?4.5:Math.sqrt(Math.max(0,9.6**2-(y-34)**2));
   const x=Math.min(W/2-gap,base*.64+2,49);
   p.x=p.tx=p===taker?W/2-d*.75:fx(x,d);
   p.y=p.ty=p===taker?H/2:y;
   p.burstUntil=0;p.duel=null;p.duelRead=null;p.duelTrail=null;p.shieldExit=null;p.duelCount=0;p.knock=null;p.roll=null;p.styleReads={};p.firstTouch=null;p.vx=p.vy=p.hold=p.think=0;
  }
  return taker;
 }
 function afterGoal(w,side,minute){
  const contact=capture(w,minute),point={x:W/2,y:H/2},taker=placeTeams(w.players,side);
  w.lastStrike=null;
  restart(w,side,point,"kickoff",2.3,{takerId:taker.id,contact});
 }
 function centrePass(w,r,players){
  const own=players.filter(p=>p.side===r.side&&p.row>0);
  const p=own.find(p=>p.id===r.takerId)||nearest(own,r.point);
  // One short supporting pass from the spot. Movement resumes after contact.
  const q=nearest(own.filter(o=>o!==p),r.point);
  p.x=p.tx=W/2-p.dir*.75;p.y=p.ty=34;
  const len=distance(r.point,q);
  w.restart=null;
  kick(w,p,{x:q.x,y:q.y},"pass",null,{origin:r.point,receiver:q.id,restart:"kickoff",travelTime:len/clamp(10+len*.34,12,24)});
  w.phase="킥오프";
 }
 // Keep the same world layout as the match acquires its first goal,
 // foul, keeper action or restart. An unset field still reads as undefined.
 function worldState(source){
  return {
   addedMinute:undefined,anchor:undefined,attack:undefined,attackSeed:undefined,ball:undefined,bootTouch:undefined,
   breakUntil:undefined,challenge:undefined,chest:undefined,claim:undefined,conductMinute:undefined,counter:undefined,
   defense:undefined,delivery:undefined,dispersion:undefined,distribution:undefined,eliteLeague:undefined,firstLeg:undefined,
   flag:undefined,flankRun:undefined,foulImpact:undefined,foulMinute:undefined,foulReads:undefined,groundTouch:undefined,
   homeChance:undefined,keeperCut:undefined,lastBlindRun:undefined,lastCombination:undefined,lastCreative:undefined,
   lastFoul:undefined,lastGoal:undefined,lastKeeperRush:undefined,lastLapse:undefined,lastOneTouch:undefined,lastOverlap:undefined,
   lastParry:undefined,lastPass:undefined,lastRunPlan:undefined,lastStrike:undefined,lastSurprise:undefined,lines:undefined,
   loftTouch:undefined,markTargets:undefined,matchContext:undefined,matchup:undefined,metrics:undefined,missed:undefined,
   motions:undefined,nextSlip:undefined,offball:undefined,official:undefined,oppositionOrders:undefined,overlap:undefined,
   parry:undefined,phase:undefined,plantLane:undefined,players:undefined,receipt:undefined,replant:undefined,
   restart:undefined,runPlan:undefined,sampleStep:undefined,scoop:undefined,score:undefined,scoreOffset:undefined,
   secondBall:undefined,secure:undefined,shotLanding:undefined,shoulder:undefined,situation:undefined,spread:undefined,
   styleAction:undefined,time:undefined,turnover:undefined,
   ...source
  };
 }
 function startWorld(players,side="home"){
  const point={x:W/2,y:H/2},taker=placeTeams(players,side);
  return worldState({official:{x:48,y:42,vx:0,vy:0,burst:6},players,ball:{...point,z:0,vx:0,vy:0,vz:0,owner:null,side,flight:null},
   restart:{kind:"kickoff",side,point,left:.5,takerId:taker.id},lastPass:null,phase:"킥오프 준비",time:0});
 }
 function nearest(list,point,exclude=null){
  let best=null,bd=Infinity;
  for(const p of list){
   if(p===exclude)continue;
   const dx=p.x-point.x;
   if(Math.abs(dx)>=bd)continue;
   const dy=p.y-point.y;
   if(Math.abs(dy)>=bd)continue;
   const d=Math.hypot(dx,dy);
   if(d<bd){bd=d;best=p;}
  }
  return best;
 }
 // The referee follows a diagonal behind play, outside the passing lane.
 // Separate state keeps the official out of selection, possession and offside.
 const flagDuration=1.55;
 function followPlay(w){
  const b=w.ball,d=w.players.find(p=>p.side===b.side)?.dir||1;
  const ref=w.official??={x:48,y:42,vx:0,vy:0,burst:6};
  const pk=w.restart?.kind==="penalty",corner=w.restart?.kind==="corner";
  // Hold a central diagonal. A clearance or a one-touch turnover should
  // not send the referee sprinting to the far corner and straight back.
  const runner=b.owner==null?undefined:w.players.find(p=>p.id===b.owner);
  const lead=w.restart?0:clamp((runner?.vx??b.vx)*.38,-5,5);
  const x=pk?fx(85,d):clamp(52.5+(b.x+lead-52.5)*.79-d*(corner?9:4),21,84);
  const y=pk?(ref.y<34?26:42):corner?(b.y<34?26:42):
   34+(b.y-34)*.49+5*Math.tanh((x-52.5)/16);
  const ease=pk?1:1-Math.exp(-DT*2.25);
  ref.tx=lerp(ref.tx??ref.x,x,ease);
  ref.ty=lerp(ref.ty??ref.y,y,ease);
  // Anticipate the nearest crossing run, stepping aside without changing
  // the ball or any player. Fade the sidestep once the lane has cleared.
  let avoidX=0,avoidY=0,nearestGap=2.85;
  if(!w.restart)for(const q of w.players){
   if(!q.active)continue;
   const dx=ref.x-q.x+(ref.vx-q.vx)*.30,dy=ref.y-q.y+(ref.vy-q.vy)*.30;
   if(Math.abs(dx)>nearestGap||Math.abs(dy)>nearestGap)continue;
   const gap=Math.hypot(dx,dy);
   if(gap>=nearestGap)continue;
   nearestGap=gap;
   const push=(2.85-gap)*2.2/Math.max(.15,gap);
   avoidX=dx*push;avoidY=dy*push;
  }
  ref.avoidX=lerp(ref.avoidX||0,avoidX,.46);
  ref.avoidY=lerp(ref.avoidY||0,avoidY,.46);
  const target={x:clamp(ref.tx+ref.avoidX,20,85),y:ref.ty+ref.avoidY};
  const gap=distance(ref,target);
  ref.burst=pk?12:7.8;
  let pace=pk?8.6:clamp((gap-1.8)*.68+(2.85-nearestGap)*1.75,0,6.9);
  // Brake at the whistle instead of sprinting away from the appeal.
  // Meet a distant runner partway, allowing for their stopping distance.
  const cue=w.restart?.protest;
  if(cue&&!pk&&w.time-cue.time<cue.duration){
   const p=w.players.find(q=>q.active&&q.id===cue.ids[0]);
   if(p){
    const dx=p.x-ref.x,dy=p.y-ref.y,d=Math.hypot(dx,dy)||1;
    const closing=Math.max(0,-(p.vx*dx+p.vy*dy)/d);
    const step=clamp(d-1.8-.55*closing,-1.3,3.5);
    target.x=clamp(ref.x+dx*step/d,20,85);
    target.y=clamp(ref.y+dy*step/d,9,59);
    pace=Math.min(3.4,Math.abs(step)*1.5);
   }
  }
  steer(ref,target.x,target.y,pace,DT);
  // An incoming sprint can still overrun the braking target. Let the
  // official yield the last step without displacing either footballer.
  if(cue&&w.time-cue.time<cue.duration)for(const id of cue.ids){
   const p=w.players.find(q=>q.active&&q.id===id);
   if(!p)continue;
   const dx=ref.x-p.x,dy=ref.y-p.y,dist=Math.hypot(dx,dy);
   if(dist>=1.14)continue;
   const x=dx-(ref.vx-p.vx)*DT,y=dy-(ref.vy-p.vy)*DT;
   const yaw=Math.atan2(x,y),gap=Math.min(1.14,Math.hypot(x,y)+.22);
   const sx=p.x+gap*Math.sin(yaw)-ref.x,sy=p.y+gap*Math.cos(yaw)-ref.y;
   ref.x+=sx;ref.y+=sy;ref.vx+=sx/DT;ref.vy+=sy/DT;
  }
  // Assistant motion is visual only. Never use the runner's position to rule offside.
  w.lines=[-1,1].map((dir,i)=>{
   let first=0,second=0;
   for(const p of w.players)if(p.active&&p.dir===-dir){
    const v=depth(p,dir);
    if(v>first){second=first;first=v;}else if(v>second)second=v;
   }
   // At the near flag leave the angled run-up clear. This only shifts
   // the assistant's feet; the offside line still uses the ball/defenders.
   const atFlag=corner&&dir===d&&(b.y>34)===(dir>0);
   const target=fx(atFlag?W-3.5:Math.max(W/2,second,depth(b,dir)),dir),old=w.lines?.[i];
   if(!old)return {x:target,vx:0,target};
   const delta=target-old.x;
   const pace=clamp((target-old.target)/DT,-7,7);
   // Brake at the whistle instead of chasing the relocated free kick.
   const stopped=w.flag?.dir===dir&&w.time-w.flag.time<flagDuration+.28;
   const settled=Math.abs(delta)<.14&&Math.abs(pace)<.55;
   const desired=stopped||settled?0:clamp(delta*4+pace*clamp(Math.abs(delta)/2,0,.7),-9,9);
   const vx=old.vx+clamp(desired-old.vx,-1.35,1.35);
   const pos=clamp(old.x+vx*DT,dir>0?W/2:0,dir>0?W:W/2);
   return {x:pos,vx:(pos-old.x)/DT,target};
  });
 }
 // Record positions without keeping 22 full player objects for each of
 // ~2,500 samples. A packet owns no references to mutable simulation state.
 const lineups=new WeakMap(),recentPositions=new Map();
 function recordPositions(players,owner,motion=new Float64Array(players.length*4),chest,verify=true){
  let lineup=lineups.get(players);

  let active=-1,duel,receiving=false,count=0;
  for(const p of players){
   if(!p.active)continue;
   const prev=lineup?.[count];
   // The team sheet and direction are fixed between minute boundaries
   // and substitution commands. A dismissal can still shift the active
   // indices on any tick, so always verify player identity.
   if(!prev||prev.id!==p.id||verify&&(prev.dir!==p.dir||prev.position!==p.position||prev.row!==p.row||prev.index!==p.index||prev.number!==p.number||prev.name!==p.name||prev.side!==p.side)){
    lineup=players.filter(q=>q.active).map(({id,side,index,row,position,number,name,dir})=>({id,side,index,row,position,number,name,dir}));
    lineups.set(players,lineup);
   }
   const j=count*4;
   motion[j]=p.x/W;motion[j+1]=p.y/H;motion[j+2]=p.vx/W;motion[j+3]=p.vy/H;
   if(p.id===owner){
    active=count;
    if(p.duel){
     duel={kind:p.duel.kind,lean:p.duel.dy*p.duel.weight*p.dir};
     if(p.duel.markerId)duel.markerId=p.duel.markerId;
     if(p.duel.kind==="feint"){
      duel.rate=.98/p.duel.duration;
      duel.age=(p.hold-p.duel.start)*duel.rate;
      duel.exit=p.duel.side*p.dir;
      if(p.duel.shoulder)duel.shoulder=true;
      if(p.duel.fakeFoot)duel.fakeFoot=p.duel.fakeFoot;
     }
    }
    // Preserve the actual push-off time even when the marker drops away.
    if(p.burstUntil>p.hold){
     duel??={kind:"burst",lean:0};
     duel.burstAge=Math.max(0,p.hold-p.burstStart);
     duel.exit??=p.burstSide*p.dir;
    }
    if(p.knock&&p.hold-p.knock.start<=p.knock.duration+1e-6){
     duel??={kind:"burst",lean:0};
     duel.knockAge=p.hold-p.knock.start;duel.knockDuration=p.knock.duration;
    }
    receiving=!!p.firstTouch&&p.hold<p.firstTouch.duration||!!(chest&&chest.id===p.id);
   }
   count++;
  }
  return {lineup,motion,count,active,duel,receiving};
 }
 function readPositions(packet){
  if(recentPositions.has(packet))return recentPositions.get(packet);
  const {lineup,motion,count,active,duel,receiving}=packet,rows=[];
  for(let i=0;i<count;i++){
   const j=i*4,p=lineup[i];
   const row={id:p.id,side:p.side,index:p.index,row:p.row,position:p.position,number:p.number,name:p.name,dir:p.dir,
    x:motion[j],y:motion[j+1],vx:motion[j+2],vy:motion[j+3],active:i===active};
   if(row.active&&duel)row.duel=duel;
   if(row.active&&receiving)row.receiving=true;
   rows.push(row);
  }
  // A dribble preview can read the current packet and the next four.
  // Keep that window resident across redraws instead of decoding 22
  // players again on every call while the ball stays with one runner.
  if(recentPositions.size>=5)recentPositions.delete(recentPositions.keys().next().value);
  recentPositions.set(packet,rows);
  return rows;
 }
 function capture(w,minute,motion){const b=w.ball,r=w.official,turf=b.flight?.turfSettle||b.flight?.turf,packet=recordPositions(w.players,b.owner,motion,b.z>0?w.chest:null,!w.sampleStep);
  const official=r?{x:r.x/W,y:r.y/H,vx:r.vx/W,vy:r.vy/H,...(w.restart?.kind==="penalty"?{pointAge:w.time-w.restart.whistle,spotX:w.restart.point.x/W,card:w.challenge?.card}:{})}:null;
  const flag=w.flag&&w.time-w.flag.time<flagDuration?w.flag.dir:0;
  // One transient contact per frame; no per-player animation allocations.
  const hit=w.shoulder,contact=hit&&!w.restart&&w.time-hit.time<.4?{...hit,age:w.time-hit.time}:null;
  // Keep only the impulse after the shoulders separate. It can affect the
  // recovery stride, but must never count as a second collision.
  const followThrough=hit&&!contact&&!w.restart&&hit.impulse>0&&w.time-hit.time<.6;
  // The first sample of a minute can follow a substitution/red card.
  // Drop assignments from the previous XI instead of moving the new player.
  let defense=!w.restart&&w.defense?.runner===b.owner?w.defense:null;
  if(defense&&!w.sampleStep){
   for(const id of [defense.id,defense.otherId,defense.beatenId])
    if(id&&!packet.lineup.some(p=>p.id===id&&p.row)){defense=null;break;}
  }
  const run=!w.restart&&w.offball?.owner===b.owner?w.offball:null;
  let offball=null;
  if(run){
   const {owner,runner,marker,partner,phase,side,weight}=run;
   if(w.sampleStep||[owner,runner,marker,partner].every(id=>!id||packet.lineup.some(p=>p.id===id&&p.row)))
    offball={owner,runner,marker,partner,phase,side,weight};
  }
  // Even ordinary timed runs get the shoulder check and outside-foot
  // plant when a real marker is nearby. Presentation only: no simulated
  // position, pass decision or random draw is changed by this cue.
  let runCue=null;
  const planned=!offball&&!w.restart&&w.runPlan?.owner===b.owner&&w.time<w.runPlan.until?w.runPlan:null;
  if(planned){
   const q=w.players.find(p=>p.id===planned.runner&&p.active),p=w.players.find(p=>p.id===planned.owner&&p.active);
   if(q?.row&&p?.row&&q.side===p.side){
    let marker=null,gap=7.0;
    for(const o of w.players)if(o.active&&o.row===1&&o.side!==q.side){
     const dist=distance(o,q);if(dist<gap){gap=dist;marker=o;}
    }
    const age=w.time-(planned.start??planned.until-1.85);
    const weight=ease((age+.1)/.30)*ease((planned.until-w.time)/.36);
    if(marker&&weight>0&&distance(q,p)<31&&q.vx*q.dir>-.9){
     const phase=age<.24?"check":q.vx*q.dir>1.8?"burst":"bend";
     runCue={owner:p.id,runner:q.id,marker:marker.id,phase,side:Math.sign(q.y-marker.y)||Math.sign(q.y-p.y)||q.dir,weight};
    }
   }
  }
  const missed=w.missed;
  const challenge=w.challenge&&w.time-w.challenge.time<1.5?w.challenge:null;
  // The final stride is a visual follow-through. It never lengthens the
  // existing recovery window for a tackle or an interception.
  const stepBack=missed?.runner&&!w.restart&&b.owner!==missed.id&&
   w.time-missed.time<(missed.duration??.62)?{...missed,age:w.time-missed.time}:null;
  const recovery=stepBack&&stepBack.age<.62?stepBack:null;
  if(w.motions?.some(m=>m.time+m.duration<=w.time)){
   const live=w.motions.filter(m=>m.time+m.duration>w.time);
   w.motions=live.length?live:null;
  }
  // A light presentation cue avoids unpacking all 22 player poses to
  // detect a shoulder drop or an extended touch on each display frame.
  const outlet=(w.secure||w.claim)?.cue;
  const action=packet.duel;
  const footwork=action?.kind==="feint"&&action.age<.62?1:
   action?.knockDuration&&action.knockAge<action.knockDuration*.8?.6:0;
  // Build optional replay cues in place. A typical frame has only a few
  // of these. Keep absent cues out of both the timeline and worker payload.
  const sample={};
  if(w.motions){sample.motions=w.motions;sample.motionClock=w.time;}
  if(outlet&&outlet.id===b.owner)sample.outlet=outlet;
  if(footwork)sample.footwork=footwork;
  if(defense)sample.defense=defense;
  if(offball)sample.offball=offball;
  if(runCue)sample.runCue=runCue;
  if(recovery)sample.recovery=recovery;
  else if(stepBack)sample.rejoin=stepBack;
  if(w.claim)sample.claim={event:w.claim,seconds:w.time-w.claim.time};
  if(followThrough)sample.shoulderRecovery={...hit,age:w.time-hit.time};
  if(w.secondBall&&!w.restart&&w.time-w.secondBall.time<.46&&
     (b.owner===w.secondBall.id||w.secondBall.clear&&b.flight?.playerId===w.secondBall.id))
   sample.secondBall={...w.secondBall,age:w.time-w.secondBall.time};
  if(turf&&!b.owner&&!w.restart&&b.flight.age-turf.time<.85)
   sample.turf={...turf,age:b.flight.age-turf.time};
  if(w.chest&&b.owner===w.chest.id&&!w.restart&&w.time-w.chest.time<.56)
   sample.chest={...w.chest,age:w.time-w.chest.time};
  if(w.loftTouch&&!w.restart&&w.time-w.loftTouch.time<.52&&
     (b.owner===w.loftTouch.id||w.time-w.loftTouch.time<.2))
   sample.loftTouch={...w.loftTouch,age:w.time-w.loftTouch.time};
  if(w.bootTouch&&w.bootTouch.id===b.owner&&!w.restart&&w.time-w.bootTouch.time<w.bootTouch.duration)
   sample.bootTouch={...w.bootTouch,age:w.time-w.bootTouch.time};
  if(w.groundTouch&&!w.restart&&w.time-w.groundTouch.time<(w.groundTouch.exit ? .5 : .4)&&
     (w.groundTouch.spill?!b.owner&&b.flight?.kind==="loose"&&b.flight.playerId===w.groundTouch.id:b.owner===w.groundTouch.id))
   sample.groundTouch={...w.groundTouch,age:w.time-w.groundTouch.time};
  // lastPass is set only when a different teammate controls a legal pass.
  if(w.lastPass&&w.lastPass.to===b.owner&&w.lastPass.restart!=="throw"&&w.time-w.lastPass.time<.4){
   const time=w.groundTouch?.time??w.loftTouch?.time??w.lastPass.time;
   sample.passTouch={time,age:w.time-time};
  }
  if(w.scoop&&b.owner===w.scoop.keeperId)sample.scoop={event:w.scoop,seconds:w.time-w.scoop.time};
  if(w.restart?.protest&&w.time-w.restart.protest.time<w.restart.protest.duration)
   sample.protest={...w.restart.protest,age:w.time-w.restart.protest.time};
  sample.minute=minute;
  sample.situation=w.situation;
  if(w.styleAction&&w.time-w.styleAction.time<.75)sample.styleAction=w.styleAction;
  if(w.lastLapse&&w.time-w.lastLapse.time<.65)sample.lapse=w.lastLapse;
  sample.official=official;
  sample.lines=w.lines;
  sample.flag=flag;
  sample.contact=contact;
  sample.challenge=challenge?{...challenge,age:w.time-challenge.time}:null;
  sample.step=w.sampleStep||0;
  if(w.restart?.contact)sample.goalContact=w.restart.contact;
  sample.release=w.lastStrike&&w.time-w.lastStrike.time<.21?{...w.lastStrike,age:w.time-w.lastStrike.time}:null;
  sample.phase=w.phase;
  // The worker always transfers the packet. Create its lazy accessor only
  // in the consumer, where someone may actually request unpacked players.
  if(root.packedOrderReplay)sample.players=packet;
  else Object.defineProperty(sample,"players",{enumerable:true,configurable:true,get:()=>readPositions(packet)});
  const ball=sample.ball={x:b.x/W,y:b.y/H,height:Math.max(0,b.z)*4};
  if(b.visibility!=null)ball.visibility=b.visibility;
  ball.side=b.side;
  ball.carrierId=b.owner||null;
  if(b.owner&&w.players.find(p=>p.id===b.owner)?.roll)ball.coast=1;
  const flight=b.flight;
  if(flight){
   const shot=flight.kind==="shot",trail=sample.trail={x:flight.origin.x/W,y:flight.origin.y/H,shot};
   if(flight.rolling&&b.decay)trail.loss=-Math.log(b.decay)/DT;
   if(shot&&(flight.curl||flight.flutter))Object.assign(trail,shotShape(flight));
   if(flight.chip)trail.chip=true;
   trail.receiver=flight.receiver;
   trail.restart=shot&&flight.restart==="corner"?undefined:flight.restart;
   trail.cross=!!flight.cross;
   if(flight.corner)trail.pairs=flight.corner.pairs;
  }else sample.trail=null;
  sample.restart=w.restart&&!w.restart.foulHold?{kind:w.restart.kind,side:w.restart.side,takerId:w.restart.takerId,x:w.restart.point.x/W,y:w.restart.point.y/H,
    ...(w.restart.supply?{supplyAge:w.time-w.restart.supply.time,exitBall:w.restart.supply.exit}:{}),
    ...(w.restart.corner?{...(w.restart.delivery?{delivery:true}:{}),approach:w.restart.approach,run:w.restart.run,yaw:w.restart.yaw,receiver:w.restart.receiver,short:w.restart.short,pairs:w.restart.corner.pairs,...(w.restart.corner.joiningId?{joiningId:w.restart.corner.joiningId}:{})}:{}),
    ...(w.restart.direct&&w.restart.kind==="freekick"?{direct:true,wall:w.restart.wall,yaw:w.restart.yaw,run:w.restart.run,setupAge:1.1-w.restart.left}:{})}:null;
  return sample;
 }
 function restart(w,side,point,kind,delay=1.5,extra={}){
  w.turnover=null;
  w.breakUntil=0;w.flankRun=null;w.keeperCut=null;w.delivery=null;w.shoulder=w.secure=w.parry=w.scoop=w.claim=w.secondBall=w.defense=null;w.attack=null;w.overlap=null;
  const b=w.ball;const taker=nearest(w.players.filter(p=>p.active&&p.side===side&&(kind==="goalkick"?p.row===0:p.row>0)),point);
  w.restart={side,point,kind,left:delay,takerId:taker?.id||null,...extra};
  // Replay metadata only. Goal kicks already keep their outgoing shot in
  // placeBall. Other dead balls leave the field independently of the spare.
  if(kind==="goalkick"||kind==="throw"||kind==="corner"){
   const exit=kind==="goalkick"?null:{x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz};
   w.restart.supply={time:w.time,exit};
  }
  w.counter=null;w.runPlan=w.offball=null;w.lastPass=null;w.receipt=null;delete b.visibility;Object.assign(b,point,{z:0,side,owner:null,flight:null,vx:0,vy:0,vz:0});w.phase=kind==="kickoff"?"킥오프 준비":kind==="throw"?"스로인 준비":kind==="corner"?"코너킥 준비":kind==="freekick"?"프리킥 준비":kind==="penalty"?"페널티킥 준비":"골킥 준비";
 }
 // Keep a dead ball separate from live GK possession. The last shot runs
 // beyond the line, then the camera settles on a new stationary ball.
 const exitLabel=out=>out.woodwork==="post"?"골포스트 맞고 아웃":out.woodwork==="bar"?"크로스바 맞고 아웃":"골라인 아웃";
 function goalKick(w,side,edge,exitY,exitHeight,woodwork){
  const b=w.ball,spot={x:edge===0?5.2:W-5.2,y:34+Math.sign(exitY-34)*5.1};
  const out={x:edge,y:exitY,z:exitHeight,vx:b.vx,vy:b.vy,vz:b.vz};
  if(woodwork){
   // Outside clips lose forward speed and deflect away from the frame.
   const bar=woodwork==="bar",speed=Math.hypot(out.vx,out.vy,out.vz);
   const gap=bar?exitHeight-2.44:Math.abs(exitY-H/2)-3.66;
   const glancing=clamp(gap/.22,0,1);
   out.woodwork=woodwork;
   out.vx*=.29+.50*glancing;
   const rebound=speed*(.60-.37*glancing);
   if(bar){out.vy*=.44;out.vz=Math.min(6.8,rebound);}
   else{out.vy=Math.sign(exitY-H/2)*rebound;out.vz*=.54;}
  }
  restart(w,side,spot,"goalkick",4.2,{out,age:0});
  Object.assign(b,{x:edge,y:exitY,z:exitHeight});w.phase=exitLabel(out);
 }
 const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 function placeBall(w,r){
  const b=w.ball,t=r.age+=DT,a=r.out;
  const travel=(1-Math.exp(-Math.min(t,.62)*8))*.125;
  const blend=ease((t-.85)/1.75);
  b.x=lerp(a.x+clamp(a.vx*travel,-3.7,3.7),r.point.x,blend);
  b.y=lerp(a.y+clamp(a.vy*travel,-3,3),r.point.y,blend);
  b.z=Math.max(0,a.z+a.vz*t-4.9*t*t)*(1-blend);
  b.visibility=1-ease((t-.32)/.51)+ease((t-2.61)/.46);
  if(t>=3.1)delete b.visibility;
  w.phase=t<.83?exitLabel(a):"골킥 준비";
 }
 // Score open ground lanes separately from the landing space beyond the press.
 function selectOutlet(w,p,mates,opponents,rng,spot,held=false){
  const origin=spot||foot(p),d=p.dir,last=w.distribution?.[p.side];
  const transition=!spot&&w.counter?.source&&w.counter.side===p.side&&w.counter.until>w.time;
  const repeated=last&&w.time-last.time<18;
  let short,long;
  for(const q of mates){
   if(q===p||!q.row)continue;
   const lead=held?clamp(distance(p,q)/19+.42,.78,1.65):transition&&front(q)&&q.vx*d>1?1.18:.55;
   const point={x:clamp(q.x+q.vx*lead,3,W-3),y:clamp(q.y+q.vy*lead,5,H-5)};
   const dx=point.x-origin.x,dy=point.y-origin.y,len=Math.hypot(dx,dy);
   const space=clearSpace(point,opponents),same=last?.receiver===q.id;
   if(dx*d>=5&&len>=(held?7:10)&&len<=(held?23:27)&&space>=5){
    const open=opponents.every(o=>{
     const u=clamp(((o.x-origin.x)*dx+(o.y-origin.y)*dy)/(len*len),0,1);
     return Math.hypot(o.x-origin.x-u*dx,o.y-origin.y-u*dy)>2.4+u*2;
    });
    if(open){
     const score=Math.min(space,12)+Math.abs(dy)*.32-Math.abs(len-18)*.4-(same?9:0)+rng()*3;
     if(!short||score>short.score)short={q,point,score};
    }
   }
   if(dx*d>=30&&len<=64){
    if((transition||held)&&depth(q,d)>Math.max(W/2,secondDefender(w.players,p.side,d)))continue;
    const score=(transition&&wing(q)&&space>4?5:0)+Math.min(space,10)+q.physical*.06-Math.abs(len-48)*.42-(same?6:0)+rng()*5;
    if(!long||score>long.score)long={q,point,score};
   }
  }
  const risk=p.detail.passing==="direct"?.55:p.detail.passing==="short"?.08:.17;
  const launch=transition&&long&&front(long.q)&&clearSpace(long.point,opponents)>4.5;
  // Repeating a short restart is fine if the other fullback is clear.
  const deep=!short||!!launch||!transition&&!!long&&rng()<risk*(repeated&&!last.deep?1.35:1)*(held?.55:1);
  const target=deep?long:short;
  const point=target?.point||{x:fx(Math.min(83,depth(origin,d)+43),d),y:rng()<.5?14:54};
  if(deep)point.y=clamp(point.y+(rng()-rng())*clamp(5-skillDelta(p.pass+(!spot?proc(w,p,"kick",4):0))*.1,2,8),4,H-4);
  // A rushed plant or a slice changes the actual flight. No turnover
  // is awarded: both teams can attack the misplaced ball.
  const press=spot?0:clamp((8-clearSpace(origin,opponents))/6,0,1);
  const missRisk=clamp(((deep?.041:.012)+press*.059+(w.ball.gripLoss||0)*.28)*
   clamp(1-skillDelta(p.pass)*.025,.48,1.72),.005,.18);
  const kickMiss=!!target&&w.time-(p.errorAt??-1000)>6&&lapseRoll(w,p,"keeper-kick")<missRisk;
  if(kickMiss){
   const slice=lapseRoll(w,p,"keeper-slice");
   point.x=origin.x+(point.x-origin.x)*(.64+.20*slice);
   point.y=clamp(point.y+(slice<.5?-1:1)*(deep?7:3.4),.5,H-.5);
   p.errorAt=w.time;
  }
  return {point,receiver:target?.q.id,deep,kickMiss,transition:!!transition,launch:!!launch};
 }
 function distribute(w,p,mates,opponents,rng,spot,held){
  const {point,receiver,deep,kickMiss,transition,launch}=held?.plan||selectOutlet(w,p,mates,opponents,rng,spot);
  const origin=held?{x:w.ball.x,y:w.ball.y}:spot||foot(p);
  const method=held?(deep?"punt":"throw"):null;
  w.distribution={...w.distribution,[p.side]:{time:w.time,receiver,deep,kickMiss}};
  kick(w,p,point,"pass",rng,{origin,receiver,restart:spot?"goalkick":undefined,loft:deep,keeperBall:true,
   ...(method?{keeperMethod:method,startHeight:w.ball.z}:{})});
  if(method){
   w.lastStrike.keeperMethod=method;
   w.lastStrike.hand=held.hand;
   w.lastStrike.heldFor=w.time-held.time;
  }
  w.lastStrike.keeperBall=true;
  if(deep&&!spot){
   w.lastStrike.foot=p.preferredFoot==="L"?"L":"R";
   skillMotion(w,p,"kick",.6,w.lastStrike.foot==="L"?-1:1);
  }
  if(kickMiss){w.lastStrike.kickMiss=true;w.phase=method==="throw"?"골키퍼 송구 미스":"골키퍼 킥 미스";return;}
  if(method==="throw"){
   if(transition)w.lastStrike.breakFrom=w.counter.source;
   w.phase=transition?"역습 · 골키퍼 빠른 송구":"골키퍼 언더암 송구";return;
  }
  if(transition){
   w.lastStrike.breakFrom=w.counter.source;
   w.phase=launch?"역습 · 골키퍼 전진 킥":"골키퍼 빠른 전개";return;
  }
  w.phase=deep?(spot?"골킥 · 롱킥":"골키퍼 롱킥"):(spot?"골킥 · 짧은 패스":"골키퍼 빌드업");
 }
 function restartPass(w,r,p,mates,opponents,rng){
  if(r.kind==="goalkick")return distribute(w,p,mates,opponents,rng,r.point);
  const spot=r.point,d=p.dir;
  // Prefer an unmarked nearby outlet. No offside restriction on the restart.
  let best=null;
  for(const q of mates){
   if(q.id===p.id||!q.row)continue;
   const point={x:clamp(q.x+q.vx*.38,1,W-1),y:clamp(q.y+q.vy*.38,1,H-1)};
   const dx=point.x-spot.x,dy=point.y-spot.y,len=Math.hypot(dx,dy);
   if(len<3)continue;
   let lane=15;
   for(const o of opponents){
    const u=clamp(((o.x-spot.x)*dx+(o.y-spot.y)*dy)/(len*len),0,1);
    lane=Math.min(lane,Math.hypot(o.x-spot.x-u*dx,o.y-spot.y-u*dy));
   }
   const cost=Math.abs(len-9)*.62+Math.max(0,len-15)*2+
     Math.max(0,3.8-lane)*3+Math.max(0,4-clearSpace(q,opponents))*1.9+(dx*d<0?1:0);
   if(!best||cost<best.cost)best={cost,q,point,len};
  }
  const {point,len,q}=best||{point:{x:spot.x+d*10,y:34},len:16};
  const yaw=Math.atan2(point.x-spot.x,point.y-spot.y);
  const origin={x:spot.x+.38*Math.sin(yaw),y:spot.y+.38*Math.cos(yaw)};
  const travelTime=clamp((len-.38)/11,.9,1.65);
  kick(w,p,point,"pass",rng,{origin,receiver:q?.id,travelTime,restart:r.kind});
  w.phase="스로인";
 }
 // The offside line belongs to the instant of release. Freeze every potential
 // recipient (not only the intended target) in pitch coordinates. The receiver
 // may outrun the defence after the kick, and a defender may intercept instead.
 function passLine(players,p,ball,restartKind){
  if(restartKind==="throw"||restartKind==="goalkick"||restartKind==="corner")return null;
  const d=p.dir;
  let last,second;
  for(const q of players){
   if(!q.active||q.side===p.side)continue;
   if(!last||depth(q,d)>depth(last,d)){second=last;last=q;}
   else if(!second||depth(q,d)>depth(second,d))second=q;
  }
  const line=Math.max(W/2,depth(ball,d),second?depth(second,d):0),runners=[];
  for(const q of players){
   if(!q.active||q.side!==p.side||q.id===p.id||depth(q,d)<=W/2)continue;
   const marginM=depth(q,d)-line;
   if(marginM< -2.6)continue;
   runners.push({id:q.id,runnerX:q.x/W,runnerY:q.y/H,marginM});
  }
  if(!runners.length)return null;
  return {side:p.side,passerId:p.id,ballX:ball.x/W,ballY:ball.y/H,defenderX:second?.x/W,defenderY:second?.y/H,lineX:fx(line,d)/W,runners};
 }
 function involvement(snapshot,p,b){
  if(!snapshot||snapshot.side!==p.side)return null;
  const {runners,...line}=snapshot,runner=runners.find(q=>q.id===p.id);
  if(!runner)return null;
  return {...line,runnerX:runner.runnerX,runnerY:runner.runnerY,marginM:runner.marginM,reason:"offside",playerId:p.id,playerName:p.name,location:{x:b.x/W,y:b.y/H}};
 }
 function flag(w,line,minute,at,decisions,shot=null){
  const decisionId=line.side+"-"+minute+"-"+(w.addedMinute||0)+"-"+Math.ceil(at*STEPS)+"-line";
  const invalid=line.marginM>1e-8;
  const common={...line,minute,at,decisionId};
  if(shot)decisions.push({...common,type:"var",subject:"goal",result:invalid?"overturned":"confirmed",origin:{x:shot.origin.x/W,y:shot.origin.y/H},end:{x:shot.dir>0?1:0,y:w.ball.y/H,height:w.ball.z*4}});
  else decisions.push({...common,type:"offside"});
  if(invalid){
   w.flag={dir:dir(line.side,minute),time:w.time};
   const point={x:line.location.x*W,y:line.location.y*H},contact=shot?capture(w,minute):null;
   w.lastStrike=null;
   restart(w,other(line.side),point,"freekick",1.7,{direct:false,indirect:true,decisionId,contact});
   w.phase="오프사이드";
  }
  return decisionId;
 }
 // Keep the first clearance live. A deflection alone is not possession.
 function breakFromSet(w,p){
  const play=w.delivery;
  if(!play||p.side===play.side||w.time>play.until||depth(p,p.dir)>40)return;
  w.delivery=null;
  const flank=p.y<34?-1:1;
  w.counter={side:p.side,source:play.kind,flank,until:w.time+5.2};
  for(const q of w.players)if(q.active&&q.row)q.think=Math.min(q.think,.08+hash(q.id+"turn")*.26);
 }
 // Work in the receiver's moving frame. Running onto a ball takes pace
 // off it, while checking back towards the passer increases the load.
 function instep(w,p,dx,dy,spill=false,early=0){
  const b=w.ball,pace=Math.hypot(b.vx-p.vx,b.vy-p.vy),yaw=Math.atan2(-b.vx,-b.vy);
  // Local +X is the avatar's left. Select once at the actual instant
  // of impact, before a change of heading can swap the receiving boot.
  // With a trailing pass the runner is already facing away from the
  // sender. Open on the anatomically correct side of that stride.
  const facing=Math.hypot(p.vx,p.vy)>1.4?Math.atan2(p.vx,p.vy):p.dir*b.vx>0?p.dir*Math.PI/2:yaw;
  const forward=Math.cos(facing-yaw)<0;
  const lateral=(dx+p.vx*early)*Math.cos(facing)-(dy+p.vy*early)*Math.sin(facing);
  const foot=Math.abs(lateral)>.085?(lateral>0?"L":"R"):(p.preferredFoot==="L"?"L":"R");
  return w.groundTouch={id:p.id,time:w.time-early,x:b.x/W,y:b.y/H,yaw,foot,
   pace,load:clamp((pace-5)/14,0,1),spill,ground:true,forward};
 }
 // Solve the approach against the moving player over this 100 ms step.
 // Meet a straight pass in front of the boot, or a diagonal pass at the
 // near instep. Do not stop it at the edge of the old collection radius.
 function meetRoll(p,old,dx,dy){
  const sx=old.x-p.x+p.vx*DT,sy=old.y-p.y+p.vy*DT;
  const vx=dx-p.vx*DT,vy=dy-p.vy*DT,v2=vx*vx+vy*vy;
  if(v2<1e-8)return sx*sx+sy*sy<.55*.55?0:null;
  const t=-(sx*vx+sy*vy)/v2;
  const across2=Math.max(0,sx*sx+sy*sy-v2*t*t);
  const stretch=.89+.10*clamp(Math.hypot(p.vx,p.vy)/5,0,1);
  if(across2>stretch*stretch||t<0&&sx*sx+sy*sy>.55*.55)return null;
  const lead=Math.sqrt(Math.max(0,.49*.49-.60*across2));
  const u=Math.max(0,t-lead/Math.sqrt(v2));
  return u<=1?u:null;
 }
 // Let the ball leave the instep in world space. Preserve part of the
 // incoming pace, with more give on hard passes and less on an open run.
 // The next stride can meet the roll, but turning the hips cannot steer it.
 function receiveRoll(p,b,cue,touch,control,early){
  const speed=Math.max(.01,Math.hypot(b.vx,b.vy)),ux=b.vx/speed,uy=b.vy/speed;
  const along=ux*p.vx+uy*p.vy;
  // A slow pass reaching a runner from behind has very little residual
  // pace. Only a ball overtaking the receiver can roll through his stride.
  const run=clamp(along/4.2,0,1)*clamp((speed-along)/6,0,1);
  const yieldM=.075+cue.load*(.13+.19*(1-control))+.38*run;
  const side=(b.y-p.y+p.vy*early)*ux-(b.x-p.x+p.vx*early)*uy;
  const sign=Math.abs(side)>.10?Math.sign(side):(cue.foot==="L"?1:-1)*(cue.forward?-1:1);
  const open=clamp(.19-Math.abs(side)*.6,0,.19)*sign;
  const duration=touch.duration=Math.max(touch.duration,.34+.07*cue.load);
  const coast=.16+.045*cue.load;
  const dx=ux*yieldM-uy*open+touch.push*.42;
  const dy=uy*yieldM+ux*open+touch.open*.42;
  const vx=p.vx+dx/coast,vy=p.vy+dy/coast;
  touch.roll={x:b.x,y:b.y,vx,vy,coast,foot:cue.foot==="L"?-1:1};
  touch.start=0;cue.duration=duration;
  // The free segment is also available to the camera if the first
  // captured frame already lies beyond the instant of contact.
  cue.rollX=vx/W;cue.rollY=vy/H;cue.coast=coast;
  touch.instX=-uy*sign;touch.instY=ux*sign;
 }
 // Read the defender's momentum at contact. A press can be beaten on
 // either shoulder, but not by forcing a turn through the cover player.
 function receivingLane(w,p,marker,pass,control){
  if(!marker||p.row<2||pass.wall||pass.cross||pass.loft||pass.age<.45||
     !pass.origin||depth(p,p.dir)<30||depth(p,p.dir)>87||p.vx*p.dir< -2.2)return;
  const gap=distance(p,marker),front=(marker.x-p.x)*p.dir;
  if(gap<1.3||gap>4.1||front<0||front>3.8)return;
  const closing=((p.x-marker.x)*marker.vx+(p.y-marker.y)*marker.vy)/gap;
  if(closing<1.25||Math.hypot(marker.vx,marker.vy)<1.5)return;
  let best=1.65+(1-control)*.65,exit=null;
  const mx=marker.x+marker.vx*.42,my=marker.y+marker.vy*.42;
  for(const side of [-1,1]){
   const dy=side*(.72+.1*control),dx=p.dir*Math.sqrt(1-dy*dy);
   const x=p.x+p.vx*.27+dx*2.1,y=p.y+p.vy*.27+dy*2.1;
   if(y<2||y>H-2||p.vy*side< -2.1)continue;
   const separation=Math.hypot(x-mx,y-my);
   if(separation<Math.hypot(p.x+p.vx*.27+p.dir*2.1-mx,p.y+p.vy*.27-my)+.42)continue;
   let room=4.6;
   for(const q of w.players){
    if(q===p||q===marker||!q.active)continue;
    room=Math.min(room,Math.hypot(x-q.x-q.vx*.35,y-q.y-q.vy*.35));
   }
   if(room<2.15)continue;
   const score=Math.min(4,separation)+.16*(room-3)+.1*p.vy*side;
   if(score>best){best=score;exit={marker:marker.id,side,dx,dy};}
  }
  return exit;
 }
 // Drop from the measured contact with the remaining downward momentum.
 // A high driven delivery needs a quicker cushion than a soft lob.
 function dropHeight(c,age){
  const u=clamp(age/c.duration,0,1);
  return (1-u)*(c.height+4.9*c.duration*c.duration*u);
 }
 const sternumHeight=p=>clamp((p.heightCm||179)*.0076,1.26,1.53);
 // Sweep against the moving receiver's chest, independently of the
 // ordinary boot reach. The centre of the ball meets the shirt in front
 // of the spine, while an overhit or off-line pass stays in flight.
 function chestContact(p,f,old,b,dx,dy,opponents){
  if(!p.row||!f.loft||f.receiver!==p.id||f.kind!=="pass"||f.side!==p.side||f.cross||f.deflected||f.turf||
     f.restart==="throw"||old.z<b.z||b.z>1.7||old.z<1.1||Math.hypot(p.vx,p.vy)>4.6)return;
  const step=Math.hypot(dx,dy),pace=step/DT;
  if(pace<6||pace>23)return;
  const nx=-dx/step,ny=-dy/step;
  const rx=old.x-p.x+p.vx*DT,ry=old.y-p.y+p.vy*DT;
  const closing=(p.vx*DT-dx)*nx+(p.vy*DT-dy)*ny;
  if(closing<.35)return;
  const u=(rx*nx+ry*ny-.28)/closing;
  if(u<0||u>1)return;
  const age=(1-u)*DT,x=old.x+u*dx,y=old.y+u*dy;
  const across=(x-p.x+p.vx*age)*ny-(y-p.y+p.vy*age)*nx;
  const height=lerp(old.z,b.z,u)+4.9*DT*DT*u*(1-u),down=-b.vz-9.8*age;
  if(Math.abs(across)>.32||Math.abs(height-sternumHeight(p))>.15||
     down<1.25||down>14||clearSpace(p,opponents)<2.65)return;
  // Absorb most of the downward speed, then let gravity carry the
  // remaining distance. A steeper pass reaches the boot sooner.
  const sink=.32+.062*down;
  const duration=(Math.sqrt(sink*sink+19.6*height)-sink)/9.8;
  return {id:p.id,surface:"chest",x:x/W,y:y/H,height,yaw:Math.atan2(nx,ny),pace,down,duration,u};
 }
 // Keep the live ball above the boot during the drop. No second kick
 // or ground tackle can complete while it is still on the way down.
 function chestDrop(w){
  const c=w.chest,b=w.ball,u=clamp((w.time-c.time)/c.duration,0,1);
  const ease=u*u*(3-2*u);
  b.x=lerp(c.x*W,b.x,ease);b.y=lerp(c.y*H,b.y,ease);
  b.z=dropHeight(c,w.time-c.time);
  w.phase=c.surface==="thigh"?"허벅지 트래핑":"가슴 트래핑";
 }
 // A loft retains its flight type even after it has bounced and settled.
 // Test the moving player at the fractional hit, not just at the end of
 // the tick. A raised thigh cannot reach as far as an extended boot.
 function loftReach(p,x,y,height,u){
  const lag=(1-u)*DT,reach=1.04-.49*clamp((height-.18)/.94,0,1);
  return Math.hypot(x-p.x,y-p.y)<=reach&&Math.hypot(x-p.x+p.vx*lag,y-p.y+p.vy*lag)<=reach;
 }
 function loftHeight(touch,age){
  if(!touch.height||age>=touch.duration)return 0;
  const u=clamp(age/touch.duration,0,1);
  return (1-u)*(touch.height+4.9*touch.duration*touch.duration*u);
 }
 function pickUp(w,p,trap=null,early=0){w.foulReads=null;w.plantLane=null;w.breakUntil=0;w.flankRun=null;w.keeperCut=null;w.chest=null;w.groundTouch=null;w.loftTouch=null;const b=w.ball,old=b.flight;
  // A stretched block is only a turnover if an onside opponent actually
  // wins the loose ball. A recovery by the defence ends the sequence.
  w.turnover=old?.miscontrol&&p.side!==old.side&&!(w.receipt?.marginM>1e-8)?
   {...old.miscontrol,winnerId:p.id}:null;
  if(p.side!==b.side){
   w.attack=null;w.overlap=null;
   const progress=depth(p,p.dir);
   w.counter=p.row&&progress>15&&progress<68&&old?.kind!=="shot"&&!old?.restart?
    {side:p.side,until:w.time+(p.detail.approach==="counter"?4.5:3)}:null;
  }
  breakFromSet(w,p);
  if(old?.kind==="pass"&&p.side===old.side&&p.id!==old.playerId&&!(w.receipt?.marginM>1e-8)){w.lastPass={from:old.playerId,to:p.id,wall:old.wall,side:p.side,time:w.time,restart:old.restart,decisionId:old.decisionId};completed(w,old,p);}else if(p.side!==b.side){if(old?.kind==="pass")count(w,p.side,"interceptions");w.lastPass=null;}
  if(w.receipt?.playerId!==p.id)w.receipt=null;
  p.duel=null;p.duelRead=null;p.duelTrail=null;p.shieldExit=null;p.duelCount=0;p.knock=null;p.roll=null;p.styleReads={};p.firstTouch=null;p.followPass=null;w.runPlan=w.offball=null;
  p.spillAt=old?.rebound&&old.side!==p.side?w.time:null;
  // Meet a deflection on the side it arrives from before rolling it
  // onto the next stride. Do not move a spill through the runner's body.
  // A deliberate back-pass reaches the keeper at the feet as well.
  // Opposing deliveries, saves and loose balls retain their glove paths.
  const measured=old?.rolling&&old.kind==="pass"&&old.side===p.side&&
   w.lastPass?.to===p.id&&w.lastPass.time===w.time;
  if(trap)p.firstTouch=trap;
  else if(old?.deflected&&p.row>0){
   p.firstTouch={duration:.26};
  }else if(old?.rolling&&(p.row||measured)){
   const dx=b.x-p.x,dy=b.y-p.y;
   const cue=measured?instep(w,p,dx,dy,false,early):null;
   if(cue&&old.receiver===p.id&&!old.restart&&!old.releaseRestart&&!old.keeperBall)skillMotion(w,p,"touch",.46,(dy*p.dir)||1);
   else if(old.kind==="pass"&&old.side!==p.side)skillMotion(w,p,"read",.43,dy*p.dir);
   const duration=clamp(.28+.009*(cue?.pace??Math.hypot(b.vx,b.vy))-.003*(p.dribble-70),.22,.48);
   // Cushion a quick pass across the body. A clean touch opens toward
   // space while a heavier touch keeps some of the incoming momentum.
   const marker=nearest(w.players.filter(q=>q.active&&q.side!==p.side&&q.row),p);
   const space=marker?clamp((4-distance(p,marker))/2,0,1):0;
   const side=space?clamp((p.y-marker.y)*1.6,-1,1)*space:0;
   const control=clamp((p.dribble-48)/50,0,1);
   const carry=cue?(.012+.019*cue.load)*(1-.88*control):(1-control)*.024;
   const vx=cue?b.vx-p.vx:b.vx,vy=cue?b.vy-p.vy:b.vy;
   // Shield from a close marker. Kill the component going into pressure.
   const shield=space&&marker?(p.x-marker.x)*space*control:0;
   p.firstTouch={duration,incoming:!!cue,absorb:cue?cue.load*.58:0,
    push:clamp(vx*carry*(1-space*.65)+shield*.14+p.vx*.036*control*(1-space),-.35,.35),
    open:clamp(vy*carry+side*control*.36+p.vy*.035*(1-space),-.42,.42)};
   const exit=cue&&!old.restart&&!old.releaseRestart&&old.receiver===p.id&&receivingLane(w,p,marker,old,control);
   if(exit){
    cue.exit=exit;
    const touch=p.firstTouch;
    touch.exit=exit;touch.duration=Math.max(duration,.46);
    touch.push=touch.push*.24+exit.dx*.32;
    touch.open=touch.open*.25+exit.dy*(.38+.14*control);
   }
   if(cue)receiveRoll(p,b,cue,p.firstTouch,control,early);
  }
  w.bootTouch=null;
  if(measured||p.row&&(trap||old?.rolling||old?.kind==="loose"||old?.deflected)){
   // The pose can shorten its leg, never the path into the touch.
   // Measure reach at impact. The end of the tick can put a moving
   // foot more than a metre away and create a second, later boot cue.
   const rewind=p.firstTouch?.roll?early:0;
   const dx=b.x-p.x+p.vx*rewind,dy=b.y-p.y+p.vy*rewind,reach=Math.hypot(dx,dy);
   const touch=p.firstTouch??={duration:.3};
   Object.assign(touch,{dx,dy,reach,duration:Math.max(touch.duration,.19+reach*.13)});
   if(reach>1.05)w.bootTouch={id:p.id,time:w.time,ballX:b.x/W,ballY:b.y/H,reach,duration:touch.duration};
  }
  b.owner=p.id;b.side=p.side;b.flight=null;b.vx=b.vy=b.vz=b.z=0;p.drive=0;p.hold=p.firstTouch?.roll?early:0;p.burstUntil=0;p.evade=p.cutOffset=0;p.think=.15+p[movement].control*.22;Object.assign(b,foot(p));}
 function kick(w,p,point,kind,rng,extra={}){
  w.breakUntil=0;w.flankRun=null;w.keeperCut=null;
  const source=extra.restart||extra.releaseRestart;
  if(source==="corner"||source==="freekick"&&(extra.cross||depth(p,p.dir)>65))
   w.delivery={side:p.side,kind:source,until:w.time+4.2};
  if(kind==="clearance")breakFromSet(w,p);
  const b=w.ball,origin=extra.origin||foot(p),dx=point.x-origin.x,dy=point.y-origin.y,d=Math.max(.01,Math.hypot(dx,dy)),speed=extra.cross?clamp(13+d*.21,17,23):extra.header?clamp(14+p.physical*.08,16,23):kind==="shot"?24.5+p.shoot*.10:clamp(10+d*.34,12,24);
  Object.assign(b,{...origin,z:extra.header||extra.volley?clamp(extra.startHeight??1.4,.2,2.5):.12,vx:dx/d*speed,vy:dy/d*speed,vz:extra.cross?clamp(d/speed*4.9+1.1,4.8,10):kind==="shot"?(extra.restart==="freekick"?4.8:extra.header?.7:2.6):kind==="clearance"?6.4:extra.loft?4.4:.8,owner:null,side:p.side,flight:{kind,side:p.side,playerId:p.id,playerName:p.name,origin,point,age:0,dir:p.dir,...extra}});
  if(extra.restart==="penalty"&&kind==="shot"){
   // Commit to a lane once, before the ball reaches the glove plane.
   // Use separate deterministic reads so replays don't consume another AI roll.
   const key=p.id+"|"+extra.decisionId+"|"+point.y;
   const lane=Math.sign(dy)||p.dir;
   b.flight.pkSide=hash(key+"|read")<.55?lane:-lane;
   const lift=hash(key+"|lift"),target=.19+1.95*lift*lift;
   const travel=d/speed*1.008;
   b.vz=4.9*travel+(target-b.z)/travel;
  }
  if(extra.through&&extra.loft){
   // Meet the runner's stride after clearing the first defender.
   const t=extra.travelTime,decay=Math.pow(.992,DT/.20);
   const scale=(1-decay)/(DT*(1-Math.pow(decay,t/DT)));
   b.vx=dx*scale;b.vy=dy*scale;b.vz=4.9*(t+DT)+(.28-b.z)/t;
  }else if(extra.cushion){
   // A switch over a blocked lane can be aimed at the upper body.
   // Account for drag and let it cross the shirt just before the target.
   const t=extra.travelTime,decay=Math.pow(.992,DT/.20);
   const scale=(1-decay)/(DT*(1-Math.pow(decay,t/DT)));
   const meet=t*(1-.28/d);
   b.vx=dx*scale;b.vy=dy*scale;b.vz=4.9*meet+(extra.cushion-b.z)/meet;
  }else if(extra.cross){
   // Arrive at heading height on the descending part of the arc.
   const t=extra.travelTime,decay=Math.pow(.992,DT/.20);
   const scale=(1-decay)/(DT*(1-Math.pow(decay,t/DT)));
   b.vx=dx*scale;b.vy=dy*scale;b.vz=4.9*t+((extra.targetHeight??1.60)-b.z)/t;
  }else if(extra.keeperMethod==="throw"){
   // A low one-handed throw lands just ahead of the receiver. Use the same
   // discrete air drag and subsequent turf bounce as any other delivery.
   const t=clamp(d/17,.57,1.26),decay=Math.pow(.992,DT/.20);
   const scale=(1-decay)/(DT*(1-Math.pow(decay,t/DT)));
   b.z=extra.startHeight;b.vx=dx*scale;b.vy=dy*scale;b.vz=4.9*t+(.18-b.z)/t;
   b.flight.travelTime=t;
  }else if(extra.keeperBall&&extra.loft){
   // Match the discrete air drag and gravity so the ball drops at the receiver.
   const t=clamp(d/20,1.85,3.1),decay=Math.pow(.992,DT/.20);
   const scale=(1-decay)/(DT*(1-Math.pow(decay,t/DT)));
   b.vx=dx*scale;b.vy=dy*scale;if(extra.keeperMethod==="punt")b.z=extra.startHeight;
   b.vz=4.9*t+(.77-b.z)/t;b.flight.travelTime=t;
  }else if(extra.keeperBall||kind==="pass"&&extra.receiver&&!extra.loft&&!extra.cross&&!extra.header&&extra.restart!=="throw"){
   const pace=rollSpeed(d);
   b.vx=dx/d*pace;b.vy=dy/d*pace;b.vz=b.z=0;
   b.flight.rolling=true;b.flight.travelTime=arrival(d,b.decay);
  }
  b.flight.passLine=passLine(w.players,p,origin,extra.restart);
  if(kind==="shot"&&!source&&w.turnover?.winnerId===p.id&&w.time-w.turnover.time<=5)
   b.flight.turnover=w.turnover;
  w.turnover=null;
  if(kind==="shot"&&!extra.restart&&w.receipt?.playerId===p.id&&w.time-w.receipt.time<=5)b.flight.review=w.receipt.call;
  w.receipt=null;
  if(extra.restart==="throw"){
   const t=extra.travelTime,velocity=Math.min(15.5,d/t*1.035);
   b.z=2.05;b.vx=dx/d*velocity;b.vy=dy/d*velocity;b.vz=4.9*t-1.4/t;
  }
  w.lastStrike={restart:extra.restart??extra.releaseRestart,time:w.time,playerId:p.id,kind,quick:!!extra.quick||!!extra.wall,through:!!extra.through,volley:!!extra.volley,header:!!extra.header,cross:!!extra.cross,height:b.z,yaw:Math.atan2(dx,dy),x:origin.x/W,y:origin.y/H};
  // A driven ball can skim a few centimetres before rolling. Save the
  // launch impulse once, without moving the interception or offside line.
  if(b.flight.rolling&&!w.lastStrike.restart&&!extra.keeperBall&&!extra.wall){
   const drive=ease((Math.hypot(b.vx,b.vy)-12)/9);
   if(drive>.04)w.lastStrike.skipSpeed=1.18*Math.sqrt(drive)*(b.restitution??.36)/.36;
  }
  if(extra.through)w.lastStrike.loft=!!extra.loft;
  if(extra.through||b.flight.rolling){
   w.lastStrike.foot=p.preferredFoot==="L"?"L":"R";
  }
  if(kind==="pass")count(w,p.side,"passes");p.think=extra.wall?0:.7;w.runPlan=w.offball=null;p.shieldExit=null;p.duel=null;p.firstTouch=null;p.roll=null;p.hold=0;w.phase=kind==="shot"?"슈팅":kind==="clearance"?"클리어링":extra.cross?"코너킥 크로스":extra.restart==="corner"?"짧은 코너킥":extra.loft?"측면 전환":depth(point,p.dir)-depth(p,p.dir)>10?"전진 패스":"패스 연결";
 }
 // Displace the ball sideways relative to its straight flight, with zero
 // offset at both ends. Swept contacts and goal-line tests use the bent path.
 function bend(w,amount){
  const f=w.ball.flight;
  f.curl=amount;w.lastStrike.curl=amount;
 }
 // Lofted open-play crosses bend later than driven balls. The
 // normalized cubic peaks at u=1/sqrt(3), returning to the target
 // at u=1. Keeper forecasts and live collisions use the same curve.
 function crossBend(f,u){
  return f.curl*(f.lateBend?1.5*Math.sqrt(3)*u*(1-u*u):4*u*(1-u));
 }
 function crossOffset(f,x,y){
  const u=f.bendAcross?(x-f.origin.x)/(f.point.x-f.origin.x):(y-f.origin.y)/(f.point.y-f.origin.y||1);
  return crossBend(f,clamp(u,0,1));
 }
 // Signed displacement in metres from the line of aim. The same functions
 // sample the 10 Hz collision path and fill gaps in a 5 Hz replay.
 function shotShape(f){
  return {goalX:f.point.x/W,dip:f.dip||0,...(f.flutter?
   {knuckle:true,flutter:f.flutter,wake:f.wake}:{bend:f.curl,opening:f.opening||0,turn:f.turn})};
 }
 function shotBend(f,u){
  const envelope=4*u*(1-u);
  if(f.flutter)return envelope*f.flutter*Math.sin(Math.PI*u*((f.wake??1.65)+.93*u));
  // A rational arc keeps the turn continuous. As the lateral speed
  // increases, the same change of heading needs more bend per metre of X.
  if(f.turn)return envelope*(f.curl||f.bend)/(1+f.turn*(1-2*u));
  return envelope*(f.curl||f.bend||0)*(.82+.36*u+(f.opening||0)*(1-2*u));
 }
 function shotDip(f,u){
  // A little extra hang before the late drop. Both ends stay fixed.
  return (f.dip||0)*6.75*u*u*(1-u);
 }
 // The kick sets speed along the actual flight, including the bend.
 // An equal distance along the straight chord each tick accelerates a
 // wide finesse sharply just as it hooks back towards the post.
 function shotDistances(f){
  const segments=f.turn?128:16;
  const dx=(f.point.x-f.origin.x)/segments,dy=(f.point.y-f.origin.y)/segments;
  const lengths=[0];
  let previous=0;
  for(let i=1;i<=segments;i++){
   const offset=shotBend(f,i/segments);
   lengths[i]=lengths[i-1]+Math.hypot(dx,dy+offset-previous);
   previous=offset;
  }
  return f.arcLengths=lengths;
 }
 // An isolated midfielder with a marker already closing can lay the
 // ball off instead of committing to a late feint without any support.
 function isolatedPivot(p,w){
  if(p.row!==2||wing(p)||p.hold<1.5||depth(p,p.dir)>75)return false;
  const range=p.detail.passing==="short"?27:p.detail.passing==="direct"?51:40;
  let outlet=false;
  for(const q of w.players)if(q.active&&q.side===p.side&&q.row&&q.id!==p.id){
   const gain=(q.x-p.x)*p.dir,len=distance(p,q);
   if(gain>1&&len<=range)return false;
   if(gain<=1&&len>=4&&len<=20)outlet=true;
  }
  return outlet;
 }
 // Project the fullback into the lane. A trailing runner is a finishing
 // option only inside the box, never a reset to a deeper midfielder.
 function openFlank(p,opps){
  if(!p.row||depth(p,p.dir)<35||Math.abs(p.y-34)<13)return false;
  return !opps.some(o=>{
   const ahead=(o.x+o.vx*.32-p.x)*p.dir;
   return ahead>-.65&&ahead<8.5&&Math.abs(o.y+o.vy*.32-p.y)<3.25;
  });
 }
 // Is there still a genuine forward run? Test the next two points
 // along the carrier's intended direction and the nearest marker's
 // future position. A free player should not reset into the back line.
 function openForwardCorridor(p,opps,pressure){
  const x=depth(p,p.dir);
  if(p.row<2||x<52||x>86||pressure<4.15||p.vx*p.dir<1.1||
     p.detail.approach==="possession"||Math.abs(p.y-34)>18||p.duel?.duration)return false;
  const lane=clamp((34-p.y)*.18+p.vy*.19,-2.1,2.1);
  for(const q of opps){
   if(!q.row)continue;
   for(const [m,dt] of [[3,.32],[6,.68]]){
    if(Math.hypot(q.x+q.vx*dt-p.x-p.dir*m,q.y+q.vy*dt-p.y-lane*m/6)<3.2)return false;
   }
  }
  return true;
 }
 // A runner can have a clean route through a half-space even if a
 // defender stands just outside his shooting lane. Check the moving
 // cover at each end of the next stride, not just the static goal line.
 // This is a decision to keep running, never an extra one-on-one bonus.
 function finishRunway(p,c,opps){
  if(!p.row||c.one||c.through||c.forward<4||c.d>37||
     c.dy>15||c.dy>.84*c.forward||p.vx*p.dir<.85||c.pressure<1.6||
     !strideAligned(p,p.dir*c.forward,34-p.y,.39))return false;
  const dx=p.dir*c.forward/c.d,dy=(34-p.y)/c.d;
  const pace=clamp(p.vx*dx+p.vy*dy,4,8);
  for(const q of opps){
   if(!q.row)continue;
   const x=q.x-p.x,y=q.y-p.y,along=x*dx+y*dy;
   if(along<-.25||along>c.d+.6)continue;
   const offset=Math.abs(x*dy-y*dx);
   if(offset<1.85+.68*along/c.d)return false;
   if(along>9)continue;
   // Closest approach over the next two touches. Ignore a defender
   // running away from the lane, but yield to a covering diagonal.
   const vx=q.vx-pace*dx,vy=q.vy-pace*dy;
   const t=clamp(-(x*vx+y*vy)/Math.max(.01,vx*vx+vy*vy),0,.75);
   if(Math.hypot(x+t*vx,y+t*vy)<2.1)return false;
  }
  return true;
 }
 function openFinish(p,c){
  return p.row>=2&&c.clear&&c.forward>2&&c.d<19&&c.dy<12.2&&c.pressure>3.3&&
   !needsTurn(p)&&!p.duel?.duration;
 }
 function passChoice(p,mates,opps,rng,w=null,accept=null){
  let best=null,value=-Infinity,progress=null,reset=false;
  const d=p.dir,facing=depth(p,d),direct=p.detail.passing==="direct",short=p.detail.passing==="short";
  // The offside line is shared by all possible receivers at this instant.
  let first=-Infinity,second=-Infinity;
  for(const o of opps){
   const x=depth(o,d);
   if(x>first){second=first;first=x;}else if(x>second)second=x;
  }
  const line=Number.isFinite(second)?second:W;
  // Pressure clouds a low-focus player's reading of competing lanes.
  // Keep the existing decision draw and its mean; only increase uncertainty
  // between viable options, not the offside line or a forced backwards pass.
  const pressure=w&&p.row?clearSpace(p,opps):0;
  const read=w&&p.row?mentalFor(p,w,pressure):null;
  const noise=read?clamp(2.4+read.press*(.61-read.focus)*6,1.8,4.8):2.4;
  // Keep the reset available against pressure and for deliberate possession.
  const patient=p.detail.approach==="possession";
  const free=p.row>0&&!opps.some(o=>distance(o,p)<4.5),wideOpen=w&&!w.restart&&openFlank(p,opps);
  const runway=w&&!w.restart&&!accept&&openForwardCorridor(p,opps,pressure);
  for(const q of mates){if(q.id===p.id)continue;const len=distance(p,q);if(len<4||len>(direct?51:short?27:40))continue;
   const breaking=q.row>=2&&q.vx*d>2&&depth(q,d)>facing+2;
   // Lead a runner into space, but shorten the lead if the player is
   // already braking or turning to check back towards the passer.
   const changing=(q.tx-q.x)*q.vx+(q.ty-q.y)*q.vy<0;
   const anticipation=changing?.55:breaking?clamp(.92+(p.pass-75)*.004,.8,1.04):q.row>=2?.72:.50;
   const horizon=clamp(arrival(len,w?.ball.decay)*anticipation,.15,breaking?1.75:1.35);
   const projected=Math.hypot(q.x-p.x+q.vx*horizon,q.y-p.y+q.vy*horizon);
   const travelTime=arrival(projected,w?.ball.decay);
   const lead=clamp(travelTime*anticipation,.15,breaking?1.85:1.35),point={x:clamp(q.x+q.vx*lead,1,W-1),y:clamp(q.y+q.vy*lead,1,H-1)},gain=depth(point,d)-facing;
   if(wideOpen&&gain<.9&&!(facing>86&&facing+gain>82&&Math.abs(point.y-34)<10&&q.row>=2))continue;
   // A passer avoids obviously premature runs, but cannot judge a moving
   // back line perfectly. The actual referee decision uses the ball at release.

   const tolerance=clamp(1.8+(80-p.pass)*.025+Math.max(0,q.vx*d)*.16,1,2.9);
   if(depth(q,d)>W/2&&depth(q,d)>Math.max(line,facing)+tolerance)continue;
   let clearance=20,space=20,closingRisk=0;
   const dx=point.x-p.x,dy=point.y-p.y,l2=dx*dx+dy*dy;
   for(const o of opps){
    const u=((o.x-p.x)*dx+(o.y-p.y)*dy)/Math.max(1,l2);
    // Do not skip a marker in the first three metres of a long ball.
    // Ignore only the immediate space around the striking foot.
    if(u>0&&u<.98&&(u>.12||u*u*l2>1.44)){
     const ox=o.x-p.x-u*dx,oy=o.y-p.y-u*dy,dist=Math.hypot(ox,oy);
     clearance=Math.min(clearance,dist);
     // Anticipate a defender already stepping into a ground pass. Limit
     // extrapolation to the next few steps and leave room for a loft.
     if(dist<6&&ox*o.vx+oy*o.vy<0){
      const t=Math.min(.62,u*travelTime);
      closingRisk=Math.max(closingRisk,2.5-Math.hypot(ox+t*o.vx,oy+t*o.vy));
     }
    }
    space=Math.min(space,distance(o,point));
   }
   const risk=(clearance<2?13:clearance<4?6:0)+Math.max(0,2.3-space)*3+
    (clearance<1.45&&(!breaking||space<3||len<13)?7:0)+
    closingRisk*(breaking&&space>3&&len>13?1:3);
   const ahead=depth(point,d),angle=Math.abs(point.y-34),receiving=front(q)&&ahead>69?Math.max(0,22-angle)*.26+Math.min(space,10)*.34:0,
    cutback=facing>81&&Math.abs(p.y-34)>17&&ahead>80&&angle<19&&gain> -13?(space>3.2&&clearance>2.4&&angle<11?15:clearance<1.6?2:9):0,
    switchLane=facing>42&&Math.abs(p.y-q.y)>9&&space>3&&gain> -6?5.5:0;
   // Empty grass behind the ball used to outscore a viable forward lane.
   // Preserve short layoffs, cutbacks and a safe way out of a tight press.
   const bounce=w?.lastPass?.from===q.id&&w.time-w.lastPass.time<4&&gain<3;
   const recycle=bounce&&!cutback?(free?12:5):0;
   const outlet=facing>42&&facing<80&&Math.abs(p.y-34)<13&&front(q)&&Math.abs(point.y-p.y)>8&&space>4&&gain> -9?7.0:0;
   // A fast build-up favours a runner in a real lane. Keep the safety
   // outlet against a closed press and respect explicit short passing.
   const verticalLane=!short&&p.detail.tempo==="fast"&&space>3.5&&clearance>2.5&&gain>4;
   const intent=p.detail.approach==="counter"?gain*.22:p.detail.approach==="possession"?-Math.max(0,len-15)*.21+Math.min(clearance,9)*.30:
    verticalLane?Math.min(gain,18)*(breaking?.21:.11):0;
   // Softer distance preference keeps long switches available if the short lane is blocked.
   const range=direct?23:short?11:16,extraDistance=Math.max(0,Math.sqrt(l2)-range);
   // Judge the final lead point, not just the receiver's starting position.
   const travel=Math.sqrt(l2),stretch=Math.max(0,travel-(direct?31:short?18:24));
   const openRun=breaking&&space>4&&clearance>2.8;
   const switchPlay=Math.abs(dy)>22&&space>6&&clearance>3;
   const riskCost=stretch*(direct?.32:short?.92:.68)*(openRun||switchPlay?.5:1)
    +Math.max(0,travel-32)*clamp((72-p.pass)*.012+.16,.05,.46)
    +(travel>26&&space<3?4:0);
   const distanceCost=Math.abs(len-range)*.21+extraDistance*(direct?.20:short?.46:.36)+riskCost;
   const ambition=mentality(p.tactic);
   const forwardBias=ambition>0?ambition*clamp(gain,-10,18)*.04:ambition<0?(-ambition)*(.15*Math.min(clearance,8)+(facing<48&&space>5?.14*Math.max(0,gain):0)):0;
   const markedOutlet=dangerousCarrier(q)&&ahead>64?clamp((6-space)*.85,0,3.8):0;
   // A backward diagonal should not win on the sheer amount of empty
   // grass behind the passer. A byline cutback is still an attacking ball.
   const retreat=!cutback&&gain< -1?(free?(patient?.83:1.35):.55)*
    Math.min(17,-gain-1)*(switchPlay&&gain> -6?.35:1):0;
   const insideRun=wing(q)&&front(q)&&ahead>72&&angle<16&&gain>1&&space>3&&clearance>2.5?clamp((q.shoot-72)*.35,0,7):0;
   // A carrier drawing extra cover can release an unmarked forward runner.
   const support=dangerousCarrier(p)&&front(q)&&gain>1&&ahead>60&&space>4&&clearance>2.5?5:0;
   // Value an onside diagonal run only with a clear passing corridor.
   const runner=front(q)&&(wing(q)||q.row===2)&&ahead>64&&angle<15&&
    depth(q,d)<=Math.max(facing,line)&&space>2.6&&clearance>2.3&&gain> -5;
   const timedRun=w?.runPlan?.owner===p.id&&w.runPlan.runner===q.id&&w.time>=(w.runPlan.readyAt??-Infinity)&&w.time<w.runPlan.until&&depth(q,d)<=line&&q.vx*d>1.3&&gain>5&&clearance>2.6&&space>3.2?7:0;
   // Read the weak side when the nearest attacker draws the cover.
   const weakSide=runner&&q.vx*d>1.3&&gain>1&&Math.abs(p.y-34)>5&&
    (p.y-34)*(point.y-34)<0&&space>3.2&&clearance>2.6&&ahead>70;
   const arrivalBonus=runner?(q.row===2?9:1)+(dangerousCarrier(p)?5:0)+
    (weakSide?clamp((space-3)*1.45,0,6):0):0;
   const coveredNine=q.position==="ST"&&dangerousCarrier(q)&&ahead>62&&
    (space<5||clearance<3.5)?6:0;
   // A skilled wide attacker in a clear lane is a genuine scoring outlet,
   // not merely a supplier to the central striker. Leave marked runs alone.
   const wingerChance=wing(q)&&q.shoot>=79&&ahead>62&&gain> -6&&space>3.2&&clearance>2.4?
    clamp((q.shoot-77)*.65,0,7):0;
   const roleOutlet=(space>3&&clearance>2.2)?(q.role==="play"||q.role==="deep"||q.role==="link"?1.5:q.role==="target"&&gain>0?1.3:0)*clamp(.8+(q.roleExecution||0)*.08,.45,1.1):0;
   const matchup=w?.matchup?.[p.side],advantage=matchup?(space>3&&clearance>2.5?1.10*matchup.vertical*clamp(gain/12,-.4,1.4)+1.10*matchup.wide*clamp((Math.abs(point.y-34)-9)/14,0,1):0)+Math.abs(matchup.safe)*clamp((clearance-4)/5,-1,1):0;
   const route=w?.attack?.side===p.side?w.attack:null;
   const flank=route?.mode==="flank"&&p.detail.direction!=="center"&&gain> -4&&facing<80&&
     Math.sign(point.y-34)===route.lane&&angle>13&&space>3.4&&clearance>2.35?
     4.8+Math.min(2,Math.abs(dy)*.10):0;
   const vertical=route?.mode==="vertical"&&gain>5&&space>3&&clearance>2.35?Math.min(4.5,gain*.30):0;
   const stagnant=stalledAttack(w,p)&&!cutback&&!switchPlay&&gain<3&&facing<84&&clearance>2?
    clamp(5-gain*.6,2,10):0;
   // A heavily watched shooter is a poor receiving option when a
   // teammate has an open lane. Do not penalise an unmarked striker.
   const watched=q.shotCount>=3&&ahead>65&&space<5.2?clamp((5.2-space)*(q.shotCount-2)*.7,0,5):0;
   const situation=flow(w,p.side);
   const chase=situation.chase*(space>3&&clearance>2.5?clamp(gain*.22,-1.5,3.8):0);
   const protect=situation.protect*(Math.min(clearance,8)*.20+Math.min(space,8)*.10);
   const invention=affinity(p,"vision")*(gain>7&&space>3.1&&clearance>2.45?Math.min(3.3,gain*.15):0);
   const overlapBonus=w?.overlap?.owner===p.id&&w.overlap.runner===q.id&&w.time<w.overlap.until&&gain>0&&space>3.1&&clearance>2.2?5:0;
   const run=w?.offball;
   const openShoulder=run?.owner===p.id&&run.runner===q.id&&run.phase==="burst"&&
    depth(q,d)<=line&&breaking&&gain>3&&clearance>2.4&&space>3.1?3.6*run.weight:0;
   const score=openShoulder+invention+overlapBonus+chase+protect+flank+vertical-stagnant-watched+advantage+timedRun+roleOutlet+wingerChance+arrivalBonus-coveredNine+support+insideRun+forwardBias-retreat+receiving+cutback+switchLane+outlet-recycle-markedOutlet+intent+flankPreference(p.detail,point.y,d)*4+(facing>67?gain*.19+(gain>3&&space>4?3:0)-(gain< -9&&!cutback?4:0):0)+(p.row===0?(q.row===1?8:-5):0)+gain*(direct?.38:short?.19:.28)+Math.min(space,14)*.78+Math.min(clearance,9)*.45-risk-distanceCost+(q.row===0?-9:0)+(q.pass-65)*.04+1.2+(rng()-.5)*noise;
   // A free carrier can advance before choosing again. Re-evaluate the
   // outlet after a few strides, or immediately if the press closes down.
   if(w&&p.row&&!cutback){
    if(runway&&gain< -2.5&&!switchPlay)continue;
    if(gain< -9&&(clearance<2.5||space<3.2||travel>24))continue;
    if(gain< -16&&(free||!q.row||travel>20||clearance<4||space<5||!isolatedPivot(p,w)))continue;
    if(free&&(gain< -(patient?9:6)||bounce&&gain<1&&p.hold<2.2))continue;
    if(free&&travel>(direct?44:short?23:31)&&!switchPlay&&!openRun)continue;
   }
   const candidate={q,point,len,clearance,value:score,space,gain,changing};
   if(accept&&!accept(candidate))continue;
   if(score>value){
    value=score;best=candidate;
    reset=facing<80&&!cutback&&!switchPlay&&(gain< -1||bounce&&gain<1);
   }
   // Resolve a close call in favour of a real forward outlet. Test the
   // runner at release and the lane to the lead point separately.
   if(pressure>2.6&&q.row&&gain>3&&clearance>2.4&&space>3.2&&
      travel<=(short?20:direct?35:28)&&depth(q,d)<=Math.max(W/2,facing,line)&&
      score>(progress?.value??0))progress=candidate;
  }
  if(reset&&progress){
   // Tight pressure, a possession plan or a protected lead favour safety.
   const margin=(patient?2:6)*(free?1:.72)*(1-flow(w,p.side).protect*.6);
   // A diagonal that only gains a few metres should not override a
   // much better option. Scale the tie-break up to ten metres gained.
   if(value-progress.value<margin*Math.min(1,progress.gain/10))return progress;
  }
  return best;
 }
 // Only the pressure component changes. Older saves without leadership stay neutral.
 function passPressure(distance,passer,receiver){
  const penalty=distance<3?1.5:distance<6?.65:0;
  const coordination=((passer.leadership??75)+(receiver.leadership??75))/2;
  return penalty*clamp(1-(coordination-75)*.003,.9,1.1);
 }
 function openCross(w,p,mates,opponents,rng){
  const d=p.dir,origin=foot(p),near=p.y<34?-1:1;
  // Check the trailing runner before lifting the ball over the first marker.
  if(depth(p,d)>86&&Math.abs(p.y-34)>13){
   const late=passChoice(p,mates,opponents,rng,w,c=>c.q.row>=2&&c.gain< -1&&c.gain> -13&&
    depth(c.point,d)>79&&Math.abs(c.point.y-34)<12&&c.clearance>1.9&&c.space>2.5&&c.len<27);
   if(late){executePass(w,p,late,rng,"컷백");return true;}
  }
  let best=null;
  for(const q of mates){
   if(q===p||!front(q)||depth(q,d)<76||Math.abs(q.y-34)>17)continue;
   // A trailing midfielder meets a flatter cross on the penalty spot.
   // A forward can dart in front of the first centre back.
   const late=q.row===2&&!wing(q),nearPost=!late&&near*(q.y-34)>=0;
   const x=clamp(depth(q,d)+clamp(q.vx*d*(late?1.12:.95),1,7),late?89:90,late?93:nearPost?97:95);
   const far=near*(q.y-34)<0;
   const targetY=34+near*(late?1.4:far?-5.2:3.5);
   const point={x:fx(x,d),y:lerp(q.y+clamp(q.vy*.32,-1,1),targetY,.55)};
   const len=distance(origin,point);
   if(len<11||len>37||distance(q,point)>len*.30+1.8)continue;
   const markerGap=clearSpace(point,opponents);
   const closing=((point.x-q.x)*q.vx+(point.y-q.y)*q.vy)/Math.max(1,distance(q,point));
   const score=Math.min(8,markerGap)*1.24+q.physical*.065+q.shoot*.04
      +clamp(closing,-4,5)*.38+(late&&markerGap>2.4?1.6:0)
      -distance(q,point)*.32-Math.abs(92-x)*.3+(near*(q.y-34)<0?1:0);
   if(!best||score>best.score)best={q,point,score,len};
  }
  if(!best)return false;
  const {q,point,len}=best;
  const crossBoost=proc(w,p,"cross",4),error=clamp(1.8-skillDelta(p.pass+crossBoost+(root.FIFOSPlayerTraits?.action(p,"pass","cross",crossBoost)??0))*.04,.7,3);
  point.y+=(rng()-rng())*error;
  // Mix driven volleys with lofted headers on the same open run.
  const driven=len<28&&q.vx*d>.35&&clearSpace(point,opponents)>1.85&&rng()<(q.row===2?.83:.63);
  const travelTime=driven?clamp(len/21,.72,1.05):clamp(len/18,1.05,2.05);
  kick(w,p,point,"pass",rng,{origin,receiver:q.id,travelTime,targetHeight:driven?.72:1.84,cross:true,loft:true,lateBend:!driven});
  // An inside-foot cross bends in opposite directions from either wing.
  const spin=p.preferredFoot==="L"?-1:p.preferredFoot==="R"?1:near*d;
  // A controlled delivery carries more spin. Use the actual
  // cross-field component and flight time for the lateral movement.
  const control=clamp(.06+skillDelta(p.pass+crossBoost)*.0005,.05,.073);
  const bendM=Math.abs(w.ball.vy)*travelTime*travelTime*control;
  bend(w,near*spin*clamp(bendM,.28,2.2));
  w.lastStrike.foot=spin<0?"L":"R";
  recordPass(w,p,"cross");
  w.phase="측면 크로스";
  return true;
 }
 // The return is optional. Both passes must travel through a real lane.
 function personalPass(w,p,mates,opps,rng,bd,pressure){
  const overlap=w.overlap;
  if(overlap?.owner===p.id&&w.time<overlap.until&&p.hold>=.18&&pressure>1.6){
   const choice=passChoice(p,mates,opps,()=>.5,w,c=>c.q.id===overlap.runner&&fullback(c.q)&&
    c.q.vx*p.dir>.55&&c.gain>.5&&c.len<26&&c.clearance>2.05&&c.space>3.0&&Math.abs(c.point.y-34)>20&&
    depth(c.q,p.dir)<=Math.max(bd,secondDefender(w.players,p.side,p.dir))-.2);
   if(choice){executePass(w,p,choice,rng,"풀백 오버래핑 패스",false,"overlapPasses");w.overlap=null;return true;}
  }
  const last=w.lastPass;
  if(affinity(p,"link")>=.43&&p.pass>=65&&p.hold>=.1&&p.hold<=.32&&last?.to===p.id&&!last.wall&&
     w.time-last.time<.4&&p.row>=2&&bd>32&&bd<81&&pressure>1.7&&p.fatigue>46&&
     w.time-(w.lastOneTouch??-20)>2.8&&styleRead(p,"oneTouch")){
   if(styleRoll(w,p,"oneTouch")<.23+affinity(p,"link")*.44){
    const q=passChoice(p,mates,opps,()=>.5,w,c=>c.q.row>0&&c.q.id!==last.from&&c.len<17&&c.gain>1&&
     c.clearance>2.6&&c.space>3.4&&depth(c.q,p.dir)<=Math.max(bd,secondDefender(w.players,p.side,p.dir))+.1);
    if(q){executePass(w,p,q,rng,"원터치 전진 연계",false,"oneTouchPasses");w.lastOneTouch=w.time;return true;}
   }
  }
  if(affinity(p,"vision")>=.43&&p.pass>=67&&p.row>=2&&bd>35&&bd<78&&p.hold>=.3&&p.hold<.85&&
     pressure>2.6&&p.fatigue>48&&p.detail.passing!=="short"&&p.detail.tempo!=="slow"&&
     w.time-(w.lastCreative??-20)>3.6&&styleRead(p,"creative")){
   if(styleRoll(w,p,"creative")<.24+affinity(p,"vision")*.46){
    const line=secondDefender(w.players,p.side,p.dir);
    const c=passChoice(p,mates,opps,()=>.5,w,o=>front(o.q)&&o.q.vx*p.dir>1.25&&o.gain>7&&o.len>9&&o.len<32&&
     o.space>3.7&&o.clearance>2.6&&depth(o.q,p.dir)<=Math.max(bd,line)-.2);
    if(c){executePass(w,p,c,rng,"창의적인 침투 패스",false,"creativePasses");w.lastCreative=w.time;return true;}
   }
  }
  return false;
 }
 function combine(w,p,mates,opponents,rng,bd,pressure){
  const last=w.lastPass;
  if(last?.to===p.id&&last.wall&&w.time-last.time<.65&&p.hold>=.1){
   const back=passChoice(p,mates,opponents,rng,w,c=>c.q.id===last.from&&c.len<22&&c.gain>.5&&c.clearance>1.7&&c.space>2.2&&depth(c.q,p.dir)<=Math.max(bd,secondDefender(w.players,p.side,p.dir))+.18);
   if(back){executePass(w,p,back,rng,"원투패스");return true;}
  }
  const run=w.runPlan;
  if(run?.owner===p.id&&w.time>=(run.readyAt??-Infinity)&&w.time<run.until&&p.hold>=.27&&p.hold<(run.readyAt!=null?1.85:1.6)&&pressure>2.4){
   const line=secondDefender(w.players,p.side,p.dir);
   const option=passChoice(p,mates,opponents,rng,w,c=>c.q.id===run.runner&&c.q.vx*p.dir>1.3&&depth(c.q,p.dir)<=Math.max(bd,line)-.18&&c.gain>5&&c.len<29&&(c.clearance>2.45||p.pass>=72&&c.len>13&&c.clearance>1.9&&c.space>4.5)&&c.space>3.0);
   if(option){executePass(w,p,option,rng,"침투 스루패스");return true;}
  }
  // Look up early after winning the ball. The pivot can start a break
  // if forwards are marked, but the usual clearance and space still apply.
  const fast=w.counter?.side===p.side&&w.time<w.counter.until&&!w.counter.released&&
   (w.counter.source||p.detail.approach==="counter"&&p.detail.tempo!=="slow");
  if(p.hold<(fast?.25:.35)||bd>85||p.duel?.duration)return false;
  if(w.counter?.side===p.side&&w.time<w.counter.until&&!w.counter.released&&p.hold<.75){
   const outlet=passChoice(p,mates,opponents,rng,w,c=>(front(c.q)||fast&&c.q.row===2)&&c.gain>8&&c.len<(fast?38:34)&&c.clearance>2.3&&c.space>3.5);
   if(outlet){w.counter={...w.counter,released:true};executePass(w,p,outlet,rng,"역습 전진 패스");if(w.counter?.source)w.lastStrike.breakFrom=w.counter.source;return true;}
  }
  if(bd>34&&pressure<6.3&&p.hold<1&&p.vx*p.dir>.2&&
     (!last?.wall||w.time-last.time>1.8)&&!stalledAttack(w,p)&&w.time-(w.lastCombination??-10)>4.4){
   const option=passChoice(p,mates,opponents,rng,w,c=>c.q.row>0&&c.len<17&&c.gain> -3&&c.gain<7&&c.clearance>1.9&&c.space>2.8);
   if(option){w.lastCombination=w.time;executePass(w,p,option,rng,"원투 준비",true);return true;}
  }
  return false;
 }
 // The receiver, route and tactical decision are already committed.
 // Choose a striking surface without generating an extra backward pass.
 function passTechnique(w,p,dx,dy,len,pressure,choice){
  if(!p.row||len>26||len<3||choice.changing||choice.clearance<1.8)return null;
  const speed=Math.hypot(p.vx,p.vy);
  const along=speed>.85?(dx*p.vx+dy*p.vy)/(len*speed):dx*p.dir/len;
  const chance=hash(p.id+"|touch|"+Math.round(w.time*10));
  const tries=key=>chance<(p.skills?.includes(key)?.80:clamp(.17+skillDelta(p.pass)*.006,.07,.36));
  if(len<11.5&&along<-.56&&speed>.85&&pressure<5&&depth(p,p.dir)>32&&tries("heel"))return "heel";
  if(len>9&&Math.abs(dy)>len*.34&&dx*p.dir>1&&pressure>1.5&&tries("outsidePass"))return "outsidePass";
  if(len<19&&Math.abs(dy)>3&&along>-.43&&choice.space>2.4&&tries("noLook"))return "noLook";
  return null;
 }
 function recordPass(w,p,key){
  const release=w.lastStrike,f=w.ball.flight,dx=f.point.x-f.origin.x,dy=f.point.y-f.origin.y;
  release.passSkill=key;
  if(key==="through")release.through=true;
  if(key==="oneTouch")release.quick=true;
  release.passSide=Math.sign(dy*p.dir)||1;
  skillMotion(w,p,key,.48,release.passSide);
  if(key==="outsidePass"&&f.rolling){
   const len=Math.max(.1,Math.hypot(dx,dy)),bias=clamp(len*.044,.32,.96)*(p.preferredFoot==="L"?-1:1);
   f.bendX=-bias*dy/len;f.bendY=bias*dx/len;
   release.foot=p.preferredFoot==="L"?"L":"R";
  }
 }
 // These are display cues only. Record the approach while the passer
 // is still running, before the next step steers into the support lane.
 function markSidePass(p,release,flight,held){
  if(!p.row||held<.4||!flight?.rolling||release.restart||release.quick||release.through||
     release.cross||release.header||release.volley||release.loft||release.keeperBall||
     (release.passSkill&&release.passSkill!=="short"&&release.passSkill!=="switchPlay"))return;
  const speed=Math.hypot(p.vx,p.vy);
  if(speed<1.8)return;
  const runYaw=Math.atan2(p.vx,p.vy),turn=release.yaw-runYaw,along=Math.cos(turn);
  // A straight push keeps the existing gait. A backward pass needs a
  // full pivot. Use the inside of the opposite boot between the two.
  if(along>.76||along<-.57)return;
  release.sidePass={runYaw,speed};
  release.foot=Math.sin(turn)>0?"R":"L";
 }
 function executePass(w,p,choice,rng,phase=null,wall=false,style=null,contact=null){
  const held=p.hold;
  const dx=choice.point.x-p.x,dy=choice.point.y-p.y,len=Math.max(1,Math.hypot(dx,dy)),pressure=clearSpace(p,w.players.filter(q=>q.active&&q.side!==p.side));
  const runner=choice.q;
  if(!style&&w.overlap?.owner===p.id&&w.overlap.runner===runner.id&&w.time<w.overlap.until&&
     runner.vx*p.dir>.55&&choice.gain>.5&&choice.clearance>2.05&&choice.space>3.0&&Math.abs(choice.point.y-34)>20){
   style="overlapPasses";phase="풀백 오버래핑 패스";
  }
  const timedRun=w.runPlan?.owner===p.id&&w.runPlan.runner===runner.id&&w.time>=(w.runPlan.readyAt??-Infinity)&&w.time<w.runPlan.until&&
    runner.vx*p.dir>1.3&&depth(runner,p.dir)<=Math.max(depth(w.ball,p.dir),secondDefender(w.players,p.side,p.dir))&&choice.gain>5;
  const quick=phase==="공격 연결 · 컷백"||phase==="원투패스"||phase==="컷백"||style==="oneTouchPasses";
  const combo=wall||phase==="원투패스";
  const immediate=style==="oneTouchPasses"||w.lastPass?.to===p.id&&w.time-w.lastPass.time<=.32;
  const through=choice.gain>9&&runner.vx*p.dir>1.8;
  const timedGround=timedRun&&choice.clearance>=2.45&&choice.space>3&&len<30&&!wall&&!quick&&
   !(choice.clearance<3.15&&choice.space>4.5&&len>15&&p.pass>=74&&runner.vx*p.dir>2.1);
  const loft=!timedGround&&!wall&&!quick&&!choice.changing&&p.row&&len>13&&len<34&&choice.gain>(timedRun?5:9)&&
   runner.vx*p.dir>1.8&&pressure>1.5&&choice.clearance<4.2&&choice.space>3&&depth(choice.point,p.dir)<93&&
   depth(runner,p.dir)<=secondDefender(w.players,p.side,p.dir);
  const technique=combo?"wall":loft?"lobThrough":immediate?"oneTouch":through||timedGround?"through":
   passTechnique(w,p,dx,dy,len,pressure,choice);
  const boost=(technique&&proc(w,p,technique,technique==="through"?(choice.gain>=16&&runner.vx*p.dir>3?4:3):
     combo||loft?4:3))||(immediate&&technique!=="oneTouch"&&proc(w,p,"oneTouch",3))||
    (through&&technique!=="through"&&proc(w,p,"through",3))||
    (Math.abs(dy)>=22&&proc(w,p,"switchPlay",3))||(len>=30&&proc(w,p,"long",3))||
    (len<=15&&(len>=8||pressure<3)&&proc(w,p,"short",pressure<2?3:2))||0,
   storyPass=root.FIFOSPlayerTraits?.action(p,"pass",choice.gain>9&&choice.q.vx*p.dir>1.8?"through":len>=30?"long":len<=15?"short":"normal",boost)??0,
   // Close, unhurried exchanges need less lateral scatter than a switch.
   // Retain the weak foot, pressure, skill and independent lapse checks.
   rangeError=clamp(.32+len*.014+(through?.055:0)+(loft?.16:0)+clamp((4-pressure)*.068,0,.25),.44,1),
   err=(rng()+rng()-1)*rangeError*mentalFor(p,w,pressure).error*(2.25+choice.len*.04+passPressure(pressure,p,choice.q))*clamp(1-skillDelta(p.pass+boost+storyPass)*.026,.42,1.65)*(weakFootPressure(w,p)?1+.10*(root.FIFOSPlayerTraits?.weakFoot(p)??1):1),point={x:choice.point.x-dy/len*err,y:choice.point.y+dx/len*err};
  if(quick){
   point.x=lerp(choice.point.x,point.x,.7);
   point.y=lerp(choice.point.y,point.y,.7);
  }
  // The player still attempts the intended pass, but a rare rushed kick
  // can leave its lane. The normal ball/receiver/interception physics decide
  // whether it is rescued, goes out, or starts a counter. No forced turnover.
  if(p.row&&!quick&&!wall&&len>=8&&lapseRoll(w,p,"pass")<lapseRisk(p,w,pressure,p.pass,"pass")){
   const sign=lapseRoll(w,p,"pass-side")<.5?-1:1,miss=sign*(2.1+1.8*lapseRoll(w,p,"pass-width"));
   point.x=clamp(point.x-dy/len*miss,0,W);point.y=clamp(point.y+dx/len*miss,-1,H+1);
   kick(w,p,point,"pass",rng,{receiver:runner.id});
   markLapse(w,p,"pass");w.phase="압박 · 불안정한 패스";return;
  }
  const styled=()=>{
   const key=technique||(Math.abs(dy)>=22?"switchPlay":len>=30?"long":len<=15?"short":null);
   if(key)recordPass(w,p,key);
   if(!contact&&!immediate)markSidePass(p,w.lastStrike,w.ball.flight,held);
   // Record the approach separately from the ball's departure. A runner
   // can play square with the inside of the far boot and continue forward.
   // Freeze the plant at this instant, before the follow-up run turns away.
   if(!w.lastStrike.sidePass&&!contact&&!immediate&&p.row&&w.ball.flight.rolling&&(!technique||technique==="wall")){
    const kick=w.lastStrike,speed=Math.hypot(p.vx,p.vy);
    if(speed>1.45){
     const yaw=Math.atan2(p.vx,p.vy);
     const angle=Math.atan2(Math.sin(kick.yaw-yaw),Math.cos(kick.yaw-yaw));
     const reach=((kick.x*W-p.x)*p.vx+(kick.y*H-p.y)*p.vy)/speed;
     if(Math.abs(angle)<2.35&&reach>.27&&reach<.94){
      kick.runPass={yaw,speed,x:p.x/W,y:p.y/H};
      if(Math.abs(angle)>.66)kick.foot=angle>0?"R":"L";
     }
    }
   }
   if(style){styleEvent(w,p,style,{receiverId:runner.id});w.lastStrike.style=style;w.ball.flight.style=style;w.phase=phase||w.phase;if(style==="overlapPasses")w.overlap=null;}};
  // Leave the passing lane after release, keeping a triangle behind the ball.
  if(p.row>=2&&len<27&&!wall&&choice.gain>1&&!quick){
   const lane=dy===0?Math.sign(34-p.y)||p.dir:-Math.sign(dy);
   const ahead=clamp(depth(p,p.dir)+clamp(choice.gain*.55,2,6),3,94);
   const look={x:fx(ahead,p.dir),y:clamp(p.y+lane*3,3,H-3)};
   if(!w.players.some(q=>q.active&&q!==p&&distance(q,look)<(q.side===p.side?3:2.4)))
    p.followPass={...look,until:w.time+1.05,to:runner.id};
  }
  // A timed ground pass is led into the actual open channel; no forced
  // reception, no missed offside check, and no artificial acceleration.
  if(timedGround){
   const origin=foot(p),travel=arrival(distance(origin,point),w.ball.decay);
   // Lead a runner accelerating into space, shorten the lead on a turn.
   const stride=clamp((runner.vx*p.dir-2)*.026-Math.abs(runner.vy)*.012,-.08,.11);
   const lead=clamp(travel+stride,.25,1.32),ahead=depth(runner,p.dir)+clamp(runner.vx*p.dir*lead,1.2,7.2);
   const target={x:fx(clamp(ahead,2,97),p.dir),y:clamp(runner.y+runner.vy*lead,2,H-2)};
   const rivals=w.players.filter(q=>q.active&&q.side!==p.side&&q.row);
   // Only use the extra lead if defensive cover has not closed it.
   if(clearSpace(target,rivals)>2.8&&distance(target,point)<4){point.x=lerp(point.x,target.x,.7);point.y=lerp(point.y,target.y,.7);}
   kick(w,p,point,"pass",rng,{timedRun:true,through:true,receiver:runner.id,travelTime:travel});
   w.lastStrike.timedRun=true;w.phase="침투 스루패스";styled();return;
  }
  if(loft){
   const travelTime=clamp(len/17,1.13,1.9);
   const landing={x:clamp(runner.x+runner.vx*travelTime,2,103),y:clamp(runner.y+runner.vy*travelTime,2,H-2)};
   if(distance(landing,point)<6&&clearSpace(landing,w.players.filter(q=>q.active&&q.side!==p.side&&q.row))>3.4){point.x=lerp(point.x,landing.x,.72);point.y=lerp(point.y,landing.y,.72);}
   point.x=fx(clamp(depth(point,p.dir)+.6,1,98),p.dir);
   kick(w,p,point,"pass",rng,{through:true,loft:true,timedRun,receiver:runner.id,travelTime});
   if(timedRun)w.lastStrike.timedRun=true;
   w.phase="로빙 스루패스";styled();return;
  }
  const switchPlay=choice.len>29&&choice.clearance<5;
  // Only a measured diagonal into space warrants a high switch. Leave
  // straight outlets, one-touch returns and through runs on their line.
  const cushion=!contact&&switchPlay&&p.row&&runner.row&&!quick&&!wall&&!timedRun&&!immediate&&
   len<46&&Math.abs(dy)>15&&pressure>1.7&&choice.space>4.2&&
   Math.hypot(runner.vx,runner.vy)<4.6&&depth(point,p.dir)<86;
  kick(w,p,point,"pass",rng,{...(contact?{origin:contact}:{}),wall,quick:quick||immediate||technique==="heel",receiver:runner.id,
   travelTime:cushion?len/18.5:len/clamp(10+len*.34,12,24),loft:switchPlay,
   ...(cushion?{cushion:sternumHeight(runner)}:{})});
  if(timedRun)w.lastStrike.timedRun=true;if(phase)w.phase=phase;styled();
 }
 // Redirect an open ground delivery at the measured instep crossing.
 // A ball behind the stride, a contested lane, or an unresolved flag
 // leaves the normal control and subsequent decision in place.
 function redirectRoll(w,p,f,mates,rivals,rng,early){
  const cue=w.groundTouch;
  if(!cue?.ground||cue.id!==p.id||f.receiver!==p.id||!p.row||f.deflected||
     f.cross||f.loft||f.keeperBall||f.restart||f.releaseRestart||w.receipt?.marginM>1e-8||
     cue.pace<5||cue.pace>20||p.vx*p.dir<-.65)return false;
  const spot={x:cue.x*W,y:cue.y*H},d=depth(spot,p.dir);
  const dx=spot.x-p.x+p.vx*early,dy=spot.y-p.y+p.vy*early;
  if(Math.hypot(dx,dy)>.8||dx*p.dir<-.1||spot.y<2||spot.y>H-2)return false;
  const room=rivals.every(q=>distance(q,spot)>1.1+early*(d<87?17:30));
  if(!room)return false;
  if(f.wall&&d<87){
   const back=passChoice(p,mates,rivals,()=>.5,w,c=>c.q.id===f.playerId&&
    c.len<22&&c.gain>.5&&c.clearance>1.7&&c.space>2.2&&
    depth(c.q,p.dir)<=Math.max(d,secondDefender(w.players,p.side,p.dir))+.18);
   if(!back||dx*(back.point.x-spot.x)+dy*(back.point.y-spot.y)<-.08*back.len)return false;
   executePass(w,p,back,rng,"원투패스",false,null,spot);
  }else if(!f.wall&&p.row>=2&&d>32&&d<81&&p.pass>=65&&p.fatigue>46&&
           Math.abs(Math.cos(cue.yaw))>.48&&w.time-(w.lastOneTouch??-20)>2.8){
   // Open up to a third runner on an angled feed. A square ball
   // behind the planted leg still needs a control touch and a turn.
   const line=Math.max(d,secondDefender(w.players,p.side,p.dir));
   const next=passChoice(p,mates,rivals,()=>.5,w,c=>
    c.q.row>0&&c.q.id!==f.playerId&&c.len>=5&&c.len<17&&c.gain>1&&
    c.clearance>2.6&&c.space>3.4&&depth(c.q,p.dir)<=line+.1&&
    dx*(c.point.x-spot.x)+dy*(c.point.y-spot.y)>-.08*c.len);
   if(!next)return false;
   executePass(w,p,next,rng,"원터치 전진 연계",false,"oneTouchPasses",spot);
   w.lastOneTouch=w.time;
  }else{
   if(p.row<2||d<91||d>99||Math.abs(spot.y-34)>3||Math.abs(Math.cos(cue.yaw))<.64||
      w.time-(w.lastParry??-10)<2.5||needsTurn(p)||!strideAligned(p,p.dir,0,.7))return false;
   const chance=chanceFor(p,rivals);
   if(!chance.clear||!chance.one||!chance.keeper||depth(chance.keeper,chance.keeper.dir)>4||
      !shoot(w,p,rivals,rng,null,false,spot))return false;
  }
  const b=w.ball,hit=w.lastStrike,shot=hit.kind==="shot";
  // Select the striking foot in the outgoing stance. Returning across
  // the body can put the nearer boot opposite the usual receiving boot.
  const across=dx*Math.cos(hit.yaw)-dy*Math.sin(hit.yaw);
  const foot=Math.abs(across)>.075?(across>0?"L":"R"):cue.foot;
  Object.assign(hit,{direct:true,quick:true,early,incomingYaw:cue.yaw,foot,height:0});
  if(early>0){
   const atContact=w.players.map(q=>({active:q.active,id:q.id,side:q.side,x:q.x-q.vx*early,y:q.y-q.vy*early}));
   b.flight.passLine=passLine(atContact,p,spot);
  }
  w.groundTouch=w.bootTouch=null;
  // The striking boot redirects the incoming ball in one impulse. Only
  // the unused fraction of this step belongs to the outgoing flight.
  b.x+=b.vx*early;b.y+=b.vy*early;b.flight.age=early;
  if(shot){
   b.z=Math.max(0,early*(b.vz-4.9*early));b.vz-=9.8*early;
  }
  const drag=Math.pow(shot?.992:rollingLoss(b,b.flight),early/(shot?.20:DT));
  b.vx*=drag;b.vy*=drag;
  return true;
 }
 function clearUpfield(w,p,rng){
  // Lift a clearance beyond the first press into the near channel.
  // A hurried kick from beside a touchline can still run out of play.
  const side=p.y<34?-1:1,advance=24+rng()*13,angle=rng();
  // With no time to turn out of pressure, clear diagonally toward touch
  // rather than sending every clearance straight through the midfield.
  const pressed=w.players.some(q=>q.active&&q.side!==p.side&&distance(p,q)<5.5);
  const wide=pressed&&angle>.32;
  const point={x:fx(Math.min(W-4,depth(p,p.dir)+advance*(wide?.56:1)),p.dir),
   y:p.y+side*(wide?12+angle*29:8+angle*9)};
  kick(w,p,point,"clearance",rng,{loft:true});
  if(wide){
   // A pressured clearance clears the approaching winger at head height.
   // It still descends under gravity, including on its way into touch.
   const b=w.ball,toLine=(side<0?b.y:H-b.y)/Math.max(1,Math.abs(b.vy));
   b.vz=clamp(4.9*toLine+1.35,6.4,12);
  }
 }
 function steer(p,x,y,max,dt=DT,line=.65,hit=null,openBody=false){let dx=x-p.x,dy=y-p.y,dist=Math.hypot(dx,dy),speed=Math.min(max,dist*1.8),vx=dist>.01?dx/dist*speed:0,vy=dist>.01?dy/dist*speed:0;
  // Brake into an arc after contact or when receiving back to goal.
  // Linear reversal would reach zero speed and pivot on the spot.
  // Reserve some of the same acceleration budget for the outside foot.
  if((hit||openBody)&&speed>.7){
   const pace=Math.hypot(p.vx,p.vy);
   const opposition=-(p.vx*vx+p.vy*vy);
   if(pace>.32&&opposition>.72*pace*speed){
    const first=p.id===hit?.id,load=hit?(first?hit.strength:hit.otherStrength):.74;
    const cross=p.vx*vy-p.vy*vx;
    // Follow the intended turn. When directly facing back, exit on the
    // open side, away from the player who made contact.
    const yaw=hit?(first?hit.yaw:hit.otherYaw):0;
    const side=Math.abs(cross)>.12*pace*speed?Math.sign(cross):
     hit?Math.sign(p.vy*Math.sin(yaw)-p.vx*Math.cos(yaw))||p.dir:Math.sign((34-p.y)*p.vx)||p.dir;
    const arc=side*(.34+.24*load)*(opposition/(pace*speed)-.72)/.28;
    const turn=arc*speed/pace;
    vx-=turn*p.vy;vy+=turn*p.vx;
   }
  }
  const dvx=vx-p.vx,dvy=vy-p.vy,limit=p.burst*dt;
  // Steady runners usually need only a small correction. The sum of
  // absolute components bounds its length; near the limit keep the exact
  // original acceleration and rounding used for turns and hard braking.
  let k=1;
  if(Math.abs(dvx)+Math.abs(dvy)>=limit*.99){
   const a=Math.hypot(dvx,dvy);
   if(a>limit)k=limit/a;
  }
  p.vx+=dvx*k;p.vy+=dvy*k;p.x=clamp(p.x+p.vx*dt,.65,W-.65);p.y=clamp(p.y+p.vy*dt,line,H-line);
 }
 // Choose once for this encounter, independent of match RNG and frame rate.
 // The two released touches need room beyond the defender and an onside run.
 function footworkChoice(p,q,ahead,gap,closing,w,key,feint,shoulder){
  const room=gap/closing,across=Math.abs(q.y-p.y),depthM=depth(p,p.dir);
  const square=across<1.45&&p.vx*p.dir>1.15&&depthM<82&&!(w.receipt?.marginM>0);
  const options=[];
  if(room>.43)options.push("bodyFeint");
  if(room>.57)options.push("feint");
  if(room>.46&&gap<6.6)options.push("elastico");
  if(room>.31)options.push("doubleTouch");
  if(room>.62&&gap<5.5&&p.vx*p.dir<4.95)options.push("roulette");
  if(square&&ahead>2.25&&ahead<5.2&&room>.38)options.push("nutmeg");
  if(square&&ahead>3.4&&ahead<6.5&&room>.65&&p.fatigue>45&&p.dribble>=66)options.push("rainbow");
  const trained=options.filter(k=>p.skills?.includes(k));
  if(trained.length&&hash("specialist|"+key)<.77)return trained[Math.floor(hash("pick|"+key)*trained.length)];
  // Leave the simple cut and existing shoulder/stepover mix as the
  // common options. A heel flick is rare even among technical players.
  const roll=hash("flair|"+key),flair=affinity(p,"flair");
  const fancy=roll<.18+.21*flair+.003*Math.max(0,p.dribble-65);
  if(fancy&&p.dribble>=55){
   const move=hash("variant|"+key);
   if(move<.08&&options.includes("rainbow"))return "rainbow";
   if(move<.27&&options.includes("nutmeg"))return "nutmeg";
   if(move<.51&&options.includes("roulette"))return "roulette";
   if(move<.76&&options.includes("elastico"))return "elastico";
   if(options.includes("doubleTouch"))return "doubleTouch";
  }
  return feint?(shoulder?"bodyFeint":"feint"):null;
 }
 // Once a poke or heel flick leaves the boot, both teams must race to
 // the same physical ball. No pass credit and no automatic recovery.
 function releaseTrick(w,p,opponents){
  const m=p.duel,b=w.ball;
  const q=opponents.find(q=>q.id===m.markerId);
  if(!q||depth(p,p.dir)>85||w.receipt?.marginM>0)return false;
  const rainbow=m.skill==="rainbow",ahead=(q.x-b.x)*p.dir;
  if(ahead<(rainbow?1.95:.62)||ahead>5.7||Math.abs(q.y-b.y)>1.85)return false;
  const run=clamp(p.vx*p.dir,1.9,5.4),speed=rainbow?clamp(ahead/.62,4.12,6.55):run+2.65;
  const meet=clamp(ahead/Math.max(2,speed-q.vx*p.dir),.08,.69);
  const line=q.y+q.vy*meet;
  if(Math.abs(line-b.y)>ahead*.64+.22)return false;
  const bonus=proc(w,p,m.skill,5);
  const error=(styleRoll(w,p,"flick-"+q.id)-.5)*clamp(.61-skillDelta(p.dribble+bonus,q.def)*.012,.28,.88);
  const vx=p.dir*speed,vy=clamp((line-b.y+error+(rainbow?.37*m.side:0))/meet,-3.5,3.5);
  const origin={x:b.x,y:b.y},span=rainbow?1.39:.84;
  Object.assign(b,{owner:null,vx,vy,vz:rainbow?6.98:0,z:rainbow?.13:0,
   flight:{kind:"loose",side:p.side,playerId:p.id,dir:p.dir,origin,age:0,
    point:{x:b.x+vx*span,y:b.y+vy*span},rolling:!rainbow,
    trick:m.skill,markerId:q.id,exit:m.side,passLine:passLine(w.players,p,b)}});
  p.duel=p.knock=null;p.burstUntil=0;p.think=0;
  w.lastPass=w.receipt=w.runPlan=w.offball=null;
  w.phase=rainbow?"레인보우 플릭":"너트메그";
  return true;
 }
 function takeOn(p,marker,ahead,gap,control,w){
  // A single decision per possession and marker. A fresh encounter with
  // the same opponent can go differently, independent of render cadence.
  const key=p.id+"|"+marker.id+"|"+Math.round((w.time-p.hold)/DT);
  // A failed or completed move is still an encounter; do not retry it every tick.
  p.duelRead=marker.id;
  if(p.duelCount===1)p.duelTrail=null;
  const advantage=skillDelta(eliteSkill(p.dribble),marker.def);
  // A rested winger can isolate the fullback. The cover check below still applies.
  const isolated=(wing(p)||Math.abs(p.y-34)>14)&&gap>2.85&&p.fatigue>54&&
   p.detail.approach!=="possession"&&p.detail.tempo!=="slow"&&depth(p,p.dir)<84;
  const appetite=clamp(.29+.63*control+advantage*.007+(wing(p)?.11:0)+(isolated?.08*control:0)+(w.attack?.mode==="carry"?.11:0)+affinity(p,"carry")*.16,.09,.94);
  if(hash(key)>appetite||gap<3.6&&isolatedPivot(p,w))return null;
  // Attack the free shoulder. Check the next defender as well as the
  // current marker's momentum, so we don't cut straight into cover.
  const drift=clamp(marker.y-p.y+marker.vy*.32,-2,2);
  let left=Math.min(4+drift,p.y-2.5),right=Math.min(4-drift,H-p.y-2.5);
  const x=p.x+p.dir*clamp(ahead,3,5);
  for(const o of w.players){
   if(o===marker||!o.active||o.side===p.side||!o.row)continue;
   const dx=o.x+o.vx*.36-x,dy=o.y+o.vy*.36-p.y;
   if(Math.abs(dx)>5||Math.abs(dy)>8)continue;
   left=Math.min(left,Math.hypot(dx,dy+2.7)-.55);
   right=Math.min(right,Math.hypot(dx,dy-2.7)-.55);
  }
  if(Math.max(left,right)<1.8||p.detail.approach==="possession"&&gap>6.4)return null;
  const side=Math.abs(left-right)<.4?(hash(key+"side")<.5?-1:1):left>right?-1:1;
  const closing=Math.max(2,(p.vx-marker.vx)*p.dir);
  // A marker leaning across the running lane is easier to wrong-foot.
  const committed=Math.abs(marker.vy)>.95&&gap>2.55;
  // High-control players can choose a quick cut instead of committing to a long feint.
  const timing=clamp((gap/closing-.40)*.48,0,.27);
  const flair=affinity(p,"flair")*.20;
  const roomToSell=gap>2.65&&Math.max(left,right)>2.7&&p.vx*p.dir>1.25;
  const read=control>.60?hash("move|"+key)<clamp(.24+control*.33+timing+(committed?.09:0)+flair,.18,.88):
   hash(key+"move")<clamp(.19+control*.73+(committed?.09:0)+flair,.2,.92);
  const feint=gap/closing>(committed?.41:.46)&&(read||roomToSell&&hash(key+"lean")<.26);
  const next=(p.duelCount||0)+1;
  p.duelCount=next;p.duelTrail={marker:marker.id,depth:depth(p,p.dir),hold:p.hold};
  // A short approach or a defender already moving across the lane favours
  // selling the wrong side with the torso. Choose once, including in replays.
  const sell=feint&&(gap/closing<.78||hash(key+"shoulder")<(committed?.73:isolated?.58:roomToSell?.51:.56));
  const choice=footworkChoice(p,marker,ahead,gap,closing,w,key,feint,sell);
  // Sell one action only. A checked shot has its own wind-up and must
  // not play or credit a stepover over the swinging leg.
  const range=distance(p,goal(p.dir));
  const fakeFoot=(choice==="bodyFeint"||choice==="feint")&&range>9&&range<29&&
   Math.abs(p.y-34)<16&&p.vx*p.dir>.75&&gap>2.45&&Math.abs(marker.y-p.y)<2.45?
    (p.preferredFoot==="L"?"L":"R"):null;
  const skill=fakeFoot?null:choice;
  const shoulder=skill==="bodyFeint",kind=fakeFoot||shoulder||skill==="feint"?"feint":"cut";
  const duration=skill==="roulette"?1.08:clamp(gap/closing+.48,.9,1.28);
  const release=skill==="rainbow"||skill==="nutmeg";
  const bonus=skill&&!release?proc(w,p,skill,5):0;
  if(skill)skillMotion(w,p,skill,release?.84:duration,side*p.dir);
  styleEvent(w,p,next===1?"takeOns":"chainDribbles",{markerId:marker.id,move:kind,shoulder,skill,fakeFoot});
  return {kind,skill,bonus,release,side,fakeFoot,shoulder,markerId:marker.id,start:p.hold,duration};
 }
 function beatMarker(p,trail,previous){
  return !!previous&&depth(p,p.dir)>trail.depth+2.4&&
   (depth(p,p.dir)>depth(previous,p.dir)+.35||
    Math.abs(p.y-previous.y)>3.2&&distance(p,previous)>3.6&&
    depth(previous,p.dir)<depth(p,p.dir)+1.8);
 }
 // Continue the carrier's real momentum away from a shoulder contact,
 // not another skill roll. Pick a small clear exit from the near marker.
 function shieldReleaseLane(p,marker,opps,side=0){
  if(!marker||p.row<2||p.vx*p.dir<.55||depth(p,p.dir)<35||depth(p,p.dir)>82||(marker.x-p.x)*p.dir>.65)return null;
  const away=side||Math.sign(p.y-marker.y)||Math.sign(34-p.y)||p.dir;
  const x=p.x+p.dir*3.6,y=p.y+away*2.0;
  if(y<2.5||y>H-2.5)return null;
  for(const q of opps){
   if(!q.active||q.side===p.side||!q.row||q===marker)continue;
   if(Math.hypot(q.x+q.vx*.32-(p.x+p.dir*1.7),q.y+q.vy*.32-(p.y+away*.9))<1.7||
      Math.hypot(q.x+q.vx*.55-x,q.y+q.vy*.55-y)<2.1)return null;
  }
  return {x,y,side:away};
 }
 function carryLane(p,w,target){
  // Finish the stride on the chosen line. Never steer the ball sideways
  // in mid-roll. The normal challenge and loose-ball rules stay active.
  if(chasingTouch(p)){
   p.cutOffset*=.58;
   if(p.duel&&p.hold-p.duel.start>=p.duel.duration)p.duel=null;
   return {x:p.x+p.knock.ux*7,y:p.y+p.knock.uy*7};
  }
  // Look along the running lane, not at the far end of the run.
  let risk=0,away=0,left=0,right=0,marker=null,gap=99,nextMarker=null,nextGap=99;
  for(const q of w.players){
   if(!q.active||q.side===p.side||!q.row)continue;
   const dist=distance(p,q);
   if(dist<gap){marker=q;gap=dist;}
   const ahead=(q.x-p.x)*p.dir,dy=q.y-p.y+clamp((q.vy-p.vy)*.22,-1,1);
   if(ahead>1.1&&Math.abs(dy)<3.3&&dist<nextGap){nextMarker=q;nextGap=dist;}
   if(ahead<-.7||ahead>7||Math.abs(dy)>5)continue;
   const weight=(1-Math.max(0,ahead)/7)*(1-Math.abs(dy)/5);
   if(dy<0)left+=weight;else right+=weight;
   risk=Math.max(risk,weight);
  }
  const control=clamp((p.dribble-50)/49,0,1);
  if(risk>.01){
   away=Math.abs(left-right)<.055?(p.evade||Math.sign(34-p.y)||p.dir):left>right?1:-1;
   if(p.y<5||p.y>H-5)away=Math.sign(34-p.y);
  }
  // Keep the chosen side through a close duel to prevent zigzagging.
  if(!risk||!p.evade||p.evade===away||p.y<5||p.y>H-5||Math.abs(left-right)>.4)p.evade=away;
  // Sell the wrong side first, then take the ball across the defender.
  // Keep one plan for this encounter, even as the defender changes sides.
  // A trailing defender outside tackling distance must not hide
  // the next opponent blocking the line of travel.
  const trailing=marker&&!p.duelRead&&gap>2.25&&(p.x-marker.x)*p.dir>.55&&p.vx*p.dir>1.8;
  if(nextMarker&&nextGap<6.5&&(trailing||p.duelCount===1&&marker?.id===p.duelRead&&gap>1.55)){
   marker=nextMarker;gap=nextGap;
  }
  const ahead=marker?(marker.x-p.x)*p.dir:0;
  const shield=p.duel?.kind==="shield"?p.duel:null;
  let move=p.duel;
  if(move?.kind==="shield"||move&&p.hold-move.start>=(move.duration??.7))move=null;
  // A second defender is a new encounter only after the first has actually
  // been beaten. Cap the sequence at two moves; no immunity or repeated dice.
  const trail=p.duelTrail,previous=trail&&w.players.find(q=>q.id===trail.marker&&q.side!==p.side&&q.active);
  const chained=trail&&canChain(p)&&p.hold-trail.hold>.85&&
   p.hold>=p.burstUntil-.12&&marker?.id!==p.duelRead&&beatMarker(p,trail,previous);
  const wide=wing(p),runningWide=breakawayStride(p)&&Math.abs(p.y-34)>14;
  const windowEnd=p.dribble>=72||wide?(runningWide?2.6:2.05):1.5;
  const engage=5.4+control*1.75+(wide&&control>.35?.65:0);
  if(!move&&p.hold>=.2&&(p.hold<windowEnd&&!p.duelRead||chained)&&gap>1.85&&gap<engage&&ahead>1.1&&
     Math.abs(marker.y-p.y)<3.15&&p.row>=2&&depth(p,p.dir)>32&&p.vx*p.dir>-.6&&!w.lastPass?.wall)
   move=takeOn(p,marker,ahead,gap,control,w);
  if(!move&&gap<2.2&&ahead<.65&&p.hold>.2){
   if(!shield)skillMotion(w,p,"shield",.73,Math.sign(marker.y-p.y)*p.dir||1);
   const guard=shield?.guard??proc(w,p,"shield",4);
   const strength=clamp(.52+affinity(p,"protect")*.12+skillDelta(p.physical+guard,marker.physical)*.009,.32,.79);
   const reach=.68/Math.max(.6,gap);
   move={kind:"shield",guard,start:shield?.start??p.hold,weight:lerp(shield?.weight||0,strength,.42),
    dx:lerp(shield?.dx??0,(p.x-marker.x)*reach,.68),dy:lerp(shield?.dy??0,(p.y-marker.y)*reach,.68)};
  }else if(!move&&shield&&shield.weight>.16){
   move={...shield,weight:shield.weight*.62};
  }
  let goal=(p.evade||0)*risk*(4.5+3*control);
  if(move&&move.kind!=="shield"){
   const u=(p.hold-move.start)/(move.duration??.7);
   // A shoulder dip loads the planted leg before the outside touch.
   const quickPlant=clamp((p.dribble-88)/10,0,1);
   const transfer=move.fakeFoot?ease((u-.25)/.24):move.shoulder?ease((u-.14+.048*quickPlant)/.26):move.kind==="feint"?ease((u-.16)/.24):
    move.skill==="roulette"?ease((u-.22)/.38):move.skill==="elastico"?ease((u-.20)/.19):
    move.skill==="doubleTouch"?ease((u-.12)/.22):move.release?0:1;
   move.weight=move.shoulder?(.34+.66*ease(u/.15))*ease((1-u)/.31):clamp(Math.min(.58+u*4,(1-u)*4),0,1);
   move.dx=p.dir*lerp(.27,.59,transfer);
   // Shift the shoulder before the ball crosses. Keep the boot under
   // the hip until the plant, then accelerate it into the exit lane.
   const cut=move.shoulder?ease((u-.19+.04*quickPlant)/.31):transfer;
   move.dy=move.side*lerp(move.shoulder?-.27:-.22,.67,cut);
   if(move.fakeFoot){
    // Show the ball to the shooting boot, check the swing, roll across
    // the body and only then push the ball ahead into the new channel.
    move.dx=p.dir*(.47-.34*ease((u-.155)/.155)+.55*ease((u-.37)/.22));
    move.dy=lerp((move.fakeFoot==="L"?-.23:.23)*p.dir,move.side*.70,transfer);
   }else if(move.skill==="elastico"){
    // One boot: outside edge first, then a tight hook with the instep.
    move.dy-=move.side*.31*Math.sin(Math.PI*clamp(u/.36,0,1));
    move.dx+=p.dir*.13*Math.sin(Math.PI*clamp(u/.54,0,1));
   }else if(move.skill==="doubleTouch"){
    // Receive with the other instep before pushing forward.
    move.dx=p.dir*(.41+.36*ease((u-.36)/.18));
    move.dy=move.side*lerp(-.31,.48,transfer);
   }else if(move.skill==="roulette"){
    // Sole drag, roll behind the planted heel, release on the far side.
    move.dx=p.dir*(.48-.71*Math.sin(Math.PI*transfer));
    move.dy=move.side*lerp(-.25,.59,transfer);
   }else if(move.release){
    move.dx=p.dir*(move.skill==="rainbow"?lerp(.44,.03,ease(u/.21)):.52);
    move.dy=move.side*.09;
   }
   // Commit the stride as well as the touch. Rejoin the forward lane
   // once past the defender instead of following the marker sideways.
   const exit=ease((u-.56)/.44);
   const offset=move.side*lerp(move.fakeFoot?-1.1:move.kind==="feint"?-2.55:-1.85,5.8+control*2,transfer);
   goal=lerp(offset,goal,exit);
   const stride=move.fakeFoot?2.1+4.9*ease((u-.35)/.29):7;
   target.x=lerp(p.x+p.dir*stride,target.x,exit);
   target.y=lerp(p.y,target.y,exit);
  }
  // One read on the transfer of weight. A defender moving onto the
  // feint must plant and turn. The ball stays contestable by the cover.
  if((move?.skill||move?.fakeFoot)&&!move.release&&!move.read&&p.hold-move.start>=.28){
   move.read=true;
   const q=w.players.find(q=>q.id===p.duelRead&&q.active&&q.side!==p.side);
   if(q&&distance(q,p)<5.6&&(q.x-p.x)*p.dir>.25&&(!w.missed||w.time-w.missed.time>.85)){
    const lean=clamp(-q.vy*move.side/3,-1,1);
    const closing=clamp((p.vx-q.vx)*p.dir/8,0,1);
    // A planted, square defender can hold position. A closing defender
    // already moving towards the decoy needs another step to recover.
    const sell=move.fakeFoot?clamp(.13+.11*closing+.08*lean,0,.29):
     move.kind==="feint"?clamp((move.shoulder?.055:.085)+.115*closing+.09*lean,0,.24):0;
    const fooled=clamp(.20+sell+.20*closing+.19*lean+skillDelta(p.dribble+move.bonus,q.def)*.007+.22*affinity(p,"flair"),.07,.77);
    if(styleRoll(w,p,"plant"+q.id)<fooled){
     const yaw=Math.atan2(-p.dir*.65,-move.side);
     // Reuse the decision that actually took this player out of the
     // press. Measure the momentum committed to the decoy shoulder.
     // A checked stride is distinct from a wet-pitch fall or a tackle.
     const lateral=Math.max(0,-q.vy*move.side);
     const load=clamp(.13+.22*closing+.12*lateral+.19*clamp((3.6-distance(q,p))/2,0,1),0,1);
     const stumble=lateral>2.5&&load>.72;
     w.missed={id:q.id,time:w.time,yaw,strength:.55,runner:p.id,
      dir:p.dir,vx:q.vx,vy:q.vy,pre:.16,duration:.62+.20*load,
      load,exit:move.side,kind:stumble?"stumble":"wrong-foot"};
     if(move.kind==="feint")w.missed.decoy=move.fakeFoot?"shot":move.skill;
     q.think=0;
    }
   }
  }
  // Push off the planted leg and commit to the gap only when the
  // second marker has not closed it. Keep the exit side through the burst.
  if(move&&move.kind!=="shield"&&p.hold-move.start>=(move.fakeFoot?.49*move.duration:move.skill==="roulette"?.65:.35)&&!move.committed&&p.dribble>=57){
   move.committed=true;
   // Read the covering defender's next step before committing to the exit.
   const x=p.x+4*p.dir,y=p.y+move.side*3;
   if(!w.players.some(q=>q.active&&q.side!==p.side&&(q.x+.28*q.vx-x)**2+(q.y+.28*q.vy-y)**2<5.4)){
    p.burstUntil=p.hold+.72+.18*control;p.burstSide=move.side;
    p.burstStart=p.hold;
    if(!move.skill&&!move.fakeFoot)skillMotion(w,p,"sprint",p.burstUntil-p.hold,move.side*p.dir);
   }
  }
  if(p.hold<p.burstUntil){
   const push=ease((p.burstUntil-p.hold)/.32);
   const release=ease((p.hold-(p.burstStart??0))/.34);
   const width=move?.kind==="feint"?5.35-3.25*release:3.65-1.55*release;
   goal=lerp(goal,p.burstSide*width,push);
   target.x=lerp(target.x,clamp(p.x+p.dir*7,1,W-1),push);
  }
  // A shield opens into a forward stride instead of rocking from foot
  // to foot. Stop the plan if a covering defender steps into its path.
  const exit=p.shieldExit;
  const hit=w.shoulder;
  const contact=p.detail.approach==="counter"&&p.detail.tempo==="fast"&&hit?.shield===p.id&&
   w.time-hit.time<.4&&shield&&move?.kind==="shield"&&marker&&gap>=1.10&&gap<2.6&&ahead<.15&&p.hold-shield.start>.2;
  if(!move?.duration&&(contact||exit&&p.hold<exit.until)){
   const previous=exit&&w.players.find(q=>q.id===exit.marker&&q.active);
   const lane=shieldReleaseLane(p,previous||marker,w.players,exit?.side);
   if(lane){
    if(!exit)p.shieldExit={side:lane.side,marker:marker.id,until:p.hold+.6};
    const amount=exit?ease((exit.until-p.hold)/.25):.65;
    target.x=lerp(target.x,lane.x,.45*amount);
    goal=lerp(goal,lane.side*2.0,.82*amount);
   }else p.shieldExit=null;
  }else p.shieldExit=null;
  p.duel=move;
  p.cutOffset=lerp(p.cutOffset||0,goal,.32+.18*control);
  // Shorten the forward stride while planting for a change of direction.
  const cut=Math.min(1,Math.abs(p.cutOffset)/5);
  if(!move?.duration)target.x-=p.dir*Math.min(5*cut,Math.max(0,(target.x-p.x)*p.dir-2));
  target.y=clamp(target.y+p.cutOffset,1,H-1);
  pushLane(p,w,target);
  return target;
 }
 // The whistle and the broadcast cut precede the run-up. Work in axes
 // parallel and perpendicular to the line from the spot to the goal.
 function restartTaker(r,players){
  const eligible=players.filter(p=>p.active&&p.side===r.side&&(r.kind==="goalkick"?!p.row:p.row>0));
  return eligible.find(p=>p.id===r.takerId)||designated(eligible,r.kind)||nearest(eligible,r.point);
 }
 function setFreeKick(w,r,players){
  const taker=restartTaker(r,players);
  if(!taker){r.left=1;return;}
  const aim=goal(taker.dir),len=distance(aim,r.point),dx=(aim.x-r.point.x)/len,dy=(aim.y-r.point.y)/len;
  const mark=(along,lateral)=>({x:r.point.x+along*dx-lateral*dy,y:r.point.y+along*dy+lateral*dx});
  const across=p=>(p.y-r.point.y)*dx-(p.x-r.point.x)*dy;
  const center=mark(9.15,0),opponents=players.filter(p=>p.active&&p.side!==r.side);
  const wall=opponents.filter(p=>p.row&&!r.protest?.ids.includes(p.id)).sort((a,b)=>distance(a,center)-distance(b,center))
   .slice(0,Math.abs(r.point.y-34)<10?4:3).sort((a,b)=>across(a)-across(b));
  const stand=mark(-3.1,.48);
  Object.assign(r,{takerId:taker.id,stand,through:mark(.62,0),yaw:Math.atan2(dx,dy),
   wall:wall.map(p=>p.id),marks:[],left:1.1,run:false});
  const place=(p,at)=>Object.assign(p,at,{tx:at.x,ty:at.y,vx:0,vy:0,think:0});
  place(taker,stand);
  wall.forEach((p,i)=>{
   const offset=(i-(wall.length-1)/2)*.89;
   r.marks.push(mark(9.15,offset));
   place(p,mark(9.45+(i%2)*.14,offset*1.08));
  });
  const keeper=opponents.find(p=>!p.row);
  if(keeper)place(keeper,{x:aim.x-taker.dir*1.05,y:34+Math.sign(r.point.y-34)*.55});
  // Keep the run-up clear and the other defenders outside the 9.15 m arc.
  for(const p of players){
   if(!p.active||!p.row||p===taker||wall.includes(p)||r.protest?.ids.includes(p.id))continue;
   const away=p.side!==r.side,dist=distance(p,r.point);
   if(dist<(away?9.15:4.6)||distance(p,center)<3.6){
    const side=Math.sign(across(p))||taker.dir;
    const spot=mark(away?8:1,side*(away?7:5)+side*Math.abs(across(p))*.54);
    place(p,{x:clamp(spot.x,1,W-1),y:clamp(spot.y,1,H-1)});
   }
  }
  w.phase="직접 프리킥 · 수비벽 정렬";
 }
 function freeKickPosition(p,r){
  if(p.side===r.side&&p.id===r.takerId)return r.run?r.through:r.stand;
  const i=r.wall.indexOf(p.id);
  if(i>=0)return r.marks[i];
  return {x:p.x,y:p.y};
 }
 // Read the descending arc only once per delivery. Include the curl and
 // horizontal drag used by the ball integrator. A keeper who cannot arrive
 // in time guards the goal instead of following the ball across the box.
 function readDelivery(p,b,f){
  const top=b.z+Math.max(0,b.vz)**2/19.6;
  if(top<1.4||f.crossLanded)return null;
  const height=Math.min(top,f.corner?clamp(p.heightCm*.01+.49,2.23,2.43):2.32),fall=b.vz*b.vz+19.6*(b.z-height);
  if(fall<0)return null;
  const t=(b.vz+Math.sqrt(fall))/9.8;
  if(t<=0||t>3.5)return null;
  const drag=Math.pow(.992,DT/.20),span=DT*(1-Math.pow(drag,t/DT))/(1-drag);
  let x=b.x+b.vx*span,y=b.y+b.vy*span;
  if(f.curl){
   const change=crossOffset(f,x,y)-(f.offset||0);
   if(f.bendAcross)y+=change;else x+=change;
  }
  const depthToGoal=depth({x},p.dir);
  // A far post run through bodies costs more than a straight step out.
  // A sweeper already higher up the pitch can attack a deeper delivery.
  const range=6.86+skillDelta(p.keeper)*.023-(100-p.fatigue)*.007+clamp(depth(p,p.dir)-2.25,0,3);
  if(depthToGoal<.35||Math.hypot(depthToGoal,(y-34)*.83)>range)return null;
  const speed=Math.max(.1,Math.hypot(b.vx,b.vy));
  // Arrive just behind the ball so both gloves can reach forward.
  x+=b.vx*.42/speed;y+=b.vy*.42/speed;
  const dx=x-p.x,dy=y-p.y,len=Math.max(.1,Math.hypot(dx,dy));
  const lead=clamp((p.vx*dx+p.vy*dy)/len,-3,4);
  const ready=Math.max(0,t-clamp(.16-f.age-skillDelta(p.reflexes)*.002,0,.23));
  const pace=(6.875+skillDelta(p.pace)*.054)*(.78+.22*p.fatigue/100);
  const travel=Math.min(.5*p.burst*ready*ready+lead*ready,pace*ready);
  if(len>Math.max(0,travel)+.62)return null;
  return {x:x+.18*dx/len,y:y+.18*dy/len,until:f.age+t+.24};
 }
 // Intersect only the reachable part of the descending segment. The
 // horizontal closest point may still be above the fingertips.
 function highTouch(p,f,old,b,dx,dy,l2,edge){
  if(b.z>=old.z||old.z<1.4||f.age<.3)return;
  const roof=p.heightCm*.01+.79+skillDelta(p.keeper)*.002-(100-p.fatigue)*.001;
  const lo=Math.max(0,(old.z-roof)/(old.z-b.z)),hi=Math.min(edge,(old.z-1.4)/(old.z-b.z));
  if(lo>hi)return;
  const u=clamp(((p.x-old.x)*dx+(p.y-old.y)*dy)/Math.max(.001,l2)-.42/Math.max(.01,Math.sqrt(l2)),lo,hi);
  const x=old.x+u*dx,y=old.y+u*dy;
  if(depth({x},p.dir)>16.5||Math.abs(y-34)>20.15||Math.hypot(p.x-x,p.y-y)>.75)return;
  return u;
 }
 // Record the glove point, not the position of the keeper's boot, on
 // the collision tick. The same path is used by both pitch views.
 function secureSave(w,p,e,time){
  const c=e.contact;
  const stretch=clamp(Math.abs(e.end.y-c.y)*H/2.65,0,1);
  // A low head-on catch carries the chest past the knees. A sideways
  // reach and a standing collection retain their own recovery clocks.
  const smother=c.gather&&!c.parry&&c.height<.58&&(c.rush||c.pace>21&&c.height<.35);
  if(smother)c.smother=1.34;
  const down=smother?1.04:c.claim?.34:c.gather?(c.height<.55?.38:.18):1.08+.21*stretch+.10*clamp(c.height/2.4,0,1);
  // Recovery and reading the pitch are consecutive, even on a break.
  const hold=handlingTime(w,p,down,time);
  const hit={id:p.id,time,x:e.end.x*W,y:e.end.y*H,z:c.height,down,hold,smother:!!smother,dive:!c.gather&&!c.claim};
  w.secure=hit;
  startHandling(w,p,hit);
  if(!c.scoop){
   c.hold=hold;
   if(hit.dive)c.rise=down;
  }
  p.vx=p.vy=0;
  cradleSave(w,p,hit);
 }
 function handlingTime(w,p,down,time){
  const fast=w.counter?.source&&w.counter.side===p.side&&w.time<w.counter.until;
  const scan=w.claim?2.18:w.scoop?2.84:
   fast?2.55:p.detail.tempo==="slow"?3.85:3.22;
  return Math.ceil((down+scan)/DT)*DT+(w.time-time);
 }
 function startHandling(w,p,hit){
  hit.hand=p.preferredFoot==="L"?1:-1;
  hit.startX=p.x;hit.startY=p.y;
 }
 // Keep hands, gaze and the eventual release on one simulation clock.
 function handleCatch(w,p,hit,mates,opponents,rng){
  const age=w.time-hit.time,left=hit.hold-age;
  const scan=clamp((age-hit.down-.36)/(hit.hold-hit.down-1.08),0,1);
  const look=(hit.startY<34?1:-1)*Math.sin(scan*Math.PI*2)*.69;
  if(!hit.plan&&left<=.65)hit.plan=selectOutlet(w,p,mates,opponents,rng,null,true);
  const plan=hit.plan,aim=plan?Math.atan2(plan.point.x-p.x,plan.point.y-p.y):p.dir*Math.PI/2;
  const yaw=lerp(p.dir*Math.PI/2+look*.34,aim,ease((.66-left)/.42));
  const ready=ease((age-hit.down-.24)/.44);
  if(hit.contact)carryClaim(w,p);else cradleSave(w,p,hit);
  if(ready>0){
   const b=w.ball,wind=ease((.59-left)/.32),swing=ease((.27-left)/.27);
   const toss=plan&&!plan.deep;
   const reach=toss?.43-.58*wind+.82*swing:.43+.26*wind;
   const side=toss?hit.hand*(.38*wind-.14*swing):0;
   const height=toss?1.28-.55*wind+.23*swing:1.28-.97*Math.pow(clamp((.44-left)/.44,0,1),2);
   b.x=lerp(b.x,p.x+Math.sin(yaw)*reach+Math.cos(yaw)*side,ready);
   b.y=lerp(b.y,p.y+Math.cos(yaw)*reach-Math.sin(yaw)*side,ready);
   b.z=lerp(b.z,height,ready);
   hit.cue={id:p.id,look,yaw,ready,left};
  }
  if(left>1e-6){
   w.phase=plan?(plan.deep?"골키퍼 킥 준비":"골키퍼 송구 준비"):ready>.5?"골키퍼 전개 방향 확인":hit.contact?"골키퍼 공중볼 확보":"골키퍼 볼 소유";
   return;
  }
  w.claim=w.secure=null;
  distribute(w,p,mates,opponents,rng,null,hit);
 }
 function cradleSave(w,p,hit){
  const b=w.ball,t=Math.max(0,w.time-hit.time);
  const pull=ease(t/(hit.dive?.54:.39));
  const rise=hit.smother?ease((t-.64)/.64):hit.dive?ease((t-hit.down+.43)/.7):1;

  // The lower shoulder cushions a dive. Draw the ball up only after
  // the supporting knee is under the body.
  const reach=hit.smother?.52*(1-rise):0;
  b.x=lerp(hit.x,p.x+p.dir*(.42+reach),pull);
  b.y=lerp(hit.y,p.y,pull);
  b.z=lerp(hit.z,lerp(.35,1.28,rise),pull);
 }
 function carryClaim(w,p){
  const hit=w.claim,c=hit.contact,t=w.time-hit.time,b=w.ball;
  const gather=ease(t/.48);
  const delta=Math.PI*.5*p.dir-c.yaw;
  const face=c.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*ease((t-.35)/.55);
  b.x=lerp(hit.end.x*W,p.x+Math.sin(face)*.4,gather);
  b.y=lerp(hit.end.y*H,p.y+Math.cos(face)*.4,gather);
  b.z=lerp(c.height,1.34,gather);
 }
 // A crowded area may force a punch without any body contact. Only the
 // runner actually inside the keeper's shoulder line at the drop recoils.
 function claimImpact(p,opponents,b,height){
  if(height<1.76)return;
  let rival,space=.96;
  for(const q of opponents){
   if(!q.row||distance(q,b)>1.23||height>q.heightCm*.01+.81)continue;
   const gap=distance(q,p);
   if(gap<space){rival=q;space=gap;}
  }
  if(!rival||space<.01)return;
  const nx=(rival.x-p.x)/space,ny=(rival.y-p.y)/space;
  const closing=(p.vx-rival.vx)*nx+(p.vy-rival.vy)*ny;
  if(closing<-.65)return;
  // Exchange only normal momentum so both players continue across goal.
  // The keeper usually has the better plant, but can be knocked off line.
  const share=clamp(.40+(rival.physical-p.physical)*.004,.27,.56);
  const impulse=clamp(.48+closing*1.13,.18,8);
  p.vx-=nx*impulse*share;p.vy-=ny*impulse*share;
  rival.vx+=nx*impulse*(1-share);rival.vy+=ny*impulse*(1-share);
  const yaw=Math.atan2(b.x-rival.x,b.y-rival.y);
  return {rivalId:rival.id,yaw,nx,ny,strength:clamp(.30+impulse*.12,.3,1)};
 }
 function claimDelivery(w,p,f,height,u,opponents){
  const b=w.ball,end={x:b.x/W,y:b.y/H},offset=(1-u)*DT;
  const speed=Math.hypot(b.vx,b.vy),gap=distance(p,b);
  const pressure=opponents.some(q=>q.row&&distance(q,b)<1.80-skillDelta(p.handling)*.007);
  const stretch=clamp((gap-.35)/.4,0,1);
  const crowded=f.corner&&pressure;
  const secure=crowded&&!opponents.some(q=>q.row&&distance(q,b)<1.58)&&
   gap<.43&&height<p.heightCm*.01+.52&&speed<19+skillDelta(p.handling)*.10;
  const punch=(pressure&&!secure||f.corner&&gap>.52)||gap>.63||height>p.heightCm*.01+.68||speed>21+skillDelta(p.handling)*.12;
  const yaw=gap>.18?Math.atan2(b.x-p.x,b.y-p.y):Math.atan2(-b.vx,-b.vy);
  // The contact clock also determines when the boots can steer again.
  // This time is independent of the renderer's camera / character scale.
  const lift=ease((height-1.58)/.44)*clamp(height-p.heightCm*.01-.02,.14,.66);
  const hang=Math.sqrt(2*lift/9.81);
  const impact=claimImpact(p,opponents,b,height);
  w.claim={keeperId:p.id,time:w.time-offset,end,
   contact:{x:p.x/W,y:p.y/H,height,yaw,punch,claim:true,corner:!!f.corner,hang,...(impact?{impact}:{}),hold:punch?0:1.4+offset}};
  w.parry=w.scoop=w.lastPass=w.receipt=w.counter=null;
  if(!punch){
   pickUp(w,p);
   const hit=w.claim;
   hit.down=impact?.82:.55;
   hit.hold=hit.contact.hold=handlingTime(w,p,hit.down,hit.time);
   startHandling(w,p,hit);
   carryClaim(w,p);
   w.phase="골키퍼 공중볼 캐치";return;
  }
  breakFromSet(w,p);
  // The punch is a defensive touch, not a save or pass to a teammate.
  // Send a new live ball away from the centre with a fresh race for it.
  if(f.kind==="pass")count(w,p.side,"interceptions");
  const lane=Math.abs(b.y-34)>.7?Math.sign(b.y-34):Math.sign(-b.vy)||1;
  const origin={x:b.x,y:b.y};
  b.flight={kind:"clearance",side:p.side,playerId:p.id,origin,age:0,loft:true,
   passLine:passLine(w.players,p,origin),second:true};
  b.z=height;b.vx=p.dir*(11+skillDelta(p.physical)*.065);b.vy=lane*7.6;b.vz=3.2;
  if(f.corner){
   // A reaching fist deflects more of the incoming pace sideways.
   const drive=1-.24*stretch-(impact?.11:0);
   b.vx*=drive;b.vy=lane*(6+stretch*3)+clamp(Math.sin(yaw)*p.dir,-1,1);
   b.vz=2.65+drive*.85;
   b.flight.cornerReturn=f.side;b.flight.returnSource=f.restart;
  }
  // Use the remainder of the contact step so the outgoing arc is
  // already moving in the next sample, even at a slow playback speed.
  b.flight.age=offset;b.x+=b.vx*offset;b.y+=b.vy*offset;
  b.z+=b.vz*offset-4.9*offset*offset;b.vz-=9.8*offset;
  b.owner=null;b.side=p.side;w.phase="골키퍼 펀칭";
 }
 function markRush(w,p,kind){
  if(w.lastKeeperRush?.id!==p.id||w.lastKeeperRush.kind!==kind||w.time-w.lastKeeperRush.time>3){
   w.lastKeeperRush={time:w.time,id:p.id,side:p.side,kind};
   if(kind==="sweep"){
    proc(w,p,"sweep",4);
    skillMotion(w,p,"sweep",1.2,Math.sign(w.ball.y-p.y)*p.dir||1);
   }
  }
 }
 // Read the path of a skidding pass. Charge only when the ball will
 // arrive inside the area, the runner is a threat and cover is late.
 function sweepPoint(p,w,b){
  const decay=b.decay??rollDecay,pace=clamp(6.1+skillDelta(p.pace+(p.skills?.includes("sweep")?4:0))*.04,4.7,7);
  let x=b.x,y=b.y,step=DT;
  for(let i=1;i<=14;i++,step*=decay){
   x+=b.vx*step;y+=b.vy*step;
   const t=i*DT,at=depth({x},p.dir);
   if(at<1.8)break;
   if(at>15.6||Math.abs(y-34)>13.5||at<depth(p,p.dir)-.25)continue;
   const gap=Math.hypot(p.x-x,p.y-y);
   const initial=clamp(((x-p.x)*p.vx+(y-p.y)*p.vy)/Math.max(gap,.1),0,pace);
   const reach=Math.min(pace*t,t*(initial+p.burst*(t+DT)*.5));
   if(gap>1.12+reach)continue;
   let runner=Infinity,cover=Infinity;
   for(const q of w.players)if(q.active&&q.row){
    const look=Math.min(.5,t);
    const dist=Math.hypot(q.x+look*q.vx-x,q.y+look*q.vy-y);
    if(q.side===p.side)cover=Math.min(cover,dist);
    else runner=Math.min(runner,dist);
   }
   if(cover<runner-.8||runner<5.5*Math.max(0,t-.48)-.45||runner>6.6*t+8)return null;
   return {x,y};
  }
  return null;
 }
 // Re-evaluate on substitutions as well as at minute boundaries. The
 // urge to press can fade, but fatigue never grants extra tackling skill.
 function refreshDrive(p,incidents,minute){
  const urge=p.row?2*(p.style.press-.5):0;
  const fresh=clamp((p.fatigue-35)/50,0,1);
  const booked=urge>0&&incidents.some(e=>e.playerId===p.id&&e.type==="yellow"&&e.minute<=minute);
  p.pressDrive=urge>0?urge*fresh*(booked?.32:1):urge;
 }
 // Keep individual events only for analysed matches. A checked reach is
 // cosmetic. Only an actual committed challenge is a tackle attempt.
 function defensiveAction(w,p,key){
  if(key==="tackles"||key==="missed")count(w,p.side,"tackleAttempts");
  if(key!=="missed")count(w,p.side,key);
  if(w.metrics.network)(w.metrics.defensiveActions??=[]).push([p.side,p.id,key]);
 }
 // Only bias open-play decisions. The team's block, explicit instructions,
 // recovery after a feint and a race to a loose touch have priority.
 function pressIntent(p,order){
  if(!p?.row||order?.press||order?.foot||p.detail.pressing==="high")return 0;
  const drive=p.pressDrive||0;
  return p.detail.pressing==="low"?Math.min(0,drive):drive;
 }
 function chooseSecond(w,runner,first,second,gap,backup,order){
  if(!runner?.row||!second||w.restart||gap<2.6||gap>9||backup-gap>1.25||
    chasingTouch(runner)||depth(runner,runner.dir)>83||
    (w.time-w.missed?.time<1.55&&(w.missed.id===first.id||w.missed.id===second.id)))return false;
  const edge=pressIntent(second,order)-pressIntent(first,order);
  if(edge<=0)return false;
  // Keep the last defender goal-side and avoid swapping assignments on
  // every foot contact when two equally close players straddle the ball.
  if(second.row===1&&first.row!==1&&(second.x-first.x)*runner.dir>.8)return false;
  const previous=w.defense?.runner===runner.id?w.defense.id:null;
  const margin=previous===second.id?.18:previous===first.id?-.18:0;
  return backup-gap<Math.min(.95,edge*.45+margin);
 }
 // Make one read before either side moves. A short, controlled touch is
 // worth delaying. Attack an exposed ball, or obey a direct pressing order.
 function defensivePair(w,runner,press,cover,order,opponents){
  if(w.restart||!runner?.row||!press||press.side===runner.side)return null;
  const d=runner.dir,gap=distance(press,runner),ahead=(press.x-runner.x)*d;
  const age=w.missed?.runner===runner.id?w.time-w.missed.time:Infinity;
  const lost=age<1.55&&opponents.find(q=>q.id===w.missed.id&&q.row);
  if(gap>9&&!lost)return null;
  const coverId=cover&&cover!==lost&&distance(cover,runner)<14?cover.id:null;
  const forward=d*runner.vx,remaining=W-depth(runner,d);
  const match=runner.duel?.markerId===press.id,intent=pressIntent(press,order);
  const delay=!lost&&press.row<=2&&forward>1.2&&ahead>1&&gap>1.8+Math.max(0,intent)*.92&&gap<4.8-intent*.85&&
   remaining>15&&remaining<58&&runner.hold>.1&&!order?.press&&!order?.foot&&
   press.detail.pressing!=="high"&&!chasingTouch(runner)&&distance(w.ball,runner)<1.05&&
   (match||intent<-.18)&&ahead/gap>.62;
  const mode=lost||ahead<-.55&&forward>1?"chase":delay?"contain":"press";
  return {runner:runner.id,id:press.id,otherId:coverId,beatenId:lost?.id||null,mode,
   weight:lost?1-ease((age-1.15)/.4):1-ease((gap-6)/3)};
 }
 // Blend the jockey with the existing press. A retreat shades the inside
 // shoulder, then releases as soon as the next touch is within reach.
 function pairTarget(p,runner,pair,target,w){
  const d=runner.dir,gap=distance(p,runner),ahead=(p.x-runner.x)*d;
  const inside=clamp((34-runner.y)/14,-1,1);
  let weight=0,x,y;
  if(pair.mode==="contain"&&p.id===pair.id){
   const cushion=clamp(1.55+runner.vx*d*.12+skillDelta(p.def)*.008,1.55,2.35);
   weight=.78*ease((gap-1.8)/1.12);
   x=runner.x+d*cushion+runner.vx*.46;
   y=runner.y+runner.vy*.32+inside*.54;
  }else if(pair.mode==="contain"&&p.id===pair.otherId&&gap<10&&ahead>1){
   weight=.47*ease((10-gap)/4);
   x=runner.x+d*4.8+runner.vx*.36;
   y=runner.y+inside*3.5+runner.vy*.23;
  }else if(pair.beatenId===p.id&&ahead<0&&gap<7){
   // Run back diagonally past the ball. If a teammate steps across,
   // recover on their inside rather than both aiming at the same boot.
   const age=w.time-w.missed.time,lead=clamp(.23+.08*gap,.32,.76);
   weight=pair.weight*ease((age-.54)/.32);
   x=runner.x+runner.vx*lead+d*1.55;
   y=runner.y+runner.vy*lead+inside*(p.id===pair.id?.65:1.75);
  }else if(pair.beatenId&&p.id===pair.id&&ahead>1&&gap<8){
   weight=.67*pair.weight*ease((gap-1.6)/1.6);
   x=runner.x+runner.vx*.42+d*1.35;
   y=runner.y+runner.vy*.42+inside*.42;
  }
  if(weight>0){
   p.tx=lerp(target.x,clamp(x,1,W-1),weight);
   p.ty=lerp(target.y,clamp(y,1,H-1),weight);
  }
 }
 // The line for support runs is local to one movement pass. The
 // referee and release decisions always sample the actual positions.
 function supportLine(w,p,plan){
  return plan.offside??=secondDefender(w.players,p.side,p.dir);
 }
 // Keep rare restart, keeper and dribbler decisions out of the routine
 // shape calculation run by every supporting player. These branches
 // have the same priority as before, including during set pieces.
 function targetFor(p,w,plan,cover){
  const {owner,press,chasers,minute}=plan;
  const b=w.ball,d=p.dir,own=b.side===p.side,bd=depth(b,d),row=p.row;
  if(w.restart){
   const target=restartTarget(p,w.restart,minute,d,row,own);
   if(target)return target;
  }
  if(row===0)return keeperTarget(p,w,owner,b,d,own,bd);
  if(owner===p)return carrierTarget(p,w,d,bd);
  if(own){
   const target=runningTarget(p,w,owner,b,d,bd,plan);
   if(target)return target;
  }
  if(!w.restart){
   if(chasers.support[p.side]===p||!b.owner&&p===chasers[p.side])
    return pursuitTarget(p,w,b,d,chasers);
   if(!own&&chasers.screen!==p.side&&(p===press||p===cover))
    return pressingTarget(p,w,owner,press,b,d,bd,row);
  }
  return shapeTarget(p,w,owner,press,b,d,own,bd,row,plan);
 }
 function restartTarget(p,r,minute,d,row,own){
   const base=depth({x:p.ax},d);
   if(r.kind==="freekick"&&r.direct&&!r.foulHold&&r.marks)return freeKickPosition(p,r);
   if(r.kind==="freekick"&&!r.foulHold){
    if(p.side===r.side&&p.id===r.takerId)return {x:clamp(r.point.x-p.dir*.55,.65,W-.65),y:clamp(r.point.y,.65,H-.65)};
    // Dead ball: the other team may form up, never chase or stand over it.
    if(p.side!==r.side){
     const dx=p.x-r.point.x,dy=p.y-r.point.y,gap=Math.hypot(dx,dy);
     if(gap<9.35){
      const x=gap>.1?dx/gap:-p.dir,y=gap>.1?dy/gap:0;
      return {x:clamp(r.point.x+x*9.45,.65,W-.65),y:clamp(r.point.y+y*9.45,.65,H-.65)};
     }
     return {x:p.x,y:p.y};
    }
    if(distance(p,r.point)<2.2)return {x:clamp(r.point.x-p.dir*3,.65,W-.65),y:clamp(p.y+Math.sign(p.y-r.point.y||p.dir)*3,.65,H-.65)};
   }
   if(r.kind==="goalkick"){
    if(p.id===r.takerId)return {x:r.point.x-d*(r.run?.35:2.65),y:r.point.y+(r.run?0:Math.sign(34-r.point.y)*.75)};
    if(own&&row===0)return {x:fx(10,d),y:34};
    if(!own&&row>0)return {x:fx(Math.min(86,base+4),d),y:p.ay};
    if(own&&row===2)return {x:fx(clamp(base,37,49),d),y:p.ay};
    if(own&&row===1)return {x:fx(14+Math.abs(p.ay-34)*.27,d),y:p.ay};
   }
   if(r.kind==="throw"){
    if(p.id===r.takerId)return r.point;
    if(p.id===r.supportId)return {x:clamp(r.point.x+d*6,3,W-3),y:r.point.y===0?7:H-7};
    if(!own&&distance(p,r.point)<3)return {x:p.x,y:clamp(p.y,4,H-4)};
   }
   if(r.kind==="penalty"&&p.id===r.takerId){
    // Set, approach on a slight angle, then put the standing foot by the ball.
    const run=!r.foulHold;
    return {x:r.point.x-p.dir*(run?-.32:3.55),y:r.point.y+p.dir*(run?0:.8)};
   }
   if(p.id===r.takerId)return{x:clamp(r.point.x-p.dir*.75,.65,W-.65),y:clamp(r.point.y,.65,H-.65)};
   if(r.kind==="penalty"){if(row===0&&p.side!==r.side)return{x:fx(.65,d),y:34};if(row>0){const ad=dir(r.side,minute);return{x:fx(Math.min(depth(p,ad),81),ad),y:clamp(p.ay,5,63)};}}
 }
 function keeperTarget(p,w,owner,b,d,own,bd){
   // Once the set piece has ended, abandon any chase of the next
   // delivery. No instant retreat and no standing still to face a shot
   // at an empty net from the other half.
   if(depth(p,d)>17&&owner!==p)return {x:fx(2.3,d),y:34+clamp((b.y-34)*.08,-2.5,2.5)};
   const caught=w.secure||w.claim;
   if(owner===p&&caught&&!caught.contact?.punch){
    const advance=ease((w.time-caught.time-caught.down-.34)/1.64);
    const step=clamp(14.9-depth({x:caught.startX},d),0,2.35);
    return {x:caught.startX+d*step*advance,y:lerp(caught.startY,34,.13*advance)};
   }
   const delivery=b.flight;
   if(!own&&delivery?.loft&&delivery.kind==="pass"&&(delivery.cross||delivery.keeperBall)&&!delivery.crossLanded){
    if(delivery.age<.1)return {x:p.x,y:p.y};
    if(delivery.meet===undefined)delivery.meet=readDelivery(p,b,delivery);
    if(delivery.meet&&delivery.age<=delivery.meet.until)return delivery.meet;
    const y=b.y+b.vy*.15;
    return {x:fx(1.6,d),y:34+clamp((y-34)*.28,-2.45,2.45)};
   }
   if(!own&&!w.restart&&delivery?.rolling&&delivery.kind==="pass"&&!delivery.keeperBall&&
      b.vx*d< -3&&bd<36&&bd>2&&delivery.age>=.1&&w.parry?.id!==p.id){
    const meet=sweepPoint(p,w,b);
    if(meet){markRush(w,p,"sweep");return meet;}
   }
   // Also narrow the angle before a through pass reaches an unmarked
   // runner. Stay on the goal-ball line if a covering defender can turn.
   if(!own&&!w.restart&&delivery?.through&&delivery.kind==="pass"&&delivery.receiver&&bd<37){
    const q=w.players.find(q=>q.id===delivery.receiver&&q.active&&q.side!==p.side);
    const tx=depth(delivery.point,d);
    if(q&&tx>6&&tx<22&&Math.abs(delivery.point.y-34)<11&&q.vx*d< -1&&
       !w.players.some(a=>a.active&&a.side===p.side&&a.row&&depth(a,d)<depth(q,d)&&Math.abs(a.y-q.y)<3.5)){
     const step=clamp(Math.min(tx-1,4.4+(24-tx)*.54),2,10.8);
     if(step>depth(p,d)+.75)markRush(w,p,"close");
     return {x:fx(step,d),y:34+(delivery.point.y-34)*step/tx};
    }
   }
   // The keeper is still facing the live ball. Close down
   // short spills, but cover the near post rather than chasing a wide parry.
   if(w.parry?.id===p.id&&!w.restart&&!b.owner&&b.flight?.rebound){
    const x=b.x+b.vx*.31,y=b.y+b.vy*.31,drop=depth({x},d);
    if(drop<15.9&&Math.abs(y-34)<14&&Math.hypot(p.x-x,p.y-y)<6.2&&Math.hypot(b.vx,b.vy)<5.1)
     return {x,y};
    return {x:fx(clamp(bd*.28,1.2,3.1),d),y:34+clamp((y-34)*.47,-3.4,3.4)};
   }
   // Set on release. If a lob clears the keeper, turn back towards
   // the line using the same acceleration limit as the initial charge.
   if(delivery?.kind==="shot"&&!own){
    if(delivery.chip&&delivery.age>.16&&bd<depth(p,d)+.6)
     return {x:fx(.9,d),y:clamp(delivery.point.y,31,37)};
    if(delivery.chip&&delivery.age>.15){
     // Brake, shuffle across the flight line and take one recovery step.
     const left=clamp((bd-depth(p,d))/Math.max(1,Math.abs(b.vx)),0,.56);
     return {x:fx(Math.max(.85,depth(p,d)-left*1.8),d),y:clamp(b.y+b.vy*left,30,38)};
    }
    return {x:p.x,y:p.y};
   }
   if(!own&&owner&&w.keeperCut?.id===owner.id&&w.time-w.keeperCut.time<1.05&&
      bd>depth(p,d)+.22&&bd<16.4){
    const lead=clamp((bd-depth(p,d))*.086,.05,.25);
    return {x:fx(clamp(bd-.28,1,13.2),d),y:clamp(b.y+owner.vy*lead,24,44)};
   }
   const exposed=!own&&owner&&bd<26&&bd>0&&Math.abs(b.y-34)<14&&
    !w.players.some(q=>q.active&&q.side===p.side&&q.row&&depth(q,d)<bd&&Math.abs(q.y-lerp(34,b.y,depth(q,d)/bd))<3.5);
   if(exposed&&owner.row&&depth(p,d)<bd+1&&Math.abs(b.y-34)<10&&w.parry?.id!==p.id){
    // Attack the runner's next touch on the goal-to-ball line. A keeper
    // already beaten cannot chase through the runner from behind.
    if(bd<17.5&&distance(p,b)<10&&
       (w.spread?.id!==p.id||w.spread.runner!==owner.id||w.time-w.spread.time>1.4)){
     w.spread={id:p.id,runner:owner.id,time:w.time};
     skillMotion(w,p,"rush",1.14,Math.sign(b.y-p.y)*d||1);
    }
    const advance=clamp(owner.vx*owner.dir,0,6);
    const limit=clamp(3.6+(26-bd)*.69+advance*.41+skillDelta(p.keeper)*.025,2,11.8);
    const step=clamp(bd-.22-advance*.07,.8,limit);
    if(step>depth(p,d)+1.2&&step>4.1)markRush(w,p,"close");
    return {x:fx(step,d),y:34+clamp((b.y+owner.vy*.15-34)*Math.min(1,(step+.55)/bd),-8,8)};
   }
   const rush=exposed?clamp((24-bd)*.49+(owner.vx*owner.dir>2?1:0)+skillDelta(p.keeper)*.025,0,5):0;
   const out=own||bd>35?(p.role==="sweep"?8:4.5):clamp(1.3+bd*.08+rush,1,Math.max(1,bd*.55));
   return {x:fx(out,d),y:34+clamp((b.y-34)*clamp((out+1.5)/Math.max(5,bd),.11,.67),-4,4)};
 }
 function carrierTarget(p,w,d,bd){
   // Plant through the cushion rather than accelerating through a ball
   // that is still above the waist. Steering keeps the real braking limit.
   if(w.chest?.id===p.id&&w.chest.surface==="chest"&&w.time-w.chest.time<.28)
    return {x:p.x,y:p.y};
   const hit=w.challenge;
   if(hit?.evade&&hit.victim===p.id&&w.time-hit.time<.42)
    return {x:p.x+d*4.2,y:p.y+hit.escapeSide*2.85};
   const lane=w.plantLane;
   if(lane?.id===p.id&&w.time<lane.until&&p.hold>=lane.start)return lane;
   const cut=w.keeperCut;
   if(cut?.id===p.id&&w.time-cut.time<1.65){
    const age=w.time-cut.time;
    if(age<.52)return {x:fx(Math.min(104,bd+3.8),d),y:cut.y};
    return goal(d);
   }
   // The normal carry target stops eight metres short of goal. Keep
   // moving into the finish instead of turning back to that waypoint.
   if((needsTurn(p)||bd>95)&&distance(p,goal(d))<19&&Math.abs(p.y-34)<14){
    // A shot fake can briefly point the hips away from goal. Finish
    // its cut before requesting a new shooting line.
    if(p.duel?.fakeFoot){
     if(p.hold-p.duel.start<p.duel.duration)return carryLane(p,w,goal(d));
     p.duel=null;
    }
    // If a defender pins the carrier on the shooting line, step around
    // one shoulder. Keep that side until clear, without bypassing contact.
    if(p.hold>=.3&&p.vx*d<1.65&&bd<103&&p.row>=2){
     for(const q of w.players){
      if(!q.active||q.side===p.side)continue;
      const ahead=(q.x-p.x)*d;
      if(ahead<.35||ahead>1.85||Math.abs(p.y-q.y)>1.18)continue;
      const side=p.evade||Math.sign(Math.abs(p.vy)>.55?p.vy:Math.abs(p.y-q.y)>.2?p.y-q.y:34-p.y)||d;
      const exit={x:p.x+2.2*d,y:p.y+side*2.55};
      if(!w.players.some(o=>o.active&&o!==q&&o!==p&&distance(o,exit)<1.55)){
       // Keep the same plant for the next three steering ticks. If the
       // centre opens, finish this step before trying to turn again.
       p.evade=side;
       w.plantLane={...exit,id:p.id,start:p.hold,until:w.time+.36};
       return exit;
      }
     }
    }
    return goal(d);
   }
   if(w.flankRun===p.id&&bd>68){
    // Arc infield before reaching the byline, then face the far post.
    const inside=clamp((bd-68)/19,0,1);
    return carryLane(p,w,{x:fx(Math.min(102,bd+12),d),
     y:lerp(p.y,34,lerp(.22,.78,inside))});
   }
   const wide=wing(p),flank=w.attack?.mode==="flank"&&p.detail.direction!=="center"&&bd<83&&
    (wide||Math.abs(p.y-34)>14)&&Math.sign(p.y-34)===w.attack.lane;
   const toward=flank?34+w.attack.lane*21:wide&&bd<72?34+(p.ay<34?-1:1)*15:34;
   const target={x:fx(clamp(bd+13,5,97),d),y:lerp(p.y,toward,bd>76?.30:.19)};
   // Follow the touch with the first two steps, then blend back to
   // the tactical run. Steering still limits braking and acceleration.
   const exit=p.firstTouch?.exit;
   if(exit&&p.hold<.82){
    const u=clamp((p.hold-.48)/.34,0,1),t=u*u*(3-2*u);
    return {x:lerp(p.x+exit.dx*6,target.x,t),y:clamp(lerp(p.y+exit.dy*6,target.y,t),.6,H-.6)};
   }
   return p.row?carryLane(p,w,target):target;
 }
 function runningTarget(p,w,owner,b,d,bd,plan){
  const overlap=w.overlap;
  if(owner&&overlap?.owner===owner.id&&overlap.runner===p.id&&w.time<overlap.until&&
     !w.restart&&p.detail.fullbacks!=="stay"&&mentality(p.tactic)>=0){
   const line=supportLine(w,p,plan);
   return {x:fx(clamp(Math.min(91,line-1.10,bd+11),2,103),d),y:overlap.y};
  }
  const split=w.offball;
  if(owner&&split?.owner===owner.id){
   if(split.runner===p.id)return {x:split.tx,y:split.ty};
   if(split.partner===p.id)return {x:split.supportX,y:split.supportY};
  }
  const run=w.runPlan;
  if(owner&&run?.owner===owner.id&&run.runner===p.id&&w.time<run.until&&!w.restart){
   if(run.readyAt!=null)return timedRunTarget(w,p,owner,run,w.players);
   const line=supportLine(w,p,plan);
   const margin=clamp(.85+Math.max(0,p.vx*d)*.22,.85,2.2);
   return {x:fx(clamp(Math.min(91,line-margin),1,104),d),y:run.y};
  }
  // Keep distinct lanes after delivery. The intended receiver still
  // races for the actual ball. Others cover a flick-on or a clearance.
  const cross=b.flight;
  if(cross?.cross&&!cross.restart&&cross.kind==="pass"&&cross.age<cross.travelTime&&
     p.id!==cross.playerId&&p.id!==cross.receiver&&front(p)&&bd>70){
   const near=cross.origin.y<34?-1:1;
   const late=p.row===2&&!wing(p);
   const far=near*(cross.point.y-34)>0;
   const x=late?88:far?94:96;
   const y=late?(cross.point.y<34?36:32):34+near*(far?-5.2:3.6);
   return {x:fx(x,d),y};
  }
  if(p.followPass&&!w.restart&&w.time<p.followPass.until&&
   (b.flight?.playerId===p.id&&b.flight.receiver===p.followPass.to||
    w.lastPass?.from===p.id&&b.owner===p.followPass.to))return p.followPass;
  // Accelerate past the marker immediately after the first pass.
  if(!w.restart&&((b.flight?.wall&&b.flight.kind==="pass"&&b.flight.playerId===p.id)||
     (w.lastPass?.wall&&w.lastPass.from===p.id&&w.lastPass.to===b.owner&&w.time-w.lastPass.time<.6))){
   const line=Math.max(bd,supportLine(w,p,plan));
   const sign=Math.sign(p.y-b.y)||Math.sign(34-p.y)||d;
   return {x:fx(Math.min(96,depth(p,d)+8,line-.7),d),y:clamp(p.y+sign*1.9,3,H-3)};
  }
 }
 function pursuitTarget(p,w,b,d,chasers){
  if(chasers.support[p.side]===p){
   const drop=chasers.meet[p.side];
   if(b.flight?.rebound){
    // Cover the inside lane. The second defender shields the goal,
    // the supporting attacker holds a cutback position.
    const defending=p.side===b.flight.side;
    const wide=Math.abs(drop.y-34)>5;
    // While the keeper is down, cover the exposed post. On the other
    // side, arrive at the far shoulder without crowding the first runner.
    if(depth(drop,d)<12&&defending&&w.parry&&w.time<w.parry.rise+.32){
     const post=34+(w.parry.side>0?-2.1:2.1);
     return {x:fx(1.05,d),y:lerp(post,drop.y,.15)};
    }
    if(!defending&&wide&&depth(drop,d)>91)
     return {x:fx(clamp(depth(drop,d)-1.6,90,101),d),y:34+(drop.y<34?2.2:-2.2)};
    // Protect the line behind the first challenge or arrive across goal.
    const cover=defending?Math.min(3.2,depth(drop,d)*.55):wide?1.8:4.4;
    const across=defending?34:34+(drop.y<34?2.6:-2.6);
    return {x:clamp(drop.x-d*cover,1,W-1),y:lerp(drop.y,across,wide?.78:.55)};
   }
   return {x:clamp(drop.x-d*4.8,2,W-2),y:clamp(drop.y+(p.y<drop.y?-4:4),2,H-2)};
  }
   if(b.flight?.trick&&p.id===b.flight.playerId&&b.flight.age<.73){
    // Go around the planted marker while the ball moves over or through.
    // Curve back toward the live landing point, respecting the touchline.
    const f=b.flight,meet=chasers.meet[p.side],wide=1-ease((f.age-.32)/.41);
    return {x:meet.x,y:clamp(meet.y+1.44*f.exit*wide,1,H-1)};
   }
   if(chasers.aim||chasers.screen===p.side)return chasers.meet[p.side];
   const f=b.flight;
   if(f?.kind==="pass"&&p.id===f.receiver&&f.age<(f.travelTime??1.5)+.25&&
      (f.point.x-b.x)*b.vx+(f.point.y-b.y)*b.vy>0){
    // Check towards a ground pass only when it is coming to feet.
    const len=distance(f.point,b);
    // Open the body before a close-range reception. Aim through the
    // meeting point instead of checking back to the passer and braking
    // again after contact. A stretching receiver still goes to the ball.
    if(f.rolling&&p.row>=2&&depth(f.point,d)>86&&Math.abs(f.point.y-34)<13&&
       len<8&&distance(p,f.point)<4&&b.vx*d>-4){
     const offset=(p.x-f.point.x)*d;
     const run=clamp((8-len)*.25,0,1.45);
     if(offset<1.25||offset+Math.min(0,p.vx*d)*.32<1.45){
      const carry=run+clamp(-p.vx*d*.34,0,1);
      return {x:clamp(f.point.x+d*carry,1,W-1),y:lerp(f.point.y,34,run*.05)};
     }
    }
    if(f.rolling&&!f.timedRun&&len>1&&distance(p,f.point)<4&&p.vx*d<3){
     // Meet a pass early with a marker behind, or let it run across
     // the body when there is space to turn. Stay on the pass line.
     let nearest=6;
     for(const q of w.players)if(q.active&&q.side!==p.side&&q.row)
      nearest=Math.min(nearest,distance(q,p));
     const check=clamp((5-nearest)/3,0,1);
     const step=Math.min(.35,(1.05+check*.95)/len)*clamp(len-1,0,1);
     return {x:lerp(f.point.x,b.x,step),y:lerp(f.point.y,b.y,step)};
    }
    return f.point;
   }
   return {x:clamp(b.x+b.vx*.20,.8,W-.8),y:clamp(b.y+b.vy*.20,.8,H-.8)};
 }
 function pressingTarget(p,w,owner,press,b,d,bd,row){
  const gap=distance(p,b);
  if(p===press){
   // The fullback meets a runner at the entrance to the box. Do not
   // run to the old touchline position once the attacker starts cutting in.
   if(owner&&w.flankRun===owner.id&&bd<40&&gap>2.4){
    const t=clamp(gap*.13,.28,.87);
    return {x:fx(Math.max(3,bd+Math.min(-1,owner.vx*d)*t-.85),d),
     y:clamp(lerp(b.y+owner.vy*t,34,.10),1,H-1)};
   }
   // Recover diagonally towards the next touch instead of following the
   // attacker's heels. Stop leading once the defender is level.
   if(owner&&bd<50&&bd>13&&depth(p,d)>bd-.6&&owner.vx*d< -1.2){
    const horizon=clamp(gap*.15,.24,0.95);
    return {x:fx(Math.max(3,bd+owner.vx*d*horizon-1.1),d),y:clamp(lerp(b.y+owner.vy*horizon,34,.14),1,H-1)};
   }
   const order=owner&&p.detail?.opposition?.[owner.id],lead=(p.detail.pressing==="high"||order?.press)&&gap>4?.38:.18;
   // Meet the ball earlier or approach from the goal side, without
   // adding speed or extending the reach of a tackle.
   const intent=owner?.row&&!chasingTouch(owner)&&w.defense?.mode==="press"&&!w.defense.beatenId?
    pressIntent(p,order)*ease((gap-1.4)/2.8):0;
   const horizon=lead-.10*intent;
   const shade=owner&&order?.foot&&gap<7?strongSide(owner)*.75:0;
   return {x:clamp(b.x+(owner?.vx||0)*horizon+Math.min(0,intent)*d*.85,.8,W-.8),
    y:clamp(b.y+(owner?.vy||0)*horizon+shade+Math.min(0,intent)*clamp((b.y-34)*.05,-.75,.75),.8,H-.8)};
  }
   if(owner&&(dangerousCarrier(owner)||owner.vx*d< -2)&&bd<38&&gap<17){
    // A second marker protects the goal-side lane without both players
    // rushing the ball or weakening the entire defensive line.
    if(w.flankRun===owner.id||Math.abs(b.y-34)>12){
     const behind=clamp(bd*.25,3,6.5);
     return {x:fx(Math.max(3,bd-behind),d),y:lerp(b.y,34,.44)};
    }
    const behind=clamp(bd*.26,3.25,6);
    return {x:fx(Math.max(2,bd-behind),d),y:clamp(lerp(b.y,34,.23)+Math.sign(b.y-(press?.y??p.y))*1.1,3,H-3)};
   }
   if(owner&&(p.detail.pressing==="high"||flow(w,p.side).press>.42)&&(row>1||bd>34)&&gap<21){
    return {x:clamp(b.x-d*1.65+owner.vx*.32,2,W-2),y:clamp(b.y+owner.vy*.32+(b.y<34?1.8:-1.8),3,H-3)};
   }
   const behind=clamp(bd*.24,2.2,6);
   const lane=lerp(b.y,34,clamp(behind/Math.max(bd,1),.22,.65));
   // Stay goal-side of the press and shade the inside passing lane.
   return{x:fx(Math.max(2,bd-behind),d),y:clamp(lane+Math.sign(lane-(press?.y??p.ay))*1.25,3,H-3)};}

 function shapeTarget(p,w,owner,press,b,d,own,bd,row,plan){
  const marked=!own&&!w.restart&&w.markTargets?.get(p.id);
  if(marked&&distance(p,marked)<14){
   return {x:clamp(marked.x-p.dir*1.25+marked.vx*.24,1,W-1),y:clamp(lerp(marked.y+marked.vy*.24,34,.06),1,H-1)};
  }
  const base=depth({x:p.ax},d),ment=mentality(p.tactic),width=p.detail.width==="wide"?1.13:p.detail.width==="narrow"?.82:1;
  const line=p.detail.line==="high"?6:p.detail.line==="deep"?-6:0,shift=clamp((bd-50)*(own?(row===1?.40:.65):(row===1?.34:.54)),-19,19);
  let tx=base+shift+line+ment*(own?1.6:ment>0?1.85:.35),ty=34+(p.ay-34)*width+(b.y-34)*(own?.10:.23);
  if(own){
   // Look up the last passer once while the ball is in flight. A
   // missing passer is valid after a send-off or a substitution.
   if(!owner&&plan.passer===undefined)
    plan.passer=b.flight?.playerId==null?null:plan.sides.byId.get(b.flight.playerId)||null;
   const ballCarrier=owner||plan.passer;
   if(ballCarrier&&(row>=3||wing(p)&&row>=2||middle(p)&&row>=2)&&bd>36){
    const run=attackRun(p,w,ballCarrier,bd,tx);tx=lerp(tx,run.x,bd>60?.93:.65);ty=lerp(ty,run.y,bd>60?.85:.55);
   }else if(row>=3||p.role==="overlap"||p.role==="box"){
    const wave=Math.sin(w.time*(.36+p[movement].id*.19)+p[movement].run*6.28),open=owner&&depth(owner,d)>36&&depth(owner,d)<83;
    if(open&&wave>-.1)tx=Math.max(tx,Math.min(91,bd+7+wave*8+(p.role==="overlap"?4:0)));
    if(p.role==="inside"||p.position==="ST")ty=lerp(ty,34,.22);
    const offside=supportLine(w,p,plan);
    tx=Math.min(tx,Math.max(bd+1,offside-1));
   }
   if(row===2&&owner&&(!middle(p)||bd<57)&&!wing(p)){tx=lerp(tx,bd+(p.position==="CDM"?-12:5),.32);ty=lerp(ty,b.y+(p.ay>34?10:-10),.19);}
  }else if(row===1){
   // Stay goal-side inside the box instead of holding the line at 14 m.
   const boxCover=owner&&bd<28&&p.position==="CB"?ease((28-bd)/13):0;
   tx=Math.min(tx,Math.max(14-6*boxCover,bd-7));ty=lerp(ty,34,.10);
   if(!w.restart&&bd<63&&(owner||b.flight?.kind==="pass")){
    // Retreat together against a forward-facing carrier. The weak side
    // tucks in while the closest marker covers the runner in his channel.
    const retreat=clamp(-(owner?.vx??b.vx)*d*.5,-1.5,3);
    const weak=(p.ay-34)*(b.y-34)<0;
    // Far fullback stays connected to the centre backs during a turnover.
    tx-=retreat*(weak?.94:1);
    ty=lerp(ty,34,weak?.24:.06);
    if(boxCover)ty=lerp(ty,34+clamp((b.y-34)*.45,-6,6)+(p.ay<34?-3:3),.55*boxCover);
    let threat=null,score=0,marked=null,markScore=0;
    for(const q of plan.sides.runners[other(p.side)]){
     if(q===owner)continue;
     const run=-q.vx*d,gap=depth(q,d)-depth(p,d),lateral=Math.abs(q.y-p.y);
     // Track a dangerous striker before the pass arrives. The centre back
     // in their channel shades the receiver, while the other holds shape.
     if((dangerousCarrier(q)||q.shotCount>=3)&&p.position==="CB"&&bd<48&&gap> -5&&gap<14&&lateral<12&&
        (q.y<34)===(p.ay<34)){
      const v=14-lateral-Math.abs(gap)*.35+clamp((q.shotCount-2)*.45,0,2);
      if(v>markScore){marked=q;markScore=v;}
     }
     if(run<1.1||gap< -8||gap>11||lateral>10)continue;
     // Give the interception to the defender best aligned with the
     // runner's next stride. The other defender protects the central lane.
     const anticipation=clamp(.32+skillDelta(p.def)*.005,.20,.43);
     const nextY=q.y+q.vy*anticipation;
     const cost=Math.abs(nextY-p.y)+Math.abs(gap)*.3;
     let covered=false;
     for(const mate of plan.sides.backs[p.side]){
      if(mate===p||mate===press)continue;
      if(Math.abs(nextY-mate.y)+Math.abs(q.x-mate.x)*.3+.75<cost){covered=true;break;}
     }
     if(covered&&!dangerousCarrier(q))continue;
     const value=run-lateral*.34-Math.abs(gap)*.13;
     if(value>score){threat=q;score=value;}
    }
    if(threat){
     // As the ball reaches the final third, keep an inside shoulder
     // goal-side of a sprinting receiver, then follow the first touch.
     const danger=ease((51-bd)/24)*clamp(-threat.vx*d/4,0,1);
     tx=lerp(tx,Math.min(tx,depth(threat,d)-1.6-danger),.48+.28*danger);
     ty=lerp(ty,lerp(threat.y+threat.vy*.35,34,.08),clamp(.53+.19*danger+skillDelta(p.def)*.006,.40,.82));
    }
    if(marked){
     // A defender learns who has been taking the shots in THIS match.
     // Shade their next run, leaving the other CB to protect the middle.
     // This is movement and marking only, not a reduction in finishing stats.
     const watch=clamp((marked.shoot-87)*.027,0,.20)*clamp((marked.shotCount-2)/4,0,1)+clamp((marked.shotCount-2)*.045,0,.18);
     // Close down the first touch of a repeated shooting threat who can
     // also carry past the marker. One centre back steps across, leaving
     // the weak-side runner to the covering defender.
     const tight=clamp((marked.shoot+marked.dribble-190)/6,0,1)*clamp((marked.shotCount-2)/3,0,1);
     const follow=Math.min(.97,clamp(.46+skillDelta(p.def)*.005,.34,.58)+watch+.12*tight);
     tx=lerp(tx,Math.min(tx,depth(marked,d)-1.8),follow);
     ty=lerp(ty,marked.y+marked.vy*.18,follow);
    }
   }
  }
  if(own){
   // A supporting midfielder steps diagonally out of a marker's shadow.
   if(owner&&!w.restart&&row===2&&!wing(p)&&bd<76&&distance(p,b)<22){
    const side=Math.sign(p.ay-34)||d;
    const support=owner.detail.passing==="short"?8:11;
    const behind=p.position==="CDM"||depth(p,d)<bd-2&&tx<bd+4;
    ty=lerp(ty,clamp(b.y+side*support,5,H-5),.28);
    tx=lerp(tx,bd+(behind?-7:5),.25);
   }
   // Keep an outlet up front when protecting a lead. Commit the ball-side
   // fullback progressively, leaving space behind him if possession changes.
   if(row===2)tx+=ment*1.25;
   if(row===3&&ment>0&&bd>50)tx+=ment*1.2;
   // Natural attacking fullbacks can offer width even without an explicit
   // overlap order. Only the ball-side fullback advances, and never when
   // the centre backs have insufficient rest defence or the manager says stay.
   if(row===1&&fullback(p)&&p.detail.fullbacks==="normal"&&ment>=0&&owner?.row>=2&&
      bd>34&&bd<78&&(p.ay-34)*(b.y-34)>0&&Math.abs(b.y-34)>8&&
      affinity(p,"delivery")>=.43&&flow(w,p.side).protect<.40&&
      plan.sides.backs[p.side].filter(q=>q!==p&&depth(q,d)<bd-6).length>=2){
    tx=Math.max(tx,Math.min(bd+1,supportLine(w,p,plan)-1.5,85));
    ty=lerp(ty,34+Math.sign(p.ay-34)*27,.55);
   }
   if(row===1&&/^(LB|RB|LWB|RWB)$/.test(p.position)&&p.detail.fullbacks==="normal"){
    const near=(b.y-34)*(p.ay-34)>0;
    if(ment>0&&bd>38&&(near||ment===2))tx=lerp(tx,Math.min(86,bd+4),ment*(near?.36:.25));
    if(ment<0)tx=Math.min(tx,Math.max(21,bd-12));
   }
   if(w.counter?.side===p.side&&w.time<w.counter.until&&front(p)&&bd<75){
    tx+=Math.min(5,(w.counter.until-w.time)*2);
   }
   // On a turnover, release the striker and the far winger rather than
   // pushing the holding midfielder forward along with the whole unit.
   if(p.detail.approach==="counter"&&row>=2){
    const turn=w.counter?.side===p.side&&w.time<w.counter.until&&!w.restart&&bd<73;
    const runner=p.position==="ST"||p.position==="CF"||wing(p)&&(p.ay-34)*(b.y-34)<0;
    if(front(p))tx+=turn&&runner?3+Math.min(5,(w.counter.until-w.time)*2):3;
   }else if(p.detail.approach==="possession"&&row>=2)tx-=2;
   if(p.detail.direction!=="free"&&row>=2&&bd<80){const bias=p.detail.direction==="center"?34:p.detail.direction==="left"?34-15*d:34+15*d;ty=lerp(ty,bias,.12);}
   if(/^(LB|RB|LWB|RWB)$/.test(p.position)){if(p.detail.fullbacks==="stay")tx=Math.min(tx,Math.max(16,bd-18));else if(p.detail.fullbacks==="overlap")tx=Math.max(tx,Math.min(84,bd+3));}
   // Role instructions affect the actual support lane, not just the scorecard.
   const roleStrength=clamp(.78+(p.roleExecution||0)*.07,.50,1.05);
   if(p.role==="link"&&bd>32&&bd<75){tx=lerp(tx,bd+1,.33*roleStrength);ty=lerp(ty,34,.12);}
   if((p.role==="play"||p.role==="deep")&&bd>34){tx=lerp(tx,bd-(p.role==="deep"?13:7),.32*roleStrength);ty=lerp(ty,34+(p.ay-34)*.5,.25);}
   if(p.role==="target"&&bd>45){tx=lerp(tx,Math.min(91,bd+8),.27*roleStrength);ty=lerp(ty,34,.22);}
   if(p.role==="inside"&&bd>44){ty=lerp(ty,34+(p.ay<34?-7:7),.30*roleStrength);}
   if(p.role==="box"&&bd>44&&bd<83){tx=lerp(tx,Math.min(89,bd+6),.24*roleStrength);}
   if(row===1&&p.role==="overlap"&&p.detail.fullbacks!=="stay"&&bd>45){tx=lerp(tx,Math.min(84,bd+5),.3*roleStrength);ty=lerp(ty,p.ay,.25);}
   if(row>1&&(Math.abs(ment)===2||p.detail.approach!=="mixed"||p.detail.direction!=="free"||p.detail.fullbacks!=="normal")){const offside=supportLine(w,p,plan);tx=Math.min(tx,Math.max(bd+1,offside-1));}
  }else if(ment<0&&row>0&&bd<55){
   // Protect the central channel while the nearest defender presses.
   ty=lerp(ty,34,-ment*.12);
   if(row===2)tx=lerp(tx,Math.max(12,bd-3),-ment*.28);
   if(row===1&&bd<37){
    // Close the shooting lane on the ball side without pulling both
    // centre backs into the same challenge.
    const lane=34+(b.y-34)*.55;
    if(Math.abs(ty-lane)<12)ty=lerp(ty,lane,-ment*.27);
    tx=lerp(tx,Math.max(6,bd-5),-ment*.22);
   }
  }
  // The back line recovers as a unit. Keep the deepest marker on his
  // runner and let the weak-side fullback narrow behind the ball.
  if(!own&&!w.restart&&row===1&&bd<54&&owner){
   const weak=(p.ay-34)*(b.y-34)<0;
   if(weak)ty=lerp(ty,34+(b.y-34)*.14,.14);
   const lineDepth=clamp(bd-7+line*.42,6,32);
   if(tx>lineDepth+2)tx=lerp(tx,lineDepth,.45);
  }
  // The holding midfielder screens the cutback; far-side defenders
  // narrow the weak channel without stepping out to join the press.
  if(!own&&!w.restart&&bd<48&&row===2&&!wing(p)){
   tx=lerp(tx,clamp(bd-2,10,40),p.position==="CDM"?.63:.38);
   ty=lerp(ty,lerp(34,b.y,.42),.23);
  }
  if(!own&&!w.restart&&row>1&&bd>37&&p.detail.pressing==="high"){
   // In a balanced press, close the return lanes on either side of the
   // receiving player. Keep distant outlets and the back line in shape.
   if(p.tactic==="balanced"&&distance(p,b)<25){
    const arrival=b.flight?.kind==="pass"&&b.flight.point||b;
    const lane=Math.sign(p.ay-34)||1;
    tx=lerp(tx,depth(arrival,d)-2,.87);ty=lerp(ty,arrival.y+lane*3,.83);
   }else{tx+=clamp(bd-tx,0,13);ty=lerp(ty,b.y,.42);}
  }
  // Compress midfield behind an active press, leaving space behind
  // the backs. Drop the step as the carrier advances or the team tires.
  if(!own&&!w.restart&&row===1&&bd>48&&p.detail.pressing==="high"&&p.detail.line==="high"&&owner){
   tx+=clamp((bd-48)*.2,0,2.5)*clamp((p.fatigue-58)/30,0,1);
  }
  // With low pressure, the second midfielder screens the return lane
  // instead of chasing the same touch as the first defender.
  if(!own&&owner&&!w.restart&&row===2&&bd>23&&p.detail.pressing==="low"&&Math.abs(ty-b.y)<7){
   tx=Math.min(tx,bd-7);
  }
  // Open a passing angle before two nearby teammates converge.
  if(own&&owner&&!w.restart&&distance(p,b)<26){
   for(const mate of w.players){
    if(!mate.active||mate.side!==p.side||mate===p||!mate.row)continue;
    if(Math.abs(p.x-mate.x)>=6.5||Math.abs(p.y-mate.y)>=6.5)continue;
    const gap=distance(p,mate);
    if(gap<6.5)ty+=Math.sign(p.y-mate.y||p.ay-mate.ay)*(6.5-gap)*.55;
   }
  }
  // The near winger stretches the outlet. The nine bends into the
  // opposite channel. The first presser and the ball racers keep priority.
  const transition=w.counter;
  if(transition?.source&&transition.until>w.time&&!w.restart){
   const fade=ease((transition.until-w.time)/1.1);
   if(own&&front(p)&&bd<73&&(wing(p)||row===3)){
    const lane=wing(p)?Math.sign(p.ay-34)||transition.flank:-transition.flank;
    const line=Math.max(W/2,bd,supportLine(w,p,plan))-.85;
    const run=Math.min(line,Math.max(depth(p,d)+9,bd+(row===3?25:17)));
    tx=lerp(tx,run,fade);
    ty=lerp(ty,34+lane*(wing(p)?(lane===transition.flank?23:16):7),fade*.8);
   }else if(!own&&row<=2&&bd>32){
    const weak=(p.ay-34)*(b.y-34)<0;
    const coverDepth=clamp(bd-(row===1?16:6),12,row===1?44:51);
    tx=lerp(tx,Math.min(tx,coverDepth),fade);
    ty=lerp(ty,34+(p.ay-34)*(weak?.48:.72),fade*.67);
   }
  }
  // Late chase: a second-wave midfielder or ball-side fullback supports
  // the attack. Keep the pivot, far fullback, centre backs and offside line.
  // Protect a lead with a compact screen, not forced back-passing.
  if(!w.restart&&row>0){
   const situation=flow(w,p.side),protect=situation.protect;
   // A fresh substitute can offer an early run, never a permanent pace buff.
   const fresh=p.subAt!=null&&p.fatigue>=70&&situation.diff<=0&&ment>=0&&
    p.detail.tempo!=="slow"&&p.detail.approach!=="possession"?clamp(1-(w.time-p.subAt)/48,0,1):0;
   const chase=clamp(situation.chase+.33*fresh,0,1);
   if(own&&chase>0&&bd>35&&bd<87){
    const onside=Math.max(bd,supportLine(w,p,plan))-.85;
    if(row===2&&!/^(CDM|DM)$/.test(p.position)&&p.role!=="deep")
     tx=Math.min(onside,tx+chase*(wing(p)?2.8:4.4));
    else if(row===3)tx=Math.min(onside,tx+chase*2.5);
    else if(row===1&&/^(LB|RB|LWB|RWB)$/.test(p.position)&&p.detail.fullbacks!=="stay"&&
     (p.ay-34)*(b.y-34)>0&&bd<72&&chase>.48)
     tx=Math.min(onside,Math.max(tx,Math.min(76,bd-5)),tx+chase*4.6);
   }
   if(protect>0&&bd<62){
    if(row===2&&!wing(p))tx-=protect*(own?1.5:3.6);
    if(!own&&row===1){tx-=protect*1.6;ty=lerp(ty,34,protect*.12);}
   }
  }
  // Each player's reaction cadence and lane vary independently, not with a team tween.
  ty+=Math.sin(w.time*.31+p[movement].lane*6.28)*2.1;
  return {x:fx(clamp(tx,6,98),d),y:clamp(ty,3,H-3)};
 }
 // Plan a separate interception for each team. A fixed lead behind a
 // 20 m/s clearance keeps handing the chase to players it has already passed.
 // Follow the live ball's drag and descent without changing its trajectory.
 // Integrate a ground strike inside the tick. A shallow skid keeps more
 // horizontal speed than a steep clearance. Both runners predict the same
 // path on a private copy, without advancing the live flight.
 function travelBall(b){
  const f=b.flight,z=b.z,vz=b.vz;
  // A lofted delivery that has finished bouncing is now a rolling
  // pass. Keep its identity and original offside line for the pickup.
  if(f?.kind==="pass"&&!f.rolling&&f.turfSettle&&!z&&!vz)f.rolling=true;
  b.x+=b.vx*DT;b.y+=b.vy*DT;
  // A curved pass and both teams' interception predictions share this path.
  // The sideways displacement returns to zero at the intended receiver.
  if(f?.bendX!=null){
   const u=clamp((f.age+DT)/f.travelTime,0,1),bend=4*u*(1-u);
   b.x+=f.bendX*(bend-(f.bendOffset||0));b.y+=f.bendY*(bend-(f.bendOffset||0));
   f.bendOffset=bend;
  }
  b.z=Math.max(0,z+vz*DT-4.9*DT*DT);
  b.vz=b.z>0?vz-9.8*DT:0;
  let drag=f?.rebound&&b.z===0?.94:f?.second&&b.z===0?.88:f?.rolling?rollingLoss(b,f):Math.pow(b.z>0?.992:.977,DT/.20);
  // A shot retains its separately forecast swept goal-plane path.
  if(!b.z&&(z>0||vz>0)&&f&&f.kind!=="shot"&&!f.rolling){
   const down=Math.sqrt(vz*vz+19.6*z),count=(f.turf?.count||0)+1;
   const impact=clamp((vz+down)/9.8,0,DT),rest=DT-impact;
   const angle=down/Math.sqrt(down*down+b.vx*b.vx+b.vy*b.vy);
   // The inflated ball springs back on a firm strike. Keep the last
   // low skip distinct from the roll and retain the surface response.
   const spring=(count===3?1.04:.92)+.15*angle+.16*ease((down-2.2)/2);
   const speed=Math.min(count===1?3.58:1.43,down*(b.restitution??.36)*spring);
   const hit={time:f.age+impact,count,speed,down,x:(b.x-b.vx*rest)/W,y:(b.y-b.vy*rest)/H,kind:f.kind,playerId:f.playerId};
   // A shallow skid keeps more pace than a steep drop. Apply the
   // horizontal loss only after contact, including the remaining substep.
   const loss=Math.min(.18,down*.014)*(.32+.68*angle);
   b.x-=b.vx*rest*loss;b.y-=b.vy*rest*loss;drag*=1-loss;
   // Each accepted hop lasts longer than a physics step. Two contacts
   // can still share one 200 ms broadcast sample, including a live hop.
   if(f.turf&&hit.time-f.turf.time<STRIDE*DT)hit.previous=f.turf;
   if(count<=3&&speed>.50){
    b.z=rest*(speed-4.9*rest);b.vz=speed-9.8*rest;
    f.turf=hit;
   }else{
    hit.settled=true;hit.speed=0;hit.count=count-1;
    f.turfSettle=hit;
   }
  }else if(!b.z&&!z&&!vz&&f?.kind!=="shot"){
   // Exponential drag alone never stops a stray ball. Fade into rolling
   // resistance below pass pace, also in the chasers' private forecast.
   const speed=Math.hypot(b.vx,b.vy);
   if(speed>0&&speed<4){
    const resistance=(1.05+4*(b.gripLoss||0))*(1-speed/4);
    const next=Math.max(0,speed*drag-resistance*DT);
    const moving=next>0?DT:Math.min(DT,speed/resistance);
    const correction=DT-.5*moving*(1+next/speed);
    b.x-=b.vx*correction;b.y-=b.vy*correction;
    drag=next/speed;
   }
  }
  // Passing the intended receiver is not an impact. An unclaimed
  // delivery carries through the air, then loses speed on the turf.
  // The chasers see the same overrun as the live ball.
  if(f?.cross||f?.loft&&(f.keeperBall||f.through)){
   if(!f.crossLanded&&(b.x-f.point.x)*b.vx+(b.y-f.point.y)*b.vy>=0)f.crossLanded=true;
   if(f.crossLanded&&!b.z&&!z)drag*=.94;
  }
  b.vx*=drag;b.vy*=drag;
  if(f)f.age+=DT;
 }
 // Use the actual impact time, not a straight line between two sampled
 // heights. A rising ball can be struck during its first short hop.
 function turfContact(f,u){
  const t=f?.turfSettle||f?.turf;
  if(!t||t.settled)return null;
  const age=f.age-(1-u)*DT-t.time;
  const height=age*(t.speed-4.9*age);
  if(age<0||height<=0)return null;
  return {...t,age,height,vz:t.speed-9.8*age};
 }
 function raceForBall(list,b){
  const f=b.flight,probe={x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,
   restitution:b.restitution,decay:b.decay,gripLoss:b.gripLoss,flight:f&&{...f}};
  let best=null,gap=Infinity;
  for(let step=1;step<=20;step++){
   travelBall(probe);
   const {x,y,z}=probe;
   if(x<0||y<0||x>W||y>H)break;
   if(z>1.15||!f?.rebound&&step>2&&step%2)continue;
   const t=step*DT,inertia=Math.min(t,.55);
   for(const p of list){
    if(f?.playerId===p.id&&(f.keeperBall||f.age+t<(f.deflected?1.35:.65)))continue;
    const pace=(6.875+skillDelta(p.pace)*.054)*(.78+.22*p.fatigue/100);
    // Price the turn from the runner's current velocity. A runner at full
    // speed in the opposite direction cannot reverse in the next tick.
    // The margin can never be below distance minus pace*time and
    // the ball allowance (1.55 m). Rebound bonuses add at most .64 m.
    const dx=x-p.x,dy=y-p.y,limit=gap+pace*t+2.25;
    if(Math.abs(dx)>limit||Math.abs(dy)>limit)continue;
    const travel=Math.min(.5*p.burst*t*t,pace*Math.max(.1,t-.45));
    const dist=Math.hypot(dx,dy);
    const margin=Math.max(dist-pace*t,
     Math.hypot(dx-p.vx*inertia,dy-p.vy*inertia)-travel)-(f?.deflected?1.2:1.55);
    // Small commitment bonus prevents two runners exchanging roles
    // every tenth of a second when their arrival times are almost equal.
    // On a parry, favour a runner already facing the spill. Release the
    // previous target when a bounce sends the ball behind the runner.
    const approach=f?.rebound?clamp((dx*p.vx+dy*p.vy)/(Math.max(.5,dist)*pace),-1,1):0;
    // Anticipate a reachable bounce. A runner facing away must plant first.
    const turnCost=f?.rebound?Math.max(0,-approach)*Math.min(.85,t*2):0;
    const cost=margin+turnCost-.26*approach-(f?.rebound&&f.racers?.[p.side]===p.id ? .38*(1+Math.min(0,approach)) : 0);
    if(cost<gap){
     gap=cost;best={player:p,x:clamp(x,.65,W-.65),y:clamp(y,.65,H-.65)};
    }
   }
   if(gap<=0)break;
  }
  return best;
 }
 // Only the two closest challengers attack the ball. A second player
 // covers the near side of the drop instead of following the same path.
 function pursuit(sides,b){
  const f=b.flight,landing=f?.loft&&f.age<f.travelTime&&
   (f.keeperBall&&f.age>=.35||f.cross&&!f.restart&&f.age>=.2);
  const loose=!b.owner&&(!f||f.kind==="loose"||f.deflected||f.kind==="clearance");
  const aim=landing?f.point:loose?{x:clamp(b.x+b.vx*.32,1,W-1),y:clamp(b.y+b.vy*.32,1,H-1)}:b;
  const chase={support:{},aim:landing||loose?aim:null,meet:{}};
  for(const side of ["home","away"]){
   const list=sides.field[side];
   const receiver=f?.kind==="pass"&&f.age<(f.travelTime??1.5)+.25?list.find(p=>p.id===f.receiver):null;
   // Read dangerous through passes from their trajectory. Send only the
   // first interceptor and keep the second defender goal-side.
   const screen=!landing&&f?.kind==="pass"&&f.side!==side&&!f.cross&&
    f.dir*b.vx>6&&depth(b,f.dir)>55&&!f.restart&&f.age<1.8;
   const meet=(loose&&!landing||screen)?raceForBall(list,b):null;
   if(screen&&meet)chase.screen=side;
   chase[side]=receiver||meet?.player||nearest(list,aim);
   chase.meet[side]=meet||aim;
   if(chase.aim){
    const helper=nearest(list,chase.meet[side],chase[side]);
    if(helper&&distance(helper,chase.meet[side])<18)chase.support[side]=helper;
   }
  }
  if(f?.rebound){
   f.racers={home:chase.home?.id,away:chase.away?.id};
   const a=chase.home,q=chase.away,h=chase.meet.home,v=chase.meet.away;
   // Shoulder-to-shoulder arrivals: keep each runner on their side of
   // the predicted bounce, releasing the offset within tackling range.
   if(a&&q&&h!==v&&distance(h,v)<1.6){
    const gap=distance(a,q);
    const width=.34*ease((gap-.7)/1.6)*ease((6-gap)/2);
    if(width>0){
     const dx=(a.x-q.x)*width/gap,dy=(a.y-q.y)*width/gap;
     h.x=clamp(h.x+dx,.65,W-.65);h.y=clamp(h.y+dy,.65,H-.65);
     v.x=clamp(v.x-dx,.65,W-.65);v.y=clamp(v.y-dy,.65,H-.65);
    }
   }
  }
  return chase;
 }
 // A second-ball contest requires two eligible chasers converging on the
 // same loose ball. The swept interception still decides who gets there.
 function secondBallContact(w,p,f,chasers,height,clear=false,bounce=null,contactT=1){
  if(!p.row||!f||f.age<(f.tackleSpill?.13:.25)||height>.58||chasers[p.side]!==p||
     !(f.kind==="loose"||f.kind==="clearance"||f.deflected))return;
  const q=chasers[other(p.side)],b=w.ball;
  if(!q||q.slipUntil>w.time||w.missed?.id===q.id&&w.time-w.missed.time<.25||
     f.playerId===q.id&&(f.keeperBall||f.age<(f.deflected?1.35:.65)))return;
  const reach=distance(p,b),gap=distance(q,b),space=distance(p,q);
  if(reach>1.42||gap>3.2||space>3.4||space<.1)return;
  const closing=((b.x-q.x)*q.vx+(b.y-q.y)*q.vy)/Math.max(.1,gap);
  // The late runner must be within a braking step, not just nearby.
  if(closing<.25||gap>1.16+.42*closing)return;
  const kind=f.deflected?(w.parry?.id===f.playerId?"parry":"block"):
   f.kind==="clearance"?"clearance":f.tackleSpill?"tackle":f.rolling?"spill":"loose";
  // A slow loft may have lost its intended receiver while still moving.
  // Its first boot contact can precede the end of this tick.
  const swept=bounce||f.fallenLoft;
  w.secondBall={id:p.id,otherId:q.id,time:w.time-(swept?(1-contactT)*DT:0),kind,clear,...(bounce?{bounce}:{}),
   ...(f.fallenLoft?{swept:true}:{}),
   x:b.x/W,y:b.y/H,height,reach,gap,closing,nx:(q.x-p.x)/space,ny:(q.y-p.y)/space,
   load:clamp(Math.hypot(b.vx-p.vx,b.vy-p.vy)/16,.18,1),lead:Math.min(.38,f.age-DT)};
 }
 // The normal points from the first runner towards the second. Contest
 // strength reflects the change of momentum borne by each shoulder.
 function shoulderContact(w,a,b,ux,uy,closing,weight,space,impulse){
  if(w.shoulder&&w.time-w.shoulder.time<.58)return;
  const aSide=Math.abs(a.vx*uy-a.vy*ux),bSide=Math.abs(b.vx*uy-b.vy*ux);
  if(aSide+bSide<2||closing<.35)return;
  const impact=clamp(.22+closing*.09+Math.min(aSide,bSide)*.03,.24,.88);
  // Capture the incoming motion before separation removes the normal
  // velocity. Parallel runners can stay locked. A glancing impact cannot.
  const tangent=(a.vx-b.vx)*uy-(a.vy-b.vy)*ux;
  const compression=ease((1.20-space)/.12);
  const pressure=compression*(.32+.68*ease((closing-.35)/3.5));
  const lock=compression*(1-ease((Math.abs(tangent)-.65)/3.8));
  const carrier=w.ball.owner;
  w.shoulder={id:a.id,otherId:b.id,time:w.time,yaw:Math.atan2(ux,uy),otherYaw:Math.atan2(-ux,-uy),
   pressure,lock,impulse:impulse*weight,otherImpulse:impulse*(1-weight),
   shield:carrier===a.id||carrier===b.id?carrier:null,
   strength:clamp(2*impact*weight,.18,1),otherStrength:clamp(2*impact*(1-weight),.18,1)};
 }
 function separate(players,w,xs){
  let keeperHit=null;
  // Record a real incoming collision before separation brakes the runners.
  // A nearby marker or a tactical spacing correction is not contact.
  w.foulImpact=null;
  const ball=w.ball,live=!w.restart&&ball.z<2.5,hit=w.restart?.foulHold?w.challenge:null;
  const dropping=ball.flight?.loft&&ball.vz<0&&ball.z>=1.76&&ball.z<4.1&&(ball.flight.cross||ball.flight.keeperBall);
  const landing=w.claim&&w.time-w.claim.time<.45?w.claim:null;
  // Markers and runners share the same lane in the box. The usual
  // two-metre tactical spacing would pull them apart before the jump.
  const packed=!!(w.restart?.corner||ball.flight?.corner);
  const crossing=dropping&&ball.flight?.cross&&!packed;
  const grounded=w.parry&&w.time<w.parry.rise?w.parry.id:null;
  const set=w.restart?.kind==="freekick"&&w.restart.direct&&!hit?w.restart:null;
  const wall=set?.wall||(!w.restart&&w.time-w.lastStrike?.time<.5?w.lastStrike.wall:null);
  // Most pairs are already separated on the long axis. Gather only the
  // active runners into this tick's scratch buffer, preserving pair order.
  const n=players.length;
  for(let i=0;i<n;i++)xs[i]=players[i].x;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const dx=xs[j]-xs[i];
   if(Math.abs(dx)>2.15)continue;
   const a=players[i],b=players[j],dy=b.y-a.y;
   if(Math.abs(dy)>2.15)continue;
   // The set-piece has its own spacing. Ordinary separation would pry
   // the wall apart and could push the planted foot past the spot.
   if(set&&(a.id===set.takerId||b.id===set.takerId)||wall&&(wall.includes(a.id)||wall.includes(b.id)))continue;
   const fixedA=hit&&(a.id===hit.id||a.id===hit.victim),fixedB=hit&&(b.id===hit.id||b.id===hit.victim);
   const pair=fixedA&&fixedB;
   const contest=a.row&&b.row||!a.row&&b.id===ball.owner||!b.row&&a.id===ball.owner;
   const proximity=live&&a.side!==b.side&&contest?Math.max(distance(a,ball),distance(b,ball)):5;
   const contesting=(!a.row||!b.row)&&(ball.flight?.meet||landing);
   const shoulder=(!a.row||!b.row)&&a.side!==b.side&&(
    dropping&&distance(a.row?b:a,ball)<4.8||
    landing?.contact.impact?.rivalId===(a.row?a:b).id);
   const duel=proximity<3,gap=shoulder?.78:pair?.82:packed||contesting||crossing&&a.side!==b.side&&a.row&&b.row&&distance(a,ball)<4&&distance(b,ball)<4?1.05:lerp(1.12,2.15,clamp((proximity-3)/1.6,0,1)),len=Math.hypot(dx,dy);
   if(len>=gap&&!(duel&&len<1.24))continue;
   // A full-speed pair can cross centres in a single tick. Resolve the
   // collision on its incoming axis so the players never swap through it.
   const vx=a.vx-b.vx,vy=a.vy-b.vy;
   let ux=len>.001?dx/len:1,uy=len>.001?dy/len:0,space=len;
   if(len<.72&&(duel||pair||shoulder)){
    const x=dx+vx*DT,y=dy+vy*DT,prev=Math.hypot(x,y);
    if(prev>.01&&dx*x+dy*y<=.18*prev){
     ux=x/prev;uy=y/prev;space=dx*ux+dy*uy;
    }
   }
   const brace=(a.duel?.kind==="shield"?a.duel.weight:0)-(b.duel?.kind==="shield"?b.duel.weight:0);
   const weight=grounded===a.id?0:grounded===b.id?1:duel?clamp(.5+(b.physical-a.physical)*.005-brace*.12,.29,.71):pair?.5:fixedA?0:fixedB?1:.5;
   const normal=vx*ux+vy*uy;
   const closing=duel&&space<gap?Math.max(0,normal)*.72:0;
   // Physical separation removes most of the approach velocity. Save
   // the impulse for this pair and step only, before applying it.
   if(closing>0&&a.row&&b.row&&ball.flight?.loft&&ball.vz<0){
    a.airHit={other:b.id,time:w.time,normal};
    b.airHit={other:a.id,time:w.time,normal};
   }
   if(duel&&a.row&&b.row)shoulderContact(w,a,b,ux,uy,normal,weight,space,closing);
   if(live&&a.side!==b.side&&a.row&&b.row&&space<1.19&&normal>1.05&&
      (a.id===ball.owner||b.id===ball.owner)){
    const p=a.id===ball.owner?a:b,o=p===a?b:a,n=p===a?-1:1;
    const incoming={victim:p.id,id:o.id,space,len,closing:normal,
     toward:(o.vx*ux+o.vy*uy)*n,pvx:p.vx,pvy:p.vy,ovx:o.vx,ovy:o.vy};
    if(!w.foulImpact||incoming.closing>w.foulImpact.closing)w.foulImpact=incoming;
   }
   if(space>=gap)continue;
   // Detect the collision before resolving its momentum. A goalkeeper
   // merely standing next to the ball is not a foul candidate.
   if(duel&&normal>1.2&&(!a.row||!b.row)&&len<=1.12){
    const keeper=a.row?b:a;
    if(keeper.id!==grounded&&keeper.vx*keeper.dir>-.6)keeperHit=keeper;
   }
   // Body clearance is firm. Give tactical spacing several steps to
   // return after a pass or whistle, keeping grounded players anchored.
   const shift=pair||shoulder?gap-space:Math.min((gap-space)*.96,Math.max(1.08-space,.26));
   a.x=clamp(a.x-ux*shift*weight,.65,W-.65);a.y=clamp(a.y-uy*shift*weight,.65,H-.65);
   b.x=clamp(b.x+ux*shift*(1-weight),.65,W-.65);b.y=clamp(b.y+uy*shift*(1-weight),.65,H-.65);
   // A contact can move either runner into the next pair during this tick.
   xs[i]=a.x;xs[j]=b.x;
   if(duel){
    a.vx-=ux*closing*weight;a.vy-=uy*closing*weight;
    b.vx+=ux*closing*(1-weight);b.vy+=uy*closing*(1-weight);
   }
  }
  // In a goalmouth scramble, moving a third player can compress a pair
  // already resolved earlier this step. Correct only the local overlap,
  // without adding another impulse, moving a grounded keeper or whistling.
  if(live&&(ball.flight?.deflected||w.parry&&w.time-w.parry.time<1.2)&&
     Math.min(ball.x,W-ball.x)<16.5&&Math.abs(ball.y-34)<20.15){
   const crowd=players.filter(p=>Math.abs(p.x-ball.x)<3.5&&Math.abs(p.y-ball.y)<3.5);
   if(crowd.length<3)return keeperHit;
   for(let i=crowd.length-1;i>0;i--)for(let j=i-1;j>=0;j--){
    const a=crowd[i],b=crowd[j],dx=b.x-a.x,dy=b.y-a.y;
    if(dx*dx+dy*dy>=.9*.9)continue;
    const len=Math.hypot(dx,dy),amount=.9-len;
    const ux=len>.001?dx/len:0,uy=len>.001?dy/len:1;
    const share=grounded===a.id?0:grounded===b.id?1:.5;
    a.x=clamp(a.x-ux*amount*share,.65,W-.65);a.y=clamp(a.y-uy*amount*share,.65,H-.65);
    b.x=clamp(b.x+ux*amount*(1-share),.65,W-.65);b.y=clamp(b.y+uy*amount*(1-share),.65,H-.65);
   }
  }
  return keeperHit;
 }

 function headCeiling(p){
  return clamp(.01*p.heightCm+.56+skillDelta(p.physical)*.004-(100-p.fatigue)*.0015,2,2.5);
 }
 const headReach=p=>clamp(.0058*p.heightCm,.94,1.14);
 function headerContact(w,f,dx,dy,u){
  w.lastStrike.incomingYaw=Math.atan2(-dx,-dy);
  // A diagonal lob and a wide cross can both reach the same forehead.
  // Keep the source for the broadcast and the result, independent of
  // the new shot's flight (it is never itself a cross).
  if(w.lastStrike.kind==="shot"){
   const delivery=f.cross?"cross":f.through?"lobThrough":f.keeperBall?"keeperBall":"loft";
   w.lastStrike.cross=!!f.cross;
   w.lastStrike.delivery=w.ball.flight.delivery=delivery;
   w.lastStrike.deliveredBy=f.playerId;
   if(!f.cross)w.lastStrike.early=(1-u)*DT;
  }
  if(f.corner?.joiningId===w.lastStrike.playerId){
   const p=w.players.find(q=>q.id===f.corner.joiningId);
   skillMotion(w,p,"lastCorner",.52,Math.sign(dy)*p.dir||1);
   w.lastStrike.keeperHeader=true;
   w.phase="골키퍼 헤더";
  }
  if(f.cross){
   w.lastStrike.fromCross=true;
   w.lastStrike.early=(1-u)*DT;
   const duel=w.lastStrike.aerial;
   if(duel?.rivalId){
    const rival=w.players.find(p=>p.id===duel.rivalId);
    const closing=rival.vx*Math.sin(duel.yaw)+rival.vy*Math.cos(duel.yaw);
    duel.offset=clamp(.032-.014*closing,-.042,.068);
   }
  }
 }
 // Intersect both players' reach with the SAME point on a descending
 // flight. A marker behind the play cannot take part just by being
 // close to the eventual receiver. Leave low balls to the feet.
 function contestDrop(w,players,f,old,b,dx,dy,l2,edge){
  if(f.deflected||!(f.cross||f.keeperBall||f.through||f.kind==="clearance")||
      f.age<.4||b.z>=old.z||old.z<1.42||b.z>2.5||l2<1e-6)return;
  const drop=old.z-b.z,lo=Math.max(0,(old.z-2.5)/drop),hi=Math.min(edge,(old.z-1.42)/drop);
  if(lo>hi)return;
  let nearby,best;
  for(const p of players){
   if(!p.row&&p.id!==f.corner?.joiningId||p.id===f.playerId||p.slipUntil>w.time)continue;
   const px=p.x-old.x,py=p.y-old.y,u=(px*dx+py*dy)/l2;
   // Horizontal reach comes from the lean of the body. Strength already
   // contributes to jump height and balance at contact.
   const reach=headReach(p);
   const margin=reach*reach-(px-dx*u)**2-(py-dy*u)**2;
   if(margin<0)continue;
   const span=Math.sqrt(margin/l2),ceiling=headCeiling(p);
   const start=Math.max(lo,u-span,(old.z-ceiling)/drop),end=Math.min(hi,u+span);
   if(start>end)continue;
   if(!nearby)nearby=[];
   for(const q of nearby){
    if(p.side===q.p.side)continue;
    const left=Math.max(start,q.start),right=Math.min(end,q.end);
    if(left>right)continue;
    const t=clamp((u+q.u)*.5,left,right);
    if(best&&t>=best.t)continue;
    const x=old.x+dx*t,y=old.y+dy*t;
    const timing=r=>{
     const ax=x-r.x,ay=y-r.y,d=Math.hypot(ax,ay);
     const approach=(ax*r.vx+ay*r.vy)/Math.max(.35,d);
     return eliteSkill(r.physical+proc(w,r,"aerial",4))*.006+(r.heightCm-179)*.009+r.fatigue*.002+
      clamp(approach,-5,5)*.036-d*.68+
      (f.corner?clamp(approach,-2,3)*.023-Math.abs(ax*r.vy-ay*r.vx)*.012:0);
    };
    const winner=timing(p)>timing(q.p)?p:q.p,rival=winner===p?q.p:p;
    const hit=winner.airHit;
    const collision=hit?.time===w.time&&hit.other===rival.id?hit.normal:
     Math.hypot(winner.vx-rival.vx,winner.vy-rival.vy);
    const stumble=collision>4.6+(rival.physical-winner.physical)*.045&&distance(winner,rival)<1.35;
    best={t,winner,duel:{stumble,rivalId:rival.id,yaw:Math.atan2(x-rival.x,y-rival.y)}};
   }
   nearby.push({p,start,end,u});
  }
  return best;
 }
 // Head a defensive ball away from the goalmouth, or glance a dropping
 // clearance into space. Record the touch at the crown, never at a foot.
 function glance(w,f,p,duel,height){
  const b=w.ball,clear=p.side!==f.side&&depth(p,p.dir)<25;
  const lane=Math.abs(b.y-34)>1?Math.sign(b.y-34):Math.sign(-b.vy)||1;
  const vx=p.dir*(clear?11:6),vy=lane*(clear?8:3.4)+clamp(b.vy*.15,-1.8,1.8);
  const point={x:b.x,y:b.y};
  if(f.kind==="pass"){if(p.side===f.side)completed(w,f,p);else count(w,p.side,"interceptions");}
  w.receipt=null;w.lastPass=null;
  if(duel.rivalId&&(!clear||depth(p,p.dir)>12)){
   // Nod to a free teammate within a single descending flight.
   let mate,best=Infinity;
   for(const q of w.players){
    if(!q.active||q.side!==p.side||!q.row||q===p||q.slipUntil>w.time)continue;
    const gap=distance(q,b),forward=(q.x-b.x)*p.dir;
    if(gap<2.7||gap>12||forward<(clear?3:-5)||w.players.some(o=>o.active&&o.side!==p.side&&distance(o,q)<2))continue;
    const cost=gap-forward*.33;
    if(cost<best){mate=q;best=cost;}
   }
   if(mate){
    const t=clamp(distance(mate,b)/11,.48,1.04);
    const target={x:clamp(mate.x+mate.vx*t*.6,1,W-1),y:clamp(mate.y+mate.vy*t*.6,1,H-1)};
    kick(w,p,target,"pass",null,{header:true,origin:point,startHeight:height,receiver:mate.id,travelTime:t});
    b.vx=(target.x-b.x)/t;b.vy=(target.y-b.y)/t;b.vz=4.9*t+(.48-height)/t;
    skillMotion(w,p,"aerial",.48,Math.sign(mate.y-p.y)*p.dir);
    w.lastStrike.aerial=duel;w.lastStrike.relay=true;w.phase="헤더 연결";return;
   }
  }
  b.flight={kind:clear?"clearance":"loose",side:p.side,playerId:p.id,age:0,
   origin:point,passLine:passLine(w.players,p,point),second:!clear};
  if(clear)breakFromSet(w,p);
  if(p.row)skillMotion(w,p,"aerial",.48,lane*p.dir);
  if(f.corner&&clear){b.flight.cornerReturn=f.side;b.flight.returnSource=f.restart;}
  b.z=height;b.vx=vx;b.vy=vy;b.vz=clear?3.7:1.15;b.side=p.side;
  w.lastStrike={kind:b.flight.kind,time:w.time,playerId:p.id,aerial:duel,
   x:b.x/W,y:b.y/H,height,yaw:Math.atan2(vx,vy)};
  w.phase=clear?"헤더 클리어링":"경합 · 세컨드볼";
 }
 function resolveShot(w,flight,type,keeper,minute,events,substep,point){
  // A swept contact can land exactly at the first instant of a minute.
  // Keep it in that minute's open-left interval for the live event cursor.
  const at=clamp(substep/STEPS,1e-6,1);
  const e={minute,side:flight.side,type,playerId:flight.playerId,playerName:flight.playerName,keeperId:keeper?.id||flight.keeperId,xg:flight.xg,assistId:type==="goal"?flight.assistId||null:null,curl:flight.curl||0,chance:flight.chance||"open-play",origin:{x:flight.origin.x/W,y:flight.origin.y/H},end:{x:point.x/W,y:point.y/H},at};
  if(flight.pkSide)e.pkSide=flight.pkSide;
  if(flight.foot&&flight.curl)e.foot=flight.foot;
  if(flight.side==="home"&&(type==="save"||type==="goal"))w.homeChance=w.time;
  if(type==="goal"){
   const score=w.score||{home:0,away:0};
   w.score={...score,[flight.side]:score[flight.side]+1};
   const repeat=w.lastGoal?.side===flight.side&&w.time-w.lastGoal.time<=65;
   w.lastGoal={side:flight.side,time:w.time,minute,repeat};
   refreshSituation(w,minute,w.players);
  }
  if(flight.shotContext)e.shotContext=flight.shotContext;
  if(flight.turnover)e.turnover=flight.turnover;
  if(flight.shotSkill)e.shotSkill=flight.shotSkill;
  if(flight.afterDribble)e.afterDribble=true;
  if(flight.farDrive)e.farDrive=true;
  if(flight.flying)e.flying=true;
  if(flight.style)e.style=flight.style;
  if(flight.secondEffort)e.secondEffort=true;
  if(flight.halfVolley)e.halfVolley=true;
  if(flight.fromFreeKick){e.fromFreeKick=true;e.setPieceId=e.decisionId=flight.decisionId;}
  if(flight.volley){e.volley=true;e.origin.height=flight.startHeight*4;}
  if(flight.chip){
   e.chip=true;
   if(type!=="save"&&flight.overhead){
    const elapsed=flight.age-(Math.ceil(substep)-substep)*DT;
    e.overhead={...flight.overhead,before:Math.max(0,elapsed-flight.overhead.age)};
   }
  }
  if(flight.header){
   e.header=true;e.cross=flight.delivery==="cross";e.origin.height=flight.startHeight*4;
   e.delivery=flight.delivery;
   if(e.cross)e.crosserId=flight.assistId;
  }
  if(flight.restart){e.restart=flight.restart;e.decisionId=flight.decisionId;e.offenderId=flight.offenderId;}
  if(type==="miss"&&point.x>0&&point.x<W&&point.y>0&&point.y<H)e.blocked=true;events.push(e);w.phase=type==="goal"?"GOAL!":type==="save"?"골키퍼 선방":"슈팅 종료";
 }
 // In a clear lane the striker must finish instead of recycling possession.
 function chanceFor(p,opponents){
  const g=goal(p.dir),d=distance(p,g),forward=W-depth(p,p.dir),dy=Math.abs(p.y-34),vx=g.x-p.x,vy=g.y-p.y,l2=Math.max(1,vx*vx+vy*vy);
  const defenders=opponents.filter(o=>o.row>0),lane=defenders.filter(o=>{const u=((o.x-p.x)*vx+(o.y-p.y)*vy)/l2;return u>-.04&&u<1.02&&Math.hypot(o.x-p.x-u*vx,o.y-p.y-u*vy)<3.05+u*1.45;});
  const close=nearest(defenders,p),pressure=close?distance(close,p):25;
  // A defender chasing from behind can tackle, but cannot block a shot
  // through an open lane. Commit to the run before entering finishing range.
  // A shoulder-to-shoulder chase is not cover. Project the defender
  // onto the actual line of the finish, excluding runners already beaten.
  const channel=p.row>0&&d<24&&dy<10&&forward>1.5&&defenders.every(o=>{
   const dx=o.x-p.x,oy=o.y-p.y,u=(dx*vx+oy*vy)/l2;
   return dx*p.dir<-.25||u<0||u>1.04||Math.hypot(dx-u*vx,oy-u*vy)>1.85+.75*u;
  });
  const through=p.row>0&&forward<29&&dy<12&&d<30&&lane.every(o=>depth(o,p.dir)<depth(p,p.dir)-.35)&&
   defenders.every(o=>depth(o,p.dir)<depth(p,p.dir)-.35||distance(p,o)>3.4);
  const one=p.row>0&&forward<18&&dy<11&&d<19&&through&&pressure>2;
  return {d,forward,dy,pressure,one,through:through||channel,clear:!lane.length,keeper:opponents.find(o=>o.row===0)};
 }
 // A foot finish needs a run-in, not a single frame of positive velocity
 // immediately after a stop or a turn. Test the intended line again after
 // choosing the actual shot direction, including the player's aiming error.
 function strideAligned(p,dx,dy,alignment=.20){
  const vx=p.vx,vy=p.vy,speed2=vx*vx+vy*vy,dot=vx*dx+vy*dy;
  return vx*p.dir>=0&&speed2>=.81&&dot>0&&dot*dot>=alignment*speed2*(dx*dx+dy*dy);
 }
 function needsTurn(p){
  // A tactical preview may supply positions only. Live players always
  // carry both velocity components and their previous four steps.
  if(p.vx==null&&p.vy==null)return false;
  return (p.runIn??4)<4||!strideAligned(p,goal(p.dir).x-p.x,34-p.y);
 }
 // Read local numbers once, before either side moves. Count only
 // runners in support and opponents still able to defend this channel.
 function readBreak(w,p,mates,opp){
  const d=p.dir,x=depth(p,d);
  if(x<60||x>100||!p.row||Math.abs(p.y-34)>26||
     !(p.vx*d>1.65||w.counter?.side===p.side&&w.time<w.counter.until))return;
  const backs=opp.filter(o=>o.row&&depth(o,d)>=x-1.2&&Math.abs(o.y-34)<24);
  if(!backs.length||backs.length>2)return;
  const line=Math.max(x,secondDefender(w.players,p.side,d));
  const runs=mates.filter(q=>q!==p&&front(q)&&depth(q,d)>=x-7&&depth(q,d)<=line&&
    q.vx*d>-.5&&Math.abs(q.y-34)<23&&distance(p,q)<29);
  if(runs.length!==backs.length)return;
  const runner=runs.length===1||distance(runs[0],goal(d))<distance(runs[1],goal(d))?runs[0]:runs[1];
  const stopper=backs.length===1||distance(backs[0],p)<distance(backs[1],p)?backs[0]:backs[1];
  const cover=backs.find(o=>o!==stopper)||opp.find(o=>o.row&&o!==stopper&&depth(o,d)<x&&
    depth(o,d)>x-6&&o.vx*d>1.8&&distance(o,runner)<12);
  // Protect the goal first. The spare defender cuts across the expected
  // pass; a lone defender delays the carrier without abandoning the goal.
  const screen=cover||stopper;
  const u=cover?.65:.28;
  const laneX=lerp(x,depth(runner,d)+runner.vx*d*.56,u);
  const laneY=lerp(p.y,runner.y+runner.vy*.48,u);
  return {runs,screen,size:backs.length+1,
   x:fx(clamp(Math.max(x+(cover?1.25:2.3),laneX),x,102),d),
   y:clamp(lerp(laneY,34,cover?.06:.22),4,H-4)};
 }
 function settlingBreak(w,c){
  // The last defender can catch up while the striker plants. Retain
  // the placement for one stride unless the actual shooting lane closes.
  return w.time<w.breakUntil&&c.forward>0&&c.d<19.5&&c.dy<12&&c.pressure>1.1&&(c.through||c.clear);
 }
 // A single read per possession. A committed keeper can still win the
 // next touch; the usual tackle, collision and offside rules stay live.
 function takeKeeperOn(w,p,c,opp){
  const g=c.keeper;
  if(!g)return false;
  const gap=c.forward-depth(g,g.dir);
  if(w.keeperCut?.id===p.id){
   const age=w.time-w.keeperCut.time;
   if(age<1.12&&gap>-.35&&Math.abs(g.y-p.y)<2.8&&c.pressure>1.5){
    w.phase="골키퍼 제치기";return true;
   }
   return false;
  }
  if(!c.one||p.hold<.2||c.pressure<3.4||c.dy>7||p.vx*p.dir<1.6||
     depth(g,g.dir)<3.5||g.vx*g.dir<.75||gap<2.8||gap>8||Math.abs(g.y-p.y)>3.1)return false;
  const side=Math.sign(p.y-g.y-g.vy*.32)||Math.sign(34-p.y)||p.dir;
  const y=p.y+side*3.8;
  if(Math.abs(y-34)>10||opp.some(q=>q.row&&Math.hypot(q.x-p.x-p.dir*3,q.y-y)<3.6))return false;
  const roll=hash(p.id+"cut"+Math.round((w.time-p.hold)*10));
  if(roll>clamp(.42+skillDelta(p.dribble,g.reflexes)*.005+(gap<6?.12:0),.14,.55))return false;
  w.keeperCut={id:p.id,time:w.time,y};
  p.duel=null;p.burstUntil=p.hold+.55;p.burstStart=p.hold;p.burstSide=side;
  const touch=foot(p);
  p.firstTouch={dx:touch.x-p.x,dy:touch.y-p.y,open:side*.52,push:p.dir*.12,duration:.44,start:p.hold};
  w.phase="골키퍼 제치기";return true;
 }
 function finishBreak(w,p,opp,c,plan,rng){
  if(p.hold<.2||c.d>35||p.duel||needsTurn(p))return false;
  const d=p.dir,net=goal(d);
  // Compare the angle between the posts at each possible strike point.
  const view=q=>Math.atan2(7.32*(W-depth(q,d)),distance(q,net)**2-3.66**2);
  const three=plan.size===3;
  // Take an open central shot before asking the next runner for a pass.
  const clean=c.clear&&c.dy<(three?10:8)&&c.d<(three?19:17);
  const recent=three&&w.lastPass?.to===p.id&&w.time-w.lastPass.time<1.25;
  if(!clean&&c.d>8){
   let best,value=three?(recent?.26:.145):.065;
   for(const q of plan.runs){
    if(recent&&w.lastPass.from===q.id&&c.pressure>1.7)continue;
    const len=distance(q,p);
    if(len<5||len>25||depth(q,d)>Math.max(depth(p,d),secondDefender(w.players,p.side,d)))continue;
    const t=clamp(arrival(len,w.ball.decay),.32,1.55);
    const point={x:fx(clamp(depth(q,d)+q.vx*d*t*.84,1,101),d),y:clamp(q.y+q.vy*t*.8,3,H-3)};
    const gain=depth(point,d)-depth(p,d),dx=point.x-p.x,dy=point.y-p.y;
    if(gain< -4||distance(point,net)>26||Math.abs(point.y-34)>15)continue;
    let clearance=30,space=30;
    for(const o of opp){
     const u=clamp(((o.x-p.x)*dx+(o.y-p.y)*dy)/Math.max(1,dx*dx+dy*dy),.08,1);
     const lead=Math.min(.68,u*t);
     clearance=Math.min(clearance,Math.hypot(o.x+o.vx*lead-p.x-u*dx,o.y+o.vy*lead-p.y-u*dy));
     space=Math.min(space,Math.hypot(o.x+o.vx*Math.min(.72,t)-point.x,o.y+o.vy*Math.min(.72,t)-point.y));
    }
    if(clearance<2.15||space<2.7)continue;
    const merit=view(point)-view(p)+(c.clear?0:.17)+gain*.012-len*.004;
    if(merit>value){value=merit;best={q,len,point,gain,clearance,space};}
   }
   if(best){
    executePass(w,p,best,rng,"역습 · 공간 패스");
    w.lastStrike.numbers=plan.size;return true;
   }
  }
  // Use the free stride to draw the centre back out, then reassess.
  if(three&&c.d>=19&&c.dy<14&&c.pressure>3.2&&p.hold<1.25&&p.vx*d>1.5){
   w.phase="역습 · 전진 돌파";return true;
  }
  if(clean&&shouldShoot(p,c,w.time,rng)){
   if(shoot(w,p,opp,rng))w.lastStrike.numbers=plan.size;
   return true;
  }
  return false;
 }
 function surpriseShot(w,p,c,mates,opps,rng){
  if(affinity(p,"distance")<.38&&p.shoot<83||p.row<2||p.shoot<69||p.fatigue<48||p.hold<.32||p.hold>1.45||
     c.through&&c.d<24||c.one||c.d<20||c.d>27.3||c.dy>14||c.pressure<3.2||
     mentality(p.tactic)<0||needsTurn(p)||p.duel?.duration||w.time-p.lastShot<4||
     w.time-(w.lastSurprise??-20)<5)return false;
  // A long-range shooter can see one side of goal even when the wider
  // central finishing corridor is occupied. Require a genuine narrow lane
  // to one post, and prefer carrying a clean close break.
  const open=c.clear||[-2.5,2.5].some(offset=>{
   const dx=goal(p.dir).x-p.x,dy=34+offset-p.y,l2=dx*dx+dy*dy;
   return !opps.some(o=>{if(!o.row)return false;const u=((o.x-p.x)*dx+(o.y-p.y)*dy)/l2;
    return u>0&&u<1&&Math.hypot(o.x-p.x-u*dx,o.y-p.y-u*dy)<1.35+u*.45;});
  });
  if(!open||!styleRead(p,"distance")||styleRoll(w,p,"distance")>(.20+affinity(p,"distance")*.44)*(c.through?.65:1))return false;
  const better=passChoice(p,mates,opps,()=>.5,w,a=>front(a.q)&&a.gain>5&&a.len<24&&
   a.space>4&&a.clearance>3&&distance(a.point,goal(p.dir))<15);
  if(better)return false;
  if(!shoot(w,p,opps,rng))return false;
  recordSurprise(w,p,distance(w.ball,goal(p.dir)));return true;
 }
 function recordSurprise(w,p,range){
  if(w.lastStrike.style==="surpriseShots")return;
  w.lastSurprise=w.time;w.lastStrike.style="surpriseShots";w.ball.flight.style="surpriseShots";
  styleEvent(w,p,"surpriseShots",{distance:range});w.phase="기습 중거리 슈팅";
 }
 function shouldShoot(p,c,time,rng){
  const clearShot=c.one||c.clear&&c.d<19&&c.dy<20;
  if(p.row<=0||c.forward>=28||c.d>28||c.dy>=23)return false;
  // Let the supporting foot turn into the strike before releasing it.
  if(needsTurn(p))return false;
  const ment=mentality(p.tactic),cooldown=2.0+Math.min(2.4,p.shotCount*.15)+(ment===2?-.3:ment===-2?.45:0);
  // Strike on the first controlled touch in the goalmouth, even on a
  // rebound. A blocked shot further out still respects the recovery time.
  if(c.forward<10&&c.dy<7)return p.hold>.15;
  if(!c.one&&c.through&&c.d>17.5&&c.pressure>4&&c.keeper&&distance(p,c.keeper)>10&&p.hold<.85)return false;
  if(clearShot||c.through&&c.d<16)return p.hold>.19;
  if(c.through)return false;
  // An unmarked shooter just outside the box can bend one around
  // a wide covering defender after planting the support foot.
  if(c.d>=21&&c.d<24&&c.dy>=10&&c.dy<15&&c.clear&&c.pressure>4&&p.shoot>=72&&p.hold>.48&&time-p.lastShot>cooldown)return true;
  if(p.hold<=.37||time-p.lastShot<=cooldown)return false;
  // Outside ordinary finishing distance, only a genuinely open, central
  // opportunity for a strong shooter can justify a rare speculative effort.
  if(ment<0&&!c.clear&&c.d>21+ment&&c.pressure>3&&p.hold<1.35)return false;
  if(ment>0&&c.d>22&&c.d<=26&&c.dy<13&&c.clear&&p.hold>.55&&c.pressure>3&&rng()<rate(.24*ment))return true;
  if(c.d>24)return c.clear&&c.dy<12&&c.pressure>4.5&&(p.shoot??65)>=75&&p.hold>.65&&rng()<rate(clamp(.17+skillDelta(p.shoot)*.006,.10,.32));
  if(c.d>20&&!c.clear&&c.pressure<3.4)return false;
  return c.d<(20+ment*1.25)||c.pressure<5||p.hold>(.85-ment*.10)||rng()<rate(.23+ment*.04);
 }
 // A high boot needs a free landing zone. Never scissor into the other
 // player's heading challenge, or let a keeper kick during a box duel.
 function acrobaticFinish(w,p,c,f,height){
  if(!p.row||c.d<4||c.d>=18||c.dy>10||height<.78||height>1.89||
     c.pressure<2||w.ball.vz>0||f.age<.5||Math.hypot(p.vx,p.vy)>5.4||
     w.players.some(q=>q!==p&&q.active&&distance(q,w.ball)<1.62))return;
  // A ball dropping back over a runner invites an overhead finish.
  // A lower ball arriving across the body invites a sideways volley.
  const overhead=height>=1.31&&(height>1.49||p.vx*p.dir<.45||w.ball.vx*p.dir<0);
  const key=overhead?"bicycle":"scissorsKick";
  const chance=(p.skills?.includes(key)?.69:overhead?.15:.23)+skillDelta(p.shoot)*.003;
  if(hash(p.id+"|air|"+p.mental.form+"|"+w.time)<chance)return key;
 }
 function shoot(w,p,opponents,rng,set=null,afterDribble=false,contact=null){
  const c=chanceFor(p,opponents),pk=set?.kind==="penalty",fk=set?.kind==="freekick",header=set?.header===true,corner=set?.kind==="corner",one=!set&&(c.one||settlingBreak(w,c)),g=c.keeper,origin=set?.point||contact||foot(p);
  const d=distance(origin,goal(p.dir)),dy=Math.abs(origin.y-34),quality=pk?clamp(.76+(p.shoot-(g?.keeper??65))*.002,.66,.87):fk?clamp(.08+(p.shoot-60)*.0015+(30-d)*.003,.055,.23):header?clamp(.07+(p.physical-55)*.002+(18-d)*.005,.04,.29):
   clamp((.031+.275*Math.exp(-d/15))*(.79+p.shoot/145)*(c.pressure<3&&!one?.72:1)*(1-dy/73)*(one?1.19:1),.025,.76);
  // Finish toward the larger exposed side of goal; skill and pressure control
  // dispersion. The keeper must still intercept the actual moving ball.
  const long=!set&&!one&&d>=20;
  // The technique choice uses a local roll. The accuracy, keeper
  // reaction and continuation of play retain the match's random stream.
  const shapeRoll=hash(p.id+"|shape|"+p.mental.form+"|"+w.time);
  // Facing +X, the right boot sits on +Y of the pitch. Its inside can
  // send a ball out right before the spin takes it left. The same arc
  // with the outside of the boot requires the opposite foot.
  const flank=Math.sign(origin.y-34),strong=strongSide(p);
  const outside=!set&&!one&&d>9&&dy>3&&c.pressure>1.45&&(!strong||strong===-flank)&&
   shapeRoll<(p.skills?.includes("outsideShot")?.72:.19);
  const knuckle=!outside&&long&&c.pressure>1.8&&dy<12&&
   shapeRoll>1-(p.skills?.includes("knuckle")?.65:.14);
  const special=set?.acrobatic||(outside?"outsideShot":knuckle?"knuckle":null);
  const shotKey=pk?"penalty":fk?"freeKick":header?(p.row?"header":"lastCorner"):special&&p.skills?.includes(special)?special:set?.volley?"volley":
   w.time-(w.lastParry??-10)<=2.5&&p.skills?.includes("rebound")?"rebound":one?"finish":dy>8&&dy>c.forward*.68&&p.skills?.includes("tight")?"tight":!set&&d>=18?"distance":null;
  const bonus=shotKey&&p.skills?.includes(shotKey)?(["distance","finish","penalty"].includes(shotKey)?3:4):0;
  const storyShot=pk?0:root.FIFOSPlayerTraits?.action(p,"shot",header?"header":set?.volley?"volley":d>=18?"long":one||d<12?"close":dy>3?"curl":"normal",bonus)??0;
  const accuracy=pk?p.shoot+bonus:finishSkill(p.shoot+bonus+(header?0:storyShot)),airAccuracy=eliteSkill(p.physical+(header?bonus+storyShot:0));
  const projected=g?(g.y-34)+(g.vy||0)*.12-(origin.y-34)*depth(g,g.dir)/Math.max(2,c.forward):0;
  // Cutting in on the instep gives a longer path to the far corner.
  // If the keeper already covers it, leave the near post available.
  const insideBoot=!set&&!one&&dy>5&&strong===flank&&c.clear&&c.pressure>2.4;
  // A free shot just inside 20 m should not scatter more than twice as
  // much as the same shot from one step farther back. Blend the planted
  // approach into the distance technique, preserving pressure and weak foot.
  const clearSpread=lerp(.62,.30,ease((d-15)/5));
  const sign=Math.abs(projected)>(insideBoot?.82:.32)?-Math.sign(projected):c.dy>2?-Math.sign(origin.y-34):rng()<.5?-1:1,
   aim=34+sign*(pk?2.3+rng()*.55:one?1.85+rng()*.85:1.45+rng()*1.35),
   error=(rng()+rng()-1)*mentalFor(p,w,c.pressure,pk?1:one?.75:fk?.45:.15).error*(pk?2.35+(80-accuracy)*.035:one?7.0+(82-accuracy)*.10+d*.10:fk?6.6+(80-accuracy)*.10+d*.08:header?10.6+(85-airAccuracy)*.12+d*.14:9.5+(85-accuracy)*.13+d*.14+(c.pressure<3?2.0:0)),
   spread=one?clamp(.43+(80-accuracy)*.003+(c.pressure<3?.06:0),.29,.55):insideBoot?Math.min(.48,clearSpread):long?(c.clear?.30:.42):fk?clamp(.54+(d-24)*.009,.48,.63):!set&&c.clear?clearSpread:0,
   point={x:p.dir>0?W:0,y:aim+error*(!set&&weakFootPressure(w,p)?1+.08*(root.FIFOSPlayerTraits?.weakFoot(p)??1):1)*(spread?spread*w.dispersion:pk?1:w.dispersion*(header?1.38-(airAccuracy-75)*.008:(1.43-(accuracy-75)*.006)))};
  // An unguarded tap-in needs a compact push, not a full-power drive.
  const sitter=!pk&&!fk&&!header&&c.clear&&c.forward<8&&dy<5&&c.pressure>1.6;
  // A specialist with room to plant can pick out the exposed corner.
  // Narrow the scatter around the chosen post before flight, without
  // clamping the result into goal or changing the separate breakaway model.
  if(!set&&!one&&!sitter&&p.shoot>82){
   const control=clamp((p.shoot-82)/17,0,1)*clamp((c.pressure-1.2)/2.4,0,1)*
    (c.clear?1:.55)*clamp((28-d)/8,0,1);
   const target=34+sign*clamp(2.78-Math.abs(projected)*.18,1.95,2.78);
   point.y=lerp(point.y,target,.33*control);
  }
  if(one&&!sitter){
   // A settled runner can place the ball inside the far post. Retain
   // more scatter under pressure and from narrow angles.
   const settled=clamp((c.pressure-2)/3,0,1)*clamp((10-dy)/5,0,1);
   // Allow for the keeper committing laterally. Once rounded, play
   // towards the middle instead of aiming at a post in an empty net.
   const rounded=!g||depth(g,g.dir)>c.forward+.2;
   // A keeper rushing straight at a central striker leaves less time
   // to open the hips. Preserve a blocking chance with the trailing leg.
   const rushedByKeeper=g&&depth(g,g.dir)>4&&g.vx*g.dir>1&&dy<5;
   const inside=rounded?.8:rushedByKeeper?clamp(2.82+.18*settled-Math.abs(projected)*.12,1.8,2.91):clamp(2.96+.13*settled-Math.abs(projected)*.13,1.86,3.06);
   const placed=sign*inside+error*spread*w.dispersion*(rushedByKeeper?.30-.025*settled:.255-.03*settled);
   // Keep composed finishes on the exposed side when the keeper commits.
   // Lateral error can still beat the post from tight or pressured angles.
   const margin=clamp((Math.abs(projected)-.35)/1.5,0,1);
   const placedSide=sign*clamp(sign*placed,1.28,3.24);
   const finish=rounded?clamp(placed,-2,2):lerp(placed,placedSide,margin*settled);
   // A rushed finish may still miss, but avoid aiming several metres
   // wide or cutting back through a committed keeper on a clean break.
   const rushed=sign*(point.y-34);
   const target=lerp(rushed,sign*finish,rounded?1:.94+.06*settled);
   const outer=target>3.05?3.05+(target-3.05)*(rushedByKeeper?.66:.47):target;
   point.y=34+sign*clamp(outer,rounded?-2:margin*.75,4.25);
  }else if(!set&&!one&&!sitter&&d<19){
   // Keep mishits outside the post without sending a close effort
   // back across the runner towards the corner flag.
   const offset=point.y-34;
   if(Math.abs(offset)>4.5)point.y=34+Math.sign(offset)*(4.5+Math.min(2,(Math.abs(offset)-4.5)*.3));
  }
  if(sitter){
   const open=!g||depth(g,g.dir)>c.forward+.2||Math.abs(projected)>3.4;
   point.y=34+sign*(open?.65:2.32)+clamp(error*.16,-1,1);
  }
  // On a controlled rebound, pass the ball past the recovering body.
  // The shot still has to clear any defender, the keeper and the line.
  const followUp=!set&&g&&w.parry?.id===g.id&&w.time-w.parry.time<2.15&&
   c.forward>1&&c.forward<15&&dy<9&&c.pressure>1.25;
  if(followUp){
   const outside=Math.abs(projected)>.15?-Math.sign(projected):sign;
   // Check the shooting lane against the next step of a closing defender.
   const openSide=side=>!opponents.some(q=>{
    if(!q.active||!q.row)return false;
    const ahead=(q.x-origin.x)*p.dir;
    if(ahead<=0||ahead>=c.forward)return false;
    const t=Math.min(.38,ahead/24);
    return Math.abs(q.y+q.vy*t-lerp(origin.y,34+side*2.3,ahead/c.forward))<.72;
   });
   const lane=!openSide(outside)&&openSide(-outside)&&Math.abs(projected)<1.35?-outside:outside;
   const rushed=p.hold<.36&&p.spillAt!=null;
   const aim=34+lane*clamp((rushed?1.98:2.55)-Math.abs(projected)*.28,1.15,2.55);
   point.y=aim+error*clamp(.24+(78-accuracy)*.003+(c.pressure<2.2?.09:0),.16,.42);
  }
  // Chip only over a keeper who has actually left the line. A runner
  // too close to lift the ball, or already around the keeper, slots it.
  const out=g?depth(g,g.dir):0,gap=W-depth(origin,p.dir)-out;
  const advancing=g?clamp(g.vx*g.dir/5,0,1):0;
  const chip=one&&!w.keeperCut&&!followUp&&!sitter&&out>4.1&&gap>3.9&&gap<13&&dy<8&&Math.abs(projected)<2.55&&
   c.pressure>2.6&&rng()<clamp(.16+(out-5)*.031+advancing*.19+skillDelta(accuracy)*.003,.1,.48)+(p.skills?.includes("chip")?.21:0);
  if(chip)point.y=34+clamp(sign*.85+error*.42*w.dispersion,-4.2,4.2);
  // Redirect a falling ball with a planted support foot, even across
  // the run. Do not require the four-step straight sprint of a ground shot.
  if(set?.volley)point.y=34+sign*1.95+error*w.dispersion*clamp(.53+(75-accuracy)*.004+(c.pressure<2?.14:0),.42,.8);
  if(header&&c.pressure<1.65)point.y=34+(point.y-34)*1.10;
  if(!pk&&!one&&!sitter&&w.eliteLeague){point.y=34+(point.y-34)*1.10;}
  if(!pk&&!fk&&!header&&!set?.volley&&(needsTurn(p)||!strideAligned(p,point.x-origin.x,point.y-origin.y,one?.28:.48))){
   p.tx=goal(p.dir).x;p.ty=34;w.phase="슈팅 준비";return false;
  }
  // Drive across goal after a sustained run. Preserve the aiming error
  // and avoid shooting back into a goalkeeper already guarding that post.
  const farDrive=!special&&!set&&!chip&&!sitter&&!followUp&&d>8&&d<20&&dy>4.5&&dy<14&&
   (afterDribble||p.hold>.78||p.drive>.12)&&p.vx*p.dir>2.6&&c.clear&&
   Math.sign(origin.y-34)*projected>-.55&&sign*(origin.y-34)<0;
  if(farDrive)point.y+=sign*clamp(2.84-sign*(point.y-34),-.19,.32);
  // A finish may fit two skills. Spend one bonus and record one activation;
  // only apply the later chip or curl bonus if no primary skill matched.
  if(bonus)proc(w,p,shotKey,bonus);
  const cutFinish=w.keeperCut?.id===p.id&&w.time-w.keeperCut.time<1.65;
  const familiarity=clamp((p.shotCount-3)/5,0,1)*clamp((p.shoot-85)/12,0,1);
  // A quick drive under a closing challenge can also come from the
  // ordinary finishing decision. Read the possession before kick resets it.
  const snapShot=!set&&!one&&!afterDribble&&!followUp&&w.ball.owner===p.id&&p.row>=2&&
   d>=18&&d<=27.3&&dy<=14&&p.hold>=.32&&p.hold<=1.45&&c.pressure>=1.25&&c.pressure<=3.2&&
   p.shoot>=69&&p.fatigue>=48&&(affinity(p,"distance")>=.38||p.shoot>=83)&&w.time-(w.lastSurprise??-20)>=5;
  p.shotCount++;p.lastShot=w.time;kick(w,p,point,"shot",rng,{origin,familiarity,shotContext:w.metrics?.network?{distance:Math.round(d*10)/10,pressure:Math.round(c.pressure*10)/10,openLane:!!c.clear,through:!!c.through,keeperDistance:Math.round(out*10)/10,passType:set?.assistId?"delivery":w.lastPass?.to===p.id&&w.time-w.lastPass.time<6?(w.lastPass.wall?"wall":"pass"):null}:undefined,xg:quality,keeperId:g?.id,finish:header?airAccuracy:accuracy,chance:one?"one-on-one":pk?"penalty":fk?"free-kick":header?"header":corner?"corner":"open-play",restart:set?.kind,header,volley:set?.volley,startHeight:set?.height,decisionId:set?.decisionId,offenderId:set?.offenderId,assistId:set?.assistId||(!set&&w.lastPass?.to===p.id&&w.time-w.lastPass.time<6?w.lastPass.from:null)});
  if(p.spillAt!=null&&w.time-p.spillAt<1.5&&!set)
   w.ball.flight.secondEffort=w.lastStrike.secondEffort=true;
  if(cutFinish)w.lastStrike.cutFinish=true;
  if(chip){
   // Solve a soft, descending finish against the same drag and gravity
   // as the flight integrator. A mishit can clear the bar or fall short.
   const b=w.ball,t=clamp(1.29+.026*(d-10),1.25,1.55),decay=Math.pow(.992,DT/.20);
   const speed=(1-decay)/(DT*(1-Math.pow(decay,t/DT)));
   const target=1.53+(rng()+rng()-1)*(2.52-skillDelta(accuracy+(bonus?0:proc(w,p,"chip",4)))*.03);
   b.vx=(point.x-origin.x)*speed;b.vy=(point.y-origin.y)*speed;b.vz=4.9*t+(target-b.z)/t;
   b.flight.chip=w.lastStrike.chip=w.lastStrike.placed=true;
   b.flight.travelTime=t;
  }else if(one||sitter||followUp){
   // Guide close chances with the instep. Shorter backswing, lower flight.
   w.lastStrike.placed=true;
   const ball=w.ball,pace=clamp((followUp?20:18.5)+d*.57+(accuracy-75)*.055,19,29);
   const factor=pace/Math.max(1,Math.hypot(ball.vx,ball.vy));
   ball.vx*=factor;ball.vy*=factor;ball.vz=one&&!followUp?clamp(d*.115,.55,1.72):followUp?clamp(d*.18,.85,2.35):clamp(d*.21,1.1,2.65);
  }
  if(header){
   // Aim a nod down or across the goal. Flight still has to beat the
   // defence, goalkeeper and bar, including any offside review.
   const b=w.ball;
   if(bonus){b.vx*=1.065;b.vy*=1.065;}
   const t=distance(origin,point)/Math.hypot(b.vx,b.vy)*1.015;
   w.lastStrike.pace=Math.hypot(b.vx,b.vy);
   const target=clamp(.75+(rng()+rng()-1)*(1.52-skillDelta(p.physical)*.012),.08,2.65);
   b.vz=clamp((target-b.z)/Math.max(.12,t)+4.9*t,-4.2,4.6);
  }
  if(set?.volley){
   const b=w.ball;
   if(set.acrobatic){
    const pace=set.acrobatic==="bicycle"?.81:.91;
    b.vx*=pace;b.vy*=pace;
   }
   const t=d/Math.hypot(b.vx,b.vy);
   b.vz=clamp(4.9*t+(1.05-b.z)/Math.max(.16,t),set.acrobatic?-3.1:-.8,4.1);
  }
  // Bend around the defender, returning to the original aim at the line.
  const shaped=!set&&!followUp&&!chip&&d>9&&dy>3&&c.pressure>1.45;
  const ordinaryCurl=insideBoot&&d>9|| (afterDribble?shaped&&dy>=4:
   fk||long&&c.pressure>2.4&&rng()<clamp(.49+skillDelta(p.shoot)*.008+(root.FIFOSPlayerTraits?.action(p,"shot","curl")??0)*.018,.27,.72)||
   shaped&&rng()<clamp((!one&&dy>5&&strong===flank?.58:.30)+(p.shoot-70)*.006+(root.FIFOSPlayerTraits?.action(p,"shot","curl")??0)*.018+(c.clear?.09:0)-(one?.13:0)+(!one&&dy>6&&d>13?.12:0),.17,.71));
  const curl=!farDrive&&!knuckle&&(ordinaryCurl||outside||shaped&&p.skills?.includes("curl")&&shapeRoll<.54);
  if(!set&&!chip){
   w.lastStrike.foot=p.preferredFoot==="L"?"L":"R";
   w.lastStrike.longRange=long;
   if(farDrive){
    const b=w.ball,pace=clamp(29+(p.shoot-65)*.11,27,33);
    const gain=pace/Math.max(1,Math.hypot(b.vx,b.vy));
    b.vx*=gain;b.vy*=gain;b.vz=clamp(d*.13,1.1,2.32);
    w.lastStrike.farDrive=b.flight.farDrive=true;
   }
  }
  if(curl){
   // Keep the endpoint fixed. The keeper and the ball use the same bend.
   const technique=clamp((accuracy+(!bonus&&!outside&&!fk?proc(w,p,"curl",4):0)-65)/30,0,1);
   let amount=fk?1.75:long?1.44+.34*technique:clamp(d*(.077+.015*technique),.72,1.52);
   // A regular finesse from the side must bow AWAY from the goal centre
   // before returning to its chosen post. Do not reverse the curve just
   // because the player normally favours the other boot. The mirrored
   // contact animation follows the actual instep; outside-foot kicks,
   // free kicks and short one-on-one finishes retain their own geometry.
   const wideFinesse=!fk&&!outside&&!one&&!set&&dy>3;
   const arc=wideFinesse||outside?flank:strong||(fk||long&&!afterDribble?sign:dy>3?flank:sign);
   if(wideFinesse){
    // Aim the instep outward, not at a fixed lateral displacement.
    // That used to exaggerate shallow shots and force a sharp hook at
    // the start of steep cross-goal efforts. Solve for the departure
    // slope while keeping the chosen post and shot dispersion intact.
    const forward=Math.abs(point.x-origin.x),across=arc*(origin.y-point.y);
    const steep=ease((across/Math.max(.1,forward)-.38)/.53);
    const turn=w.ball.flight.turn=.17+.20*steep;
    const outward=forward*lerp(.218+.054*technique,.12+.026*technique,steep);
    const touchline=arc>0?H-origin.y:origin.y;
    amount=Math.min(Math.max(.065*forward,(outward+across)*(1+turn)/4),Math.max(.3,touchline*.82));
   }
   w.ball.flight.foot=w.lastStrike.foot=arc*p.dir*(outside?-1:1)>0?"R":"L";
   bend(w,arc*amount*(one&&arc!==sign?.35:1));
   // Keep yaw as the original aim for reports. The plant and the
   // follow-through must face the actual departure from the instep.
   const liftOff=4*(wideFinesse?1/(1+w.ball.flight.turn):.82)*w.ball.flight.curl;
   w.lastStrike.launchYaw=Math.atan2(point.x-origin.x,point.y-origin.y+liftOff);
  }
  if(knuckle){
   // Seam orientation is independent of which corner was aimed at. Vary
   // when the wake changes sides without drawing another match RNG value.
   const seam=hash(p.id+"|seam|"+w.attackSeed+"|"+Math.round(w.time/DT));
   w.ball.flight.flutter=(seam<.5?-1:1)*(.29+.11*shapeRoll);
   w.ball.flight.wake=1.54+.26*(seam*2%1);
  }
  const pathLength=curl||knuckle?shotDistances(w.ball.flight).at(-1):distance(origin,point);
  if(fk){
   const b=w.ball,t=pathLength/Math.hypot(b.vx,b.vy)*1.017;
   b.vz=4.9*t+(1.12+rng()*1.14)/t;
  }else if(!set&&!chip&&!one&&!sitter&&!farDrive&&!followUp&&(curl||d>=18)){
   // Match the distance-shot skill at 18 m. Use the actual path to the
   // chosen post, including air drag, to launch from the boot under gravity.
   // Tiny shifts in the boot contact must not redraw the launch height.
   const roll=long?rng():hash(p.id+"|loft|"+w.attackSeed+"|"+Math.round(w.time/DT));
   const b=w.ball,speed=Math.hypot(b.vx,b.vy);
   const low=curl?.07:.17;
   // A placed effort from just outside the box has less pace than
   // a full-power drive. Give it time to turn down near the far post.
   const pace=curl?clamp(speed*.79+(d-18)*.27,21.5,28):
    knuckle||roll<low?speed:speed*lerp(.90,1,clamp((d-18)/6,0,1));
   if(!curl)w.lastStrike.longRange=true;
   b.vx*=pace/speed;b.vy*=pace/speed;
   w.lastStrike.pace=pace;
   const drag=Math.pow(.992,DT/.20);
   const t=DT*Math.log1p(-pathLength*(1-drag)/(pace*DT))/Math.log(drag);
   // Keep some driven efforts low. A high miss can still clear the bar.
   const target=roll<low?.12+.44*roll/low:
    lerp(curl?1.08:.78,2.32,(roll-low)/(1-low))+Math.max(0,roll-.94)*5;
   b.vz=4.9*t+(target-b.z)/t;
   if(roll>=low&&(knuckle||curl)){
    b.flight.dip=knuckle?.24+.14*shapeRoll:clamp(.05*Math.abs(b.flight.curl),.06,.18);
   }
  }
  const situational=pk?"penalty":fk?"freeKick":
   !set&&w.time-(w.lastParry??-10)<=2.5?"rebound":
   !set&&dy>8&&dy>c.forward*.68?"tight":null;
  const style=special||situational||(header?"header":set?.volley?"volley":chip?"chip":curl?"curl":
   one||sitter||followUp?"finish":!pk&&d>=18?"distance":null);
  if(!header&&!curl)w.lastStrike.foot=p.preferredFoot==="L"?"L":"R";
  if(style&&p.row){
   if(set?.acrobatic){
    w.lastStrike.foot=p.preferredFoot==="L"?"L":"R";
    w.shotLanding={id:p.id,at:w.time};
   }
   w.lastStrike.shotSkill=w.ball.flight.shotSkill=style;
   skillMotion(w,p,style,.56,w.lastStrike.foot==="L"?-1:1);
  }
  if(afterDribble){
   w.lastStrike.afterDribble=w.ball.flight.afterDribble=true;
   w.lastPass=null;w.phase=outside?"돌파 후 아웃프런트 슈팅":knuckle?"돌파 후 무회전 슈팅":curl?"돌파 후 감아차기":"돌파 후 슈팅";return true;
  }
  w.lastPass=null;w.phase=set?.volley?"발리 슈팅":!fk&&!long&&w.lastStrike.curl?"감아차기":fk?"직접 프리킥 · 감아차기":long&&curl?"중거리 감아차기":long?"중거리 슈팅":pk?"페널티킥 슈팅":header?"헤더 슈팅":chip?"1대1 칩슛":one?"1대1 슈팅":"슈팅";
  if(snapShot&&(style==="distance"||style==="knuckle"||style==="curl"))recordSurprise(w,p,d);
  if(special)w.phase=({bicycle:"바이시클 킥",scissorsKick:"시저스 킥",outsideShot:"아웃프런트 슈팅",knuckle:"무회전 슈팅"})[special];
  return true;
 }
 // Keep the contact, whistle and setup distinct. Angles use the same
 // x/z convention as kick yaw. The ball and the participants stay at
 // the collision through the referee's decision, even for a red card.
 const whistleSteps=5;
 // A trip needs a moving leg in the runner's path (or a true body impact).
 // Reconstruct the approach before collision response; near-zero movement,
 // parallel shoulder play and a reachable ball are not foul opportunities.
 function foulEvidence(p,o,ball,impact){
  if(!p||!o||!o.row)return null;
  const dx=p.x-o.x,dy=p.y-o.y,space=Math.hypot(dx,dy),gap=distance(o,ball);
  if(space<.1||space>1.50||distance(p,ball)>1.65)return null;
  const h=impact?.id===o.id&&impact.victim===p.id?impact:null;
  const pvx=h?.pvx??p.vx,pvy=h?.pvy??p.vy,ovx=h?.ovx??o.vx,ovy=h?.ovy??o.vy;
  const stride=Math.hypot(ovx,ovy),runner=Math.hypot(pvx,pvy),
   closing=h?.closing??((ovx-pvx)*dx+(ovy-pvy)*dy)/space,
   toward=h?.toward??(ovx*dx+ovy*dy)/space;
  if(stride<1.25||toward<.70||closing<1.45||runner<1.05&&stride<2.9)return null;
  const behind=runner>1.05&&(dx*pvx+dy*pvy)>space*runner*.48;
  const far=gap-space,ballFirst=gap<1.12&&far<-.17&&!behind;
  const parallel=runner>1.05&&(pvx*ovx+pvy*ovy)/(runner*stride)>.76&&
    Math.abs(dx*pvx+dy*pvy)<space*runner*.56&&closing<3.6;
  if(parallel||ballFirst&&!(h&&closing>5.4&&toward>3.1))return null;
  const body=!!h&&h.space<1.19&&closing>1.55;
  const leg=space<=1.46&&closing>1.7&&toward>1.0&&far>.12;
  const pull=space<=1.29&&behind&&runner>2.1&&far>.13&&toward>1.1;
  if(!body&&!leg&&!pull||far<-.04&&closing<4.6)return null;
  const across=runner>1.05?Math.abs(ovx*pvy-ovy*pvx)/(stride*runner):Math.abs(ovy)/stride;
  const slide=!pull&&stride>3.55&&toward>2&&across>.48&&space>1.02;
  return {space,gap,closing,toward,stride,runner,pvx,pvy,ovx,ovy,slide,pull,
   // A higher-speed, late contact is more likely to be whistled.
   load:clamp(.76+(closing-1.45)*.20+Math.max(0,far)*.13,.72,1.85)};
 }
 // One assessment per continuous encounter. Rearm only after the
 // opponents actually separate, or a different player takes possession.
 function freshFoul(w,p,o,opponents,attempt=false){
  const previous=w.foulReads;
  let ids=previous?.victim===p.id?previous.ids:[];
  const separated=id=>{const q=opponents.find(q=>q.id===id);return !q||distance(p,q)>=2.12;};
  if(ids.some(separated))ids=ids.filter(id=>!separated(id));
  const fresh=!ids.includes(o.id);
  if(fresh&&attempt)ids=[...ids,o.id];
  if(previous?.victim!==p.id||ids!==previous.ids)w.foulReads={victim:p.id,ids};
  return fresh;
 }
 function challengePose(w,p,o){
  const yaw=Math.atan2(p.x-o.x,p.y-o.y);
  const victimYaw=Math.hypot(p.vx,p.vy)>.5?Math.atan2(p.vx,p.vy):p.dir*Math.PI/2;
  const speed=Math.hypot(o.vx,o.vy),approach=speed>.35?Math.atan2(o.vx,o.vy):yaw;
  return {id:o.id,victim:p.id,time:w.time,yaw,victimYaw,approach,leadLeft:Math.sin(yaw-approach)>0};
 }
 // Record the approach before pickUp changes the carrier. Only a moving
 // defender cutting across the runner's path can sweep a boot sideways.
 function tackleSpillVelocity(carrier,tackler,dx,dy,closing){
  const gap=Math.max(.001,Math.hypot(dx,dy)),nx=dx/gap,ny=dy/gap;
  const kick=clamp(3+closing*.56,4,8);
  // The ball leaves the contact in pitch coordinates. Carry a small
  // amount of the old roll transverse to the boot, not through it.
  const approach=carrier.vx*nx+carrier.vy*ny;
  const tx=carrier.vx-approach*nx,ty=carrier.vy-approach*ny;
  const shift=clamp(Math.hypot(tx,ty)*.20,0,1.25),len=Math.max(.001,Math.hypot(tx,ty));
  const vx=nx*kick+tx/len*shift,vy=ny*kick+ty/len*shift;
  return {vx,vy};
 }
 function tacklePose(w,p,o,kind,yaw,reach,closing){
  const pose=challengePose(w,p,o),stride=Math.hypot(o.vx,o.vy);
  const approach=stride>.35?Math.atan2(o.vx,o.vy):yaw;
  const cx=Math.cos(pose.victimYaw),cy=-Math.sin(pose.victimYaw);
  const across=(o.vx*cx+o.vy*cy)/Math.max(.01,stride);
  const offset=(p.x-o.x)*cx+(p.y-o.y)*cy;
  const load=ease((stride-.75)/1.55)*ease((closing-.35)/1.3)*ease((reach-.76)/.55);
  const sweep=across*load*ease((Math.sign(across)*offset-.12)/.74);
  const poke=reach>.24;
  const slide=stride>3.55&&closing>1.85&&reach>1.05&&Math.abs(across)>.48&&
   Math.cos(yaw-approach)>.44&&across*offset>.16;
  if(slide)o.slipUntil=w.time+.76;
  const avoid=poke&&kind!=="tackle"?ease((Math.hypot(p.vx,p.vy)-1.15)/2.25)*
   ease((closing-.45)/1.7)*(1-ease((distance(p,o)-1.6)/.65)):0;
  return {...pose,leadLeft:Math.sin(yaw-approach)>0,kind,yaw,reach,closing,foul:false,stride,approach,slide,standing:!slide,sweep:slide?across*load:sweep,avoid,poke,
   ballX:w.ball.x/W,ballY:w.ball.y/H,
   escapeSide:Math.sign(offset||across)||1};
 }
 // The same angle and momentum checks determine reach and the pose.
 // A stationary marker can stop a pass with one boot, never slide.
 function passSlide(p,dx,dy,rx,ry,gap){
  const stride=Math.hypot(p.vx,p.vy),len=Math.hypot(dx,dy);
  return gap>.95&&stride>3.45&&len>.78&&
   Math.abs(p.vx*dy-p.vy*dx)>.5*stride*len&&
   p.vx*rx+p.vy*ry>.38*stride*gap;
 }
 function interceptBoot(w,p,dx,dy,u){
  const b=w.ball,rx=b.x-p.x,ry=b.y-p.y,reach=Math.hypot(rx,ry);
  const yaw=Math.atan2(rx,ry),stride=Math.hypot(p.vx,p.vy);
  const approach=stride>.35?Math.atan2(p.vx,p.vy):yaw,victimYaw=Math.atan2(dx,dy);
  const slide=passSlide(p,dx,dy,rx,ry,reach);
  w.challenge={kind:"tackle",id:p.id,intercept:true,slide,standing:!slide,poke:true,
   time:w.time-(1-u)*DT,ballX:b.x/W,ballY:b.y/H,reach,stride,approach,victimYaw,yaw,
   leadLeft:Math.sin(yaw-approach)>0,sweep:slide?Math.sin(approach-victimYaw):0,
   closing:(rx*p.vx+ry*p.vy)/Math.max(.1,reach),foul:false};
  if(slide)p.slipUntil=w.time+.7;
  skillMotion(w,p,"read",.43,ry*p.dir);
  // Let the ball run out in front of the sliding boot during the glide.
  // Open it across the path of the pass rather than back toward the passer.
  return {duration:slide?.66:.37,push:clamp(p.vx*.085,-.42,.42),open:clamp(p.vy*.085,-.42,.42)};
 }
 function foulMotion(q,hit,age){
  const victim=q.id===hit.victim;
  if(hit.violentConduct){
   // Close to arm's reach, recoil at contact, then step apart. The
   // whistle and removal still follow the ordinary foul clock.
   const travel=t=>victim?.48*ease((t-.2)/.38):
    hit.strikeStep*ease(t/.2)-.26*ease((t-.27)/.38);
   const v=(travel(age)-travel(age-DT))/DT;
   q.vx=Math.sin(hit.yaw)*v;q.vy=Math.cos(hit.yaw)*v;
   q.x=clamp(q.x+q.vx*DT,.65,W-.65);q.y=clamp(q.y+q.vy*DT,.65,H-.65);
   return;
  }
  const angle=victim?hit.victimYaw:hit.checked&&hit.slide?hit.approach:hit.yaw;
  const speed=victim?hit.carry*Math.max(0,1-age/.44):
   hit.checked&&hit.slide?Math.min(5.2,hit.stride)*Math.max(0,1-age/.48):hit.lunge*Math.max(0,1-age/.38);
  if(hit.kind==="keeper"&&hit.penalty){
   // The keeper brakes on his arms while the runner's momentum carries
   // him over the gloves, away from the side of contact.
   const side=(hit.crossHit<0?-1:1)*(1.05+.45*Math.abs(hit.crossHit||0));
   const slip=(victim?-1:1)*side*ease(age/.16)*(1-ease((age-.18)/.33));
   const stride=victim?speed*1.24:Math.min(2.3,speed)*.72;
   q.vx=Math.sin(angle)*stride+Math.cos(hit.victimYaw)*slip;
   q.vy=Math.cos(angle)*stride-Math.sin(hit.victimYaw)*slip;
   q.x=clamp(q.x+q.vx*DT,.65,W-.65);q.y=clamp(q.y+q.vy*DT,.65,H-.65);
   return;
  }
  if(hit.pull){
   // The arm checks the runner's stride. Both bodies follow the run
   // briefly while the defender releases and the runner loses balance.
   const carry=hit.carry*(victim?.84:.75)*Math.max(0,1-age/.38);
   q.vx=Math.sin(hit.victimYaw)*carry;q.vy=Math.cos(hit.victimYaw)*carry;
  }else{
   q.vx=Math.sin(angle)*speed;q.vy=Math.cos(angle)*speed;
   if(victim&&hit.victimCheck){
    const recoil=-hit.crossHit*hit.victimCheck*.95*ease(age/.16)*(1-ease((age-.16)/.27));
    q.vx+=Math.cos(angle)*recoil;q.vy-=Math.sin(angle)*recoil;
   }
  }
  q.x=clamp(q.x+q.vx*DT,.65,W-.65);q.y=clamp(q.y+q.vy*DT,.65,H-.65);
 }
 // Select once at the whistle, before the direct-kick wall is assigned.
 // The two players making contact must finish their own animations.
 function beginProtest(w,players,r){
  const ref=w.official,hit=w.challenge,penalty=r.kind==="penalty";
  const cost=p=>.4*distance(p,ref)+.6*Math.hypot(p.x+p.vx*.44-ref.x-ref.vx*.62,p.y+p.vy*.44-ref.y-ref.vy*.62);
  const near=players.filter(p=>p.active&&p.row&&p.side!==r.side&&p.id!==r.offenderId&&
   p.id!==hit?.victim&&p.id!==r.takerId&&(!r.direct||distance(p,r.point)>9.15))
   .sort((a,b)=>cost(a)-cost(b));
  const pair=(penalty||hit?.card)&&near[1]&&cost(near[1])<9.5;
  const ids=near.slice(0,pair?2:1).map(p=>p.id);
  const duration=ids.length?clamp(.89+cost(near[0])*.09,1.48,r.direct?1.82:2.08):0;
  r.protest={ids,time:w.time,duration,penalty,card:hit?.card||null};
  // Leave enough dead-ball time for a standing foul as well as a fall.
  if(ids.length&&!r.direct)r.left=Math.max(r.left,duration+.20);
 }
 function approachReferee(w,p,r){
  const i=r.protest.ids.indexOf(p.id);
  if(i<0||r.wall?.includes(p.id))return;
  const age=w.time-r.protest.time;
  if(age<.18*i||age>r.protest.duration-.14)return;
  const ref=w.official,dx=p.x-ref.x,dy=p.y-ref.y,d=Math.hypot(dx,dy)||1;
  // Follow the moving official into a braking step. Split the pair onto
  // opposite shoulders and stay clear of the taker and the restart spot.
  const side=r.protest.ids.length===1?0:(i?-1:1)*ease((d-1.65)/1.6);
  const lead=clamp(d*.06,.09,.32);
  let x=ref.x+ref.vx*lead+(1.45*dx-side*.74*dy)/d;
  let y=ref.y+ref.vy*lead+(1.45*dy+side*.74*dx)/d;
  const tx=x-r.point.x,ty=y-r.point.y,len=Math.hypot(tx,ty),clear=r.direct?9.55:3.2;
  if(len<clear){
   const scale=clear/(len||1);
   x=r.point.x+tx*scale;y=r.point.y+ty*scale;
  }
  p.tx=x;p.ty=y;p.think=0;
 }
 function finishContact(w,players,r,rng,minute){
  const hit=w.challenge,age=w.time-hit.time;
  if(age+1e-6>=whistleSteps*DT)w.phase="반칙 · 경기 중단";
  if(age+1e-6<r.foulHold)return;
  delete r.foulHold;
  const defender=players.find(q=>q.id===hit.id);
  if(hit.card==="red"&&defender)defender.active=false;
  Object.assign(w.ball,r.point,{vx:0,vy:0,vz:0,z:0});
  w.phase=hit.penalty?"페널티킥 준비":"프리킥 준비";
  if(r.delivery){setDelivery(w,r,rng,minute);return;}
  if(r.kind==="freekick"&&r.direct){setFreeKick(w,r,players);return;}
  if(!hit.penalty)return;
  const taker=restartTaker(r,players),keeper=players.find(q=>q.side!==r.side&&q.row===0);
  if(taker){taker.x=r.point.x-taker.dir*3.55;taker.y=34+taker.dir*.8;taker.vx=taker.vy=0;}
  if(keeper){keeper.x=fx(.65,keeper.dir);keeper.y=34;keeper.vx=keeper.vy=0;}
 }
 // Judge the lane before a foul stops the carrier. The keeper does not
 // count as covering outfield help. Mirror the geometry after half-time.
 function breakawayFoul(w,p,o){
  const d=p.dir,dx=(p.x-o.x)*d,toGoal=W-depth(p,d),lateral=34-p.y;
  if(!o.row||dx<.48||dx<.58*distance(p,o)||w.ball.owner!==p.id||
     distance(p,w.ball)>1.85||toGoal>32||Math.abs(lateral)>Math.min(13,toGoal*.6+4)||
     p.vx*d<.5||p.vx*d*toGoal+p.vy*lateral<=0)return false;
  return !w.players.some(q=>{
   if(!q.active||!q.row||q.side!==o.side||q.id===o.id)return false;
   const ahead=(q.x-p.x)*d;
   if(ahead<-.2||ahead>toGoal)return false;
   const lane=p.y+lateral*clamp(ahead/Math.max(1,toGoal),0,1);
   return Math.abs(q.y-lane)<2.8+Math.min(3,ahead*.23);
  });
 }
 // A single draw per fixture, independent of the ordinary foul and
 // tackle streams. A selected match waits for genuine close contact.
 function conductMinute(seed){
  const draw=root.FIFOSMatch.rng(seed+"|violent-conduct-v1");
  return draw()<.01?8+Math.floor(draw()*54):0;
 }
 function eligibleStrike(w,minute,index,p,o,incidents){
  if(minute<w.conductMinute||w.addedMinute||w.foulMinute===minute||
   index>STEPS-14||index%STRIDE||p.hold<.2||distance(p,w.ball)>1.45||
   w.time-w.lastFoul<2.8||w.time-w.challenge?.time<.75)return false;
  let losses=0;
  for(const e of incidents)if(e.side===o.side&&(e.type==="red"||e.type==="injury")){
   if(e.playerId===o.id||++losses>=root.FIFOSDiscipline.MAX_REMOVALS)return false;
  }
  return true;
 }
 function whistle(w,p,o,minute,index,rng,incidents,decisions,policy,arm=null,strike=false,evidence=null){
  const at=(index+whistleSteps)/STEPS,side=p.side,opside=o.side,point=arm?{x:arm.x,y:arm.y}:{x:clamp(p.x,1,W-1),y:clamp(p.y,1,H-1)},ad=p.dir,boxDepth=depth(point,ad),inBox=boxDepth>=88.5&&Math.abs(point.y-34)<=20.15,traits=root.FIFOSDiscipline.tendencies(policy),booked=incidents.some(e=>e.playerId===o.id&&e.type==="yellow"),losses=incidents.filter(e=>e.side===opside&&(e.type==="red"||e.type==="injury")&&e.minute<=minute).length,
   severity=arm?1:rng(),warn=clamp((.078+traits.warning*.00090+(inBox?.035:0)+(o.detail.pressing==="high"?.022:0))*(o.storyFoul??1),.065,.24),base={minute,at,side:opside,playerId:o.id,playerName:o.name,foul:true,againstId:p.id,location:{x:point.x/W,y:point.y/H}};
  const gap=Math.max(.1,distance(p,o)),closing=evidence?.closing??((o.vx-p.vx)*(p.x-o.x)+(o.vy-p.vy)*(p.y-o.y))/gap;
  // Resolve a transverse slide or a reaching leg from behind even
  // after body separation has removed part of the closing speed.
  const across=gap<1.4&&Math.hypot(p.vx-o.vx,p.vy-o.vy)>4.5;
  const reaching=closing>.8&&(p.x-o.x)*p.dir>1&&distance(o,w.ball)>1.7;
  const pose=challengePose(w,p,o);
  if(evidence){
   pose.approach=Math.atan2(evidence.ovx,evidence.ovy);
   if(evidence.runner>1.05)pose.victimYaw=Math.atan2(evidence.pvx,evidence.pvy);
   pose.leadLeft=Math.sin(pose.yaw-pose.approach)>0;
  }
  const slide=evidence?evidence.slide:!strike&&!arm&&o.row>0&&Math.hypot(o.vx,o.vy)>3.55&&Math.abs(Math.sin(pose.approach-pose.victimYaw))>.48&&
   (across||Math.cos(pose.approach-pose.yaw)>.44&&(closing>1.4||gap>1.55||reaching));
  const pull=evidence?evidence.pull:!strike&&!arm&&!slide&&o.row>0&&gap<1.26&&Math.hypot(p.vx,p.vy)>1.65&&
   (p.x-o.x)*p.vx+(p.y-o.y)*p.vy>.35&&distance(o,w.ball)>gap+.1;
  const late=!arm&&o.row>0&&distance(o,w.ball)>gap+.36&&closing>1.5;
  const detail={contactAt:index/STEPS,challengeKind:strike?"strike":arm?"handball":o.row===0?"keeper":slide?"slide":"trip",
   offenderId:o.id,offenderName:o.name,victimId:p.id,victimName:p.name,againstId:p.id,
   ...(evidence?{contactEvidence:{closing:evidence.closing,stride:evidence.stride,reach:evidence.space,pull:evidence.pull,slide:evidence.slide}}:{})};
  if(strike){
   detail.violentConduct=true;
   Object.assign(pose,{violentConduct:true,strikeStep:clamp(gap-.82,-.1,.32),victimYaw:pose.yaw});
  }
  let event={...base,type:"foul"};
  const denied=!strike&&!arm&&breakawayFoul(w,p,o);
  const canContest=distance(o,w.ball)<1.28&&Math.abs(o.y-p.y)>.52;
  const dangerous=slide&&late&&!canContest&&closing>5.6&&Math.hypot(o.vx,o.vy)>4.5&&gap<1.72&&severity<.28;
  if(strike)event={...base,type:"red",reason:"direct",games:3};
  else if(dangerous&&losses<root.FIFOSDiscipline.MAX_REMOVALS)event={...base,type:"red",reason:"direct",dangerousPlay:true,games:3};
  else if(denied&&losses<root.FIFOSDiscipline.MAX_REMOVALS&&(!inBox||!canContest))event={...base,type:"red",reason:"direct",deniedBreakaway:true,games:1};
  else if((slide&&closing>3.5||inBox&&!arm&&o.row>0&&!canContest&&gap<1.2&&closing>.5&&
    boxDepth>=94&&Math.abs(point.y-34)<8)&&losses<root.FIFOSDiscipline.MAX_REMOVALS&&severity<.0025+traits.strictness*.000035)event={...base,type:"red",reason:"direct",games:2};
  else if(o.row>0&&(denied||severity<warn*(late?1.38:slide?1.12:.94))){if(booked&&losses<root.FIFOSDiscipline.MAX_REMOVALS)event={...base,type:"red",reason:"second-yellow",games:1};else if(!booked)event={...base,type:"yellow"};}

  incidents.push(event);
  if(event.type==="yellow")refreshDrive(o,incidents,minute);
  w.lastFoul=w.time;w.foulMinute=minute;const team=w.players.filter(q=>q.active&&q.side===side&&q.row>0),
   plan=inBox?"penalty":freeKickPlan(point,ad),direct=plan==="direct",delivery=plan==="delivery",
   taker=designated(team,inBox?"penalty":"freekick")||(inBox?team.slice().sort((a,b)=>b.shoot-a.shoot)[0]:
    direct?team.slice().sort((a,b)=>(b.shoot-distance(b,point)*1.5)-(a.shoot-distance(a,point)*1.5))[0]:
    delivery?team.slice().sort((a,b)=>b.pass-a.pass+(distance(a,point)-distance(b,point))*.4)[0]:nearest(team,point)),
   id=side+"-"+minute+(w.addedMinute?"+ "+w.addedMinute:"")+"-"+index+"-set",common={minute,at,side,decisionId:id,playerId:taker?.id||p.id,playerName:taker?.name||p.name,...detail,location:base.location};
  Object.assign(event,detail,{decisionId:id});
  const review=Math.abs(boxDepth-88.5)<1.6&&Math.abs(point.y-34)<20.2&&rng()<.65||inBox&&rng()<.24;
  if(review)decisions.push({...common,type:"var",subject:"penalty",result:inBox?"confirmed":"overturned"});
  const kind=inBox?"penalty":"freekick",spot=inBox?{x:fx(94,ad),y:34}:point;
  decisions.push({...common,type:kind,direct,...(delivery?{delivery:true}:{})});
  if(arm){
   w.challenge={id:o.id,time:w.time,yaw:Math.atan2(p.x-o.x,p.y-o.y),kind:"handball",arm:arm.side,foul:true,penalty:inBox,decisionId:id};
   restart(w,side,spot,kind,inBox?2.3:direct?2.6:.7,{whistle:w.time+whistleSteps*DT,takerId:taker.id,direct,delivery,decisionId:id,offenderId:o.id,foulHold:.6});
   Object.assign(w.ball,{x:arm.x,y:arm.y,z:arm.height});
   w.phase="핸드볼";return;
  }
  const card=event.type==="yellow"||event.type==="red"?event.type:null;
  // A brush can draw a whistle without toppling either runner. Use the
  // incoming speed across the contact and the victim's balance, not a
  // second random roll, to decide who has to get back up.
  const impact=Math.max(0,closing)+.26*(evidence?.runner??Math.hypot(p.vx,p.vy))+.22*(evidence?Math.hypot(evidence.ovx-evidence.pvx,evidence.ovy-evidence.pvy):Math.hypot(o.vx-p.vx,o.vy-p.vy))+.025*(o.physical-p.physical);
  // A sliding leg at full stretch often glances off the runner. The
  // tackler can go to ground while the runner stays on their feet.
  const threshold=slide?(evidence?3.25:1.4)+Math.max(0,gap-1.2)*2.7:evidence?3.05:1.1;
  const fall=strike||pull||dangerous||denied&&!slide||!o.row&&inBox&&w.keeperCut?.id===p.id||(inBox||slide||direct||!!card)&&impact>threshold||!!evidence&&impact>4.7;
  const victimFall=strike?.9:fall?clamp(.45+impact*.08,.5,1):0,offenderFall=slide||!o.row?clamp(.46+Math.hypot(o.vx,o.vy)*.08,.5,1):0;
  const grounded=fall||offenderFall>0;
  const ballAtFoot={x:w.ball.x,y:w.ball.y};
  const sweep=slide?Math.sin(pose.approach-pose.victimYaw)*ease((gap-.82)/.78):0;
  w.challenge={...pose,dangerous,slide,pull,standing:!!o.row&&!slide,sweep,fall,victimFall,offenderFall,foul:true,penalty:inBox,kind:detail.challengeKind,card,
   ...(evidence?{reach:gap,closing,stride:evidence.stride,checked:true,victimCheck:fall?0:clamp(impact*.16,.35,.85)}:{}),
   crossHit:clamp(Math.sin(Math.atan2(o.x-p.x,o.y-p.y)-(Math.hypot(p.vx,p.vy)>.5?Math.atan2(p.vx,p.vy):p.dir*Math.PI/2)),-1,1),
   location:base.location,decisionId:id,carry:Math.min(2.4,(evidence?.runner??Math.hypot(p.vx,p.vy))*.52),
   lunge:evidence?clamp((gap-.80)*7.1,1.2,5.2):clamp((distance(p,o)-.85)*7.1,1.2,9)};
  restart(w,side,spot,kind,inBox?2.3:direct?2.6:grounded?1.6:.7,{whistle:w.time+whistleSteps*DT,takerId:taker?.id||p.id,direct,delivery,decisionId:id,offenderId:o.id,foulHold:grounded?1.3:.6});
  Object.assign(w.ball,ballAtFoot);
  w.phase=strike?"폭력 행위":slide?"슬라이딩 태클":o.row===0?"골키퍼 경합":"태클 경합";
 }
 function orderAgainst(p,opponents){return opponents[0]?.detail?.opposition?.[p?.id]||null;}
 function strongSide(p){return p?.preferredFoot==="R"?p.dir:p?.preferredFoot==="L"?-p.dir:0;}
 function weakFootPressure(w,p){
  const side=strongSide(p);if(!side||!w.oppositionOrders?.[other(p.side)]?.[p.id]?.foot)return false;
  return w.players.some(q=>q.active&&q.side!==p.side&&q.row>0&&q.detail?.opposition?.[p.id]?.foot&&distance(q,p)<3.2&&(q.y-p.y)*side>.35);
 }
 function targetedMarks(w,owner,defenders,attackers,press,cover){
  w.markTargets=null;if(!owner||w.restart)return;
  const orders=defenders[0]?.detail?.opposition;if(!orders)return;
  const assigned=new Map(),used=new Set();
  for(const target of attackers){
   if(assigned.size>=2)break;
   if(target===owner||!target.row||!orders[target.id]?.mark)continue;
   let best=null,cost=Infinity;
   for(const p of defenders){
    if(p===press||p===cover||used.has(p.id)||p.row<1||p.row>2)continue;
    const gap=distance(p,target),goalSide=(target.x-p.x)*p.dir;
    if(gap>14||Math.abs(p.ay-target.y)>19||goalSide< -3)continue;
    const value=gap+Math.max(0,-goalSide)*.4;if(value<cost){best=p;cost=value;}
   }
   if(best){assigned.set(best.id,target);used.add(best.id);}
  }
  if(assigned.size)w.markTargets=assigned;
 }
 function recordOrder(w,side,key,n=1){
  const orders=w.metrics.orders??={home:{mark:0,press:0,foot:0},away:{mark:0,press:0,foot:0}};
  orders[side][key]+=n;
 }
 // Resolve only existing loose outfield blocks. The swept trajectory
 // includes swerve, which is not stored in the base vx/vy of a shot.
 function bootDeflection(w,p,event,old,dx,dy,u,index){
  const b=w.ball,h=lerp(old.z,b.z,u),gap=distance(p,b);
  const speed=Math.hypot(dx,dy)/DT;
  if(h>(event.slidingBlock?.45:.34)||speed<8||gap<.40||gap>1.39||event.goalLine)return;
  const ax=dx/(speed*DT),ay=dy/(speed*DT);
  // Reflect the normal component relative to the moving boot. A shot
  // across the toe keeps tangential pace, a square hit returns short.
  const offset=(b.y-p.y)*ax-(b.x-p.x)*ay;
  const slip=clamp(offset*.77,-.78,.78),head=Math.sqrt(1-slip*slip);
  const nx=-ax*head-ay*slip,ny=-ay*head+ax*slip;
  const mx=.44*p.vx,my=.44*p.vy;
  const rx=dx/DT-mx,ry=dy/DT-my,vn=Math.min(0,rx*nx+ry*ny);
  const absorb=.28+.07*head;
  const tx=.56*rx-(.56+absorb)*vn*nx+mx;
  const ty=.56*ry-(.56+absorb)*vn*ny+my;
  const loss=Math.min(1,Math.min(15,speed*.64)/Math.max(.01,Math.hypot(tx,ty)));
  const vx=tx*loss,vy=ty*loss,vz=clamp(.38+.046*speed*head+.24*(old.z-h)/DT,.34,2.1);
  const left=Math.hypot(p.vx,p.vy)>.45?(b.x-p.x)*p.vy<(b.y-p.y)*p.vx:(b.y-p.y)*p.dir>0;
  event.at=clamp((index-1+u)/STEPS,1e-6,1);
  event.end.height=h*4;event.blockerId=p.id;
  event.bootBlock={vx,vy,vz,speed,left,gap,height:h};
  if(!w.challenge?.foul||w.time-w.challenge.time>1.5){
   w.challenge={id:p.id,time:w.time-(1-u)*DT,yaw:Math.atan2(b.x-p.x,b.y-p.y),
    kind:"tackle",slide:!!event.slidingBlock,leadLeft:left,fall:false,
    reach:gap,closing:Math.hypot(p.vx,p.vy),foul:false,bootBlock:{x:event.end.x,y:event.end.y}};
  }
  return event.bootBlock;
 }
 // Locate a partial step on the same arc as the full simulation tick.
 // Linear interpolation cuts inside the bend, which makes the ball
 // change direction abruptly just before reaching a glove or boot.
 function placeOnBend(b,f,path,i,travelled){
  const segments=path.length-1;
  while(i<segments-1&&path[i+1]<travelled)i++;
  const v=(i+(travelled-path[i])/(path[i+1]-path[i]))/segments;
  b.x=lerp(f.origin.x,f.point.x,v);
  b.y=lerp(f.origin.y,f.point.y,v)+shotBend(f,v);
  return v;
 }
 function advanceShapedShot(b,f){
  const {x,y}=b,span=f.point.x-f.origin.x;
  const path=f.arcLengths||shotDistances(f),segments=path.length-1,end=path[segments];
  const u=clamp((x-f.origin.x)/span,0,1),n=u*segments;
  if(u>=1-1e-9)return travelBall(b);
  let i=Math.min(Math.floor(n),segments-1);
  const start=lerp(path[i],path[i+1],n-i);
  const travel=Math.hypot(b.vx,b.vy)*DT,finish=start+travel;
  if(f.turn){f.bendStart=start;f.bendStep=travel;f.bendIndex=i;}
  const lift=shotDip(f,u);
  b.z=Math.max(0,b.z-lift);
  travelBall(b);
  if(finish>=end){
   // Complete the swept segment through the actual aim. Clamping a
   // beyond-line offset to zero early used to pull shots off target.
   const scale=travel/Math.max(1e-7,end-start);
   b.x=x+(f.point.x-x)*scale;
   b.y=y+(f.point.y-y)*scale;
   b.z=Math.max(0,b.z+lift*(1-scale));
  }else{
   const v=placeOnBend(b,f,path,i,finish);
   b.z+=shotDip(f,v);
  }
  // Keep the post-drag speed while pointing deflections and exits along
  // the incoming flight, instead of the original line of aim.
  const speed=Math.hypot(b.vx,b.vy)/Math.max(1e-7,Math.hypot(b.x-x,b.y-y));
  b.vx=(b.x-x)*speed;b.vy=(b.y-y)*speed;
 }
 function advanceFlight(b){
  const f=b.flight;
  if(f?.kind==="shot"&&(f.curl||f.flutter)&&Math.abs(f.point.x-f.origin.x)>.01)
   return advanceShapedShot(b,f);
  travelBall(b);
  if(f?.curl&&f.kind==="pass"){
   // Keep the aerial forecast and the actual pass on the same arc.
   const offset=crossOffset(f,b.x,b.y);
   if(f.bendAcross)b.y+=offset-(f.offset||0);
   else b.x+=offset-(f.offset||0);
   f.offset=offset;
  }
 }
 function goalLineAttempt(p,x,y,b){
  const back=depth({x},p.dir);
  return back>=0&&back<1.65&&Math.abs(y-34)<3.66&&b.vx*p.dir<0&&
   Math.abs(y+b.vy*back/Math.max(.1,Math.abs(b.vx))-34)<3.66;
 }
 const insideGoal=(y,z)=>y>30.34&&y<37.66&&z<2.44;
 // Use the same read for the interception envelope and the replay. A
 // reflex block can still hit the body before a keeper can push off.
 function penaltyReach(p,f,y,height){
  if(!f.pkSide)return .95+p.keeper*.011;
  // A keeper committed the wrong way can still block a central shot with a boot.
  if((y-p.y)*f.pkSide<0)return height<.68?.77:.48;
  const reach=clamp(2.46+skillDelta(p.keeper)*.011,2.14,2.76);
  return reach-.24*clamp((height-1.55)/.70,0,1);
 }
 function keeperRead(p,flight){
  // A keeper who has squared up can shift weight at the wind-up.
  // Lateral shuffling spends that lead. Breakaways, penalties, chips,
  // rebounds and unsignalled shots still require the full reflex time.
  const set=flight?.chance&&flight.chance!=="one-on-one"&&flight.restart!=="penalty"&&!flight.secondEffort&&!flight.chip;
  const advance=set ? .045*clamp(1-Math.abs(p.vy)*.2,0,1) : 0;
  return .165-skillDelta(p.reflexes)*.0015-advance;
 }
 // Forecast only the untouched ball, with the same discrete gravity,
 // drag, curl and swept goal plane used to adjudicate the live shot.
 // The current position and velocity may already include a partial step.
 function onFrame(ball){
  const b={...ball,flight:{...ball.flight}},d=b.flight.dir;
  const line=d>0?W:0;
  if(b.vx*d<=0)return false;
  for(let i=0;i<60;i++){
   const x=b.x,y=b.y,z=b.z;
   advanceFlight(b);
   if((b.x-line)*d>0){
    const t=clamp((line-x)/(b.x-x),0,1);
    return insideGoal(lerp(y,b.y,t),lerp(z,b.z,t));
   }
   if(b.y<0||b.y>H)break;
  }
  return false;
 }
 // Integrate one stride after the runner has selected a target.
 function movePlayer(w,p,plan,check,urgent){
   const b=w.ball,{owner,press,cover,support,individual,closest,chasers,anchor,insideCover,screen}=plan;
   // A side protecting a lead slows the carry; a chasing side drives
   // forward, still subject to the player's pace, close control and fatigue.
   // The outside foot plants for the cut, then extends through the gap.
   const cut=owner===p?Math.min(1,Math.abs(p.cutOffset||0)/5)*(p.hold<p.burstUntil?.72:1):0;
   const breaking=front(p)&&(w.counter?.side===p.side&&w.time<w.counter.until||
    owner!==p&&b.side===p.side&&depth(b,p.dir)>42&&
    (wing(p)&&dangerousCarrier(owner)||p.row===2)&&(p.tx-p.x)*p.dir>4&&Math.abs(p.ty-34)<14);
   // A feint loads the standing leg before the short acceleration past
   // the marker. The usual agility, fatigue and acceleration limits apply.
   const plant=p!==owner?1:p.duel?.kind==="feint"&&p.hold-p.duel.start<.22?.8:p.duel?.kind==="shield"?.87:p.hold<p.burstUntil?1.08+affinity(p,"directTouch")*.08:1;
   let stride=1;
   if(owner===p&&p.row){
    const speed=Math.hypot(p.vx,p.vy);
    // Build momentum only on consecutive forward touches. Decelerate
    // before a cut or a challenge, then earn the next stride again.
    const room=ease((closest-1.8)/3.6)*ease((W-depth(p,p.dir)-7)/9);
    const aligned=ease((p.vx*p.dir-1.5)/2.5)*(1-cut);
    const open=room*aligned*(1-(p.duel?.weight||0));
    const drive=p.drive||0;
    p.drive=clamp(drive+clamp(Math.min(open,ease((p.hold-.4)/2.35))-drive,-DT*3,DT*.64),0,1);
    stride+=p.drive*(.155+.035*Math.cos(p.hold*10.5));
    if(chasingTouch(p)){
     const age=p.hold-p.knock.start;
     // The first step is short. Build speed over the next two plants
     // and settle onto the receiving foot before another decision.
     stride+=(.14-.09*p.drive)*ease((age+.06)/.36)*ease((p.knock.duration-age)/.25);
    }else if(speed>2.2&&p.hold>.15&&p.duel){
     // Lower entry speed before a cut. A hard reversal must brake
     // through the existing acceleration limit before driving off again.
     const dx=p.tx-p.x,dy=p.ty-p.y;
     const alignment=(dx*p.vx+dy*p.vy)/(speed*Math.max(.1,Math.hypot(dx,dy)));
     stride-=.35*ease((.92-alignment)/.87)*ease((speed-2.2)/2.2);
    }
   }
   const sprint=b.flight?.rebound&&p===chasers[p.side]?1+.10*clamp((distance(p,b)-.7)/2,0,1):owner===p?plant*stride*(1+.03*mentality(p.tactic))*(1-cut*clamp(.21-skillDelta(p.dribble)*.004,.1,.32)):((p===insideCover||p===anchor||p===screen||p===cover||p===press)&&depth(b,p.dir)<40&&distance(p,b)>2?1.10:breaking?1.04:(p===press||p===support)&&(p.detail.pressing==="high"||p===press&&individual?.press)&&distance(p,b)>4?1.06:1);
   // Raw pace still applies to off-ball runs. When carrying the ball,
   // the exceptional pace bonus tapers alongside close control rather
   // than stacking both elite attributes at full speed.
   const sweeping=!p.row&&w.lastKeeperRush?.kind==="sweep"&&w.lastKeeperRush.id===p.id&&
    w.time-w.lastKeeperRush.time<1.4&&!w.restart&&b.flight?.kind==="pass"&&b.side!==p.side;
   const runningPace=owner===p?eliteSkill(p.pace):p.pace+(sweeping&&p.skills?.includes("sweep")?4:0);
   const recover=!w.restart&&p.row===1&&p.side!==b.side&&depth(b,p.dir)<49&&depth(p,p.dir)>depth(b,p.dir)-3;
   const sprintBack=recover&&p.vx*p.dir< -3&&depth(p,p.dir)>depth(b,p.dir)+2&&Math.hypot(p.vx,p.vy)>4.6;
   const speedBonus=owner===p&&(p.hold<p.burstUntil||chasingTouch(p))?proc(w,p,"sprint",3):sprintBack?proc(w,p,"recover",2):0;
   if(sprintBack&&
      w.time-(p.recoverPoseAt??-10)>2.2){
    p.recoverPoseAt=w.time;
    skillMotion(w,p,"recover",.92,Math.sign(b.y-p.y)*p.dir);
   }
   const planted=p.row?null:w.secure?.id===p.id?w.secure.time+w.secure.down:
    w.parry?.id===p.id?w.parry.rise:null;
   if(planted!=null&&w.time<planted){p.vx=p.vy=0;return;}
   const recoveryRate=planted==null?1:.15+.85*ease((w.time-planted)/.62);
   const max=recoveryRate*sprint*(6.875+skillDelta(runningPace+speedBonus)*.054)*(.78+.22*p.fatigue/100)*(owner===p?.75+skillDelta(eliteSkill(p.dribble))*.003:urgent||breaking||recover?1:.84);
   // Keep takeoff momentum through the kick. The landing shoulder
   // absorbs it before the striker can plant or attack a rebound.
   if(!w.restart&&w.shotLanding?.id===p.id&&w.time-w.shotLanding.at<.55){
    const drag=w.time-w.shotLanding.at<.21?1:.52;
    p.vx*=drag;p.vy*=drag;
    p.x=clamp(p.x+p.vx*DT,.65,W-.65);p.y=clamp(p.y+p.vy*DT,.65,H-.65);
    p.runIn=0;p.think=0;return;
   }
   if(!w.restart&&p.slipUntil>w.time){
    const slide=w.challenge?.slide&&w.challenge.id===p.id;
    const drag=slide?(w.time-w.challenge.time<.36?.91:.62):.68;
    p.vx*=drag;p.vy*=drag;
    p.x=clamp(p.x+p.vx*DT,.65,W-.65);p.y=clamp(p.y+p.vy*DT,.65,H-.65);
    p.think=0;return;
   }
   const throwing=w.restart?.kind==="throw"&&p.id===w.restart.takerId;
   const returning=w.lastStrike?.restart==="throw"&&p.id===w.lastStrike.playerId;
   const line=throwing?0:returning?Math.min(.65,Math.max(0,w.time-w.lastStrike.time-.42)*2):.65;
   const hit=w.challenge;
   if(w.restart?.foulHold&&hit.kind!=="handball"&&(p.id===hit.id||p.id===hit.victim)){
    foulMotion(p,hit,w.time-hit.time);return;
   }
   // Count consecutive aligned steps before steering. This includes a
   // supporting run to meet a pass, so first-time strikes are still possible.
   if(p.row&&depth(p,p.dir)>74&&!w.restart&&strideAligned(p,goal(p.dir).x-p.x,34-p.y)){
    p.runIn=Math.min(4,(p.runIn||0)+1);
   }else p.runIn=0;
   const follow=w.lastStrike?.kind==="shot"&&!w.lastStrike.header&&p.id===w.lastStrike.playerId&&w.time-w.lastStrike.time<.42&&!w.restart&&p!==owner;
   const recovery=w.missed?.id===p.id?w.time-w.missed.time:1;
   if(recovery<.62&&!w.restart&&p!==owner){
    // At high lateral speed a beaten marker needs an extra plant before
    // pushing back across the runner. Steering still limits acceleration.
    const decoy=w.missed.decoy;
    const catchStep=decoy?.21+.10*w.missed.load:w.missed.runner?(.055+(w.missed.kind==="stumble"?.12:.075)*w.missed.load):0;
    const t=clamp((recovery-catchStep)/(.62-catchStep),0,1),plant=1-t;
    const step=decoy?2.55+.68*w.missed.load:w.missed.runner?1.3+.85*w.missed.load:1.25;
    const x=p.x+Math.sin(w.missed.yaw)*step,y=p.y+Math.cos(w.missed.yaw)*step;
    if(decoy){
     // Take a real stride into the shown lane. Blend back to the next
     // pursuit direction without a far-away tactical target snapping it.
     const scale=Math.min(1,3.6/Math.max(.01,Math.hypot(p.tx-p.x,p.ty-p.y)));
     const blend=ease(t);
     steer(p,lerp(x,p.x+(p.tx-p.x)*scale,blend),lerp(y,p.y+(p.ty-p.y)*scale,blend),
      max*(1-.23*plant),DT,line,w.missed);
    }else steer(p,lerp(x,p.tx,t*t),lerp(y,p.ty,t*t),max*(1-.58*plant),DT,line,w.missed);
   }else if(follow){
    const yaw=w.lastStrike.yaw;
    steer(p,p.x+Math.sin(yaw)*1.1,p.y+Math.cos(yaw)*1.1,max,DT,line);
   }else steer(p,p.tx,p.ty,max,DT,line,check&&(p.id===check.id||p.id===check.otherId)?check:null,
    p===owner&&p.row&&p.hold<.65&&!w.restart&&depth(p,p.dir)>86&&Math.abs(p.y-34)<14);
 }
 // Resolve both teams before contact. Keep the exact order as later
 // runners read positions of those who have already moved in this tick.
 function movePlayers(w,players,plan){
  const b=w.ball,{owner,press,cover,support,doubleCover,chasers,corner,set,scheme,split,overload,
   anchor,ax,ay,insideCover,ix,iy,screen,screenX,screenY}=plan;
  const jumping=!w.restart&&w.lastStrike?.wall&&w.time-w.lastStrike.time<.5?w.lastStrike.wall:null;
  const check=w.shoulder&&w.time-w.shoulder.time<.56?w.shoulder:null;
  const claim=w.claim,elapsed=claim?w.time-claim.time:0;
  const runner=split?.runner,partner=split?.partner,taker=w.restart?.takerId;
  const overlap=w.overlap?.owner===owner?.id&&w.time<w.overlap?.until?w.overlap.runner:null;
  const run=w.runPlan?.owner===owner?.id&&w.time<w.runPlan?.until?w.runPlan.runner:null;
  // While teammates advance consecutively their opponents are stationary.
  // Any intervening defender may move the line, even if his own target
  // did not change. Never cache it beyond the current movement pass.
  for(const p of players){
   if(p.side!==b.side)plan.offside=null;
   p.think-=DT;
   const urgent=p===insideCover||p===screen||p===anchor||p===owner||
    p.id===runner||p.id===partner||p.id===overlap||p.id===run||p.id===taker||
    p.side===b.side&&p.followPass?.until>w.time||
    p.row===1&&p.side!==b.side&&!w.restart&&depth(b,p.dir)<45&&distance(p,b)<17||
    p.row===0&&(depth(b,p.dir)<27||depth(p,p.dir)>17||scheme?.joiningId===p.id)||
    !w.restart&&(p===press||p===support||w.markTargets?.has(p.id)||p===chasers.support[p.side]||p===chasers[p.side]&&!b.owner);
   if(corner&&p.id===corner.takerId)continue;
   if(jumping&&jumping.includes(p.id)){p.vx=p.vy=0;continue;}
   // Unopposed claims already follow the keeper's normal braking curve.
   // Only lock steering when two players have exchanged momentum.
   if(claim?.contact.impact&&(p.id===claim.keeperId||p.id===claim.contact.impact.rivalId)){
    const land=claim.contact.hang-(p.row?.043:0);
    if(land>0&&elapsed<land+.14){
     // Keep moving through the descent. The first planted step absorbs
     // the remaining speed before either runner can chase the loose ball.
     const limit=p.row?2.8:2.1;
     const coast=Math.min(1,limit/Math.max(.01,Math.hypot(p.vx,p.vy)));
     const retain=coast*(1-.77*ease((elapsed-land+.04)/.14));
     p.vx*=retain;p.vy*=retain;p.think=0;
     p.x=clamp(p.x+p.vx*DT,.65,W-.65);p.y=clamp(p.y+p.vy*DT,.65,H-.65);
     continue;
    }
   }
   if(p===overload?.screen&&distance(p,owner)>2.9){
    p.tx=overload.x;p.ty=overload.y;p.think=0;
   }else if(!(scheme&&scheme.starts[p.id]&&(corner||p.row||scheme.joiningId===p.id))&&(set||p.think<=0||urgent)){
    const target=targetFor(p,w,plan,p===cover&&(doubleCover||p.detail.pressing!=="low"||depth(b,p.dir)<20)?cover:null);
    p.tx=target.x;p.ty=target.y;
    if(w.defense&&(p===press||p===cover||p.id===w.defense.beatenId))pairTarget(p,owner,w.defense,target,w);
    if(p===screen&&!set&&!scheme&&!w.markTargets?.has(p.id)){
     const weight=ease((55-depth(b,p.dir))/10);
     p.tx=lerp(p.tx,screenX,weight);p.ty=lerp(p.ty,screenY,weight);
    }
    if(p===insideCover&&!set&&!scheme&&!w.markTargets?.has(p.id)){
     const weight=.95*ease((48-depth(b,p.dir))/11);
     p.tx=lerp(p.tx,ix,weight);p.ty=lerp(p.ty,iy,weight);
    }
    if(p===anchor&&!set&&!scheme&&!w.markTargets?.has(p.id)){
     const weight=.99*ease((56-depth(b,p.dir))/11);
     p.tx=lerp(p.tx,ax,weight);p.ty=lerp(p.ty,ay,weight);
    }
    if(!urgent)p.think=.25+p[movement].think*.26-skillDelta(p.side===b.side?p.pass:p.def)*.004;}
   // While the ball is protected in the gloves, screen the next pass
   // instead of chasing the hand. Centre backs split to offer a short throw.
   if(p.row&&owner?.row===0&&(w.secure||claim&&!claim.contact.punch)){
    if(p.side!==owner.side){
     const gap=p.detail.pressing==="high"?5.2:8;
     p.tx=fx(Math.min(depth({x:p.tx},p.dir),depth(owner,p.dir)-gap),p.dir);
     if(p===press)p.ty=lerp(owner.y,p.ay,.32);
    }else if(p.row===1&&Math.abs(p.ay-34)<15&&Math.abs(p.ay-34)>1){
     p.tx=owner.x+owner.dir*8;
     p.ty=clamp(owner.y+(p.ay<34?-1:1)*(8+Math.abs(p.ay-34)*.6),5,H-5);
    }
   }
   if(w.restart?.protest)approachReferee(w,p,w.restart);
   movePlayer(w,p,plan,check,urgent);
  }
 }
 // Membership is stable between the same boundaries used for the active
 // list. Keep references in lineup order: ties and in-step marking depend
 // on that order, and the referenced positions change during every step.
 function makeSides(){
  return {home:[],away:[],field:{home:[],away:[]},backs:{home:[],away:[]},
   runners:{home:[],away:[]},byId:new Map(),changed:true};
 }
 function refreshSides(sides,players,roster){
  players.length=sides.home.length=sides.away.length=0;
  sides.field.home.length=sides.field.away.length=0;
  sides.backs.home.length=sides.backs.away.length=0;
  sides.runners.home.length=sides.runners.away.length=0;
  sides.byId.clear();
  for(const p of roster)if(p.active){
   players.push(p);sides[p.side].push(p);
   if(p.row>0)sides.field[p.side].push(p);
   if(p.row===1)sides.backs[p.side].push(p);
   if(front(p))sides.runners[p.side].push(p);
   if(!sides.byId.has(p.id))sides.byId.set(p.id,p);
  }
  sides.changed=false;
 }
 function step(w,minute,index,rng,events,incidents,decisions,policy,players,sides){
  w.time+=DT;const b=w.ball;
  // Membership only changes on a minute boundary, a card or a command
  // during added time. Keep these lists out of the replay snapshots.
  if(index===1||sides.changed)refreshSides(sides,players,w.players);
  if(w.parry&&w.time-w.parry.time>2.6&&!b.flight?.rebound)w.parry=null;
  if(w.secure&&w.secure.id!==b.owner)w.secure=null;
  if(w.scoop&&w.scoop.keeperId!==b.owner)w.scoop=null;
  if(w.claim&&(w.claim.contact.punch?w.time-w.claim.time>.68||b.flight?.kind==="shot":w.claim.keeperId!==b.owner))w.claim=null;
  if(w.restart?.kind==="kickoff"){
   const r=w.restart;
   if(r.left<2.15)delete r.contact;
   if(!players.some(p=>p.id===r.takerId)){
    const newTaker=nearest(sides.field[r.side],r.point);
    r.takerId=newTaker.id;newTaker.x=newTaker.tx=W/2-newTaker.dir*.75;newTaker.y=newTaker.ty=34;
   }
   if((r.left-=DT)<=1e-8)centrePass(w,r,players);
   return;
  }
  const owner=b.owner==null?undefined:sides.byId.get(b.owner);if(b.owner&&!owner)b.owner=null;
  if(w.receipt?.marginM>1e-8&&owner?.id!==w.receipt.playerId){
   flag(w,w.receipt.call,minute,index/STEPS,decisions);return;
  }
  const chasers=w.restart||owner?{support:{}}:pursuit(sides,b);
  const defend=other(b.side);
  let first,second,closest=Infinity,backup=Infinity;
  for(const p of sides.field[defend]){
   const dx=p.x-b.x;
   if(Math.abs(dx)>=backup)continue;
   const dy=p.y-b.y;
   if(Math.abs(dy)>=backup)continue;
   const gap=Math.hypot(dx,dy);
   if(gap<closest){second=first;backup=closest;first=p;closest=gap;}
   else if(gap<backup){second=p;backup=gap;}
  }
  // Low pressure holds shape outside the defensive third until the ball comes close.
  const individual=owner&&orderAgainst(owner,sides[defend]);
  const block=first?.detail.line==="deep"&&first.detail.approach==="counter"&&first.detail.pressing!=="high"&&
   depth(b,first.dir)>55&&closest>8&&flow(w,defend).press<.42;
  const hold=owner&&!individual?.press&&(block||first?.detail.pressing==="low"&&depth(b,first.dir)>32&&closest>5.5);
  if(!hold&&chooseSecond(w,owner,first,second,closest,backup,individual)){
   [first,second]=[second,first];[closest,backup]=[backup,closest];
  }
  const beaten=first&&w.missed?.id===first.id&&w.time-w.missed.time<.44;
  const press=hold?null:beaten?second:first,cover=beaten?null:second;
  const doubleCover=owner&&cover&&(dangerousCarrier(owner)||owner.vx*cover.dir< -2)&&depth(b,cover.dir)<38&&backup<17;
  const chasePress=flow(w,defend).press>.42;
  const support=owner&&cover&&(doubleCover||(cover.detail.pressing==="high"||chasePress)&&(cover.row>1||depth(b,cover.dir)>34)&&backup<21)?cover:null;
  // The nearest two shirts can both be trailing the ball. Assign the
  // best placed remaining back to the inside seam before the final pass.
  let anchor,ax,ay;
  if(!w.restart&&first&&(!b.flight||b.flight.kind==="pass")&&depth(b,first.dir)<56){
   const d=first.dir,bd=depth(b,d),to=b.flight?.point;
   const dest=to&&depth(to,d)<bd&&Math.abs(to.y-34)<16?to:null;
   let line=clamp(bd*.57-1,4,26),y=34+clamp((b.y-34)*.35,-8,8);
   let best=Infinity;
   for(const q of sides[b.side]){
    if(!q.row||q===owner||Math.abs(q.y-34)>15)continue;
    const dist=depth(q,d),cost=dist+Math.abs(q.y-34)*.55+Math.abs(q.y-b.y)*.19;
    if(dist>bd+3||dist<3||cost>=best)continue;
    best=cost;line=clamp(Math.min(bd-4,dist-3.2+Math.min(0,q.vx*d)*.44),3,30);
    y=lerp(q.y+q.vy*.32,34,.17);
   }
   if(dest){line=Math.max(2.5,depth(dest,d)-1.6);y=lerp(dest.y,34,.09);}
   ax=fx(line,d);ay=y;
   best=Infinity;
   for(const q of sides.backs[defend]){
    if(q===press||q.slipUntil>w.time||q===cover&&distance(q,b)<3)continue;
    const cost=Math.hypot(q.x-ax,q.y-ay)+(q.position==="CB"?0:3)-(q.id===w.anchor?1.6:0);
    if(cost<best){anchor=q;best=cost;}
   }
  }
  w.anchor=anchor?.id;
  // Hold the second centre back between ball and goal when the first
  // tracks a runner. Do not drag both of them across to the same wing.
  let insideCover,ix,iy;
  if(anchor&&depth(b,first.dir)<48){
   const d=first.dir,bd=depth(b,d);
   ix=fx(clamp(bd-6,4,21),d);
   iy=34+clamp((b.y-34)*.61,-10,10);
   let best=Infinity;
   for(const q of sides.backs[defend]){
    if(q===press||q===anchor||q.slipUntil>w.time)continue;
    const cost=Math.hypot(q.x-ix,q.y-iy)+(q.position==="CB"?0:2);
    if(cost<best){best=cost;insideCover=q;}
   }
  }
  // A midfielder screens the seam ahead of the centre backs.
  // Release him to challenge once he is the closest player.
  let screen,screenX,screenY;
  if(anchor&&owner?.row&&depth(b,first.dir)<55){
   const d=first.dir,bd=depth(b,d);
   screenX=fx(Math.max(5,bd-5.2),d);
   screenY=lerp(b.y+owner.vy*.36,34,.30);
   let best=Infinity;
   for(const q of sides[defend]){
    if(q.row!==2||q===press||q.slipUntil>w.time||w.missed?.id===q.id&&w.time-w.missed.time<.65)continue;
    const cost=Math.hypot(q.x-screenX,q.y-screenY)+(q.position==="CDM"?0:2);
    if(cost<best){best=cost;screen=q;}
   }
  }
  const pair=defensivePair(w,owner,press,cover,individual,sides[defend]);
  w.defense=pair;
  // Count each marker once per action and opponent possession. Closing
  // down from distance only becomes a press inside the playable space.
  if(pair&&pair.mode!=="chase"&&distance(press,owner)<5.5&&styleRead(owner,pair.mode+":"+press.id))
   defensiveAction(w,press,pair.mode==="contain"?"contains":"presses");
  targetedMarks(w,owner,sides[defend],sides[other(defend)],press,cover);
  if(owner&&!w.restart&&press&&individual){
   if(individual.press&&closest<12)recordOrder(w,defend,"press");
   if(individual.foot&&weakFootPressure(w,owner))recordOrder(w,defend,"foot");
  }
  if(w.markTargets?.size)recordOrder(w,defend,"mark",w.markTargets.size);
  if(owner&&!w.restart){
   refreshAttack(w,owner);
   planCounterRun(w,owner,sides[owner.side],sides[defend]);
   planOverlap(w,owner,sides[owner.side],sides[defend]);
  }
  const split=w.offball=blindRun(w,owner,sides[b.side],sides[defend]);
  const overload=owner&&!w.restart?readBreak(w,owner,sides[owner.side],sides[defend]):null;
  const pendingKick=w.restart;
  if(pendingKick?.kind==="penalty"&&!sides[pendingKick.side].some(p=>p.id===pendingKick.takerId)){
   const eligible=sides[pendingKick.side].filter(p=>p.row>0);
   const replacement=designated(eligible,"penalty")||eligible.sort((a,b)=>b.shoot-a.shoot)[0];
   if(replacement)pendingKick.takerId=replacement.id;
  }
  const set=w.restart?.kind==="freekick"&&w.restart.direct&&!w.restart.foulHold?w.restart:null;
  if(pendingKick?.kind==="freekick"&&!pendingKick.foulHold){
   const taker=restartTaker(pendingKick,players);
   if(!taker)return;
   if(pendingKick.takerId!==taker.id){pendingKick.takerId=taker.id;pendingKick.marks=pendingKick.corner=null;pendingKick.run=false;}
   if(set&&(!set.marks||set.wall.some(id=>!sides[other(set.side)].some(p=>p.id===id))))setFreeKick(w,set,players);
  }
  if(w.restart?.whistle!=null&&w.time+1e-6>=w.restart.whistle&&w.official&&
     !w.restart.protest)beginProtest(w,players,w.restart);
  const corner=pendingKick?.kind==="corner"||pendingKick?.delivery&&!pendingKick.foulHold?pendingKick:null;
  if(corner&&(!corner.corner||corner.corner.joiningId&&!sides[corner.side].some(p=>p.id===corner.corner.joiningId&&!p.row)||!sides[corner.side].some(p=>p.id===corner.takerId)||!sides[corner.side].some(p=>p.id===corner.receiver)||
     corner.delivery&&corner.corner.pairs.some(pair=>!sides[corner.side].some(p=>p.id===pair.runnerId)||!sides[other(corner.side)].some(p=>p.id===pair.markerId))))
   setDelivery(w,corner,rng,minute);
  const scheme=corner?.corner||(b.flight?.corner&&b.flight.age<b.flight.travelTime+.16?b.flight.corner:null);
  // Read all shoulders before either team steps. Otherwise the home
  // marker would always react a simulation tick later than the away one.
  if(scheme)for(const p of players)if(scheme.starts[p.id]&&(corner||p.row||scheme.joiningId===p.id)){
   const target=cornerTarget(p,w,scheme);p.tx=target.x;p.ty=target.y;p.think=0;
  }
  movePlayers(w,players,{sides,owner,press,cover,support,individual,closest,doubleCover,chasers,minute,corner,set,scheme,split,overload,offside:null,passer:undefined,
   anchor,ax,ay,insideCover,ix,iy,screen,screenX,screenY});
  const keeperHit=separate(players,w,sides.pairX);
  // Only the active ball phase needs to inspect this tick. Keep
  // possession and flight decisions separate from movement planning.
  if(w.restart)return playRestart(w,rng,players,sides,corner,set,minute);
  if(owner)return playPossession(w,minute,index,rng,incidents,decisions,policy,sides,owner,keeperHit,individual,overload,split);
  return playFlight(w,minute,index,rng,events,incidents,decisions,policy,players,sides,chasers);
 }
 function playRestart(w,rng,players,sides,corner,set,minute){
   const b=w.ball;
   const r=w.restart;r.left-=DT;
   if(r.foulHold){finishContact(w,players,r,rng,minute);sides.changed=true;return;}
   if(corner){
    const taker=sides[r.side].find(p=>p.id===r.takerId);
    deliveryStride(r,taker);
    if(r.run)w.phase=r.delivery?"프리킥 · 도움닫기":"코너킥 · 도움닫기";
    if(r.left<=1e-8)takeDelivery(w,r,taker,rng);
    return;
   }
   if(set){
    if(!r.run){
     if(r.left<=0&&r.wall.every((id,i)=>distance(players.find(p=>p.id===id),r.marks[i])<.13)){
      r.run=true;w.phase="직접 프리킥 · 도움닫기";
     }
     return;
    }
    const taker=restartTaker(r,players);
    if(!taker||taker.id!==r.takerId){setFreeKick(w,r,players);return;}
    const dx=Math.sin(r.yaw),dy=Math.cos(r.yaw);
    const along=(r.point.x-taker.x)*dx+(r.point.y-taker.y)*dy;
    // Require the final step to come from behind the ball. A replacement
    // or a changed formation must take a fresh run, never kick backwards.
    if(along<=0||r.left< -2.5){setFreeKick(w,r,players);return;}
    if(distance(taker,r.point)>.74||!strideAligned(taker,dx,dy,.88))return;
    w.restart=null;
    shoot(w,taker,sides[other(r.side)],rng,r);
    w.lastStrike.wall=w.ball.flight.wallIds=r.wall;
    w.lastStrike.wallYaw=r.yaw;
    // Replay metadata only. Read the actual kick direction and speed, including
    // an oblique approach to the wall, without another random draw.
    const normalSpeed=w.ball.vx*dx+w.ball.vy*dy;
    w.lastStrike.wallTime=clamp(9.15/Math.max(1,normalSpeed),.25,.345);
    return;
   }
   if(r.indirect&&r.left<1.55)delete r.contact;
   if(r.kind==="goalkick"||r.kind==="throw"){
    const candidates=sides[r.side],isThrow=r.kind==="throw";
    let p=candidates.find(p=>p.id===r.takerId);
    if(!p){p=nearest(candidates.filter(q=>isThrow?q.row>0:!q.row),r.point)||nearest(candidates,r.point);r.takerId=p.id;r.ready=0;}
    if(isThrow){
     if(!r.supportId)r.supportId=nearest(candidates.filter(q=>q!==p&&q.row>0),r.point)?.id;
     if(distance(p,r.point)>.48||Math.hypot(p.vx,p.vy)>1.1)return;
     r.ready=(r.ready||0)+DT;
     if(r.ready<1.8)return;
    }else{
     placeBall(w,r);
     if(!r.run){
      if(r.left<=0&&distance(p,{x:r.point.x-p.dir*2.65,y:r.point.y+Math.sign(34-r.point.y)*.75})<.9)r.run=true;
      if(!r.run&&r.left< -3)r.run=true;
      return;
     }
     if(distance(p,r.point)>.75)return;
    }
    w.restart=null;
    restartPass(w,r,p,candidates,sides[other(r.side)],rng);return;
   }
   if(r.left<=0){let taker=restartTaker(r,players);if(!taker)return;
    r.takerId=taker.id;
    if(taker){if(distance(taker,r.point)>(r.kind==="penalty"?.92:1.8))return;Object.assign(b,r.point,{z:0});pickUp(w,taker);w.restart=null;
     if(r.kind==="penalty"){shoot(w,taker,sides[other(r.side)],rng,r);return;}
     if(r.kind==="freekick"){
      const mates=sides[r.side],opps=sides[other(r.side)];
      const choice=passChoice(taker,mates,opps,rng);
      const receiver=choice?.q||nearest(mates.filter(q=>q!==taker),r.point);
      const point=choice?.point||(receiver?{x:receiver.x,y:receiver.y}:{x:clamp(r.point.x+taker.dir*8,1,W-1),y:r.point.y});
      const len=choice?.len||distance(r.point,point);
      kick(w,taker,point,"pass",rng,{origin:r.point,releaseRestart:"freekick",decisionId:r.decisionId,receiver:receiver?.id,travelTime:Math.max(.18,len/clamp(10+len*.34,12,24))});w.phase="프리킥 전개";return;
     }
     w.phase="경기 재개";}w.restart=null;}
   return;
 }
 function playPossession(w,minute,index,rng,incidents,decisions,policy,sides,owner,keeperHit,individual,overload,split){
   const b=w.ball;
   owner.hold+=DT;owner.roll=carryRoll(owner,w);Object.assign(b,foot(owner));b.z=0;
   if(w.chest?.id===owner.id&&w.time-w.chest.time<w.chest.duration){chestDrop(w);if(w.chest.surface==="chest"||b.z>.18)return;}
   const touch=w.groundTouch;
   if(touch?.height&&touch.id===owner.id&&w.time-touch.time<touch.duration){
    b.z=dropHeight(touch,w.time-touch.time);
    if(b.z>.16)return;
   }
   const receiving=w.loftTouch?.id===owner.id&&w.time-w.loftTouch.time<w.loftTouch.duration;
   if(receiving){
    b.z=loftHeight(w.loftTouch,w.time-w.loftTouch.time);
    // Once the dropping ball reaches shin height it can be contested
    // just like a chest trap. Keep the receiver from kicking too soon.
    if(b.z>.42||w.receipt?.marginM>1e-8)return;
   }
   const chasing=chasingTouch(owner);
   const opp=sides[other(owner.side)],mates=sides[owner.side],threat=nearest(opp,chasing||owner.roll&&distance(owner,b)>.82?b:owner),pressure=threat?distance(threat,owner):20,d=owner.dir,distToGoal=distance(owner,goal(d)),shotDist=depth(owner,d);
   // Keep a close flag down only for the first clear finish. A foul,
   // turnover, second pass or extended dribble may not erase the offence.
   if(w.receipt?.marginM>1e-8){
    const c=chanceFor(owner,opp);
    if(w.time-w.receipt.time>3||!c.one&&!c.through){
     flag(w,w.receipt.call,minute,index/STEPS,decisions);return;
    }
    if(shouldShoot(owner,c,w.time,rng))shoot(w,owner,opp,rng);
    return;
   }
   if(owner.row===0){
    if(w.secure?.id===owner.id)return handleCatch(w,owner,w.secure,mates,opp,rng);
    if(w.claim?.keeperId===owner.id&&!w.claim.contact.punch)return handleCatch(w,owner,w.claim,mates,opp,rng);
    if(shotDist>17){
     // The GK may trap a failed delivery with the feet like an outfield
     // player. Do not let the routine handling/distribution path kick in.
     if(owner.hold>=.25){
      const choice=passChoice(owner,mates,opp,rng,w);
      if(choice)executePass(w,owner,choice,rng,"골키퍼 연결");
      else clearUpfield(w,owner,rng);
     }
     return;
    }
    const settle=w.scoop?.keeperId===owner.id ? 1.5 :
     w.counter?.source&&w.counter.side===owner.side&&w.time<w.counter.until?1.2:pressure<5 ? 1.1 : 2.15;
    if(owner.hold>=settle)distribute(w,owner,mates,opp,rng);
    else w.phase="골키퍼 볼 소유";
    return;
   }
   // A planted foot under lateral load can skid. Use a separate deterministic
   // draw so checking the surface never consumes a shooting or foul roll.
   if(b.gripLoss&&owner.row&&owner.hold>.46&&pressure<5&&shotDist>19&&shotDist<86&&
      (!w.challenge||w.time-w.challenge.time>1.6)&&w.time>(w.nextSlip||0)){
    const speed=Math.hypot(owner.vx,owner.vy);
    const load=Math.min(1,Math.abs(owner.cutOffset||0)/3+(owner.duel?.weight||0)+Math.abs(owner.vy)*.09);
    const risk=b.gripLoss*load*.32*(1-skillDelta(owner.dribble)*.013+(100-owner.fatigue)*.006);
    if(speed>3.3&&load>.24&&hash(owner.id+"|skid|"+minute+"|"+index+"|"+owner.x)<risk){
     const yaw=Math.atan2(owner.vx,owner.vy);
     owner.slipUntil=w.time+1.1;w.nextSlip=w.time+28;
     w.challenge={kind:"slip",time:w.time,victim:owner.id,victimYaw:yaw,yaw,fall:true,victimFall:.82,foul:false};
     const origin={x:b.x,y:b.y};
     b.owner=null;b.vx=owner.vx*.86;b.vy=owner.vy*.86;b.vz=.54;
     b.flight={kind:"loose",rolling:true,side:owner.side,playerId:owner.id,origin,
      point:{x:clamp(b.x+b.vx,0,W),y:clamp(b.y+b.vy,0,H)},age:0};
     owner.duel=null;w.lastPass=w.receipt=w.counter=null;w.phase="미끄러짐 · 루즈볼";return;
    }
   }
   // Defenders are less likely to risk a foul inside the area. A foul
   // that does occur there still always results in a penalty.
   const inArea=shotDist>=88.5&&Math.abs(owner.y-34)<=20.15;
   const trait=root.FIFOSDiscipline.tendencies(policy);
   // Chance per committed, illegal-looking contact, never per nearby tick.
   const foulChance=clamp(.39*(.72+trait.foul*.0065)*(.78+trait.strictness*.0048)*
    (threat?.detail.pressing==="high"?1.18:threat?.detail.pressing==="low"?.83:1)*
    (owner.dribble>threat?.def?1.12:1)*(inArea?.54:1)*
    (incidents.some(e=>e.playerId===threat?.id&&e.type==="yellow")?.66:1)*(threat?.storyFoul??1),.06,.58);
   const gap=threat?distance(threat,b):99,behind=threat&&(owner.x-threat.x)*d>.6;
   const control=eliteSkill(owner.dribble),strength=eliteSkill(owner.physical);
   const reach=threat?clamp(1.85+skillDelta(threat.def,control)*.011-(owner.duel?.kind==="shield"?owner.duel.weight*.32:0),1.44,2.16):0;
   // Only the losing player has to recover the planted leg. Covering
   // defenders can still attack a second touch immediately.
   const balanced=!threat||!(threat.slipUntil>w.time)&&(w.missed?.id!==threat.id||w.time-w.missed.time>=.62)&&
    !(w.replant?.id===threat.id&&w.replant.until>w.time);
   if(w.conductMinute&&balanced&&threat?.row&&pressure<=1.14&&eligibleStrike(w,minute,index,owner,threat,incidents)){
    w.conductMinute=0;
    whistle(w,owner,threat,minute,index,rng,incidents,decisions,policy,null,true);return;
   }
   const rounding=threat?.row===0&&w.keeperCut?.id===owner.id&&w.time-w.keeperCut.time<1.4;
   const glovesFirst=gap+.16<pressure&&(!rounding||!behind);
   // The keeper's hands can reach a central touch before a collision.
   // A lateral collision through the runner remains a possible penalty.
   const cleanHands=threat?.row===0&&threat.vx*threat.dir>0&&glovesFirst&&gap<.67&&Math.abs(b.y-threat.y)<.42;
   const lateKeeper=threat&&keeperHit===threat&&pressure<1.3&&!cleanHands&&gap>.42&&(!rounding||!glovesFirst)&&
    (!rounding||!w.keeperCut.contested);
   if(rounding&&lateKeeper)w.keeperCut={...w.keeperCut,contested:true};
   // The keeper gets one decision on a late impact, not a new roll
   // every tick spent within tackle range. Reward better anticipation.
   // A beaten defender usually pulls out instead of risking a dismissal.
   const lateRisk=lateKeeper&&inArea&&rounding&&gap>pressure?
    clamp(.38+.003*(trait.strictness-50)-.005*skillDelta(threat.reflexes),.22,.52):
    lateKeeper&&inArea?clamp(.066+.00025*(trait.strictness-50)-.0004*skillDelta(threat.reflexes),.05,.08):0;
   const ballFirst=gap<1.05&&gap+.24<pressure&&!behind;
   const eligible=balanced&&threat&&owner.hold>.18&&index<=STEPS-whistleSteps&&
    w.foulMinute!==minute&&w.time-(w.lastFoul??-100)>2.8&&(![45,90].includes(minute)||index<STEPS-20);
   // Clear contact locks after separation even while the players are
   // ineligible. Ordinary close marking is never itself a whistle.
   if(threat)freshFoul(w,owner,threat,opp);
   const evidence=eligible&&threat.row?foulEvidence(owner,threat,b,w.foulImpact):null;
   if(eligible&&(evidence||lateKeeper)&&freshFoul(w,owner,threat,opp,true)){
    // Once the ball has gone, a trailing leg or a pull across the
    // runner's line is easier to distinguish from legal shoulder play.
    // Keep the existing penalty-area and goalkeeper calibration.
    const lateContact=evidence&&!inArea?clamp((evidence.gap-evidence.space+.05)/.55,0,1):0;
    const severity=evidence&&!inArea?1.16+lateContact*((evidence.pull||evidence.slide) ? .34 : .24):1;
    const chance=evidence?clamp(foulChance*evidence.load*(evidence.pull?1.12:1)*severity,.04,.78):lateRisk;
    if(rng()<chance){
     whistle(w,owner,threat,minute,index,rng,incidents,decisions,policy,null,false,evidence);
     return;
    }
   }
   // Smother a loose touch only on the near side of the runner, with
   // both gloves inside the area. This is a recovery, not another shot.
   const closingHands=threat?.row===0&&!rounding&&glovesFirst&&threat.vx*threat.dir>1.8&&
    gap<1.32&&Math.abs(b.y-threat.y)<.88&&depth(threat,threat.dir)<16.5;
   const lunge=rounding&&glovesFirst&&gap<1.68&&Math.abs(b.y-threat.y)>.48&&
    threat.vx*threat.dir>-.25&&w.time-w.keeperCut.time>.14&&!w.keeperCut.reached;
   if(lunge)w.keeperCut={...w.keeperCut,reached:true};
   if(threat?.row===0&&(gap<1.04||lunge||closingHands)&&glovesFirst&&depth(b,threat.dir)<=16.5&&Math.abs(b.y-34)<=20.15&&
      !(w.parry?.id===threat.id&&w.time<w.parry.rise+.74)&&
      (cleanHands||gap<.55||closingHands&&rng()<clamp(.77-.38*(gap-.65)+skillDelta(threat.handling,control)*.01,.32,.88)||lunge&&rng()<clamp(.66-.32*(gap-1)+skillDelta(threat.handling,control)*.008,.25,.84)||gap<1.04&&rng()<rate(clamp(.85-gap*.49+skillDelta(threat.handling,control)*.007,.23,.83)))){
    skillMotion(w,threat,"rush",.57,Math.sign(b.y-threat.y)*threat.dir||1);
    // The chest leans over the planted knee on a forward smother. Keep
    // the boots fixed and the ball at its actual interception point.
    const lean=lunge?0:clamp((gap-.5)/Math.max(.01,gap),0,.22);
    w.scoop={keeperId:threat.id,time:w.time,end:{x:b.x/W,y:b.y/H},
     contact:{x:lerp(threat.x,b.x,lean)/W,y:lerp(threat.y,b.y,lean)/H,height:.12,reaction:lunge?.3:.19,gather:!lunge,scoop:true,rush:true,lunge}};
    w.parry=null;pickUp(w,threat);secureSave(w,threat,w.scoop,w.scoop.time);w.phase="골키퍼 일대일 차단";return;
   }
   const closing=threat?((b.x-threat.x)*threat.vx+(b.y-threat.y)*threat.vy)/Math.max(.1,gap):0;
   // Take the same chance on an exposed ball. With a controlled touch,
   // an eager player commits sooner and can also miss more often. Use the
   // original roll for both outcomes so intent adds no accuracy bonus.
   const intent=chasing||inArea||behind||ballFirst?0:pressIntent(threat,individual);
   const leg=closing>.65?Math.min(reach,1.21+.096*Math.min(4.9,closing)):1.12;
   if(balanced&&threat&&gap<leg&&gap<pressure+.44&&(pressure<2.15||chasing&&gap<1.15)&&threat.row!==0&&owner.hold>.26-intent*.09){
    // The equipped skill affects the attempt, but a withdrawn boot must
    // not earn a successful skill activation or consume its cooldown.
    const attack=!behind&&threat.skills?.includes("tackle")?4:0;
    const escaping=owner.hold<1.4&&opp.filter(q=>distance(owner,q)<4.8).length>=2;
    const protect=owner.duel?.bonus||(escaping&&proc(w,owner,"escape",4))||0;
    if(escaping&&!owner.duel?.duration&&(protect&&owner.skillAt===w.time||
      !protect&&hash(owner.id+"|escape|"+Math.floor(w.time*2))<clamp(.22+skillDelta(owner.dribble)*.005,.07,.44)&&
      !w.motions?.some(m=>m.id===owner.id&&m.time+m.duration>w.time)))
     skillMotion(w,owner,"escape",.49,(owner.y-threat.y)*owner.dir);
    const shield=(behind||owner.duel?.kind==="shield")&&!protect?(owner.duel?.guard??proc(w,owner,"shield",4)):0;
    // One committed step replaces several 100 ms rolls. Keep a second
    // defender live without granting a series of tries to the same boot.
    const chance=clamp((behind?.09:.245)+(threat.def+attack-control-protect)*.005+
     (threat.physical-strength-shield*1.5)*.0025,.055,.35);
    const roll=rng()/(1+intent*.44),win=!chasing&&gap>.32&&pressure<2.02&&
     (!w.challenge||w.time-w.challenge.time>.62)&&!owner.duel?.release?chance:rate(chance);
    const planted=Math.hypot(threat.vx,threat.vy)<1.3&&closing<1;
    // A long touch rolled onto a waiting boot needs no lunging step.
    // Keep the reach penalty when the defender still has to stretch.
    const loose=chasing||owner.roll||owner.firstTouch&&owner.hold-(owner.firstTouch.start||0)<owner.firstTouch.duration;
    // Compare the foot race through the next physics step. A player
    // closing fast can reach the rolling ball before the carrier resets.
    const reachGap=gap-clamp(closing*DT,0,.4);
    let exposed=ballFirst&&loose?ease((1.05-gap)/.55)*ease((distance(owner,b)-reachGap+.16)/.52):0;
    if(exposed&&planted&&owner.roll&&!chasing){
     // A dribbler catching a short roll can still draw it across the
     // standing boot. Keep the full risk for a heavy touch or a lunge.
     const nextReach=Math.hypot(b.x-owner.x+(owner.roll.vx-owner.vx)*DT,
      b.y-owner.y+(owner.roll.vy-owner.vy)*DT);
     exposed*=ease((nextReach-.37)/.32);
    }
    const reachChance=win*(planted?.45:!behind&&closing>1.6&&ballFirst?1.22:1);
    if(roll<lerp(reachChance,.52+chance,exposed)){
    // Poke the ball from the point of contact and cushion it over a stride.
    const dx=b.x-threat.x,dy=b.y-threat.y;
    w.replant={id:owner.id,until:w.time+.74};
    w.challenge=tacklePose(w,owner,threat,"tackle",Math.atan2(dx,dy),gap,closing);
    if(attack)proc(w,threat,"tackle",attack);
    skillMotion(w,threat,"tackle",.54,w.challenge.leadLeft?-1:1);
    defensiveAction(w,threat,"tackles");
    if(w.challenge.slide){
     // A sliding boot knocks the ball loose. The tackler must rise
     // before entering the race for it again.
     w.challenge.spill=true;
     const origin={x:b.x,y:b.y},velocity=tackleSpillVelocity(owner,threat,dx,dy,closing);
     Object.assign(b,{owner:null,side:threat.side,...velocity,vz:.72,z:.07,
      flight:{kind:"loose",side:threat.side,playerId:threat.id,age:0,origin,tackleSpill:true}});
     owner.duel=null;owner.knock=null;
     w.receipt=null;w.lastPass=null;w.phase="슬라이딩 태클";return;
    }
    pickUp(w,threat,{duration:.38,push:threat.vx*.052,open:threat.vy*.052});
    w.phase="볼 탈취 · 역습";return;}
    // Commit one foot. An exposed touch may be nicked, or the runner
    // can pull it across the same boot. Never resample while extended.
    if(!chasing&&pressure<2.02&&gap>.32&&
       (!w.challenge||w.time-w.challenge.time>.62)&&!owner.duel?.release){
     const yaw=Math.atan2(b.x-threat.x,b.y-threat.y);
     const miss=!planted&&roll<win+.12&&closing>.6;
     const cue=tacklePose(w,owner,threat,miss?"missed-tackle":"checked-reach",yaw,gap,closing);
     if(miss||cue.slide){
      cue.kind="missed-tackle";
      defensiveAction(w,threat,"missed");
      w.missed={id:threat.id,time:w.time,yaw,strength:.65};
     }
     w.replant={id:threat.id,until:w.time+(cue.slide?.76:miss?.52:.32)};
     w.challenge=cue;
     let side=owner.duel?.side||Math.sign(owner.y-threat.y)||owner.dir;
     const tx=owner.x+owner.dir*2.25,clearExit=s=>{
      const ty=owner.y+s*1.62;
      return ty>1&&ty<H-1&&!opp.some(q=>q!==threat&&Math.hypot(tx-q.x-.2*q.vx,ty-q.y-.2*q.vy)<1.52);
     };
     // Against a square marker, a free opposite shoulder can still
     // offer an exit. Never reverse a committed feint or cut into a hip.
     const canCut=distToGoal>17&&shotDist<97&&owner.vx*d>.65;
     if(canCut&&!clearExit(side)){
      side=!owner.duel&&Math.abs(owner.y-threat.y)<.42&&Math.abs(owner.vy)<1.3&&
       clearExit(-side)?-side:0;
     }
     if(canCut&&side){
      cue.evade=true;cue.escapeSide=side;cue.avoid=clamp(.46+owner.dribble*.004,.58,.91);
      owner.firstTouch={dx:b.x-owner.x,dy:b.y-owner.y,reach:distance(b,owner),start:owner.hold,
       duration:.42,push:d*.14,open:side*.39};
      owner.evade=side;owner.think=0;
     }
    }
   }
   if(receiving&&b.z>.12)return;
   // The ball is playable again when the next boot catches up. A
   // successful challenge above has already ended this possession.
   if(chasing){
    w.phase="드리블 돌파";return;
   }
   const duel=w.challenge;
   if(duel?.intercept&&duel.slide&&duel.id===owner.id&&w.time-duel.time<.77){
    w.phase="슬라이딩 패스 차단";return;
   }
   if(duel?.evade&&duel.victim===owner.id&&w.time-duel.time<.27&&distToGoal>14){
    w.phase="태클 회피 · 드리블 돌파";return;
   }
   if(owner.duel?.release&&owner.hold-owner.duel.start>=.29){
    if(releaseTrick(w,owner,opp))return;
    // The defender closed the window during the wind-up. Keep a normal
    // cut, cancel the flick and never count the abandoned trick as a hit.
    owner.duel.release=false;owner.duel.skill=null;
    w.motions=w.motions?.filter(m=>m.id!==owner.id);
   }
   const chance=chanceFor(owner,opp);
   if(!chance.one&&owner.duel?.fakeFoot&&owner.hold-owner.duel.start<owner.duel.duration*.59){
    w.phase="슛 페인트 · 접기";return;
   }
   if(chance.one)w.breakUntil=w.time+.68;
   else if(settlingBreak(w,chance))chance.one=true;
   // A parry belongs to this touch only. Set the plant foot first; keep
   // the usual pass decision if the angle closes or a defender arrives.
   if(owner.spillAt!=null&&w.time-owner.spillAt<.85&&owner.hold>=.2&&
      chance.forward>1&&chance.d<16.5&&chance.dy<9&&chance.pressure>(chance.clear?1.05:1.25)&&
      (chance.clear||chance.pressure>2.6)&&!needsTurn(owner)&&shoot(w,owner,opp,rng)){
    w.phase="세컨드볼 · 재슈팅";return;
   }
   // Control a low clearance before hitting it with the next stride.
   if(w.time-owner.cornerTouch<.86&&owner.hold>=.2&&chance.d<25&&chance.dy<14&&
      chance.pressure>1.45&&(chance.clear||chance.pressure>2.35)&&!needsTurn(owner)&&shoot(w,owner,opp,rng)){
    w.lastStrike.secondCorner=true;w.phase=owner.returnSource==="freekick"?"프리킥 세컨드볼 슈팅":"코너킥 세컨드볼 슈팅";return;
   }
   // A return from the byline is a finish for the arriving teammate,
   // not a reset. Keep it only for a materially wider view of goal and
   // an unobstructed, onside runner inside the penalty area.
   if(owner.row>=2&&owner.hold>=.2&&chance.forward<12&&
      chance.dy>Math.max(8,1.2*chance.forward)&&chance.dy<24){
    const opening=Math.atan2(7.32*chance.forward,chance.d**2-3.66**2);
    const runner=passChoice(owner,mates,opp,()=>.5,w,c=>{
     if(c.q.row<2||c.gain>-.5||c.gain< -11||c.len>26||
        c.space<2.5||c.clearance<1.85||Math.abs(c.point.y-34)>7.5||
        depth(c.point,d)<88.5||depth(c.q,d)>shotDist)return false;
     // A fast runner can cover the last metre before a long square
     // pass arrives. Let the normal cross decision lead that run.
     if(c.q.vx*d>2&&c.len>11&&c.gain>=-1)return false;
     const gap=distance(c.point,goal(d));
     return Math.atan2(7.32*(chance.forward-c.gain),gap*gap-3.66**2)>opening+.14;
    });
    if(runner){executePass(w,owner,runner,rng,"컷백");return;}
   }
   if(takeKeeperOn(w,owner,chance,opp))return;
   // A clean first touch allows an early finish. A fast pass received
   // while sprinting needs one stride to settle under a closing keeper.
   const closingGK=chance.keeper;
   if(chance.one&&closingGK&&closingGK.vx*closingGK.dir>1.4&&owner.firstTouch&&owner.hold<.31&&
      owner.hold<owner.firstTouch.duration&&chance.forward>7&&chance.pressure>2.7&&
      owner.vx*d>2.3&&distance(owner,closingGK)>2.2){
    w.phase="일대일 · 첫 터치";return;
   }
   if(chance.d<19&&needsTurn(owner)&&chance.dy<14){
    // Back to goal under pressure: find a free boot before another turn.
    // A runner already aligned or clean through keeps the shot.
    const pinned=owner.hold>=.75&&chance.pressure<2.1&&owner.vx*d<.9;
    if(!chance.through&&owner.hold>=.4&&owner.row>=2&&
       (chance.pressure<2.6||chance.forward<4&&chance.dy>5)&&
       (owner.vx*d<.75||chance.dy>chance.forward)){
     const outlet=passChoice(owner,mates,opp,()=>.5,w,c=>c.q.row>=2&&
      c.len<16&&c.space>2.4&&c.clearance>2&&Math.abs(c.point.y-34)<(pinned?15:10)&&
      depth(c.q,d)<=Math.max(shotDist,secondDefender(w.players,owner.side,d))&&
      distance(c.point,goal(d))<(pinned?21:Math.min(16,chance.d+2)));
     if(outlet){executePass(w,owner,outlet,rng,"박스 안 연결");return;}
    }
    // Preserve the chosen exit, including across replay snapshots.
    if(!pinned){owner.tx=goal(d).x;owner.ty=34;}
    // A second marker closes the shoulder. Commit to an open outlet
    // instead of turning into the same block on every decision tick.
    if(owner.hold>=.79&&chance.pressure<2.7&&owner.row>=2&&!chance.one&&
       !chance.through&&owner.vx*d<1.8&&chance.forward>1.4){
     const outlet=passChoice(owner,mates,opp,()=>.5,w,c=>c.q.row>=2&&c.len>3&&c.len<14&&
      c.space>1.8&&c.clearance>1.38&&depth(c.q,d)<=Math.max(shotDist,secondDefender(w.players,owner.side,d))&&
      distance(c.point,goal(d))<Math.min(chance.d+4,19));
     if(outlet){executePass(w,owner,outlet,rng,"박스 안 연결");return;}
    }
    w.phase="슈팅 준비";return;
   }
   // Stay with a clear break even when the striker needs a settling step.
   if(chance.one){
    if(shouldShoot(owner,chance,w.time,rng))shoot(w,owner,opp,rng);
    else w.phase="일대일 · 전진";
    return;
   }
   if(w.time<w.breakUntil&&chance.d<20){
    if(chance.clear&&owner.hold>=.2)shoot(w,owner,opp,rng);
    else w.phase="일대일 · 슈팅 준비";
    return;
   }
   // A first reception already deep beside the goal has no forward runway.
   // Preserve an immediate cross there when the shooting angle is closed.
   const runwayToGoal=finishRunway(owner,chance,opp);
   const byline=chance.forward<12&&chance.dy>17&&w.flankRun!==owner.id;
   const wideOpen=!byline&&openFlank(owner,opp);
   if(wideOpen)w.flankRun=owner.id;
   if(w.flankRun===owner.id){
    const inBox=chance.forward<=16.5&&chance.dy<=20.16;
    const arrived=chance.pressure<3.05;
    // Look for the free runner once cover arrives. Keep the ball if
    // there is no onside teammate with a clean line into the box.
    const selling=owner.duel?.shoulder&&owner.hold-owner.duel.start<owner.duel.duration*.44;
    if(!runwayToGoal&&arrived&&owner.hold>=.2&&shotDist>72&&(!selling||chance.pressure<1.6)){
     const support=passChoice(owner,mates,opp,rng,w,c=>c.q.row>=2&&
      c.len<27&&c.space>2.15&&c.clearance>1.65&&Math.abs(c.point.y-34)<12&&
      depth(c.point,d)>82&&c.gain>(inBox?-10:0)&&
      depth(c.q,d)<=Math.max(shotDist,secondDefender(w.players,owner.side,d))&&
      distance(c.point,goal(d))<chance.d-1);
     if(support){executePass(w,owner,support,rng,support.gain<0?"컷백":"박스 안 연결");return;}
    }
    if(inBox&&chance.clear&&chance.dy<13&&chance.d<18.5&&owner.hold>=.2&&
       chance.forward>1.4&&chance.dy<chance.forward*1.55){
     shoot(w,owner,opp,rng);return;
    }
    if(!arrived&&(wideOpen||chance.through||chance.clear)&&chance.forward>2){
     w.phase=inBox?"박스 안 돌파":"측면 돌파";return;
    }
    if(!wideOpen&&!inBox&&!chance.through)w.flankRun=null;
   }
   if(overload&&!chance.through&&!runwayToGoal&&!wideOpen&&finishBreak(w,owner,opp,chance,overload,rng))return;
   // After beating a marker, a runner cutting onto the strong foot can
   // use a brief open lane before the covering defender steps across.
   const beaten=owner.duelTrail;
   if(beaten&&owner.row>=2&&owner.shoot>=72&&owner.fatigue>42&&
      chance.clear&&chance.d>=16&&chance.d<=24&&chance.dy<=12&&
      !chance.one&&pressure>2.1&&owner.hold-beaten.hold<2.25&&
      w.time-owner.lastShot>3&&!needsTurn(owner)&&!owner.duel?.duration&&
      (chance.dy<6||strongSide(owner)*(owner.y-34)<0&&owner.vy*(34-owner.y)>0)&&
      beatMarker(owner,beaten,opp.find(q=>q.id===beaten.marker))&&
      shoot(w,owner,opp,rng,null,true))return;
   if(surpriseShot(w,owner,chance,mates,opp,rng))return;
   if(!chance.one&&!chance.through&&openFinish(owner,chance)){
    if(owner.hold>.19&&shoot(w,owner,opp,rng))return;
    w.phase="슈팅 준비";return;
   }
   // Keep a clear diagonal run ahead of the generic pass timer. Recheck
   // next step so a closing defender can still force a layoff. A byline
   // cutback is evaluated separately, before the finish.
   if(runwayToGoal){
    if(chance.d<18.5&&owner.hold>.19&&!needsTurn(owner)&&!owner.duel?.duration&&
       shoot(w,owner,opp,rng))return;
    w.phase="드리블 돌파";return;
   }
   const transferring=owner.duel?.duration&&owner.hold-owner.duel.start<owner.duel.duration*.76&&pressure>1.45;
   // In space the carrier can take another stride as the run develops.
   // Keep the first-time finish, cross, wall pass and pressure escape.
   const waitingRun=w.runPlan?.owner===owner.id&&w.time<w.runPlan.readyAt;
   const unfolding=(split&&split.phase!=="burst"&&w.time-split.start<.7||waitingRun)&&
    owner.hold<.9&&pressure>4.5&&shotDist<78&&owner.vx*d>.6&&owner.detail.tempo!=="fast";
   const turning=owner.firstTouch?.exit&&owner.hold<1.15&&pressure>1.23;
   const recoveringContact=owner.shieldExit&&owner.hold<owner.shieldExit.until&&pressure>1.5&&shotDist<80;
   const driving=turning||transferring||unfolding||recoveringContact||driveWindow(w,owner,opp,pressure,shotDist);
   if(!chance.one&&!chance.through){
    if(!driving&&chance.d>19&&personalPass(w,owner,mates,opp,rng,shotDist,pressure))return;
    if(!wideOpen&&w.lastPass?.wall&&shotDist<87&&combine(w,owner,mates,opp,rng,shotDist,pressure))return;
    // A winger can deliver on the stride after beating a marker,
    // even when the initial crossing window closed during the duel.
    const trail=owner.duelTrail;
    const escaped=trail&&wing(owner)&&shotDist>80&&owner.hold>=2.1&&owner.hold-trail.hold<1.95&&
     !transferring&&pressure>1.7&&beatMarker(owner,trail,opp.find(q=>q.id===trail.marker));
    const planting=owner.duel?.shoulder&&owner.hold-owner.duel.start<owner.duel.duration*.37&&pressure>1.7;
    if(!wideOpen&&!planting&&shotDist>70&&shotDist<102&&chance.dy>13&&owner.hold>=.4&&(owner.hold<(wing(owner)&&shotDist>80?2.1:1.2)||escaped)&&
       rng()<rate(clamp((shotDist>84&&chance.dy>17?.40:.46)+affinity(owner,"delivery")*.11,.40,.58))&&openCross(w,owner,mates,opp,rng))return;
    if(!driving&&(!w.lastPass?.wall||w.time-w.lastPass.time>1.8)&&shotDist<85&&combine(w,owner,mates,opp,rng,shotDist,pressure))return;
   }
   // A pressured forward can lay off to a better angle before winding up.
   // Never delay a clean break, a tap-in or a shot against an exposed keeper.
   if(!transferring&&!wideOpen&&!chance.one&&!chance.through&&chance.d>10&&shotDist>68&&owner.hold>=.3&&
      (dangerousCarrier(owner)||!chance.clear||chance.dy>12)&&owner.row>=2){
    const lane=passChoice(owner,mates,opp,()=>0,w,c=>front(c.q)&&(wing(c.q)||c.q.row===2)&&
     c.len<25&&c.clearance>2.55&&c.space>3&&c.gain> -5&&Math.abs(c.point.y-34)<12&&
     distance(c.point,goal(d))<Math.min(21,chance.d+(chance.clear?-2:2)));
    const facingAway=lane&&lane.q.vx*d< -1&&chance.d<17&&chance.dy<11&&
     pressure>1.8&&distance(lane.point,goal(d))>chance.d-3;
    if(lane&&!facingAway&&lane.value>6){executePass(w,owner,lane,rng,lane.gain<0?"공격 연결 · 컷백":"공격 전개 · 공간 패스");return;}
   }
   const shotReady=shouldShoot(owner,chance,w.time,rng);
   // Clear one-on-ones remain immediate; difficult wide or crowded looks
   // compare a real teammate's available space before shooting.
   if(shotReady){
    const difficult=(dangerousCarrier(owner)||owner.shotCount>=3)&&chance.pressure<4.5&&chance.d>11||chance.dy>13||!chance.clear&&chance.d>13||chance.d>24;
    const option=!chance.one&&!chance.through&&difficult?passChoice(owner,mates,opp,rng,w,q=>front(q.q)&&depth(q.point,d)>78&&Math.abs(q.point.y-34)<15&&q.clearance>2.7&&q.space>3.2&&distance(q.point,goal(d))<chance.d+(!chance.clear?2:-3)):null;
    const better=option&&option.value>4+mentality(owner.tactic)*1.5;
    if(better){executePass(w,owner,option,rng,"공격 연결 · 컷백");return;}
    const last=w.lastPass;shoot(w,owner,opp,rng,last?.restart==="corner"&&last.to===owner.id&&w.time-last.time<3?{kind:"corner",assistId:last.from,decisionId:last.decisionId}:null);return;
   }
   // Keep attacking the open channel. No sideways outlet while through on goal.
   if(chance.through){w.phase="돌파";return;}
   if(unfolding){w.phase="침투 타이밍 탐색";return;}
   // Let the planted foot finish the move before recycling possession.
   // Shots, combinations, challenges and crosses still take priority.
   if(owner.hold<owner.burstUntil&&pressure>1.3){w.phase=owner.duelCount>1?"연속 드리블 돌파":"드리블 돌파";return;}
   if(owner.duel&&owner.duel.kind!=="shield"&&owner.hold-owner.duel.start<(owner.duel.duration??.7)){
    w.phase=owner.duelCount>1?"연속 드리블 돌파":owner.duel.fakeFoot?"슛 페인트 · 접기":owner.duel.shoulder?"바디 페인트":owner.duel.kind==="feint"?"헛다리 짚기":
     owner.duel.skill==="elastico"?"플립플랩":owner.duel.skill==="roulette"?"마르세유 턴":owner.duel.skill==="doubleTouch"?"더블 터치":"방향 전환";return;
   }
   if(owner.row===1&&shotDist<30&&pressure<5.5&&owner.hold>.35&&rng()<rate(.20)){
    const outlet=passChoice(owner,mates,opp,rng,w,q=>q.gain>4&&q.len<23&&q.clearance>3&&q.space>4);
    if(outlet){executePass(w,owner,outlet,rng);return;}
    clearUpfield(w,owner,rng);return;
   }
   // A safe carry is evaluated only after shots, crosses, challenges and
   // an immediate one-two return; it never suppresses a real finish.
   // A skilful runner who has actually escaped the first marker may
   // carry into a second encounter instead of automatically recycling.
   // The normal tackle/shot/combination logic above still takes priority.
   const trail=owner.duelTrail;
   if(trail&&canChain(owner)&&owner.vx*d>1&&pressure>2.25&&shotDist<79&&
      depth(owner,d)>trail.depth+2.3){
    const old=opp.find(q=>q.id===trail.marker);
    const next=opp.some(q=>q.row&&q.id!==trail.marker&&(q.x-owner.x)*d>1.1&&(q.x-owner.x)*d<7&&Math.abs(q.y-owner.y)<3.4);
    if(beatMarker(owner,trail,old)&&next){w.phase="연속 돌파 준비";return;}
   }
   if(driving){w.phase="드리블 전진";return;}
   const route=w.attack?.mode,runway=openForwardCorridor(owner,opp,pressure);
   const tempo=clamp(pressure<4?.78:owner.firstTouch&&owner.hold<.45?1.1:1,.75,1.1)*(1-Math.min(0,mentality(owner.tactic))*.22)*(owner.detail.tempo==="fast"?.47:owner.detail.tempo==="slow"?1.12:.68)*(owner.detail.approach==="counter"?.82:owner.detail.approach==="possession"?1.16:1)*
    (route==="vertical"?.88:route==="link"?1.14:1)*(1-flow(w,owner.side).chase*.18+flow(w,owner.side).protect*.13)*(1+mentalFor(owner,w,pressure).hesitation);
   // A central carrier advances through a supporting teammate when an open
   // outlet is genuinely available, rather than dribbling the entire pitch.
   if(!chance.one&&shotDist>40&&shotDist<79&&owner.hold>clamp(tempo*.82,.32,1.12)&&Math.abs(owner.y-34)<15){
    const option=passChoice(owner,mates,opp,rng,w,q=>front(q.q)&&Math.abs(q.point.y-owner.y)>8&&q.gain>(runway?1:pressure>4?-1:-6)&&q.clearance>2.4&&q.space>3&&
     (route!=="carry"||q.gain>3||q.space>6)),outlet=option&&option.value>5;
    if(outlet&&option.len<(owner.detail.passing==="direct"?36:owner.detail.passing==="short"?19:27)){executePass(w,owner,option,rng,"공격 전개 · 공간 패스");return;}
   }
   if(!chance.one&&owner.hold>tempo&&(pressure<8||owner.hold>tempo+.65||rng()<rate(.33))){
    const choice=passChoice(owner,mates,opp,rng,w,wing(owner)&&shotDist>50&&shotDist<80&&pressure>4&&owner.hold<1.85?q=>q.gain>0||q.space>8&&depth(q.point,d)>shotDist-4:null);
    if(choice&&choice.gain< -4&&pressure>4.5&&owner.hold<2.6&&shotDist<75&&owner.row>=2&&owner.detail.approach!=="possession"&&owner.vx*d>1){
     w.phase="드리블 전진";return;
    }
    // Take a few strides into genuinely empty space before a harmless
    // sideways reset. Do not override a forward runner, a shot, a cutback,
    // a pressed player or a deliberate possession instruction.
    if(choice&&choice.gain<2&&owner.row>=2&&shotDist>27&&shotDist<75&&
       pressure>5.6&&owner.hold<1.75&&owner.vx*d>.8&&owner.detail.approach!=="possession"){
     const ahead={x:owner.x+d*4,y:clamp(owner.y+owner.vy*.55,2,H-2)};
     if(clearSpace(ahead,opp)>3.6){w.phase="드리블 전진";return;}
    }
    // Do not feed a marker when the carrier can move the angle himself.
    if(choice&&owner.row>=2&&shotDist>30&&shotDist<83&&owner.hold<1.9&&
       pressure>3.2&&owner.vx*d>.7&&owner.detail.approach!=="possession"&&
       (choice.space<1.9||choice.clearance<1.7&&choice.gain<9)&&
       clearSpace({x:owner.x+d*3.5,y:owner.y+owner.vy*.4},opp)>2.8){
     w.phase="드리블 전진";return;
    }
    if(choice&&(choice.value>0||pressure<4||owner.hold>2.8)){
     const urgent=flow(w,owner.side).chase>.55&&choice.gain>5&&choice.clearance>2.5;
     executePass(w,owner,choice,rng,urgent?"추격 · 전진 패스":null);return;}
   }if(owner.hold>.48&&w.phase!=="킥오프")w.phase="볼 운반";return;
 }
 function playFlight(w,minute,index,rng,events,incidents,decisions,policy,players,sides,chasers){
  const b=w.ball;
  const f=b.flight,old={x:b.x,y:b.y,z:b.z,vz:b.vz};
  // Recompute for every new strike, after any touch, curl or launch adjustment.
  if(f?.kind==="shot"&&f.onFrame===undefined)f.onFrame=onFrame(b);
  advanceFlight(b);
  // Segment/point intersection prevents tunnelling at high ball speed.
  const dx=b.x-old.x,dy=b.y-old.y,l2=dx*dx+dy*dy;
  const highBall=f?.cross||f?.loft&&(f.keeperBall||f.kind==="clearance");
  // Through balls already have a swept boot/volley limit. A second
  // thigh-trap check here would discard the strike before it is resolved.
  const openLoft=(f?.kind==="pass"||f?.fallenLoft)&&f.loft&&!f.through&&!f.rolling&&!f.cross&&!f.keeperBall&&
   !f.restart&&!f.releaseRestart&&!f.deflected&&!f.trick;
  let intercept=null,interceptT=2,edgeT=1,interceptDistance=Infinity,chest;
  if(b.x<0||b.x>W)edgeT=Math.min(edgeT,clamp(((b.x<0?0:W)-old.x)/(dx||1),0,1));
  if(b.y<0||b.y>H)edgeT=Math.min(edgeT,clamp(((b.y<0?0:H)-old.y)/(dy||1),0,1));
  // Only outfielders outside the entire swept segment can be skipped.
  // Leave 3 m for the largest read radius (2.502 m), stretched blocks,
  // and every skill trigger. A keeper or trick marker can still produce
  // a replay cue without touching the ball.
  const left=Math.min(old.x,b.x)-3,right=Math.max(old.x,b.x)+3;
  const top=Math.min(old.y,b.y)-3,bottom=Math.max(old.y,b.y)+3;
  const trickMarker=f?.trick?f.markerId:null;
  // Close-range shots may reach the line within the first time step.
  if(f?.kind==="shot"||f?.trick||f?.age>.12||!f)for(const p of players){
   if(p.row&&p.id!==trickMarker&&(p.x<left||p.x>right||p.y<top||p.y>bottom))continue;
   // A lunging player can still block a shot but cannot trap a pass until planted.
   if(f?.kind!=="shot"&&w.missed?.id===p.id&&w.time-w.missed.time<.25)continue;
   if(p.slipUntil>w.time||w.shotLanding?.id===p.id&&w.time-w.shotLanding.at<.55)continue;
   const reclaim=f?.rebound&&p.id===f.playerId&&!p.row;
   if(f?.playerId===p.id&&!reclaim&&(f.keeperBall||f.age<(f.deflected?1.35:.65)))continue;
   if(f?.loft&&f.receiver===p.id){
    const hit=chestContact(p,f,old,b,dx,dy,sides[other(p.side)]);
    if(hit&&hit.u<interceptT&&hit.u<=edgeT){
     chest=hit;intercept=p;interceptT=hit.u;interceptDistance=.28;
     continue;
    }
   }
   let u=clamp(((p.x-old.x)*dx+(p.y-old.y)*dy)/Math.max(.001,l2),0,1);
   const rollingTeam=f?.rolling&&f.kind==="pass"&&p.side===f.side&&!f.deflected&&p.id!==f.playerId;
   if(rollingTeam){
    u=meetRoll(p,old,dx,dy);
    if(u==null)continue;
   }
   // A deflection already at a player's feet can be played immediately.
   // Otherwise a runner behind the ball wins at u=0 even as the ball
   // rolls away from him towards an opponent standing over it.
   if(f?.deflected&&p.row&&old.z<=1.15&&(p.x-old.x)**2+(p.y-old.y)**2<=1)u=0;
   // The nearest point in the horizontal plane can still be above a
   // runner. Test where the descending ball enters his vertical reach.
   const cornerRunner=f?.corner?.joiningId===p.id;
   if(f?.cross&&(p.row||cornerRunner)&&old.z>b.z&&old.z>1.05&&b.z<=2.5){
    u=Math.max(u,(old.z-headCeiling(p))/(old.z-b.z));
    if(u>1)continue;
   }
   const px=old.x+u*dx,py=old.y+u*dy,height=lerp(old.z,b.z,u);
   const prior=rollingTeam?(1-u)*DT:0,dist=Math.hypot(p.x-p.vx*prior-px,p.y-p.vy*prior-py),keeper=p.row===0&&depth(p,p.dir)<17;
   // An airborne collection must reach a real foot, thigh or chest.
   // Leave headers, glove catches and deflected challenges to their own
   // contact envelopes. A rising ball cannot be trapped two metres away.
   if(p.row&&f?.kind==="pass"&&!f.rolling&&!f.deflected&&height<=1.15&&
      !(f.cross&&height>1.05)&&dist>(height>.72?.79:1.01))continue;
   // The edge of the collection radius is not the receiver's boot.
   // Let an approaching delivery travel the remaining fraction of a
   // stride when it will come closer on the next swept segment.
   if(u===1&&p.row&&f?.kind==="pass"&&p.id===f.receiver&&!f.deflected&&!f.cross&&
      !f.rolling&&height>.13&&height<1.15&&old.z>height&&dist>.86&&
      (p.x-px)*(dx-p.vx*DT)+(p.y-py)*(dy-p.vy*DT)>.2)continue;
   if(f?.trick&&p.id===f.markerId&&f.age<.91){
    // Check the actual line between the boots instead of trapping the
    // ball inside the usual collecting radius before it reaches the legs.
    const gap=(p.x-px)*f.dir;
    const low=f.trick==="nutmeg";
    if(low&&!f.threaded&&gap>.04&&f.age<.49)continue;
    const cleared=low?Math.abs(py-p.y)<clamp(.23-.003*skillDelta(p.def),.13,.29):
     height>p.heightCm*.01+.18&&dist<1.2;
    if(!f.threaded&&gap<=.04&&cleared){
     f.threaded=true;
     if(!w.missed||w.time-w.missed.time>.85){
      const exit=f.exit;
      w.missed={id:p.id,time:w.time,yaw:Math.atan2(-f.dir*.65,-exit),strength:.5,runner:f.playerId,
       dir:f.dir,vx:p.vx,vy:p.vy,pre:.12,duration:.65,load:.5,exit,kind:"wrong-foot"};
     }
    }
    if(low&&f.threaded&&gap<.35)continue;
   }
   // Sample the actual keeper plane, including curl and gravity. A shot
   // already behind the keeper must never trigger a second reach.
   if(keeper&&p.side!==f?.side&&f?.kind==="shot"&&f.onFrame&&!f.chip&&
      !f.keeperPlane&&f.restart!=="penalty"&&dx*f.dir>0){
    const plane=(p.x-old.x)/dx;
    if(plane>=0&&plane<=edgeT){
     const age=f.age-(1-plane)*DT;
     f.keeperPlane={age,height:lerp(old.z,b.z,plane),lateral:old.y+dy*plane-p.y};
    }
   }
   // Record the first overhead crossing even when the ball clears the gloves.
   // Replay can then time a missed jump without touching the shot outcome.
   if(keeper&&f?.chip&&p.side!==f.side&&!f.overhead&&u<=edgeT&&
      (p.x-px)*f.dir<.42&&Math.abs(p.y-py)<2.15&&height>1.72){
    const age=f.age-(1-u)*DT;
    f.overhead={age,x:p.x/W,y:p.y/H,side:clamp(py-p.y,-.55,.55),
     height:Math.min(height,p.heightCm*.01+.48+clamp((age-.17)*1.34,0,.38)),dir:p.dir};
   }
   if(!p.row&&highBall&&!cornerRunner){
    if(p.side!==f.side&&keeper&&!(w.parry?.id===p.id&&w.time<w.parry.rise)){
     const contact=highTouch(p,f,old,b,dx,dy,l2,edgeT);
     if(contact!=null&&contact<interceptT){intercept=p;interceptT=contact;continue;}
    }
    // A cross below hand height still has to pass within one stride.
    if(height>=1.4||dist>1.03)continue;
   }
   if(openLoft&&p.row&&!loftReach(p,px,py,height,u))continue;
   const nearPass=p.row&&f?.kind==="pass"&&dist<=(p.side===f.side?1.85:2.35)&&height<=1.15&&!f.deflected;
   const receive=nearPass&&!f.loft&&!(f.cross&&height>1.05)&&p.side===f.side&&p.id===f.receiver&&f.origin&&(distance(f.origin,p)>=18||distance(f.origin,p)>=12&&Math.hypot(b.vx,b.vy)>13)&&dist<=1.50+skillDelta(p.dribble+2)*.016?proc(w,p,"touch",2):0;
   const readBoost=nearPass&&f.origin&&distance(f.origin,p)<12?2:3;
   const read=nearPass&&!keeper&&!(f.cross&&height>1.05)&&p.side!==f.side&&dist<=1.83+skillDelta(p.def+readBoost)*.022?proc(w,p,"read",readBoost):0;
   const radius=keeper?(f?.kind==="shot"?(f.restart==="penalty"?penaltyReach(p,f,py,height):f.header?2.45+p.keeper*.014:f.chance==="one-on-one"?2.46+p.keeper*.014:2.7+p.keeper*.016):2.7+p.keeper*.016):f?.kind==="shot"?1.05+skillDelta(p.def)*.007:f?.kind==="pass"?(p.side===f.side?(p.id===f.receiver?1.50:1.30)+skillDelta(p.dribble+receive)*.016:1.83+skillDelta(p.def+read)*.022+affinity(p,"read")*.10):1.35+p.def*.005;
   const aerial=f?.cross===true&&height>1.05,reach=f?.deflected?radius*.78:
    keeper&&f?.kind==="pass"&&!f.loft?(f.side===p.side?1.16:1.18):
    aerial&&!keeper?clamp(1.12+skillDelta(p.physical+(dist<1.4&&height<=2.55?proc(w,p,"aerial",4):0))*.009,.86,1.34):radius;
   // A free header has the same reach as a contested one. Let the ball
   // clear an undersized runner rather than snapping it down to his feet.
   if(aerial&&(p.row||cornerRunner)&&(f.corner||height>=1.32)&&(b.z>=old.z||b.z>2.5||dist>headReach(p)))continue;
   // A loose block is not another shot. The full diving radius cannot
   // collect one through a defender, or while the keeper is grounded.
   if(f?.deflected&&!p.row&&(dist>1.04||height>1.24||
      w.parry?.id===p.id&&w.time-(1-u)*DT<w.parry.rise+.16))continue;
   if(reclaim){
    // Recover the ball only as it comes within two gloved hands. A full
    // dive radius here would teleport the loose ball across the box.
    if(!keeper||w.parry?.id!==p.id||f.age<.49||depth({x:px},p.dir)>16.5||Math.abs(py-34)>20.15)continue;
   }
   if(p.row&&f?.kind==="loose"&&dist>1.5)continue;
   if(p.row&&f?.rolling&&!f.deflected&&f.kind==="pass"&&height<.42){
    const cuts=p.side!==f.side;
    const slide=cuts&&passSlide(p,dx,dy,px-p.x,py-p.y,dist);
    const step=clamp(((px-p.x)*p.vx+(py-p.y)*p.vy)/Math.max(.1,dist),0,5);
    if(dist>(slide?1.79:cuts?1.16+.064*step:1.34+.055*step))continue;
   }
   const wall=f?.wallIds&&f.age<=.5&&f.wallIds.includes(p.id);
   // Only a moving defender who has had time to react can extend
   // a boot across a low shot. The byline still ends the segment.
   const stretchBlock=p.row&&!wall&&f?.kind==="shot"&&p.side!==f.side&&
    f.restart!=="penalty"&&height<.68&&depth(p,p.dir)<12&&Math.abs(py-34)<7&&
    f.age-(1-u)*DT>.14&&Math.hypot(p.vx,p.vy)>1.55&&
    (px-p.x)*p.vx+(py-p.y)*p.vy>.38;
   if(dist>(wall?.47:stretchBlock?reach+.36:reach)||height>(keeper?(f?.chip?2.91:2.7):wall?p.heightCm*.01+.26:aerial?2.55:1.15)||u>interceptT||u>edgeT)continue;
   if(u===interceptT&&f?.rebound&&p.row&&intercept?.row&&p.side!==intercept.side){
    // Simultaneous foot contact: a balanced runner stepping into the spill
    // has a small advantage, but cannot override an earlier arrival.
    const cost=(q,gap)=>gap-.006*skillDelta(q.physical)
     -.12*clamp(((px-q.x)*q.vx+(py-q.y)*q.vy)/Math.max(.1,gap*5),-1,1);
    if(cost(p,dist)>=cost(intercept,interceptDistance))continue;
   }else if(u===interceptT&&(!f?.deflected||dist>=interceptDistance))continue;
   if(aerial&&!keeper&&rng()>clamp(.45+p.physical*.004-dist*.08,.25,.83))continue;
   if(f?.kind==="shot"){
    if(p.side===f.side||f.restart==="penalty"&&!keeper||f.attempted?.includes(p.id))continue;
    // Leave a wide or high strike alone. Outfield blocks, corners,
    // offside checks and the actual line crossing stay live.
    if(!p.row&&(!f.onFrame||!keeper||Math.abs(py-34)>20.15||depth({x:px},p.dir)>16.5))continue;
    // The dive radius is lateral reach. Do not spend the keeper's attempt
    // while the ball is still several metres short of the save plane.
    if(keeper&&u>=1&&(p.x-px)*dx+(p.y-py)*dy>.75*Math.sqrt(l2))continue;
    // A keeper already rounded cannot reach back through the striker.
    if(keeper&&f.restart!=="penalty"&&!f.header&&depth(p,f.dir)<depth(f.origin,f.dir)-.45)continue;
    if(keeper&&w.parry?.id===p.id){
     // After a dive the grounded keeper can block a shot on the same
     // side. Pushing off for the opposite corner requires a planted foot.
     const same=(py-p.y)*w.parry.side>0;
     const planted=w.time-(1-u)*DT-w.parry.rise;
     // A grounded keeper can still block on the landing side. The
     // opposite foot must take weight before the second push.
     const push=clamp(4.9+skillDelta(p.reflexes)*.032,4.15,5.65);
     const reach=(same?1.26:.62)+Math.max(0,planted-(same?0:.14))*push;
     if(dist>reach||planted<0&&height>1.35)continue;
    }
    if(keeper&&f.restart!=="penalty"){
     // A close shot arrives before a full dive. Keep a blocking radius
     // for the body, then allow extension only after the keeper reacts.
     const time=Math.max(0,f.age-DT+u*DT);
     const extension=Math.max(0,time-keeperRead(p,f));
     if(f.chip){
      // A keeper at full vertical stretch has little lateral reach.
      // Once a chip has passed overhead, it cannot be caught from behind.
      const plant=clamp(1-Math.max(0,p.vx*p.dir)*.09,.55,1);
      const roof=.01*p.heightCm+.49+Math.min(.38,extension*1.4)*plant;
      if((px-p.x)*f.dir>.28||height>roof-.17*dist*dist)continue;
     }
     const lateral=Math.abs(py-p.y);
     // The keeper can spread their arms/leg before the full dive. Reach
     // grows with actual keeper skill and available reaction time, keeping
     // a powerful placed finish dangerous without making it unstoppable.
     const lowDrive=f.chance==="one-on-one"&&!f.chip&&!f.secondEffort?
      clamp((time-.31)/.12,0,1)*clamp((.8-height)/.3,0,1):0;
     const block=(1.10-.46*lowDrive)+skillDelta(p.keeper)*.008;
     const diveSpeed=(6.0-1.22*lowDrive)+skillDelta(p.reflexes)*.014;
     const high=clamp((height-1.85)*.40,0,.36);
     if(lateral>block+extension*diveSpeed-high)continue;
    }
    // Record the attempt only on a physically reachable contact. A ball
    // that is outside the keeper's early blocking range may enter the
    // dive envelope a fraction of a second later; still roll only once.
    (f.attempted??=[]).push(p.id);
    if(keeper){
     const penalty=f.restart==="penalty";
     // On a driven breakaway the body covers the first 45 cm. Taper
     // the square-on bonus as the keeper has to reach out to either side.
     // Chips, restarts and second attempts retain their own timing.
     const drivenDuel=f.chance==="one-on-one"&&!f.chip&&!f.restart&&!f.secondEffort;
     const square=drivenDuel?clamp((1.9-dist)/1.45,0,1):
      f.chance==="one-on-one"?clamp((2.65-dist)/1.1,0,1):0;
     const base=penalty ? .22 : f.volley ? .61 : f.restart==="freekick" ? .73 : f.header ? .64 :
      f.chance==="one-on-one" ? .49+.10*square-.19*clamp((dist-.65)/1.3,0,1)-.095*clamp((dist-1.24)/.65,0,1)+skillDelta(p.reflexes)*.0025 : .705;
     // A second effort before the keeper gets set is harder to hold.
     const recovery=w.parry?.id===p.id?clamp((w.parry.rise+.64-w.time)/.9,0,1):0;
     // A set keeper sees ordinary long shots earlier. Keep the existing
     // save model for breaks, set pieces, first-time hits and loose balls.
     const setBonus=f.chance==="open-play"&&!f.volley&&!recovery?
      (.065+.08*clamp(1-Math.abs(p.vy)*.18,0,1))*clamp((distance(f.origin,goal(f.dir))-6)/7,0,1):0;
     // A keeper at full stretch has less time to close his hands.
     // Preserve central catches and the separate penalty model.
     const stretch=clamp((dist-.3)/1.6,0,1);
     const precision=clamp(((f.finish??65)-77)/11,0,1);
     const routine=clamp((77-(f.finish??65))/12,0,1);
     // Precision used to fall at the top of the scale. Saturate the
     // advantage instead and preserve reach and body-line blocks.
     const reactionCost=f.restart||f.header?0:
      .18*precision*(.46+.54*stretch)-.032*routine*(1-.5*stretch);
     // Body-line finishes favour a set keeper. Give no extra reach on
     // chips, restarts, second efforts or a dive at full stretch.
     const setBlock=f.chance==="one-on-one"&&!f.chip&&!f.restart&&!recovery?
      .125*square*clamp(1-Math.abs(p.vy)*.16,.2,1):0;
     const resetBonus=f.secondEffort?.19*(1-recovery)*(1-.55*stretch):0;
     const central=f.chance==="one-on-one"&&!f.chip&&!f.restart ? .027*(1-stretch) : 0;
     // Repeated dangerous shots give a set keeper more information.
     // Only applies if the ball already reaches the physical interception envelope.
     const readShot=!f.restart&&!f.header&&!f.volley&&!f.chip&&!f.secondEffort&&!recovery?
      .12*(f.familiarity||0)*(.45+.55*square)*clamp(.65+skillDelta(p.reflexes)*.008,.45,.90):0;
     // A low ball beyond the standing foot requires a lateral push.
     // Keep body blocks intact and charge only the unreachable fraction.
     const lowReach=drivenDuel?clamp((dist-.46)/.96,0,1)*(.45+.14*(1-square)):0;
     const matchup=penalty ? 0 : .008-lowReach+central+resetBonus+setBlock-reactionCost+setBonus+readShot+skillDelta(p.keeper,f.finish??75)*.004-recovery*.22;
     const saveBoost=penalty?proc(w,p,"penaltySave",5):
      (f.chance==="one-on-one"&&proc(w,p,"rush",4))||
      (Math.abs(py-34)>2&&dist>1.1&&proc(w,p,"dive",4))||
      (distance(f.origin,goal(f.dir))<15&&proc(w,p,"reflex",5))||0;
     const reactionKey=saveBoost?p.lastSkill:penalty?"penaltySave":f.chance==="one-on-one"?"rush":dist>1.1?"dive":"reflex";
     skillMotion(w,p,reactionKey,.65,Math.sign(py-p.y)*p.dir||1,-(1-u)*DT);
     // A keeper's concentration only matters after a physically reachable
     // attempt. Form cannot extend the dive envelope or move the goal.
     const focus=mentalFor(p,w,distance(f.origin,p),penalty?1:f.chance==="one-on-one"?.8:.3).focus;
     if(rng()>clamp(base+(p.keeper+saveBoost)*.0038-dist*.045+matchup+clamp((focus-.61)*.12,-.035,.035)+(!penalty&&dist>1.25?affinity(p,"keeper")*.018:0),drivenDuel?.05:.22,.97))continue;
    }else if(!wall){
     const line=goalLineAttempt(p,px,py,b);
     const boost=(line&&proc(w,p,"goalLine",5))||proc(w,p,"block",5);
     skillMotion(w,p,line?"goalLine":"block",.53,(py-p.y)*p.dir,-(1-u)*DT);
     if(rng()>clamp(.53+(p.def+boost-75)*.005,.32,.74))continue;
    }
   }
   intercept=p;interceptT=u;interceptDistance=dist;}
  const drop=f?.loft&&contestDrop(w,players,f,old,b,dx,dy,l2,edgeT);
  let aerial;
  if(drop&&(!intercept||drop.t<interceptT||intercept===drop.winner||intercept.id===drop.duel.rivalId)){
   intercept=drop.winner;interceptT=drop.t;aerial=drop.duel;
   if(aerial.stumble){
    const loser=players.find(q=>q.id===aerial.rivalId);
    loser.slipUntil=w.time+1.18;
    w.challenge={kind:"landing",time:w.time+.23,victim:loser.id,victimYaw:aerial.yaw,
     yaw:aerial.yaw,fall:true,victimFall:.74,crossHit:Math.sign(loser.y-intercept.y)*.8,foul:false};
   }
  }
  if(intercept){b.x=old.x+dx*interceptT;b.y=old.y+dy*interceptT;
   if(f?.kind==="shot"&&f.turn&&f.bendStep&&interceptT>0&&interceptT<1)
    placeOnBend(b,f,f.arcLengths,f.bendIndex,f.bendStart+interceptT*f.bendStep);
   // Model an outstretched arm on a moving block. Reject central body
   // contacts, short-range ricochets and keepers before awarding a restart.
   if(intercept.row>0&&f&&intercept.side!==f.side&&(f.cross||f.kind==="shot")&&
      !f.deflected&&f.age>.32&&f.restart!=="penalty"&&!(f.review?.marginM>1e-8)&&
      index<=STEPS-whistleSteps&&w.foulMinute!==minute&&!([45,90].includes(minute)&&index>STEPS-20)){
    const height=lerp(old.z,b.z,interceptT),offsetX=b.x-intercept.x,offsetY=b.y-intercept.y;
    const lateral=(dx*offsetY-dy*offsetX)/Math.max(.01,Math.hypot(dx,dy));
    // Estimate arm reach relative to stature. Ignore point-blank blocks.
    const stature=intercept.heightCm*.01;
    if(f.origin&&distance(f.origin,b)>5&&height>stature*.54&&height<stature*.87&&Math.abs(lateral)>.46&&Math.abs(lateral)<.83&&
       Math.hypot(offsetX,offsetY)<.86&&Math.hypot(intercept.vx,intercept.vy)>1.8){
     const passer=players.find(q=>q.id===f.playerId);
     if(passer){
      whistle(w,passer,intercept,minute,index,rng,incidents,decisions,policy,{x:b.x,y:b.y,height,side:Math.sign(lateral)});
      return;
     }
    }
   }
   if(f?.kind==="shot"){
    if(f.review?.marginM>1e-8){flag(w,f.review,minute,index/STEPS,decisions);return;}
    const keeper=sides[other(f.side)].find(p=>p.row===0);resolveShot(w,f,intercept.row===0?"save":"miss",keeper,minute,events,index-1+interceptT,b);
    // Record the incoming velocity before the ball is cleared or
    // deflected. Only a real outfield interception can drive this pose.
    if(intercept.row){
     const event=events.at(-1),height=lerp(old.z,b.z,interceptT);
     event.end.height=height*4;
     const speed=Math.hypot(dx,dy)/DT,reach=distance(intercept,b);
     if(event?.type==="miss"&&height>=.44&&height<1.79&&speed>14&&reach>.15){
      event.blockerId=intercept.id;
      event.blockMotion={height,speed,reach,at:clamp((index-1+interceptT)/STEPS,1e-6,1),
       yaw:Math.atan2(-dx,-dy),left:(b.x-intercept.x)*dy-(b.y-intercept.y)*dx>0};
     }
    }
    if(intercept.row&&depth(b,intercept.dir)<14&&Math.abs(b.y-34)<8){
     const q=intercept,h=lerp(old.z,b.z,interceptT),gap=distance(q,b);
     const line=goalLineAttempt(q,b.x,b.y,b);
     const slide=h<.72&&passSlide(q,dx,dy,b.x-q.x,b.y-q.y,gap);
     const event=events.at(-1);
     event.blockerId=q.id;event.goalLine=line;event.slidingBlock=slide;
     if(slide||gap>.45){
      const yaw=Math.atan2(b.x-q.x,b.y-q.y);
      w.challenge={id:q.id,time:w.time-(1-interceptT)*DT,yaw,kind:"tackle",slide,standing:!slide,
       approach:Math.atan2(q.vx,q.vy),victimYaw:Math.atan2(dx,dy),stride:Math.hypot(q.vx,q.vy),
       leadLeft:(b.x-q.x)*q.vy<(b.y-q.y)*q.vx,fall:false,reach:gap,closing:Math.hypot(q.vx,q.vy),foul:false};
      if(slide)q.slipUntil=w.time+.72;
     }
     // A stretching block leaves a live ball. A goal-line clearance
     // travels out of the central lane and cannot credit the goalkeeper.
     if(line||slide||f.secondEffort){
      const side=Math.sign(b.y-34)||Math.sign(b.vy)||q.dir;
      const origin={x:b.x,y:b.y},speed=Math.hypot(b.vx,b.vy);
      if(line&&!slide&&h<.75){
       pickUp(w,q);kick(w,q,{x:origin.x+q.dir*21,y:origin.y+side*19},"clearance",rng,{origin,loft:true});
       w.lastStrike.early=(1-interceptT)*DT;
       w.lastStrike.goalLine=true;
      }else{
       const hit=bootDeflection(w,q,event,old,dx,dy,interceptT,index);
       const vx=hit?.vx??q.dir*clamp(speed*(line?.39:.18),3,13),vy=hit?.vy??side*clamp(speed*(line?.34:.22),3,11);
       Object.assign(b,{owner:null,side:q.side,vx,vy,z:h,vz:hit?.vz??(line?3.7:1.55),
        flight:{kind:"clearance",origin,point:{x:b.x+vx,y:b.y+vy},playerId:q.id,side:q.side,
         age:0,passLine:f.passLine,deflected:true,rebound:true}});
      }
      w.lastPass=null;w.phase=line?"골라인 걷어내기":"몸을 던져 슈팅 차단";return;
     }
    }
    // A diving parry or a block is not a clean catch. Keep the ball physically
    // in play, with defender last touch; only a crossed byline awards a corner.
    const offBalance=w.missed?.id===intercept.id&&w.time-w.missed.time<.22;
    // Wet gloves affect retention only after the keeper has made the save.
    const gripRisk=(b.gripLoss||0)*clamp((Math.hypot(b.vx,b.vy)-7)/14,0,1)*clamp(1-skillDelta(intercept.handling)*.014,.6,1.3);
    // A clean body save can stick. Outside the chest line, the glove
    // angle and handling decide retention after the save has been awarded.
    const pkSave=f.restart==="penalty"&&!intercept.row;
    const pkPalm=pkSave&&hash(f.playerId+"|"+minute+"|"+f.point.y+"|glove")<
     clamp(.16+.41*Math.abs(b.y-intercept.y)+gripRisk-.004*skillDelta(intercept.handling),.10,.88);
    const tip=f.chip&&!intercept.row&&lerp(old.z,b.z,interceptT)>intercept.heightCm*.01+.28;
    // High pace and an extended arm make a clean catch harder. A glancing
    // touch keeps more of the shot's forward momentum than a body block.
    const hardHit=clamp((Math.hypot(b.vx,b.vy)-19)/12,0,1);
    const extension=clamp((Math.abs(b.y-intercept.y)-.68)/1.6,0,1);
    const fromGoal=distance(b,goal(f.dir)),parry=tip||offBalance||pkPalm||f.restart!=="penalty"&&fromGoal<22&&rng()<(intercept.row===0?(f.chance==="one-on-one"?.49:.43)-skillDelta(intercept.handling+(Math.abs(b.y-intercept.y)<1?proc(w,intercept,"catch",4):0))*.003+gripRisk+hardHit*0.2+extension*0.25:.44);
    // Preserve the actual impact before pickUp snaps the ball to its owner,
    // or a parry starts a new flight.
    if(intercept.row===0){
     if(!parry&&Math.abs(b.y-intercept.y)<1&&!pkSave){
      // Follow the ball into the chest after the close block or reflex.
      // Keep both movements even when contact falls between two samples.
      const reaction=w.motions?.find(m=>m.id===intercept.id);
      const gather=skillMotion(w,intercept,"catch",.85,Math.sign(b.y-intercept.y)*intercept.dir||1,-(1-interceptT)*DT);
      gather.reaction=reaction?.key;
     }
     const difficultSave=!pkSave&&affinity(intercept,"keeper")>=.40&&
      (Math.abs(b.y-intercept.y)>2.15||f.chance==="one-on-one"&&interceptDistance>1.55&&f.age<.40);
     if(difficultSave){events.at(-1).superSave=true;styleEvent(w,intercept,"superSaves",{shooterId:f.playerId});}
     const flight=Math.max(.001,f.age-DT+interceptT*DT);
     const reaction=clamp(flight-keeperRead(intercept,f),.045,.56);
     const height=lerp(old.z,b.z,interceptT);
     // As on a goal or a block, the reported end of the flight is
     // the measured ball position, not a default ground-level point.
     events.at(-1).end.height=height*4;
     // Short, lateral blocks use bent elbows and a split stance. A
     // full-length dive here would move the hips away from the shot.
     const bodyLine=Math.abs(b.y-intercept.y)<.78&&Math.abs(b.x-intercept.x)<1.15&&height<1.65;
     const brace=!bodyLine&&!pkSave&&!f.chip&&height<1.76&&Math.abs(b.y-intercept.y)<1.13&&Math.abs(b.x-intercept.x)<.92;
     w.parry=null;
     events.at(-1).contact={reaction:Math.min(flight,pkSave?Math.max(reaction,flight-.035):reaction),x:intercept.x/W,y:intercept.y/H,height,parry,gather:bodyLine||brace,
      pace:Math.hypot(b.vx,b.vy),advance:depth(intercept,intercept.dir),
      rush:!!(w.lastKeeperRush?.id===intercept.id&&w.time-w.lastKeeperRush.time<1.5||f.chance==="one-on-one"&&depth(intercept,intercept.dir)>4),
      ...(brace?{brace:true}:{})};
     if(f.chip&&height>1.72)Object.assign(events.at(-1).contact,{
      claim:true,punch:parry,yaw:intercept.dir*Math.PI/2,hang:clamp((height-1.8)*.31,0,.33),hold:1.3});
    }
    const hitBoot=parry&&intercept.row?bootDeflection(w,intercept,events.at(-1),old,dx,dy,interceptT,index):null;
    if(parry&&intercept.row&&!hitBoot&&(!w.challenge?.foul||w.time-w.challenge.time>1.5)){
     const h=lerp(old.z,b.z,interceptT),speed=Math.hypot(b.vx,b.vy),gap=distance(intercept,b);
     if(h>.39&&h<1.73&&speed>16&&gap>.24){
      const side=(b.x-intercept.x)*dy-(b.y-intercept.y)*dx;
      const event=events.at(-1);
      event.bodyBlock=true;event.blockerId=intercept.id;
      w.challenge={id:intercept.id,time:w.time-(1-interceptT)*DT,kind:"body-block",bodyBlock:true,
       yaw:Math.atan2(-dx,-dy),leadLeft:side>0,reach:gap,height:h,closing:speed,foul:false};
      intercept.slipUntil=w.time+.62;
     }
    }
    if(parry){
     const sign=b.y===34?(rng()<.5?-1:1):Math.sign(b.y-34);
     const reach=distance(intercept,b),pace=Math.hypot(b.vx,b.vy);
     // A fingertip touch usually continues behind. A firmer palm sends
     // the ball across the box, where both teams can contest the rebound.
     const rebound=!tip&&intercept.row===0&&rng()<clamp(.83-reach*.105-(pace-28)*.012-(hardHit+extension)*0.22,.19,.78);
     // A square block loses more pace and drops shorter than an
     // extended palm. Use the glove side for a stretched save.
     const square=rebound&&events.at(-1).contact.gather&&!events.at(-1).contact.brace;
     const palm=b.y-intercept.y;
     const away=rebound&&Math.abs(palm)>.8?Math.sign(palm):sign;
     // A low reaction block can return into the path of the next runner.
     const frontSpill=rebound&&(f.chance==="one-on-one"||pkSave)&&reach<1.9&&
      events.at(-1).contact.height<1.55&&pace>12&&rng()<clamp(.64-skillDelta(intercept.handling)*.009,.36,.78);
     // On a repeat save push away from the crowd instead of feeding
     // the same runner a succession of identical short rebounds.
     const spread=f.secondEffort&&rebound?6+rng()*7:frontSpill?.6+rng()*2.3:square?2+rng()*4:7+rng()*10;
     const point={x:rebound?b.x-f.dir*(4+rng()*7):f.dir>0?W:0,y:clamp(b.y+away*spread,2,H-2)};
     // Retain a fraction of incoming lateral momentum after glove contact.
     if(rebound)point.y=clamp(point.y+clamp(b.vy/Math.max(1,pace),-.5,.5)*(frontSpill?1.1:2.2),2,H-2);
     const dx=point.x-b.x,dy=point.y-b.y,len=Math.max(1,Math.hypot(dx,dy));
     // Close body blocks can spill at the keeper's feet. A stretched
     // palm still sends the ball across the box for both teams to chase.
     const spill=!pkSave&&rebound&&reach<1.25&&spread<11&&events.at(-1).contact.height<1.35;
     const speed=pkSave&&rebound?clamp(pace*(frontSpill?.25:.31),6,10):frontSpill?clamp(pace*.24,4.2,7.4):rebound?clamp(pace*(square?.20:.31)+rng()*2,square?4:6,13)*
      (square?.35:spill?.24:1):11+rng()*5;
     const height=intercept.row===0?Math.max(.15,events.at(-1).contact.height):.55;
     Object.assign(b,{owner:null,side:intercept.side,flight:{kind:"clearance",passLine:f.passLine,side:intercept.side,playerId:intercept.id,origin:{x:b.x,y:b.y},point,age:0,deflected:true,rebound,square},vx:dx/len*speed,vy:dy/len*speed,z:height,vz:rebound?(frontSpill||spill?.32+height*.16:square?.65:clamp(.72+height*.45+reach*.32,.85,2.65)):2.6});
     if(hitBoot){
      Object.assign(b,{vx:hitBoot.vx,vy:hitBoot.vy,z:hitBoot.height,vz:hitBoot.vz});
      b.flight.point={x:b.x+hitBoot.vx,y:b.y+hitBoot.vy};b.flight.rebound=true;
     }
     if(!intercept.row){
      const time=w.time-(1-interceptT)*DT;
      const hit=events.at(-1).contact;
      const bodyLine=hit.gather&&!hit.brace;
      const delay=bodyLine?.22:hit.gather?.46:
       clamp(.79+.115*Math.min(2.6,reach)+.051*height-skillDelta(intercept.reflexes)*.003,.83,1.28);
      if(!hit.gather)hit.rise=delay;
      if(rebound)hit.recoverBy=delay+(bodyLine?.29:hit.gather?.18:.53);
      if(rebound)events.at(-1).contact.reboundAngle=Math.atan2(b.vy,Math.abs(b.vx));
      w.lastParry=w.time;w.parry={id:intercept.id,time,rise:time+delay,side:Math.sign(b.y-intercept.y)};
     }
     w.lastPass=null;w.phase=intercept.row===0?(events.at(-1).superSave?"골키퍼 슈퍼세이브":"골키퍼 쳐내기"):"수비 굴절";return;
    }
   }
   if(f?.kind==="pass"||f?.kind==="clearance"||f?.kind==="loose"){
    const call=involvement(f.passLine,intercept,b);
    if(call?.marginM>1e-8){
     const chance=chanceFor(intercept,sides[other(intercept.side)]);
     if(call.marginM>1.6||!chance.one&&!chance.through){
      flag(w,call,minute,index/STEPS,decisions);return;
     }
    }
    w.receipt=call?{call,marginM:call.marginM,time:w.time,playerId:intercept.id}:null;
   }
   if(!intercept.row&&highBall&&intercept.side!==f.side&&depth(b,intercept.dir)<=16.5&&Math.abs(b.y-34)<=20.15&&lerp(old.z,b.z,interceptT)>=1.4){
    claimDelivery(w,intercept,f,lerp(old.z,b.z,interceptT),interceptT,sides[f.side]);return;
   }
   // A contested dropping kick can glance off either player. Leave it
   // live, with a new offside snapshot for the touch and a short rebound.
   if(!aerial&&f?.keeperBall&&f.loft&&intercept.row&&f.age>1&&!w.receipt){
    const rival=nearest(sides[other(intercept.side)].filter(p=>p.row),intercept);
    if(rival&&distance(rival,intercept)<2.7&&rng()<clamp(.52+(rival.physical-intercept.physical)*.007,.25,.75)){
     const d=intercept.dir,vy=(rng()<.5?-1:1)*(3+rng()*3);
     if(intercept.side===f.side)completed(w,f,intercept);
     else count(w,intercept.side,"interceptions");
     w.lastPass=null;
     b.flight={kind:"loose",side:intercept.side,playerId:intercept.id,origin:{x:b.x,y:b.y},
       passLine:passLine(players,intercept,b),age:0,second:true};
     b.vx=d*(3+rng()*3);b.vy=vy;b.vz=2.2;b.z=Math.max(.4,b.z);b.side=intercept.side;
     w.phase="경합 · 세컨드볼";return;
    }
   }
   if((f?.cross||f?.loft&&b.vz<0)&&intercept.side===f.side&&(intercept.row>0||intercept.id===f.corner?.joiningId)&&intercept.id!==f.playerId&&
      depth(b,intercept.dir)>=88.5&&Math.abs(b.y-34)<=20.15){
    const chance=chanceFor(intercept,sides[other(f.side)]),height=lerp(old.z,b.z,interceptT);
    // Only strike a descending cross within reach. A runner moving
    // backwards must bring it down rather than head through his own body.
    const acrobatic=!aerial&&acrobaticFinish(w,intercept,chance,f,height);
    const header=!acrobatic&&b.vz<=0&&height>=1.32&&height<=2.5&&intercept.vx*intercept.dir>=-.5;
    const sideFinish=height>.24&&height<1.16&&intercept.vx*intercept.dir>-.4&&chance.pressure>1.45&&
     (chance.clear||intercept.shoot>=66)&&chance.dy<11;
    const volley=!!acrobatic||intercept.row>0&&b.vz<=0&&chance.d<17&&(sideFinish||height<=.24&&chance.clear&&!needsTurn(intercept));
    if(chance.d<18&&(header||volley)&&shoot(w,intercept,sides[other(f.side)],rng,
       {kind:f.restart==="freekick"?undefined:f.restart,header,acrobatic,volley:volley&&height>.24,height,point:{x:b.x,y:b.y},assistId:f.playerId,decisionId:f.decisionId})){
     // A finish from the delivery belongs to the receiver, not the direct
     // free-kick shot model. Keep its trace back to the original decision.
     if(f.restart==="freekick")b.flight.fromFreeKick=true;
     if(aerial)w.lastStrike.aerial=aerial;
     if(f.cross){
      w.lastStrike.fromCross=true;
      if(volley)w.lastStrike.incomingYaw=Math.atan2(-dx,-dy);
     }
     if(header){
      headerContact(w,f,dx,dy,interceptT);
      // Dive for a dipping delivery on the run, never for a high ball
      // or while backpedalling. A landing rules out an instant second leap.
      if(height<1.84&&chance.d>3.6&&intercept.vx*intercept.dir>1.35&&
         b.vx*intercept.dir>0&&Math.abs(intercept.y-34)<12){
       w.lastStrike.flying=b.flight.flying=true;
       intercept.slipUntil=w.time+.82;
      }
     }
     else if(volley&&height>.24)w.lastStrike.early=(1-interceptT)*DT;
     completed(w,f,intercept);return;
    }
   }
   if(aerial){
    // An immediate head-on pass cannot inherit a delayed offside review.
    if(w.receipt?.marginM>1e-8){flag(w,w.receipt.call,minute,index/STEPS,decisions);return;}
    glance(w,f,intercept,aerial,lerp(old.z,b.z,interceptT));
    headerContact(w,f,dx,dy,interceptT);return;
   }
   if(f?.cross&&intercept.side!==f.side&&intercept.row&&b.vz<0){
    // A free defensive header is a head contact too. Never teleport a
    // dropping delivery down to a defender's feet to kick it clear.
    const height=lerp(old.z,b.z,interceptT);
    if(height>=1.42){
     glance(w,f,intercept,{rivalId:null,yaw:Math.atan2(b.x-intercept.x,b.y-intercept.y)},height);
     headerContact(w,f,dx,dy,interceptT);return;
    }
   }
   if(f?.cross&&intercept.side!==f.side&&intercept.row>0&&depth(intercept,intercept.dir)<22&&rng()<.58){
    pickUp(w,intercept);clearUpfield(w,intercept,rng);w.phase=f.restart==="corner"?"코너킥 수비 · 걷어내기":f.restart==="freekick"?"프리킥 수비 · 걷어내기":"크로스 차단";return;
   }
   if(!intercept.row&&((f?.rebound&&intercept.id===f.playerId)||(f?.kind==="pass"&&f.side!==intercept.side&&!f.loft&&depth(intercept,intercept.dir)<15&&Math.abs(intercept.y-34)<18&&interceptDistance<1.25))){
    // A recovery is not another shot or save. Record only the local
    // animation cue, leaving the timeline and match statistics untouched.
    const sweep=!f.rebound&&w.lastKeeperRush?.id===intercept.id&&w.lastKeeperRush.kind==="sweep"&&
     w.time-w.lastKeeperRush.time<1.7&&depth(intercept,intercept.dir)>3.5;
    w.scoop={keeperId:intercept.id,time:w.time-(1-interceptT)*DT,end:{x:b.x/W,y:b.y/H},
     contact:{x:intercept.x/W,y:intercept.y/H,height:lerp(old.z,b.z,interceptT),reaction:.2,gather:true,scoop:true,rush:sweep}};
    w.parry=null;pickUp(w,intercept);secureSave(w,intercept,w.scoop,w.scoop.time);w.phase=f.rebound?"골키퍼 세컨드볼 확보":sweep?"골키퍼 전진 차단":"골키퍼 패스 차단";return;
   }
   // A defender over a slow ball can settle it outside the six-yard
   // box. Keep a first-time clearance for difficult or dangerous spills.
   const settledSpill=f?.rebound&&depth(b,intercept.dir)>=6&&interceptDistance<.5&&
    Math.hypot(b.vx,b.vy)<1.25&&lerp(old.z,b.z,interceptT)<.28;
   if(!settledSpill&&f?.rebound&&intercept.row&&intercept.side===f.side&&depth(intercept,intercept.dir)<17&&
      Math.abs(b.y-34)<17&&lerp(old.z,b.z,interceptT)<.87&&
      (depth(b,intercept.dir)<6||sides[other(intercept.side)].some(q=>q.row&&distance(q,b)<5))){
    // Clear at the actual contact, toward the nearer touchline. A free
    // defender farther out can control and pass through the usual path.
    const origin={x:b.x,y:b.y},side=b.y===34?Math.sign(b.vy)||1:Math.sign(b.y-34);
    secondBallContact(w,intercept,f,chasers,lerp(old.z,b.z,interceptT),true);
    pickUp(w,intercept);
    kick(w,intercept,{x:b.x+intercept.dir*(17+rng()*10),y:b.y+side*(16+rng()*14)},"clearance",rng,{origin,loft:true});
    w.lastStrike.spillClear=true;
    w.lastStrike.early=(1-interceptT)*DT;
    w.phase="세컨드볼 걷어내기";return;
   }
   // First-time return from the edge of the box. No assist for the
   // original corner after the defender or keeper deliberately cleared it.
   if(f?.cornerReturn===intercept.side&&intercept.row&&f.age<2&&b.vz<=0&&
      !w.receipt&&distance(intercept,b)<1.48&&intercept.vx*intercept.dir>-1.8){
    const height=lerp(old.z,b.z,interceptT),opp=sides[other(intercept.side)];
    const c=chanceFor(intercept,opp);
    if(height>.16&&height<1.13&&c.d<24&&c.dy<14&&c.pressure>1.22&&(c.clear||c.pressure>1.8||intercept.shoot>=65)&&
       shoot(w,intercept,opp,rng,{volley:true,height,point:{x:b.x,y:b.y}})){
     w.lastStrike.secondCorner=true;
     w.lastStrike.incomingYaw=Math.atan2(-dx,-dy);
     w.lastStrike.early=(1-interceptT)*DT;
     w.phase=f.returnSource==="freekick"?"프리킥 세컨드볼 슈팅":"코너킥 세컨드볼 슈팅";return;
    }
   }
   if(f?.cornerReturn===intercept.side&&intercept.row&&f.age<2.4){
    intercept.cornerTouch=w.time;intercept.returnSource=f.returnSource;
   }
   const bounce=turfContact(f,interceptT);
   // A half-volley is a genuine rising contact in the box, not a
   // ground shot with an airborne animation. Do not manufacture a shot
   // from a high/remote ball or add an extra save or assist to a clearance.
   if(bounce&&!aerial&&intercept.row>=2&&intercept.shoot>=65&&
      (f.kind==="clearance"||f.kind==="loose")&&f.side!==intercept.side&&
      !f.restart&&!f.deflected&&!w.receipt?.marginM&&bounce.count===1&&
      bounce.age<=.27&&bounce.height>=.21&&bounce.height<=.59&&bounce.vz>=.15&&
      interceptDistance<=1.42&&intercept.vx*intercept.dir>=-.45){
    const opp=sides[other(intercept.side)],c=chanceFor(intercept,opp);
    if(c.clear&&c.d>=4&&c.d<17&&c.dy<9&&c.pressure>1.8){
     secondBallContact(w,intercept,f,chasers,bounce.height,true,bounce,interceptT);
     if(shoot(w,intercept,opp,rng,{volley:true,height:bounce.height,point:{x:b.x,y:b.y}})){
      Object.assign(w.lastStrike,{halfVolley:true,bounce,early:(1-interceptT)*DT,incomingYaw:Math.atan2(-dx,-dy),quick:true});
      w.ball.flight.halfVolley=true;w.phase="바운드 논스톱 발리";return;
     }
    }
   }
   // A defender reaching out to cut off a driven forward pass can spill
   // it under pressure. Keep routine interceptions and keeper claims clean.
   const stretched=f?.kind==="pass"&&intercept.side!==f.side&&
    interceptDistance>=1&&b.vx*intercept.dir< -14;
   if(f?.kind==="pass"&&f.rolling&&!f.restart&&!f.releaseRestart&&!f.keeperBall&&!f.deflected&&
      intercept.row&&(stretched||intercept.side===f.side&&intercept.id===f.receiver)&&!(w.receipt?.marginM>1e-8)&&
      f.origin&&distance(f.origin,b)>=8&&Math.hypot(b.vx,b.vy)>9&&lerp(old.z,b.z,interceptT)<.24){
    const space=clearSpace(intercept,sides[other(intercept.side)]);
    // Use the weight of the pass and the reach for the error roll.
    // Relative pace already drives the receiver's cushion and footwork.
    const speed=Math.hypot(b.vx,b.vy);
    const load=clamp(.65+(speed-9)*.055+interceptDistance*.18,.65,1.35);
    if(lapseRoll(w,intercept,"touch")<lapseRisk(intercept,w,space,intercept.dribble,"touch",load)){
     const elapsed=stretched?0:(1-interceptT)*DT;
     instep(w,intercept,b.x-intercept.x,b.y-intercept.y,true,elapsed);
     const origin={x:b.x,y:b.y},retain=clamp(.38+load*.12,.40,.55);
     b.vx=b.vx*retain+intercept.vx*.16;b.vy=b.vy*retain+intercept.vy*.16;
     b.z=0;b.vz=0;b.owner=null;b.side=intercept.side;
     w.lastPass=w.receipt=w.runPlan=null;markLapse(w,intercept,"touch");
     // No controlled defensive play took place. Judge the next attacker's
     // involvement against the original line at the instant of the pass.
     b.flight={kind:"loose",rolling:true,side:intercept.side,playerId:intercept.id,origin,
      point:{x:clamp(b.x+b.vx,0,W),y:clamp(b.y+b.vy,0,H)},age:0,
      passLine:stretched?f.passLine:passLine(players,intercept,b)};
     b.x+=b.vx*elapsed;b.y+=b.vy*elapsed;
     if(stretched){b.flight.deflected=true;b.flight.miscontrol=w.lastLapse;}
     w.phase="퍼스트 터치 실수 · 루즈볼";return;
    }
   }
   const readPass=f?.kind==="pass"&&!f.deflected&&!f.restart&&f.side!==intercept.side&&
    intercept.row&&affinity(intercept,"read")>=.43&&interceptDistance>=(openLoft?.80:1.15)&&Math.hypot(intercept.vx,intercept.vy)>1.05;
   // Commit the touch only after aerial contests, offside and failed
   // controls have all been resolved.
   const descentM=old.z-b.z;
   if(!aerial)secondBallContact(w,intercept,f,chasers,bounce?.height??lerp(old.z,b.z,interceptT),false,bounce,interceptT);
   const cut=intercept.row&&f?.kind==="pass"&&f.rolling&&!f.deflected&&
    intercept.side!==f.side&&lerp(old.z,b.z,interceptT)<.42;
   const dropping=!aerial&&f?.kind==="pass"&&!f.rolling&&!f.deflected&&intercept.row&&
    f.receiver===intercept.id&&f.side===intercept.side&&!(w.receipt?.marginM>1e-8);
   const elapsed=interceptT*DT,early=DT-elapsed;
   const drop=old.z+elapsed*(old.vz-4.9*elapsed);
   const down=9.8*elapsed-old.vz;
   // A loose loft has its own swept contact marker. A timed through
   // ball keeps the intended receiver's instep or chest trajectory.
   const lofted=openLoft&&intercept.row&&!aerial;
   const airborne=!aerial&&f?.kind==="pass"&&!f.rolling&&intercept.row&&!f.deflected;
   const receiveHeight=bounce?.height??Math.max(0,drop);
   const lowTrap=airborne&&receiveHeight>.025&&receiveHeight<.72;
   const control=clamp((intercept.dribble-45)/50,0,1);
   // Meet a falling pass at the boot, never teleport it from shin height
   // to the next running stride. Yield slightly in the incoming direction.
   const lateral=(b.x-intercept.x)*dy-(b.y-intercept.y)*dx;
   const trap=airborne?{duration:.31+.12*(1-control),absorb:.36,
    push:clamp((b.vx-intercept.vx)*(.016-.01*control),-.21,.21),
    open:clamp((b.vy-intercept.vy)*(.016-.01*control),-.21,.21)}:null;
   const pace=airborne||lofted?Math.hypot(b.vx-intercept.vx,b.vy-intercept.vy):0;
   const impactX=b.x/W,impactY=b.y/H;
   const cushion=lofted?{...trap,loft:true,duration:clamp(.32+.006*pace-.002*(intercept.dribble-70),.32,.5),
    bend:lateral<0?-.36:.36}:trap;
   pickUp(w,intercept,cut?interceptBoot(w,intercept,dx,dy,interceptT):cushion,early);
   if(f?.rolling&&f.kind==="pass"&&redirectRoll(w,intercept,f,sides[intercept.side],sides[other(intercept.side)],rng,early))return;
   if(!intercept.row&&f?.kind==="shot"&&events.at(-1)?.type==="save")
    secureSave(w,intercept,events.at(-1),w.time-(1-interceptT)*DT);
   if(!aerial&&chest?.id===intercept.id&&w.lastPass?.time===w.time){
    const {u,...cue}=chest,age=(1-u)*DT;
    w.chest={...cue,time:w.time-age};
    // Drop on the receiving side. On a half-turn, take the ball around
    // the planted leg instead of dragging it straight through the ankles.
    const nx=Math.sin(cue.yaw),ny=Math.cos(cue.yaw);
    intercept.firstTouch={start:cue.duration-age,duration:.30,dx:.48*nx,dy:.48*ny,
     open:(ny>=0?.31:-.31)*Math.max(0,-nx*intercept.dir)};
    Object.assign(b,foot(intercept));
    chestDrop(w);return;
   }
   if(dropping&&!f.turf&&!f.turfSettle&&w.lastPass?.time===w.time&&
      descentM>.16&&Math.hypot(intercept.vx,intercept.vy)<5.6&&clearSpace(intercept,sides[other(intercept.side)])>2.05){
    const sternum=sternumHeight(intercept);
    // Contact surface follows the incoming height, not a team's tactics.
    const thigh=old.z<sternum-.13;
    const contact=thigh?clamp((intercept.heightCm||179)*.0051,.82,1.00):sternum;
    const atHeight=(old.vz+Math.sqrt(Math.max(0,old.vz*old.vz+19.6*(old.z-contact))))/9.8;
    const u=clamp(atHeight/DT,0,interceptT);
    const height=old.z+u*DT*(old.vz-4.9*u*DT);
    if(Math.abs(height-contact)<.105){
     const age=(1-u)*DT,x=old.x+dx*u,y=old.y+dy*u;
     const rx=x-intercept.x+intercept.vx*age,ry=y-intercept.y+intercept.vy*age;
     if(Math.hypot(rx,ry)<.76&&rx*dx+ry*dy<0){
      if(lofted){intercept.firstTouch=null;Object.assign(b,foot(intercept));}
      const duration=(thigh?.35:.45)-clamp(down-4,0,6)*.006*(1-.5*control);
      w.chest={id:intercept.id,time:w.time-age,height,x:x/W,y:y/H,yaw:Math.atan2(-dx,-dy),duration,...(thigh?{surface:"thigh",leg:rx*(-dy)-ry*(-dx)>0?"R":"L"}:{})};
      chestDrop(w);return;
     }
    }
   }
   if(lofted){
    const height=receiveHeight;
    const time=w.time-(1-interceptT)*DT;
    // An actual duel already has a contact position and a cushioning pose.
    if(w.secondBall?.id===intercept.id&&w.secondBall.time===time&&!w.secondBall.clear){
     w.phase="세컨드볼 확보";return;
    }
    w.loftTouch={id:intercept.id,time,x:b.x/W,y:b.y/H,height,side:intercept.side,
     duration:Math.min(.42,Math.sqrt(height/4.9)*.88),pace,load:clamp((pace-5)/14,0,1),
     surface:height>=.58?"thigh":"instep",leg:lateral>0?"R":"L",yaw:Math.atan2(-dx,-dy)};
    b.z=loftHeight(w.loftTouch,w.time-time);
   }else if(airborne&&receiveHeight>=.72){
    // A glancing trap or a ball rising off turf has no descending
    // sternum crossing. Keep its measured path instead of dropping it
    // immediately to the stance on the next replay frame.
    const thigh=receiveHeight<(intercept.heightCm||179)*.0065;
    w.chest={id:intercept.id,time:w.time-early,height:receiveHeight,x:impactX,y:impactY,
     yaw:Math.atan2(-dx,-dy),duration:thigh?.33:.42,
     ...(thigh?{surface:"thigh",leg:(b.x-intercept.x)*(-dy)+(b.y-intercept.y)*dx>0?"R":"L"}:{})};
    chestDrop(w);return;
   }
   else if(airborne){
    const height=lowTrap?receiveHeight:0;
    const duration=height?Math.min(.29,Math.sqrt(height/4.9)*.89,.145+height*.23+.018*control):trap.duration;
    const cue=w.groundTouch={id:intercept.id,time:w.time-early,x:impactX,y:impactY,
     height,pace,load:clamp((pace+down*.5-5)/14,0,1),duration,yaw:Math.atan2(-dx,-dy),airborne:true};
    b.z=dropHeight(cue,early);
    if(height)w.phase="발등 트래핑";
    return;
   }
   if(readPass){styleEvent(w,intercept,"readInterceptions",{passerId:f.playerId});w.phase="예측 인터셉트";return;}
   if(f?.miscontrol){w.phase="루즈볼 확보";return;}
   w.phase=f?.trick?(intercept.id===f.playerId?"돌파 후 볼 회수":"루즈볼 확보"):f?.rebound?"세컨드볼 확보":f?.kind==="shot"?(intercept.row===0?(events.at(-1)?.superSave?"골키퍼 슈퍼세이브":"골키퍼 선방"):"슈팅 차단"):f?.side!==intercept.side?"패스 차단":"패스 연결";return;}
  if(b.x<0||b.x>W||b.y<0||b.y>H){
   const crossedX=b.x<0||b.x>W,edge=b.x<0?0:W,xT=crossedX?clamp((edge-old.x)/(dx||1),0,1):Infinity,
    yT=b.y<0||b.y>H?clamp(((b.y<0?0:H)-old.y)/(dy||1),0,1):Infinity,overGoal=xT<=yT,u=Math.min(xT,yT),atY=lerp(old.y,b.y,u),atZ=lerp(old.z,b.z,u),
    scoring=overGoal&&insideGoal(atY,atZ),attacker=overGoal?(dir("home",minute)>0)===(edge===W)?"home":"away":null;
   b.x=lerp(old.x,b.x,u);b.y=atY;b.z=atZ;
   let woodwork;
   if(f?.kind==="shot"){
    const keeper=sides[other(f.side)].find(p=>p.row===0),type=scoring&&attacker===f.side?"goal":"miss";
    const invalid=f.review?.marginM>1e-8;
    let reviewed;
    if(invalid||type==="goal"&&f.review){
     reviewed=flag(w,f.review,minute,(index-1+u)/STEPS,decisions,type==="goal"?f:null);
     if(invalid)return;
    }
    resolveShot(w,f,type,keeper,minute,events,index-1+u,{x:overGoal?edge:b.x,y:atY});
    events.at(-1).end.height=atZ*4;
    // Retain the final curved segment in metres/second before kickoff
    // replaces the live ball. The net needs the actual entry direction.
    if(type==="goal")events.at(-1).goalVelocity={x:dx/DT,y:dy/DT,z:(atZ-old.z)/(u*DT||DT)};
    if(overGoal&&attacker===f.side&&!scoring){
     // Measure the ball at the goal plane, not its aim or the end of
     // the physics tick. Only the outside of the frame can redirect out.
     const wide=Math.max(0,Math.abs(atY-H/2)-3.66),high=Math.max(0,atZ-2.44);
     const gap=Math.hypot(wide,high);
     if(gap<=.22)events.at(-1).woodwork=woodwork=high>wide?"bar":"post";
     else if(gap<=.95)events.at(-1).nearMiss=true;
    }
    if(type==="goal"&&keeper&&keeper.keeper!=null&&!f.chip){
     // Find the keeper's plane on the shot path. A beaten keeper may
     // reach, but never after being rounded or before the ball is struck.
     const length=edge-f.origin.x;
     const fraction=Math.abs(length)>.1?(keeper.x-f.origin.x)/length:0;
     const flight=Math.max(0,f.age-(1-u)*DT);
     const plane=f.keeperPlane,age=plane?.age??flight*fraction;
     const elapsed=Math.max(0,flight-age);
     const available=Math.min(age-keeperRead(keeper,f),w.parry?.id===keeper.id?
      w.time-(1-u)*DT-elapsed-w.parry.rise:Infinity);
     const lateral=plane?.lateral??(lerp(f.origin.y,atY,fraction)-keeper.y);
     if(fraction>0&&fraction<=1&&available>.05&&Math.abs(lateral)>.6){
      events.at(-1).attempt={side:Math.sign(lateral),lead:Math.min(.52,available),
       elapsed,reach:clamp(available*3.6,.24,1),
       rise:1.13+.2*clamp(Math.abs(lateral)/3,0,1),
       ...(plane?{width:Math.abs(lateral),height:plane.height}:{})};
     }else if(f.restart!=="penalty"&&flight>.045&&
        !(w.parry?.id===keeper.id&&w.time-(1-u)*DT<w.parry.rise)){
      // The ball is already past the keeper on a very short finish.
      // Start a late reach, without inventing a save or a second touch.
      const side=Math.sign(lateral)||Math.sign(atY-keeper.y)||keeper.dir;
      const behind=fraction<=0||fraction>1;
      const lead=clamp(flight-keeperRead(keeper,f),0,.21);
      events.at(-1).attempt={side,lead:Math.min(flight,.035+lead),elapsed:0,
       width:Math.abs(lateral),height:plane?.height??atZ,late:true,turn:behind,
       reach:behind?.58:.76+.16*clamp(lead/.21,0,1),rise:1.18};
     }
    }
    if(reviewed)events.at(-1).decisionId=reviewed;
    if(type==="goal"){afterGoal(w,other(f.side),minute);return;}
   }
   // b.y has already been clipped to the crossed line. Use that line, not
   // a negative-coordinate test which always fails after clipping.
   if(!overGoal)restart(w,other(b.side),{x:clamp(b.x,2,W-2),y:atY<H/2?0:H},"throw",.75);
   else if(b.side===attacker)goalKick(w,other(attacker),edge,atY,atZ,woodwork);
   else cornerRestart(w,attacker,{x:edge===0?.70:W-.70,y:atY<34?.65:H-.65},minute,index,decisions,rng);
   return;
  }
  if(f?.kind==="shot"&&(f.age>3||Math.hypot(b.vx,b.vy)<2)){if(f.review?.marginM>1e-8){flag(w,f.review,minute,index/STEPS,decisions);return;}resolveShot(w,f,"miss",sides[other(f.side)].find(p=>p.row===0),minute,events,index,b);b.flight=null;}
  // After a missed layoff, both sides can chase. Preserve the
  // offside snapshot and the original last touch until real contact.
  if(f?.kind==="pass"&&f.rolling&&!f.keeperBall&&!f.through&&!f.restart&&!f.releaseRestart&&
     f.dir*(f.point.x-f.origin.x)<-2&&f.age>f.travelTime&&
     (b.x-f.point.x)*b.vx+(b.y-f.point.y)*b.vy>2*Math.hypot(b.vx,b.vy)){
   f.kind="loose";f.receiver=null;f.overrun=true;w.phase="루즈볼";
  }
  if((f?.kind==="pass"||f?.kind==="clearance")&&(f.age>4.4||Math.hypot(b.vx,b.vy)<1.25)){
   // A slowing pass is still the same touch, including after a deflection.
   // Preserve the keeper's recovery and the live race even when no
   // attacker was near enough to create an offside snapshot.
   // Keep a fallen loft eligible for the existing loose-ball cushion,
   // including when nobody was offside at the original pass.
   b.flight=f.passLine||f.deflected||openLoft?{...f,kind:"loose",receiver:null,...(openLoft?{fallenLoft:true}:{})}:null;w.phase="루즈볼";
  }
  if(!b.flight&&Math.hypot(b.vx,b.vy)<1){const p=nearest(players,b);if(p&&distance(p,b)<2)pickUp(w,p);}
 }
 function run(...args){
  const iter=runSteps(...args);let r;
  do{r=iter.next();}while(!r.done);
  return r.value;
 }
 function refreshMatchup(w,players){
  const read=side=>{const xi=players.filter(p=>p.side===side&&p.row>0&&p.active!==false),mean=(rows,k)=>rows.reduce((n,p)=>n+(p[k]||70),0)/Math.max(1,rows.length);
   const field=xi.length?xi:players.filter(p=>p.side===side&&p.row>0),backs=field.filter(p=>p.row===1),fronts=field.filter(p=>p.row>=2);
   return {detail:players.find(p=>p.side===side)?.detail,profile:{passing:mean(field,"pass"),workrate:mean(field,"physical"),backPace:mean(backs.length?backs:field,"pace"),forwardPace:mean(fronts.length?fronts:field,"pace")}};
  };
  const h=read("home"),a=read("away"),T=root.FIFOSTactics;
  w.oppositionOrders={home:h.detail?.opposition,away:a.detail?.opposition};
  w.matchup={home:T.matchup(h.profile,a.profile,h.detail,a.detail),away:T.matchup(a.profile,h.profile,a.detail,h.detail)};
 }
 function* runSteps(home,away,opts){
  const {afterMinute:after=0,endMinute:end=90,seed,homeFitness,awayFitness,homeTactic,awayTactic,homeDetails,awayDetails,incidents:scheduled=[],previous,captureFrames=false,refereePolicy,addedMinute=0}=opts;
  const mentalSeed=previous?.attackSeed??seed;
  const players=[...roles(home,"home",after+1,previous?.players,homeFitness,homeTactic,homeDetails,mentalSeed),...roles(away,"away",after+1,previous?.players,awayFitness,awayTactic,awayDetails,mentalSeed)];
  // Initialise transient fields once per segment, outside roles(). An
  // in-minute replacement only overwrites the normal role fields.
  for(const p of players){
   p.subAt=p.pressDrive=p.followPass=p.lastSkill=p.recoverPoseAt=undefined;
   p.skillAt=p.skillTick=p.spillAt=p.airHit=undefined;
  }
  let w=previous?worldState({...previous,official:previous.official&&{...previous.official},players,ball:{...previous.ball,flight:previous.ball.flight?{...previous.ball.flight}:null},restart:previous.restart?{...previous.restart}:null}):startWorld(players),timeline=[],possessions=[],frames=[],teamMetrics=[],incidents=scheduled.slice(),decisions=[];
  // Shared shooting conditions stay stable on tactical resimulation.
  const dispersion=.73+.40*root.FIFOSMatch.rng(seed+"|dispersion")();
  const ground=surfaces[opts.weather];
  w.attackSeed=previous?.attackSeed??seed;
  w.conductMinute=previous?.conductMinute??conductMinute(w.attackSeed);
  if(w.conductMinute&&incidents.some(e=>e.violentConduct))w.conductMinute=0;
  w.matchContext=previous?.matchContext||{...opts.matchContext};
  if(previous)for(const p of players){
   const returning=previous.players.find(q=>q.side===p.side&&q.id===p.id);
   p.subAt=returning?returning.subAt:w.time;
  }
  w.score=previous?.score||{home:0,away:0};
  w.scoreOffset=previous?.scoreOffset||opts.scoreOffset||{home:0,away:0};
  w.firstLeg=previous?.firstLeg??!!opts.firstLeg;
  const active=[],sides=makeSides();
  sides.pairX=new Float64Array(players.length);
  for(let minute=after+1;minute<=end;minute++){
   w.addedMinute=addedMinute;if(addedMinute)w.foulMinute=null;
   const rng=root.FIFOSMatch.rng(seed+"|spatial|"+minute),samples=[],events=[];
   for(const p of players){p.active=!incidents.some(e=>e.playerId===p.id&&(e.type==="injury"||e.type==="red")&&(addedMinute?e.minute<=minute:e.minute<minute));if(!addedMinute||p.active)p.fatigue=clamp(p.fatigue-p.drain,35,100);}
   for(const p of players)refreshDrive(p,incidents,minute);
   if(minute===46){for(const p of players){const nextDir=dir(p.side,minute);if(p.dir!==nextDir){p.dir=nextDir;p.ax=W-p.ax;p.ay=H-p.ay;}}const {time,attackSeed,conductMinute,score,scoreOffset,firstLeg,matchContext}=w;w=startWorld(players,"away");Object.assign(w,{time,attackSeed,conductMinute,score,scoreOffset,firstLeg,matchContext});}
   if(ground){w.ball.decay=Math.exp(-ground[0]*DT);w.ball.restitution=ground[2];w.ball.gripLoss=ground[1];}
   refreshMatchup(w,players);refreshSituation(w,minute,players);w.dispersion=dispersion;w.eliteLeague=opts.eliteLeague??(home.id.startsWith("ENG1-")&&away.id.startsWith("ENG1-"));w.metrics=metrics();if(opts.trackAnalysis)w.metrics.network={home:Object.create(null),away:Object.create(null)};if(minute===1&&!addedMinute)w.metrics.activations=[];w.sampleStep=0;
   // Validate resumed set pieces before the first broadcast sample as well.
   if(w.restart?.kind==="freekick"){
    const taker=restartTaker(w.restart,players);
    if(taker&&w.restart.takerId!==taker.id){
     Object.assign(w.restart,{takerId:taker.id,marks:null,corner:null,run:false});
     if(w.restart.direct&&!w.restart.foulHold)setFreeKick(w,w.restart,players);
    }
    const r=w.restart;
    if(taker&&!r.foulHold&&!r.indirect&&!r.marks&&!r.corner&&freeKickPlan(r.point,taker.dir)==="delivery"){
     r.delivery=true;r.direct=false;
     setDelivery(w,r,rng,minute);
    }
   }
   // A minute owns one backing store. Separate views keep every replay
   // sample immutable, including past minutes shared by a tactical change.
   const stride=players.length*4;
   const buffer=captureFrames?new ArrayBuffer((1+Math.ceil(STEPS/STRIDE))*stride*8):null;
   const record=()=>samples.push(capture(w,minute,new Float64Array(buffer,samples.length*stride*8,stride)));
   if(captureFrames)record();let homeTicks=0,liveTicks=0;const heat=opts.trackAnalysis?{home:Array(40).fill(0),away:Array(40).fill(0)}:null;const playerHeat=heat?{home:Object.create(null),away:Object.create(null)}:null;
   for(let i=1;i<=STEPS;i++){
    const cmd=opts.commandAt?.(i);
    if(cmd){
     sides.changed=true;
     lineups.delete(players);
     const fresh=roles(cmd.team,cmd.side,minute,players,cmd.base,cmd.tactic,cmd.detail,mentalSeed);
     const returners=new Map(players.filter(p=>p.side===cmd.side).map(p=>[p.id,{subAt:p.subAt,fatigue:p.fatigue}]));
     for(const p of fresh){
      const old=players.find(x=>x.side===p.side&&x.index===p.index);
      if(old.id===p.id){
       for(const key of ["tactic","detail","drain","row","role","roleFit","styleFit","roleExecution","position","preferredFoot","ax","ay","pace","burst","pass","shoot","dribble","def","physical","reflexes","handling","keeper","leadership","setPieceTakers"])old[key]=p[key];
       old.think=0;continue;
      }
      if(w.ball.owner===old.id)w.ball.owner=p.id;
      Object.assign(old,p,returners.get(p.id)||{subAt:w.time});
      refreshDrive(old,incidents,minute);
     }
     refreshMatchup(w,players);refreshSituation(w,minute,players);
    }
    step(w,minute,i,rng,events,incidents,decisions,refereePolicy,active,sides);followPlay(w);w.sampleStep=i;if(!w.restart){liveTicks++;if(w.ball.side==="home")homeTicks++;
     if(heat&&i%10===0)for(const p of players)if(p.active&&p.row>0){const x=clamp(Math.floor(depth(p,p.dir)/W*8),0,7),y=clamp(Math.floor((p.dir>0?p.y:H-p.y)/H*5),0,4);const cell=y*8+x;heat[p.side][cell]++;const samples=playerHeat[p.side];samples[p.id]=(samples[p.id]||"")+root.FIFOSTactics.HEAT_ALPHABET[cell];}
    }
    if(captureFrames){
     // Keep the 5 Hz team packets. Only the ball needs its 10 Hz
     // control point between them. A new impulse starts at the *old*
     // position, before the foot sends the ball down the next segment.
     const last=samples.at(-1),b=w.ball;
     // Keep a receipt that is followed immediately by a one-touch
     // return, shot or tackle before the next team packet is recorded.
     if(i%STRIDE&&w.groundTouch&&w.time-w.groundTouch.time<=DT+1e-7&&!w.restart&&
        (w.groundTouch.id===b.owner||w.groundTouch.spill))
      last.midReceipt={...w.groundTouch,age:w.time-w.groundTouch.time-DT};
     if(b.owner&&!w.restart&&b.owner===last.ball.carrierId&&!last.restart){
      const start=i%STRIDE?last:last.mid;
      if(start){
       const roll=players.find(p=>p.id===b.owner)?.roll;
       if(roll?.age===DT&&!roll.settling){
        start.tap=roll.foot;
        const drive=ease((Math.hypot(roll.vx,roll.vy)-2.4)/4.5);
        if(drive>.05)start.skipSpeed=.90*Math.sqrt(drive)*(b.restitution??.36)/.36;
       }
       if(i%STRIDE&&b.z===0&&!last.ball.height)
        last.mid={x:b.x/W,y:b.y/H};
      }
     }
     if(i%STRIDE===0||i===STEPS)record();
    }
   }
   if(heat)w.metrics.heat=Object.fromEntries(["home","away"].map(side=>[side,heat[side].map(n=>root.FIFOSTactics.HEAT_ALPHABET[Math.min(63,n)]).join("")]));
   if(playerHeat)w.metrics.playerHeat=Object.fromEntries(["home","away"].map(side=>[side,Object.entries(playerHeat[side])]));
   if(w.metrics.network)for(const side of ["home","away"])w.metrics.network[side]=Object.values(w.metrics.network[side]);
   possessions.push(liveTicks?Math.round(homeTicks/liveTicks*100):50);teamMetrics.push(w.metrics);timeline.push(...events);if(captureFrames)frames.push(samples);
   // A live order may release a complete minute to the broadcast before
   // the remaining fixtures are calculated. The simulation keeps its inputs.
   if(captureFrames&&opts.onOrderMinute)opts.onOrderMinute({minute,teamMetrics,timeline,decisions,incidents,possessions,frames,world:w});
   yield minute;
  }
  return {timeline,possessions,teamMetrics,frames,world:w,incidents:incidents.sort((a,b)=>a.minute-b.minute||(a.at??0)-(b.at??0)),decisions};
 }
 function restoreSample(sample){
  const packet=sample.players;
  if(!packet?.motion)throw Error("Missing replay positions");
  Object.defineProperty(sample,"players",{enumerable:true,configurable:true,get:()=>readPositions(packet)});
  if(sample.goalContact?.players?.motion)restoreSample(sample.goalContact);
 }
 root.FIFOSSpatial={loftHeight,dropHeight,shotBend,shotDip,restartTaker,foulEvidence,freshFoul,runLine,timedRunTarget,shieldReleaseLane,cushionCarry,chestContact,openForwardCorridor,openFinish,tackleSpillVelocity,restoreSample,run,runSteps,onFrame,passPressure,passLine,involvement,chanceFor,shouldShoot,flowFor,mentalProfile,mentalFor,lapseRisk,styleProfile,DT,STEPS,STRIDE,W,H};
})(globalThis);
