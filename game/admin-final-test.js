"use strict";
(function(root){
 const SCENARIO="cec-final-v1",CLUB="ENG1-G";
 const C=root.FIFOSCore,W=root.FIFOSWorldSeason;
 const hasScore=f=>Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals);
 // Build a valid season using the same competition engine as normal play.
 function create(world,id){
  const top=world.find(l=>l.id==="ENG1"),team=top?.teams.find(t=>t.id===CLUB);
  if(!team||!top.ready||!world.every(l=>l.ready))throw Error("리그 및 선수 데이터 로딩을 완료해 주세요.");
  let prior=C.createCareer("유러피언 결승 QA",top,CLUB,id);
  const ordered=top.teams.filter(t=>t.id!==CLUB).sort((a,b)=>(b.strength?.rating||0)-(a.strength?.rating||0)).map(t=>t.id);
  ordered.splice(1,0,CLUB);
  const score=f=>{const home=ordered.indexOf(f.home)<ordered.indexOf(f.away);return {...f,homeGoals:home?2:1,awayGoals:home?1:2};};
  prior={...prior,fixtures:prior.fixtures.map(score),round:Math.max(...prior.fixtures.map(f=>f.round))+1,completedSeason:true};
  // Prior-season qualification, promotion and archives use real league IDs and standings.
  const {next,...history}=W.complete(prior,world);
  const division=W.leagues({worldMembership:next},world).find(l=>l.id==="ENG1");
  if(history.newLeague!=="ENG1"||!history.europe.CEC.includes(CLUB))throw Error("유럽 대항전 진출 데이터 오류");
  let c={...C.createCareer(prior.manager,division,CLUB,id),season:W.yearAfter(prior.season),
   managerProfileId:root.FORZACoaches?.profiles[0]?.id||"COACH001",qaScenario:SCENARIO,worldMembership:next,
   seasonHistory:[history],round:28,quickLeft:2,extraMatches:{}};
  c.fixtures=c.fixtures.map(f=>f.round<c.round?{...f,homeGoals:1+((f.round+f.home.charCodeAt(f.home.length-1))%3===0?1:0),awayGoals:(f.round+f.away.charCodeAt(f.away.length-1))%3}:f);
  if(root.FIFOSReferees)c.fixtures=c.fixtures.map(f=>root.FIFOSReferees.attach(c,f));
  for(let i=0;i<16;i++){
   const fixture=W.extraDue(c,world);
   if(!fixture||fixture.competition!=="CEC")break;
   if(/^결승(?: |$)/.test(fixture.cup)){
    if(fixture.leg===1){c=W.storeExtra(c,world,{...fixture,homeGoals:1,awayGoals:1});continue;}
    if(fixture.leg!==2||fixture.firstHome!==1||fixture.firstAway!==1||hasScore(fixture)||!C.validSave(c))throw Error("결승 시작 상태 오류");
    return c;
   }
   c=W.storeExtra(c,world,{...fixture,homeGoals:fixture.home===CLUB?3:0,awayGoals:fixture.away===CLUB?3:0});
  }
  throw Error("챔피언 유러피언 컵 결승 대진을 생성하지 못했습니다.");
 }
 root.FIFOSAdminFinalTest=Object.freeze({SCENARIO,create});
})(globalThis);
