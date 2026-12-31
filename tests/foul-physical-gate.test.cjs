"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require('../game/'+m+'.js');
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
const player=(id,x,y,vx=0,vy=0)=>({id,x,y,vx,vy,row:1});
const p=player('p',50,34,3.4,0),ball={x:50.75,y:34};
test('standing, following, parallel shoulder and ball-first contacts stay live',()=>{
 for(const [a,b] of [
  [player('p',50,34),player('o',51.05,34)],
  [p,player('o',49,34,2.8,0)],
  [p,player('o',50,35.10,3.4,-.25)],
  [p,player('o',51.12,34,-2,0)],
  [p,player('o',52,34,-6,0)],
  [p,player('o',51.1,34,0,0)]
 ])assert.equal(S.foulEvidence(a,b,ball,null),null);
 // A late collision remains visible after separation removed momentum.
 const o=player('o',50.65,35,0,0);
 const hit={victim:'p',id:'o',space:1.07,closing:4.1,toward:3,pvx:3.4,pvy:0,ovx:-2,ovy:-3};
 assert.ok(S.foulEvidence(p,o,{x:49.8,y:33.8},hit));
 assert.equal(S.foulEvidence(p,o,{x:49.8,y:33.8},{...hit,id:'other'}),null);
 const late=player('o',49.03,34.96,4.5,-3);
 assert.ok(S.foulEvidence(p,late,ball,null));
});
test('the same continuous duel is assessed once, and rearms only after separation',()=>{
 const w={},o=player('o',51.2,34),q=player('q',50,35.2),opps=[o,q];
 assert.equal(S.freshFoul(w,p,o,opps,true),true);
 const before=w.foulReads;
 for(let i=0;i<80;i++)assert.equal(S.freshFoul(w,p,o,opps,true),false);
 assert.strictEqual(w.foulReads,before);
 o.x=53;
 assert.equal(S.freshFoul(w,p,q,opps,true),true);
 assert.deepEqual(w.foulReads.ids,['q']);
 assert.deepEqual(before.ids,['o'],'the previous tactical segment is immutable');
 o.x=51;
 assert.equal(S.freshFoul(w,p,o,opps,true),true);
 assert.equal(S.freshFoul(w,p,o,opps,true),false);
 const newOwner=player('new',50,34);
 assert.equal(S.freshFoul(w,newOwner,o,opps,true),true);
});
test('even a forced whistle roll cannot call two standing players, but a moving late leg does',()=>{
 const opts={seed:'foul-test',homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:'balanced',awayTactic:'balanced'};
 const scene=(late)=>{
  const w=S.run(home,away,{...opts,endMinute:0}).world;w.restart=null;
  const p=w.players.find(q=>q.side==='home'&&q.row===1),o=w.players.find(q=>q.side==='away'&&q.row===1),x=97,y=28;
  Object.assign(p,{x,y,vx:late?3.4:0,vy:0,hold:.22,think:1,tx:late?x+5:x,ty:y});
  Object.assign(o,late?{x:x+.8,y:y+1.1,vx:-2,vy:-2,tx:x-1.2,ty:y-.9,think:1}:{x:x+1.2,y,vx:0,vy:0,tx:x+1.2,ty:y,think:1});
  Object.assign(w.ball,{x:x+.75,y,owner:p.id,side:'home'});
  const original=FIFOSMatch.rng;
  try {
   FIFOSMatch.rng=seed=>{const seq=[0,.85,0],random=original(seed);return ()=>seq.length?seq.shift():random();};
   const r=S.run(home,away,{...opts,previous:w,endMinute:1,captureFrames:true});
   return {r,p,o};
  }finally{FIFOSMatch.rng=original;}
 };
 const a=scene(false);assert.ok(!a.r.incidents.some(e=>e.foul&&e.contactAt<.18));
 const b=scene(true),e=b.r.incidents.find(e=>e.foul&&e.playerId===b.o.id);
 assert.ok(e?.contactEvidence&&e.contactEvidence.closing>=1.45&&e.contactEvidence.stride>=1.25);
 assert.ok(e.at>e.contactAt&&b.r.decisions.some(d=>d.decisionId===e.decisionId&&d.type==='penalty'));
 assert.equal(b.r.incidents.filter(f=>f.decisionId===e.decisionId).length,1);
 const frame=b.r.frames[0].find(f=>f.challenge?.decisionId===e.decisionId);
 assert.ok(frame.challenge.fall||frame.challenge.victimCheck>0);
 assert.equal(frame.challenge.id,b.o.id);
});
