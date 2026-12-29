"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const f of ["engine","competitions","onboarding-missions","operations-guide"])require("../game/"+f+".js");
const C=FIFOSCore,G=FIFOSOperationsGuide;
const league={id:"ENG3",nameKo:"잉글랜드 3부",ready:true,teams:Array.from({length:18},(_,i)=>({id:"C"+i}))};
const make=()=>({...C.createCareer("테스트",league,"C0","ops"),welcomeTour:{version:2,step:5}});
const finish=c=>({...c,round:c.round+1,fixtures:c.fixtures.map(f=>f.round===c.round?{...f,homeGoals:2,awayGoals:1}:f)});
test("first real match atomically starts the post-match tour, no rewards or other fields changed",()=>{
 const prev=make(),saved=finish(prev),next=G.afterMatch(prev,saved);
 assert.equal(G.step(next),0);assert.deepEqual(next.welcomeTour,{version:2,step:6});
 const {postMatchTour,welcomeTour,...rest}=next;assert.deepEqual(rest,(({welcomeTour,...r})=>r)(saved));
 assert.equal(G.afterMatch(prev,prev),prev);
 const skip={...prev,welcomeTour:{version:2,step:6}};assert.equal(G.afterMatch(skip,finish(skip)).postMatchTour,undefined);
 assert.equal(G.afterMatch(next,finish(next)).postMatchTour.step,0);
});
test("eight steps are resumable, optional, and do not spend or issue rewards",()=>{
 let c=G.afterMatch(make(),finish(make()));
 for(let n=0;n<G.END;n++){
  const d=G.destination(n),view=G.view(c,d.tab,d.section);
  assert.match(view,/수석 코치/);assert.match(view,new RegExp('data-ops-tour="'+(n+1)+'"'));
  assert.equal(G.step(JSON.parse(JSON.stringify(c))),n);
  if(n>0)assert.match(G.view(c,"overview"),/이어보기/);
  if(n<6)assert.equal(G.move(c,n+2),c);
  assert.equal(G.packAllowed(c),n===4);
  const next=G.move(c,n+1);assert.deepEqual({...next,postMatchTour:c.postMatchTour},c);c=next;
 }
 assert.equal(G.step(c),null);assert.equal(G.view(c,"overview"),"");
 assert.equal(G.step(G.restart(c)),0);
 assert.equal(G.step(G.dismiss(G.restart(c))),null);
});
test("second match completes the guide only after next match preparation, no popups thereafter",()=>{
 let c=G.afterMatch(make(),finish(make()));
 for(let i=1;i<8;i++)c=G.move(c,i);
 const n=G.afterMatch(c,finish(c));assert.equal(n.postMatchTour.step,G.END);
 assert.equal(G.step(n),null);assert.equal(G.afterMatch(n,finish(n)).postMatchTour.step,G.END);
});
test("rank tables retain score rows when a fixture contains a tie winner",()=>{
 const rows=FIFOSCompetitions.standings(["a","b"],[{home:"a",away:"b",homeGoals:1,awayGoals:1,tieWinner:"b"}]);
 assert.equal(rows.length,2);assert.equal(rows[0].points,1);assert.equal(rows[1].points,1);
 assert.throws(()=>FIFOSCompetitions.advanceCup({round:1,byes:[],fixtures:[{home:"a",away:"b",homeGoals:0,awayGoals:0,tieWinner:"c"}]},"x"));
});
test("basic pack opens only once in the operations guide and charges exactly one ticket",()=>{
 require("../game/player-packs.js");
 const P=FIFOSPlayerPacks,players=[{id:"p55",position:"ST",overall:55,collection:"base50"}];
 let c=G.afterMatch(make(),finish(make()));
 for(let i=1;i<5;i++)c=G.move(c,i);
 const before=P.earned(c).total;
 assert.throws(()=>P.open(c,players,"standard",()=>0),/판매가 종료/);
 const r=P.open(c,players,"starter",()=>0);
 assert.equal(r.next.specialPacks.spent,1);assert.equal(P.earned(r.next).total,before);
 assert.equal(r.next.postMatchTour.packOpened,true);assert.equal(G.drawAllowed(r.next),false);
 assert.throws(()=>P.open(r.next,players,"starter",()=>0),/판매가 종료/);
 assert.equal(G.restart(r.next).postMatchTour.packOpened,true);
});
test("coach speech follows pack registration, completed drawing, and transfer screens",()=>{
 let c=G.afterMatch(make(),finish(make()));
 for(let n=1;n<=4;n++)c=G.move(c,n);
 assert.match(G.view(c,"packs"),/기본 50팩을 열어/);
 const opened={...c,postMatchTour:{...c.postMatchTour,packOpened:true}};
 assert.match(G.view(opened,"packs"),/첫 선수팩을 개봉했습니다/);
 assert.match(G.view(opened,"squad"),/예비 명단/);
 assert.doesNotMatch(G.view(opened,"squad"),/기본 50팩을 열어/);
 assert.match(G.view(opened,"cards"),/선수 보관함/);
 c=G.move(opened,5);
 assert.match(G.view(c,"market"),/보유 EP 이내/);
 assert.match(G.view(c,"squad",null,null,false,"선수 영입 완료"),/영입한 선수를 확인하세요/);
 assert.doesNotMatch(G.view(c,"squad"),/보유 EP 이내/);
 assert.match(G.view(c,"squad"),/선수단을 점검하세요/);
});
