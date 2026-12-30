"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,league=FIFOSCore.world([require('../data/england-division-1.json')])[0], [home,away]=league.teams;
const detail=FIFOSTactics.normalize(),options={seed:'flag',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced',endMinute:1,captureFrames:true};
const world=()=>S.run(home,away,{...options,endMinute:0}).world;
function tryPass(x,keeperX,y,slide=false,loft=false){
 const w=world(),p=w.players.find(q=>q.side==="home"&&q.row===2),q=w.players.find(q=>q.side==="home"&&q.row===3),o=w.players.find(q=>q.side==="away"&&q.row===1),g=w.players.find(q=>q.side==="away"&&!q.row);
 w.restart=null;
 for(const a of w.players)Object.assign(a,{x:20+a.index,y:8,vx:0,vy:0,think:0});
 Object.assign(g,{x:keeperX,y:34});
 Object.assign(q,{x:x-(slide?2:6),y:35,vx:5});
 if(slide)Object.assign(o,{x:x+.3,y:33,vx:5,vy:2});
 w.ball={owner:null,side:"home",x,y,z:loft?3:0,vx:13,vy:0,vz:loft?-1:0,flight:{kind:"pass",side:"home",dir:1,playerId:p.id,receiver:q.id,origin:{x:x-10,y},point:{x:x+9,y},age:.65,through:true,rolling:!loft,loft,travelTime:1.35}};
 const r=S.run(home,away,{...options,previous:w});
 return r.frames[0].slice(0,9);
}
const {test}=require("node:test");
test("keeper closes a central through pass and waits until a lob drops into reach",()=>{
 for(const f of [tryPass(84,101,34),tryPass(88,99,34,false,true)]){
  const catchFrame=f.find(a=>a.scoop);
  assert.ok(catchFrame);
  assert.equal(catchFrame.ball.carrierId,catchFrame.scoop.event.keeperId);
  assert.ok(catchFrame.scoop.event.contact.height<=2.24);
  assert.ok(catchFrame.scoop.event.contact.x*105<98.5);
  assert.ok(!f[1].scoop);
 }
 assert.ok(!tryPass(84,101,46).some(a=>a.scoop));
});
test("a sweeper outside the box clears with the foot",()=>{
 const f=tryPass(84,87,34);
 assert.equal(f[1].release.kind,"clearance");
 assert.ok(!f.some(a=>a.scoop));
 assert.ok(f[2].ball.x<f[1].ball.x);
});
test("a moving defender slides and sends the ball towards touch",()=>{
 const f=tryPass(76,102,34,true);
 assert.equal(f[1].release.kind,"clearance");
 assert.ok(f[1].challenge.slide&&!f[1].challenge.foul);
 assert.equal(f[1].challenge.id,f[1].release.playerId);
 assert.ok(f[1].challenge.reach>.57);
});
function shot(seed){
 const w=world(),a=w.players.find(p=>p.side==="home"&&p.row===3);
 for(const p of w.players)Object.assign(p,{x:30+p.index,y:5,vx:0,vy:0,think:0});
 const g=w.players.find(p=>!p.row&&p.side==="away");
 Object.assign(g,{x:103,y:34});
 Object.assign(a,{x:88,y:45,vx:4,vy:-2,hold:.63,runIn:3});
 Object.assign(w.ball,{x:88.5,y:44.5,owner:a.id,side:a.side});w.restart=null;
 return S.run(home,away,{...options,previous:w,seed}).frames[0];
}
test("a winger cutting inside bends the ball outside the line then dips below the bar",()=>{
 const frames=shot("arc0"),i=frames.findIndex(f=>f.release?.highCurl);
 assert.ok(i>=0);
 const start=frames[i].release,peak=frames[i+2].ball,end=frames[i+4].ball;
 const t=(peak.x-start.x)/(end.x-start.x);
 const straight=start.y+(end.y-start.y)*t;
 assert.ok((peak.y-straight)*S.H>2);
 assert.ok(peak.height/4>2.8&&end.height/4<2.44&&end.x>.99);
});
