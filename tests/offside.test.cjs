"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,league=FIFOSCore.world([require('../data/england-division-1.json')])[0], [home,away]=league.teams;
const detail=FIFOSTactics.normalize(),options={seed:'flag',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced',endMinute:1,captureFrames:true};
const world=()=>S.run(home,away,{...options,endMinute:0}).world;
for(const dir of [1,-1]){
 const player=(id,side,x,active=true)=>({id,name:id,side,dir:side==='home'?dir:-dir,x:dir===1?x:105-x,y:33,active});
 const p=player('passer','home',70),r=player('receiver','home',82.4),d=player('defender','away',82),g=player('keeper','away',100);
 const players=[p,r,d,g,player('dismissed','away',90,false),player('midfielder','away',66)];
 const snapshot=S.passLine(players,p,p);
 for(const restart of ['goalkick','corner','throw'])assert.equal(S.passLine(players,p,p,restart),null);
 assert.ok(S.passLine(players,p,p,'freekick'));
 assert.equal(S.involvement(snapshot,d,p),null,'a defender intercepting cannot be offside');
 assert.equal(S.involvement(snapshot,p,p),null,'cannot be offside from own kick');
 r.x-=dir*3;d.x+=dir*4;
 const call=S.involvement(snapshot,r,r);
 assert.ok(Math.abs(call.marginM-.4)<1e-8,'release positions must stay frozen');
 assert.ok(Math.abs(call.runnerX-call.location.x)>0);
 const at=x=>player('receiver','home',x);
 const check=(runner,ball)=>S.involvement(S.passLine([p,runner,d,g],p,ball),runner,runner);
 assert.equal(check(at(86),p).marginM,0,'level is legal');
 assert.equal(check(at(87),at(88)).marginM,-1,'behind the ball is legal');
 assert.equal(check(at(52.5),p),null);
}
// Drive the actual intercept, line crossing and ensuing restart, isolating
// legal and illegal deliveries from the random availability of a close chance.
function fixture(margin,shot){
 const w=world(),[p,r]=w.players.filter(q=>q.side==='home'&&q.row>=2),[g,d]=w.players.filter(q=>q.side==='away');
 w.restart=null;
 Object.assign(r,{x:82+margin,y:13});d.x=82;g.x=101;
 const snapshot=S.passLine([p,r,g,d],p,{x:71,y:22});
 const call=S.involvement(snapshot,r,{x:86,y:13});
 w.ball={owner:null,side:'home',x:shot?104.3:r.x-.1,y:shot?34:r.y,z:shot?.4:0,vx:shot?20:4,vy:0,vz:0,flight:shot?
  {kind:'shot',dir:1,age:.35,side:'home',playerId:r.id,playerName:r.name,review:call,origin:{x:88,y:34},point:{x:106,y:34},xg:.35,attempted:w.players.map(q=>q.id)}:
  {kind:'pass',side:'home',playerId:p.id,passLine:snapshot,origin:{x:71,y:22},point:{x:r.x,y:r.y},receiver:r.id,age:.45}};
 return S.run(home,away,{...options,previous:w});
}
for(const margin of [.4,-.4,0]){
 const {timeline,decisions,frames}=fixture(margin,true),review=decisions[0],sample=frames[0][1];
 assert.equal(review.type,'var');assert.equal(review.subject,'goal');assert.equal(review.reason,'offside');
 assert.equal(review.result,margin>0?'overturned':'confirmed');
 assert.equal(sample.goalContact.ball.x,1);
 assert.equal(sample.restart.kind,margin>0?'freekick':'kickoff');
 const valid=timeline.filter(e=>e.decisionId===review.decisionId);
 assert.equal(valid.length,margin>0?0:1);
 if(valid.length){assert.equal(valid[0].type,'goal');assert.equal(valid[0].at,review.at);}
 else {assert.equal(sample.ball.side,'away');assert.equal(sample.ball.x,review.location.x);assert.equal(sample.ball.y,review.location.y);}
}
const flagged=fixture(3,false);
assert.equal(flagged.decisions[0].type,'offside');
assert.equal(flagged.frames[0][1].restart.kind,'freekick');
assert.equal(flagged.frames[0][1].ball.side,'away');
assert.equal(flagged.teamMetrics[0].home.completedPasses,0);
console.log('PASS offside snapshots in both directions, restart exemptions, interceptions, delayed flag, VAR outcomes and scoring');
// The assistant must finish lowering the flag before following the new line.
for(const play of [flagged,fixture(.4,true)]){
 const raised=play.frames[0].filter(t=>t.flag);
 assert.ok(raised.length>=6&&raised.every(t=>t.flag===1));
 assert.ok(raised.slice(4).every(t=>Math.abs(t.lines[1].vx)<.01));
 assert.ok(play.frames[0].some(t=>t.step>raised.at(-1).step&&!t.flag&&Math.abs(t.lines[1].vx)>.1));
}
