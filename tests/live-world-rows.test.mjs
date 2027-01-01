import test from 'node:test';
import assert from 'node:assert/strict';
import {worldFrame} from '../game/match-3d.mjs';
const profiles=Array.from({length:25},(_,i)=>({id:'p'+i}));
function model(frame){
 return {minute:1,assistants:[],eventProgress:.5,
  ball:{carrierId:'p1',x:.4,y:.5,height:1},
  players:profiles.slice(0,22).map((profile,i)=>({
   id:profile.id,profile,side:i<11?'home':'away',index:i%11,row:1,position:'DF',name:'A'+i,
   own:i<11,number:i+1,dir:i<11?1:-1,x:.01*i+frame*.0001,y:.03*i,
   vx:Math.cos(frame+i),vy:Math.sin(frame-i),active:i===frame%22,
   duel:i===1&&frame===2?{kind:'burst'}:undefined,carryCue:i===5?{vx:frame}:undefined
  }))};
}
test('live projection reuses all 22 rows without mutating player or ball samples',()=>{
 const rows=[],refs=worldFrame(model(0),null,rows).players.slice();
 let reused=0;
 for(let frame=1;frame<=60;frame++){
  const source=model(frame);
  source.players.forEach(Object.freeze);Object.freeze(source.ball);
  const live=worldFrame(source,null,rows),fresh=worldFrame(source);
  assert.equal(live.players,rows);
  assert.deepEqual(live,fresh);
  for(let i=0;i<22;i++){
   if(refs[i]===rows[i])reused++;
   assert.notEqual(source.players[i],rows[i]);
  }
  live.ball.height=0;
  assert.equal(source.ball.height,1);
 }
 assert.equal(reused,60*22);
});
test('fresh rows clear spill turns, receiving flags, substitutions and dismissals',()=>{
 const rows=[],s=model(1);
 const current=()=>worldFrame(s,null,rows);
 const old=current().players.slice();
 old[0].spill=.7;old[0].spillYaw=1;
 s.players[1].receiving=true;
 s.players[2].dir=-1;
 Object.assign(s.players[3],{id:'p23',profile:profiles[23]});
 s.players.splice(15,1);
 assert.deepEqual(current(),worldFrame(s));
 assert.equal(rows.length,21);
 assert.equal(old[3].id,'p3');
 assert.notEqual(old[3],rows[3]);
 assert.equal(old[4],rows[4]);
 delete s.players[1].receiving;
 s.players[2].row=3;
 s.players[4].number=33;
 s.players[5].profile=undefined;
 assert.deepEqual(current(),worldFrame(s));
});
test('penalty staging and external snapshots are isolated from the live projection',()=>{
 const rows=[],s=model(0),cache=new WeakMap();
 const first=worldFrame(s,null,rows);
 const copy=worldFrame(s);
 copy.players[0].cheer=2;
 assert.equal(first.players[0].cheer,undefined);
 s.penalty={staging:true};
 const staged=worldFrame(s,cache,rows);
 s.players[0].x=.63;
 const moving=worldFrame(s,cache,rows);
 assert.equal(staged.players,moving.players);
 assert.notEqual(staged.players,rows);
 assert.deepEqual(moving,worldFrame(s));
 assert.equal(first.players[0].x,0);
});
