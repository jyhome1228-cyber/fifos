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
 function settle(before,after,team,key,starters){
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
 root.FIFOSOffice={answer,settle};
})(globalThis);
