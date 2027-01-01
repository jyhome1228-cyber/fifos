import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {nextHuddleFace,releaseStaticSource} from '../game/match-3d.mjs';

test('queue only a current huddle runner, nearest first, without reviving a replaced player',()=>{
 const players=Array.from({length:22},(_,id)=>({look:{id,faceId:'f'+id}}));
 const snap={players:[
  {id:11,side:'away',index:0,cheer:2,cheerSlot:0},
  {id:19,side:'away',index:8,cheer:1,cheerSlot:3},
  {id:18,side:'away',index:7,cheer:1,cheerSlot:2},
  {id:16,side:'away',index:5,cheer:1,cheerSlot:1},
  {id:9,side:'home',index:9,cheer:0,cheerSlot:1}
 ]};
 const frozen=structuredClone(snap);
 assert.equal(nextHuddleFace(players,snap),players[16]);
 players[16].faceRequested=players[16].look;
 players[18].look={id:71,faceId:'replacement'};
 assert.equal(nextHuddleFace(players,snap),players[19]);
 players[19].look.faceId=null;
 assert.equal(nextHuddleFace(players,snap),null);
 assert.deepEqual(snap,frozen);
});

test('shared face texture stays live until the last wearer leaves',async()=>{
 const source=readFileSync(new URL('../game/match-3d.mjs',import.meta.url),'utf8');
 const part=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
 const log=[],look={faceId:'X'},image={removeAttribute(key){log.push(key)}};
 const events=new Map(),map={image,addEventListener:(k,fn)=>events.set(k,fn),
  removeEventListener:k=>events.delete(k),dispose(){events.get('dispose')?.();log.push('map')}};
 image.width=image.height=512;
 image.close=()=>log.push('close');
 releaseStaticSource(map,{releasedSourcePixels:0});
 const materials=['left','right'].map(side=>({map,dispose(){log.push(side)}}));
 const env={players:materials.map(material=>({faceRequested:look,faceMaterials:[null,material]})),disposed:false,fitQueue:[],
  resources:new Set([...materials,map]),library:new Map([['X',Promise.resolve({map})]])};
 runInNewContext(part('function retireFace(','function requestFace('),env);
 env.retireFace(env.players[0]);await Promise.resolve();
 assert.deepEqual(log,['left']);assert.equal(map.image,image);assert.equal(env.library.size,1);
 env.retireFace(env.players[1]);await Promise.resolve();
 assert.deepEqual(log,['left','right','close','map']);
 assert.equal(env.library.size+env.resources.size+events.size,0);
 env.retireFace(env.players[1]);await Promise.resolve();
 assert.equal(log.length,4);assert.equal(map.image,null);
});

test('the game keeps the worker at kickoff and releases the active replay on match exit',()=>{
 const code=readFileSync(new URL('../game/game.js',import.meta.url),'utf8');
 const frames=[[],[]],calls=[],noop=()=>{};
 const env={window:{FIFOSAI:{releaseOrders:r=>calls.push(r)}},liveSession:{frames},pitchController:null,stagedPitch:null,
   clearMatchLoading:noop,clearBackgroundMatch:noop,closeFulltime:noop,clearBroadcastIncidents:noop};
 const start=code.indexOf('function stopLivePitch(');
 runInNewContext(code.slice(start,code.indexOf('function broadcastVisible(',start)),env);
 env.stopLivePitch(true);assert.equal(calls.length,0);
 env.stopLivePitch();assert.equal(calls[0],frames);
 env.liveSession=null;env.stopLivePitch();assert.equal(calls.length,1);
 env.pitchController={destroy:noop};
 env.stopLivePitch(true);assert.equal(calls.length,1);
 env.pitchController={destroy:noop};
 env.stopLivePitch();assert.deepEqual(calls,[frames,undefined]);
});
