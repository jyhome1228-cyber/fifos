'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const m of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+m+'.js');
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
const detail=FIFOSTactics.normalize();
const opts={seed:'flank-strides',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced'};
function setup(dir,blocked=false){
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.time=2;w.restart=null;
 const carrier=w.players.find(p=>p.dir===dir&&p.row===3);
 const x=v=>dir===1?v:105-v,y=v=>dir===1?v:68-v;
 function put(p,px,py,vx=0,vy=0){
  Object.assign(p,{x:x(px),y:y(py),tx:x(px+vx),ty:y(py+vy),vx:vx*dir,vy:vy*dir,think:1.6});
 }
 for(const p of w.players)put(p,p.dir===dir?5+p.index*2:100-p.index*2,9+p.index*4);
 put(carrier,52,13,4.8);
 carrier.hold=1.3;
 const defender=w.players.find(p=>p.dir!==dir&&p.row===1);
 if(blocked)put(defender,56,16,0,-5);
 Object.assign(w.ball,{owner:carrier.id,x:x(52.65),y:y(13),side:carrier.side,z:0});
 return {w,carrier,defender};
}
const run=(w,captureFrames=true)=>S.run(home,away,{...opts,captureFrames,endMinute:1,previous:w});
const point=(f,id)=>f.players.find(p=>p.id===id);
const dist=(p,b)=>Math.hypot((p.x-b.x)*S.W,(p.y-b.y)*S.H);
for(const dir of [1,-1]){
 test('open wing '+dir+': one push, accelerate, catch up before release',()=>{
  const {w,carrier}=setup(dir);
  const game=run(w),samples=game.frames[0];
  const chase=samples.filter(f=>point(f,carrier.id)?.duel?.knockDuration);
  assert.ok(chase.length>=3);
  let max=0;
  for(const f of chase){
   const p=point(f,carrier.id);
   assert.equal(f.ball.carrierId,p.id);
   assert.equal(f.ball.height,0);
   assert.ok(!f.trail&&!f.restart);
   assert.ok((f.ball.x-p.x)*dir>0);
   max=Math.max(max,dist(p,f.ball));
  }
  const last=chase.at(-1),runner=point(last,carrier.id);
  assert.ok(max>1.3&&max<1.8);
  assert.ok(dist(runner,last.ball)<1.05);
  assert.ok(Math.max(...chase.map(f=>point(f,carrier.id).vx*dir*S.W))>4.8);
  const quick=run(w,false);
  assert.deepEqual(quick.world.ball,game.world.ball);
  assert.deepEqual(quick.timeline,game.timeline);
 });
 test('wing '+dir+': incoming cover prevents a long touch',()=>{
  const {w,carrier}=setup(dir,true);
  const packet=run(w).frames[0];
  for(const f of packet.slice(0,3)){
   const p=point(f,carrier.id);
   assert.equal(p.duel?.knockDuration,undefined);
   if(f.ball.carrierId===p.id)assert.ok(dist(p,f.ball)<1.1);
  }
 });
}

for(const dir of [1,-1])test('wing '+dir+': an early knock-on needs pace, control, fresh legs and a clear path',()=>{
 function early({pace=90,dribbling=83,fatigue=92,blocked=false,approach=detail.approach}={}){
  const {w,carrier}=setup(dir,blocked);
  carrier.hold=.9;
  const [a,b]=structuredClone([home,away]);
  const team=dir===1?a:b;
  const p=team.players.find(p=>p.id===carrier.id);
  Object.assign(p.stats,{pace,dribbling});
  const side=dir===1?'home':'away';
  const packet=S.run(a,b,{...opts,[side+'Fitness']:{[p.id]:fatigue},
   [side+'Details']:FIFOSTactics.normalize({approach}),captureFrames:true,endMinute:1,previous:w}).frames[0];
  return point(packet[1],p.id).duel?.knockDuration||0;
 }
 assert.ok(early()>0);
 assert.equal(early({pace:56}),0);
 assert.equal(early({dribbling:54}),0);
 assert.equal(early({fatigue:42}),0);
 assert.equal(early({blocked:true}),0);
 assert.equal(early({approach:'possession'}),0);
});

for(const dir of [1,-1])test('a covering slide interrupts the long carry and frees the ball '+dir,()=>{
 const {w,carrier}=setup(dir);
 carrier.hold=.22;
 const packet=run(w).frames[0];
 const i=packet.findIndex(f=>f.challenge?.kind==='tackle'&&f.challenge.slide);
 assert.ok(i>0&&i<=20);
 assert.equal(packet[i-1].ball.carrierId,carrier.id);
 assert.equal(packet[i].challenge.victim,carrier.id);
 assert.ok(packet[i].challenge.spill);
 assert.equal(packet[i].ball.carrierId,null);
});

for(const dir of [1,-1])test('continuous carry '+dir+' builds speed across touches and brakes on approach',()=>{
 const {w,carrier}=setup(dir);
 carrier.hold=.22;
 // Leave a full four seconds before the covering fullback can slide in.
 // Move the runner, target and ball together to preserve his initial stride.
 carrier.x-=5*dir;carrier.tx-=5*dir;w.ball.x-=5*dir;
 const packet=run(w).frames[0];
 const speeds=packet.slice(0,21).map(f=>{
  assert.equal(f.ball.carrierId,carrier.id);
  const p=point(f,carrier.id);
  return Math.hypot(p.vx*S.W,p.vy*S.H);
 });
 const mean=arr=>arr.reduce((s,v)=>s+v)/arr.length;
 assert.ok(mean(speeds.slice(9,15))>mean(speeds.slice(1,4))+.45);
 assert.ok(Math.max(...speeds)<7.1);
 assert.ok(speeds[20]<speeds[14]-.9);
});

for(const dir of [1,-1]){
 test('a beaten marker 2.1m behind still counts at the edge of the one-on-one range '+dir,()=>{
  const attacker={dir,row:3,x:dir>0?88:17,y:41.5};
  const keeper={dir:-dir,row:0,x:dir>0?102:3,y:34};
  const marker={dir:-dir,row:1,x:attacker.x-dir*2.1,y:attacker.y};
  const c=S.chanceFor(attacker,[keeper,marker]);
  assert.ok(c.d>18.25&&c.d<19);
  assert.equal(c.one,true);
  marker.x=attacker.x+dir*2.1;
  assert.equal(S.chanceFor(attacker,[keeper,marker]).one,false);
 });
}

for(const dir of [1,-1])test('ground roll '+dir+' slows between touches while the carrier catches up',()=>{
 const {w,carrier}=setup(dir);
 carrier.hold=.22;
 const samples=run(w).frames[0];
 // Exclude the longer, scripted knock-on. Regular running touches
 // must open and close a gap of their own in the same possession.
 const regular=samples.slice(6,17).filter(f=>f.ball.coast&&f.ball.carrierId===carrier.id);
 assert.ok(regular.length>=7);
 const gaps=regular.map(f=>dist(point(f,carrier.id),f.ball));
 assert.ok(Math.max(...gaps)-Math.min(...gaps)>.21);
 const deltas=regular.slice(1).map((f,i)=>(f.ball.x-regular[i].ball.x)*dir*S.W);
 assert.ok(deltas.every(d=>d>0&&d<2));
 assert.ok(deltas.some((d,i)=>deltas[i-1]-d>.18));
 assert.ok(deltas.some((d,i)=>d-deltas[i-1]>.18));
 assert.deepEqual(run(w,false).world.ball,run(w).world.ball);
});

for(const dir of [1,-1])test('finishing approach '+dir+' sets up the preferred boot without skipping the roll',()=>{
 function approach(preferredFoot,skill){
  const {w,carrier}=setup(dir);
  for(const q of w.players)if(q.dir!==dir&&q.row)q.y=5;
  Object.assign(carrier,{x:dir===1?83:22,y:34,vx:dir*3.8,vy:0,tx:dir===1?98:7,ty:34,hold:0});
  Object.assign(w.ball,{x:carrier.x+.45*dir,y:34});
  const equip=t=>({...t,players:t.players.map(p=>p.id!==carrier.id?p:
   {...p,preferredFoot,stats:{...p.stats,dribbling:skill,shooting:skill}})});
  const game=S.run(equip(home),equip(away),{...opts,captureFrames:true,previous:w,endMinute:1});
  const [start,first,second]=game.frames[0];
  assert.ok(first.ball.coast&&second.ball.coast);
  assert.ok((second.ball.x-first.ball.x)*dir>0&&(first.ball.x-start.ball.x)*dir>0);
  return (second.ball.y*S.H-34)*dir;
 }
 const left=approach('L',99),right=approach('R',99);
 assert.ok(left<-.1&&right>.1&&Math.abs(left+right)<.01);
 assert.ok(approach('R',75)<right-.04);
});

test('short steps anticipate the recorded boot on both full and intermediate ticks',()=>{
 const report=S.run(home,away,{...opts,captureFrames:true,endMinute:15});
 const session={frames:report.frames,fixture:{report},ownHome:true};
 const seen=new Set();
 for(const [minute,packet] of report.frames.entries()){
  for(let j=1;j<packet.length-1;j++){
   const f=packet[j],id=f.ball.carrierId;
   if(!id||[packet[j-1],f,packet[j+1]].some(q=>q.ball.carrierId!==id||q.restart||q.trail))continue;
   for(const [half,foot] of [[0,f.tap],[1,f.mid?.tap]]){
    if(!foot)continue;
    // Seek halfway through the preceding physics tick, then to contact.
    for(const lead of [.5,0]){
     const at=(f.step+half-lead)/packet.at(-1).step;
     const view=FIFOSPitch.spatialFrame(session,minute+1,at,{});
     const runner=point(view,id),cue=runner.carryCue;
     if(runner.duel||cue?.beat){
      assert.equal(cue?.next,undefined);
      continue;
     }
     assert.equal(cue?.next?.foot,foot);
     assert.ok(Math.abs(cue.next.until-lead*S.DT)<1e-8);
     if(!lead)assert.equal(view.carryTap?.foot,foot);
     seen.add(half+'-'+lead);
    }
   }
  }
 }
 assert.equal(seen.size,4,'both recorded tick types need a preview and a contact');
});

test('short-step lookahead stops at a change of owner, restart or ball flight',()=>{
 const {w,carrier}=setup(1),report=run(w),id=carrier.id;
 const packet=report.frames[0].map(f=>({...f,players:f.players.map(p=>({...p}))}));
 const session={frames:[packet],fixture:{report},ownHome:true};
 const view=t=>FIFOSPitch.spatialFrame(session,1,t/5,{});
 const read=t=>point(view(t),id).carryCue?.next;
 // Keep both interpolation endpoints intact. Interrupt only the packet
 // between them and the future touch, then resume with the same owner.
 for(const f of packet.slice(0,6)){
  delete point(f,id).duel;
  delete f.tap;
  if(f.mid)f.mid={...f.mid,tap:undefined};
 }
 packet[0].mid={...packet[0].mid,tap:1};
 packet[3].tap=-1;
 const between=packet[2],cue=read(.19);
 assert.equal(view(.19).carryTap.foot,1,'the previous boot still owns follow-through');
 assert.equal(cue.foot,-1);
 assert.ok(Math.abs(cue.until-.41)<1e-8);
 assert.equal(read(.17),undefined);
 for(const stop of [{ball:{...between.ball,carrierId:'turnover'}},{restart:{}},{trail:{}}]){
  packet[2]={...between,...stop};
  assert.equal(read(.19),undefined);
 }
 packet[2]=between;
 assert.deepEqual(read(.19),cue);
});

// Continuous ground carry with a minimum halfway between two samples.
// The velocity along X reverses at .9 s while the runner keeps moving across.
function pivotClip(side=1){
 const {w,carrier}=setup(1),report=run(w),id=carrier.id;
 const frames=report.frames[0].slice(0,10).map(({step})=>{
  const f=structuredClone(report.frames[0][0]),t=step*S.DT;
  f.step=step;
  const p=point(f,id);
  delete p.duel;
  Object.assign(p,{x:.5+(3-5*(t-.9)**2)/105,y:.5+side*.6*t/68,vx:10*(.9-t)/105,vy:side*.6/68});
  Object.assign(f.ball,{x:p.x,y:p.y,carrierId:id,height:0});
  return f;
 });
 const session={frames:[frames],fixture:{report},ownHome:true};
 const seek=t=>point(FIFOSPitch.spatialFrame(session,1,t/(frames.at(-1).step*S.DT),{}),id);
 return {frames,id,seek,pivot:t=>seek(t).carryCue?.pivot};
}

test('a stop and turn has one pitch-space plant on either side of the minimum, even on seek',()=>{
 const {frames,pivot,seek}=pivotClip(),before=structuredClone(frames);
 const min=pivot(.9),runner=seek(.9),mirror=pivotClip(-1).pivot(.9);
 assert.ok(Math.abs(min.speed-.6)<1e-8&&Math.abs(min.arc)>2);
 assert.ok(Math.abs(min.x-(runner.x-.5)*105)<1e-8&&Math.abs(min.z-(runner.y-.5)*68)<1e-8);
 assert.ok(Math.abs(min.arc+mirror.arc)<1e-8&&Math.abs(min.z+mirror.z)<1e-8);
 for(const t of [1.26,.55,.9,1.26]){
  const cue=pivot(t);
  assert.ok(Math.abs(cue.age-(t-.9))<1e-8);
  assert.deepEqual({...cue,age:min.age},min);
 }
 assert.deepEqual(frames,before);
});

test('two stationary samples centre a held reversal but not a straight restart',()=>{
 const {frames,id,pivot}=pivotClip(0);
 // Same spot at .8 and 1.0 s, with a full stop between the moving samples.
 for(const i of [4,5])point(frames[i],id).vx=0;
 const middle=pivot(.9);
 assert.equal(middle.speed,0);
 assert.ok(Math.abs(middle.age)<1e-8&&Math.abs(Math.abs(middle.arc)-Math.PI)<1e-8);
 assert.ok(Math.abs(middle.x-2.95)<1e-8&&Math.abs(middle.z)<1e-8);
 for(const t of [1.1,.7]){
  const cue=pivot(t);
  assert.ok(Math.abs(cue.age-(t-.9))<1e-8);
  assert.deepEqual({...cue,age:middle.age},middle);
 }
 for(const f of frames.slice(6))point(f,id).vx*=-1;
 assert.equal(pivot(.9),undefined);
});

test('no pivot across interrupted carries, steady running or slow jitter',()=>{
 const {frames,id,pivot}=pivotClip();
 // Break the path outside the current interpolation pair, looking both ways.
 for(const [i,t] of [[5,.72],[4,1.08]]){
  const original=frames[i];
  for(const stop of [f=>f.restart={},f=>f.trail={},f=>f.ball.carrierId='other',
   f=>f.ball.height=.4,f=>point(f,id).duel={kind:'shield'}]){
   frames[i]=structuredClone(original);
   stop(frames[i]);
   assert.equal(pivot(t),undefined);
  }
  frames[i]=original;
  assert.ok(pivot(t));
 }
 for(const vx of [()=>3,i=>i%2?.08:-.08]){
  frames.forEach((f,i)=>Object.assign(point(f,id),{vx:vx(i)/105,vy:0}));
  assert.equal(pivot(.9),undefined);
 }
});

test('touch preparation stays inside one uninterrupted possession on seek',()=>{
 const {w,carrier}=setup(1),report=run(w);
 const session={frames:report.frames,fixture:{report},ownHome:true};
 const frames=report.frames[0].map(f=>({...f,players:f.players.map(p=>({...p}))})),id=carrier.id;
 session.frames=[frames];
 const control=t=>point(FIFOSPitch.spatialFrame(session,1,t/5,{}),id).carryCue;
 const read=t=>control(t)?.beat;
 // Record the final tap on an intermediate tick, not the following
 // sample. A newer touch at the start of the chase must not replace it.
 for(const f of frames.slice(0,6))delete point(f,id).duel;
 frames[1].mid={...frames[1].ball,tap:-1};
 frames[2].tap=1;
 point(frames[2],id).duel={kind:'burst',lean:0,knockDuration:.8,knockAge:0};
 const before=structuredClone(frames);
 const cue=read(.05);
 assert.equal(cue.foot,1);
 assert.equal(control(.05).next,undefined);
 assert.ok(Math.abs(cue.age+.35)<1e-8);
 assert.ok(Math.abs(read(.32).until-.035)<1e-8);
 assert.equal(read(.41).foot,1);
 assert.equal(read(.59),undefined);
 assert.deepEqual(read(.05),cue);
 assert.deepEqual(frames,before);
 frames[1].ball.carrierId='turnover';
 assert.equal(read(.05),undefined);
 frames[1].ball.carrierId=id;
 point(frames[2],id).duel={kind:'feint',shoulder:true,exit:1,age:0,rate:.8,lean:0};
 const cut=read(.13);
 assert.equal(cut.foot,-1);
 assert.equal(control(.13).next,undefined);
 assert.ok(Math.abs(cut.until-(.27+.3/.8))<1e-8);
 frames[2].trail={};
 assert.equal(read(.05),undefined);
});
