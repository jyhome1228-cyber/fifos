"use strict";
(function(root){
 const clamp=n=>Math.max(0,Math.min(100,n));
 const blocked=(c,id)=>root.FIFOSDiscipline.blocked(c.discipline,id);
 function change(c,p,delta,reason){
  const m=root.FIFOSMindset.info(c,p),row={reason};
  const changes=["morale","trust","satisfaction"].map((k,i)=>{
   row[k]=clamp(m[k]+delta[i]);return row[k]-m[k];
  });
  return {career:{...c,mindset:{...c.mindset,[p.id]:row}},changes};
 }
 function start(c,p){
  const old=c.office||{games:0,history:[]};if(old.active)throw Error("진행 중인 면담을 먼저 마무리하세요.");
  if(blocked(c,p.id))throw Error("출전 가능한 선수만 면담할 수 있습니다.");
  if((old.history||[]).some(h=>h.id===p.id&&old.games-h.at<3))throw Error("같은 선수와는 3경기 이후 다시 면담할 수 있습니다.");
  return {...c,office:{...old,history:old.history||[],active:{id:p.id,status:"request",initiated:true}}};
 }
 function answer(c,p,choice){
  const o=c.office,a=o?.active;
  if(!a||a.status!=="request"||a.id!==p?.id||!["promise","explain","challenge"].includes(choice))throw Error("진행 중인 면담을 확인해 주세요.");
  const m=root.FIFOSMindset.info(c,p),ambitious=m.name==="야망형";
  const [title,text,delta]=choice==="promise"?["선발 약속","기회를 주셔서 감사합니다. 다음 경기를 준비하겠습니다.",[2,3,0]]:
   choice==="explain"?["전술 설명",ambitious?"이해하지만 더 많은 기회가 필요합니다.":"제 역할을 알겠습니다. 준비하고 있겠습니다.",ambitious?[-2,-1,-2]:[1,2,0]]:
   ["경쟁 요청",["성실형","승부사형"].includes(m.name)?"훈련에서 실력을 보여드리겠습니다.":"기다리기만 해야 한다니 아쉽네요.",["성실형","승부사형"].includes(m.name)?[4,1,0]:[-3,-3,-2]];
  const {career,changes}=change(c,p,delta,title);
  const entry={id:p.id,title,text,changes,at:o.games};
  return {...career,office:{...o,active:choice==="promise"?{id:p.id,status:"promise"}:null,history:[entry,...o.history].slice(0,8),cooldown:2}};
 }
 function settleMeeting(before,after,team,key,starters){
  if(!Array.isArray(starters)||starters.length!==11||before.office?.last===key||before.matchRewards?.[key])return after;
  const old=before.office||{games:0,history:[]},games=old.games+1;
  const o={...old,games,last:key,misses:{...old.misses},cooldown:Math.max(0,(old.cooldown||0)-1)};
  const eligible=team.players.filter(p=>!blocked(before,p.id));
  for(const p of eligible)o.misses[p.id]=starters.includes(p.id)?0:(o.misses[p.id]||0)+1;
  const a=o.active;
  if(a){
   const p=team.players.find(p=>p.id===a.id);
   if(!p){o.active=null;return {...after,office:o}}
   if(blocked(before,p.id))return {...after,office:o};
   const kept=starters.includes(p.id);
   if(a.status==="promise"||kept){
    const [title,text,delta]=a.status==="request"?["요청 해소","선발 기회를 주셔서 감사합니다.",[1,2,2]]:
     kept?["약속 이행","약속을 지켜 주셨네요. 감독님을 더 믿고 뛸 수 있겠습니다.",[5,10,8]]:
     ["약속 불이행","선발로 뛰게 해 주신다고 했잖아요. 실망했습니다.",[-7,-14,-10]];
    const result=change(after,p,delta,title+" · "+(kept?"선발":"미선발"));
    after=result.career;o.active=null;o.cooldown=2;
    o.history=[{id:p.id,title,text,changes:result.changes,at:games,key},...old.history].slice(0,8);
   }
  }else if(!o.cooldown&&!after.completedSeason){
   const recent=new Set(old.history.filter(h=>games-h.at<5).map(h=>h.id));
   const candidates=eligible.filter(p=>o.misses[p.id]>=2&&!recent.has(p.id)&&!blocked(after,p.id));
   const priority=p=>{const m=root.FIFOSMindset.info(after,p);return m.satisfaction-(m.name==="야망형"?10:0)-Math.min(5,o.misses[p.id])*2};
   const p=candidates.sort((a,b)=>priority(a)-priority(b))[0];
   if(p&&priority(p)<55)o.active={id:p.id,status:"request",count:o.misses[p.id]};
  }
  return {...after,office:o};
 }
 const stages=[
  ["안정","정상",100],["출전 불만","집중력 저하",97],["감독과 갈등","소극적 참여",94],
  ["태업","일부 훈련 불참",88],["이적 요청","개인 훈련만 참여",84]
 ];
 function settle(before,after,team,key,starters,fixture){
  const result=settleMeeting(before,after,team,key,starters);
  if(result===after||result.office?.last!==key)return result;
  const unrest={...before.unrest},fitness={...result.fitness},o=result.office;
  const side=fixture?.home===before.clubId?"home":"away";
  const minutes=new Map((fixture?.report?.ratings?.[side]||[]).map(r=>Array.isArray(r)?[r[0],r[2]]:[r.id,r.minutes]));
  for(const p of team.players){
   const id=p.id,old=unrest[id],m=root.FIFOSMindset.info(result,p);
   if(blocked(before,id))continue;
   const started=starters.includes(id),mins=minutes.get(id)||0;
   const promise=before.office?.active?.id===id&&before.office.active.status==="promise";
   const request=o.active?.id===id&&o.active.status==="request";
   const recent=root.FIFOSSquadDevelopment?.read(before).minutes?.[id]||[],expected=team.startingXI.includes(id)?65:p.age<=23?20:32;
   const average=recent.length?((recent.reduce((n,r)=>n+r.minutes,0)+mins)/(recent.length+1)):null;
   const minutesConcern=recent.length>=2&&average<expected*.55;
   const impatient=m.name==="야망형",patient=["충성형","성실형"].includes(m.name);
   let level=old?.level||0,wait=old?.wait||0,reason=old?.reason;
   if(started||mins>=30){
    level=Math.max(0,level-(promise?3:started?2:1));wait=0;
    reason=started?"선발 출전으로 관계 개선":"교체 출전으로 관계 개선";
   }else if(promise){
    level=Math.min(4,Math.max(2,level+1));wait=0;reason="선발 약속 불이행";
   }else if(!level){
    if(request||(minutesConcern&&m.satisfaction<50)||(o.misses[id]>=4&&m.satisfaction<35&&m.trust<50)){
     level=1;reason="선발 기회 부족";
    }
   }else if(level<4){
    wait+=mins>0?.5:1;
    const tolerance=(patient?3:impatient?1:2)+(m.trust>=65?1:0);
    if(wait>=tolerance){
     level++;wait=0;reason=request?"면담 요청 미해결":"출전 기회 부족 지속";
     const changed=change(result,p,[-2,-4,-3],reason);
     result.mindset=changed.career.mindset;
    }
   }
   if(!level){delete unrest[id];continue;}
   unrest[id]={level,wait,reason};
   // Limit recovered condition without deducting fatigue repeatedly.
   fitness[id]=Math.min(fitness[id]??100,stages[level][2]);
  }
  return {...result,unrest,fitness};
 }
 root.FIFOSOffice={start,answer,settle,stages};
})(globalThis);
