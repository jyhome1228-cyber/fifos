"use strict";
(function(root){
 const SPEEDS=[1,2,4],DURATION=90;
 const blank=()=>({goals:0,shots:0,onTarget:0,xg:0});
 const round=n=>Math.round(n*100)/100;
 function snapshot(fixture,minute){
  if(!Number.isInteger(minute)||minute<0||minute>DURATION||!Array.isArray(fixture?.report?.timeline))throw Error("중계 데이터 오류");
  const home=blank(),away=blank(),events=[];
  for(const e of fixture.report.timeline){if(e.minute>minute)break;if(e.side!=="home"&&e.side!=="away")throw Error("경기 팀 오류");const s=e.side==="home"?home:away;s.shots++;s.goals+=e.type==="goal"?1:0;s.onTarget+=e.type==="miss"?0:1;s.xg+=e.xg;events.push(e);}
  home.xg=round(home.xg);away.xg=round(away.xg);
  // At full time the exact final rounded values use the original engine summation order.
  if(minute===DURATION){for(const [s,final,goals] of [[home,fixture.report.home,fixture.homeGoals],[away,fixture.report.away,fixture.awayGoals]]){if(s.goals!==goals||s.shots!==final.shots||s.onTarget!==final.onTarget||Math.abs(s.xg-final.xg)>.011)throw Error("경기 기록 불일치");s.xg=final.xg;}}
  return {minute,home,away,events,latest:events.at(-1)||null};
 }
 function create(previous,league,tactic){
  const next=root.FIFOSMatch.advanceRound(previous,league,tactic),fixture=next.fixtures.find(f=>f.round===previous.round&&(f.home===previous.clubId||f.away===previous.clubId));
  if(!fixture)throw Error("중계할 경기가 없습니다.");snapshot(fixture,DURATION);
  return {previous,next,fixture,minute:0,speed:1,paused:false,halftime:false,finished:false,saveError:""};
 }
 function tick(session){if(session.paused||session.finished)return session;session.minute=Math.min(DURATION,session.minute+1);if(session.minute===45&&!session.halftime){session.halftime=true;session.paused=true;}if(session.minute===DURATION){session.finished=true;session.paused=true;}return session;}
 function finish(session){session.minute=DURATION;session.finished=true;session.paused=true;return session;}
 root.FIFOSLive={SPEEDS,DURATION,snapshot,create,tick,finish};
})(globalThis);
