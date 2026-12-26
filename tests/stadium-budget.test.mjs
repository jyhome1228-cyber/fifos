import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {adaptiveRatio} from '../game/match-3d.mjs';

test('resolution ignores a single hitch and protects phone text and player detail',()=>{
 assert.equal(adaptiveRatio(900,.78,1,0,true,1),.78);
 assert.equal(adaptiveRatio(900,.78,2,0,true,1),620/900);
 assert.equal(adaptiveRatio(390,1,3,0,true,1),1);
 assert.equal(adaptiveRatio(390,1.25,3,0,true,3),1);
 assert.equal(adaptiveRatio(390,1,0,4,true,3),1.125);
 assert.equal(adaptiveRatio(390,1,0,4,true,1),1);
});
test('stadium worker shares a warmup, replaces stale club colours and falls back on failure',async()=>{
 const calls=[],released=[];
 class FakeWorker{
  postMessage(data){calls.push({worker:this,data});}
  terminate(){this.done=true;}
 }
 const scope={Worker:FakeWorker,OffscreenCanvas:class{transferToImageBitmap(){}},URL,setTimeout,clearTimeout,
  document:{createElement:()=>({getContext:()=>({transferFromImageBitmap(){}})})}};
 const js=readFileSync(new URL('../game/stadium-surfaces.mjs',import.meta.url),'utf8');
 vm.runInNewContext(js.replaceAll('import.meta.url','"https://example.test/game/stadium-surfaces.mjs"').replaceAll('export ',''),scope);
 const colors={home:'#010203',away:'#123456'};
 const one=scope.prepareStadium(colors,true);
 assert.equal(scope.prepareStadium(colors,true),one);
 const two=scope.prepareStadium({...colors,away:'#987654'},true);
 assert.equal(await one,undefined);assert.ok(calls[0].worker.done);
 assert.equal(calls.length,2);assert.equal(calls[1].data.away,'#987654');
 const map=name=>({width:64,height:32,close(){released.push(name)}});
 calls[1].worker.onmessage({data:{grass:map('grass'),lower:map('lower'),visitors:map('away')}});
 assert.equal((await scope.takeStadium(two)).lower.width,64);
 assert.deepEqual(released,['grass','lower','away']);assert.ok(calls[1].worker.done);
 const retry=scope.prepareStadium(colors,false);
 calls[2].worker.onerror({preventDefault(){}});
 assert.equal(await retry,undefined);assert.ok(calls[2].worker.done);
});
