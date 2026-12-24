"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","roster","match-view"])require("../game/"+m+".js");
const C=globalThis.FIFOSCore,L=globalThis.FIFOSLive,P=globalThis.FIFOSPitch;
const league=C.world([require("../data/england-division-1.json")])[0];
const career=C.createCareer("모션 검수",league,league.teams[0].id,"motion-qa");
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*.72);
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const direction=p=>p.dir>0?p.x:1-p.x;
test("actual 90 minute match: role movement, one presser, off-ball lane holding and independent animation",()=>{
 const session=L.create(career,league,"balanced"),report=JSON.stringify(session.fixture.report);
 let previous=P.kickoffFrame(session),scenes=0,stationary=0,count=0,variation=[],groups={},jobs=new Set(),recycled=0;
 for(let minute=1;minute<=90;minute++){
  const events=session.fixture.report.timeline.filter(e=>e.minute===minute);
  for(const event of events.length?events:[null]){
   const scene=P.createScene(session,minute,event,previous);
   for(let q=0;q<=1;q+=.05){
    const frame=P.sample(scene,q);
    assert.equal(new Set(frame.players.map(p=>p.id)).size,frame.players.length);
    assert.ok(frame.players.length<=22&&frame.players.length>=18);
    assert.ok(frame.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=.035&&p.y<=.965));
    assert.ok(Number.isFinite(frame.ball.x)&&Number.isFinite(frame.ball.y));
   }
   for(let i=1;i<scene.stages.length;i++){
    const a=scene.stages[i-1],b=scene.stages[i];
    if(event||b.kind==="restart")continue;
    assert.ok(b.players.filter(p=>p.motion==="press").length<=1,"only one ball presser");
    if(b.label==="후방 재전개")recycled++;
    const prior=new Map(a.players.map(p=>[p.id,p])),actors=new Set([a.ball.carrierId,b.ball.carrierId]);
    const mid=new Map(P.sample(scene,(a.t+b.t)/2).players.map(p=>[p.id,p]));
    const phases=[];
    for(const p of b.players){
     if(actors.has(p.id)||!prior.has(p.id))continue;
     const from=prior.get(p.id),d=distance(from,p);
     assert.ok(d<.27,"off-ball movement must not jump across the field");
     jobs.add(p.motion);(groups[p.group]??=[]).push(d);
     if(d<.006)stationary++;count++;
     if(d>.027)phases.push(distance(from,mid.get(p.id))/d);
     if(p.group==="keeper")assert.ok(direction(p)<.13);
    }
    if(phases.length>=6){const average=mean(phases);variation.push(Math.sqrt(mean(phases.map(n=>(n-average)**2))));}
   }
   previous=P.sample(scene,1);scenes++;
  }
 }
 assert.ok(scenes>=90);assert.ok(jobs.has("press")&&jobs.has("mark")&&jobs.has("shield")&&jobs.has("run")&&jobs.has("width"),[...jobs].join(","));
 assert.ok(stationary/count>.12,"off-ball players should sometimes hold their zone");
 assert.ok(mean(variation)>.07,"players cannot share a single motion clock");
 assert.ok(mean(groups.centreback)<mean(groups.wing),"centre-backs hold shape compared with wingers");
 assert.ok(mean(groups.keeper)<.025);assert.ok(recycled>3,"possession includes backward recycling");
 assert.equal(JSON.stringify(session.fixture.report),report,"visual movement may not mutate match results");
 console.log("spatial QA",{scenes,holdRate:Math.round(stationary/count*100)+"%",movementPhaseSpread:mean(variation).toFixed(3),jobs:[...jobs]});
});
test("high press and deep block produce visibly different shape from the same match data",()=>{
 const session=L.create({...career,id:"motion-tactics"},league,"balanced");
 function shape(detail,tactic){
  const report={...session.fixture.report,homeDetails:detail,awayDetails:detail,homeTactic:tactic,awayTactic:tactic,changes:[]};
  const s={...session,fixture:{...session.fixture,report}};let press=0,depths=[],previous=P.kickoffFrame(s);
  for(let minute=1;minute<=18;minute++){const scene=P.createScene(s,minute,null,previous),last=scene.stages.at(-1);
   press+=scene.stages.slice(1).reduce((n,stage)=>n+stage.players.filter(p=>p.motion==="press").length,0);
   depths.push(...last.players.filter(p=>p.group==="centreback"&&p.side!==last.ball.side).map(direction));previous=P.sample(scene,1);
  }
  return {press,line:mean(depths)};
 }
 const high=shape({pressing:"high",line:"high",passing:"mixed",tempo:"normal",width:"normal"},"attacking");
 const low=shape({pressing:"low",line:"deep",passing:"mixed",tempo:"normal",width:"normal"},"defensive");
 assert.ok(high.press>low.press,JSON.stringify({high,low}));assert.ok(high.line>low.line+.02,JSON.stringify({high,low}));
 console.log("tactical QA",{high,low});
});
