"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","roster","pitch-physics","match-view"])require("../game/"+m+".js");
const C=globalThis.FIFOSCore,L=globalThis.FIFOSLive,P=globalThis.FIFOSPitch,F=globalThis.FIFOSPitchPhysics;
const league=C.world([require("../data/england-division-1.json")])[0];
const career=C.createCareer("실시간 경기 검수",league,league.teams[0].id,"physics-qa");
const metres=(a,b)=>Math.hypot((a.x-b.x)*105,(a.y-b.y)*68);
test("90-minute career match uses independently integrated players, actual passes and interceptions",()=>{
 const session=L.create(career,league,"balanced"),report=JSON.stringify(session.fixture.report);
 let previous=P.kickoffFrame(session),scenes=0,passes=0,completed=0,interceptions=0,tackles=0,flight=0,hold=0,movement=0,peak=0,goals=0;
 const jobs=new Set(),start=performance.now();
 for(let minute=1;minute<=90;minute++){
  const events=session.fixture.report.timeline.filter(e=>e.minute===minute);
  for(const event of events.length?events:[null]){
   const scene=P.createScene(session,minute,event,previous);assert.ok(scene.physics);
   const frames=scene.physics.frames;
   if(!event){const a=scene.physics.stats;passes+=a.passes;completed+=a.completed;interceptions+=a.interceptions;tackles+=a.tackles;
    if(minute!==46&&previous.players.length===frames[0].players.length)for(const p of frames[0].players){const q=previous.players.find(q=>q.id===p.id);if(q)assert.ok(metres(p,q)<.001,"continuous normal play");}
   }
   for(let i=0;i<frames.length;i++){
    const f=frames[i];assert.equal(new Set(f.players.map(p=>p.id)).size,f.players.length);
    assert.ok(f.players.length<=22&&f.players.length>=18);
    assert.ok(f.players.every(p=>Number.isFinite(p.x)&&p.x>=0&&p.x<=1&&Number.isFinite(p.y)&&p.y>=0&&p.y<=1));
    assert.ok(Number.isFinite(f.ball.x)&&Number.isFinite(f.ball.y)&&Number.isFinite(f.ball.vx));
    assert.ok(f.players.filter(p=>p.motion==="press").length<=2,"one press assignment per team");
    if(f.ball.flight&&!f.ball.carrierId)flight++;
    if(event||i===0)continue;
    for(let j=0;j<f.players.length;j++){
     const p=f.players[j],q=frames[i-1].players[j],d=metres(p,q);peak=Math.max(peak,d);
     assert.ok(d<.35,"25Hz bounded displacement: "+d);
     jobs.add(p.motion);if(d<.035)hold++;movement++;
    }
   }
   if(event?.type==="goal"){assert.ok(P.sample(scene,scene.outcomeAt+.01).goal);goals++;}
   previous=P.sample(scene,1);scenes++;
  }
 }
 assert.ok(scenes>=90&&passes>20&&completed>10&&interceptions+tackles>2,{passes,completed,interceptions,tackles});
 assert.ok(flight>100&&hold/movement>.05);
 assert.ok(jobs.has("press")&&jobs.has("mark")&&jobs.has("support")&&jobs.has("dribble")&&jobs.has("receive"));
 assert.equal(JSON.stringify(session.fixture.report),report,"career score and referee events remain canonical");
 console.log("REAL MATCH QA",JSON.stringify({scenes,passes,completed,interceptions,tackles,flightFrames:flight,holdPercent:Math.round(hold/movement*100),maxStepMetres:peak.toFixed(3),goals,jobs:[...jobs],elapsedMs:Math.round(performance.now()-start)}));
});
test("ball velocity decelerates, opponent can intercept, and same seed replays identically",()=>{
 const base=[
  {id:"p",side:"home",group:"midfield",x:.3,y:.5,dir:1,pace:80,tactics:{}},
  {id:"q",side:"away",group:"anchor",x:.51,y:.5,dir:-1,pace:80,tactics:{}},
  {id:"r",side:"home",group:"wing",x:.7,y:.5,dir:1,pace:80,tactics:{}}];
 const old={minute:1,players:base,ball:{x:.42,y:.5,vx:14,vy:0,side:"home",last:"p",receiver:"r",flight:"pass"}};
 const s=F.create(base,old,{minute:1,seed:"interception"});
 F.step(s);assert.ok(Math.hypot(s.ball.vx,s.ball.vy)<14);
 for(let i=0;i<35&&!s.ball.owner;i++)F.step(s);
 assert.equal(s.ball.owner,"q");assert.equal(s.stats.interceptions,1);
 const session=L.create(career,league,"balanced"),prev=P.kickoffFrame(session);
 assert.deepEqual(P.createScene(session,1,null,prev).physics.frames,P.createScene(session,1,null,prev).physics.frames);
});
test("live tactical instructions change line depth and pressing, not just player labels",()=>{
 const session=L.create(career,league,"balanced");
 function run(pressing,line){
  const detail={pressing,line,passing:"mixed",tempo:"normal",width:"normal"},report={...session.fixture.report,homeDetails:detail,awayDetails:detail,changes:[]};
  const s={...session,fixture:{...session.fixture,report}};let prev=P.kickoffFrame(s),press=0,depth=0,n=0;
  for(let minute=1;minute<=12;minute++){
   const scene=P.createScene(s,minute,null,prev);
   for(const f of scene.physics.frames){press+=f.players.filter(p=>p.motion==="press").length;for(const p of f.players.filter(p=>p.group==="centreback")){depth+=p.dir>0?p.x:1-p.x;n++;}}
   prev=P.sample(scene,1);
  }return {press,depth:depth/n};
 }
 const high=run("high","high"),low=run("low","deep");
 assert.ok(high.press>low.press,JSON.stringify({high,low}));assert.ok(high.depth>low.depth+.03,JSON.stringify({high,low}));
 console.log("TACTICAL QA", {high,low});
});
