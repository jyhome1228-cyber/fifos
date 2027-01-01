import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const colors={home:'#112233',away:'#445566'};
function fixture(){
 const workers=[],timers=new Map();
 class Worker{
  constructor(){workers.push(this)}
  postMessage(){}
  terminate(){this.closed=true}
  deliver(){
   const bitmap=()=>({width:128,height:64,close(){this.closed=true}});
   const data={grass:bitmap(),lower:bitmap(),visitors:bitmap()};
   this.onmessage({data});
   assert.ok(Object.values(data).every(b=>b.closed));
  }
 }
 const api={Worker,OffscreenCanvas:class{transferToImageBitmap(){}},URL,
  setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)},
  document:{createElement:()=>({getContext:()=>({transferFromImageBitmap(){}})})}};
 const file=new URL('../game/stadium-surfaces.mjs',import.meta.url);
 vm.runInNewContext(readFileSync(file,'utf8').replaceAll('import.meta.url',JSON.stringify(file.href)).replaceAll('export ',''),api);
 return {api,workers,timers};
}
test('completed but unclaimed artwork expires and stale claims cannot consume a new job',async()=>{
 const {api,workers,timers}=fixture();
 const old=api.prepareStadium(colors,false);
 const deadline=timers.keys().next().value;
 assert.equal(timers.get(deadline),10000);
 workers[0].deliver();
 const maps=await old;
 assert.ok(workers[0].closed);
 assert.ok(timers.has(deadline));
 deadline();
 assert.ok(Object.values(maps).every(c=>c.width===0));
 const fresh=api.prepareStadium(colors,false);
 assert.notEqual(fresh,old);
 assert.equal(await api.takeStadium(old),undefined);
 assert.equal(api.prepareStadium(colors,false),fresh);
 workers[1].deliver();
 const current=await api.takeStadium(fresh);
 assert.equal(current.lower.width,128);
 assert.equal(timers.size,0);
});
test('one consumer claims the surfaces and the deadline cannot invalidate an active pitch',async()=>{
 const {api,workers,timers}=fixture();
 const first=api.prepareStadium(colors,true),second=api.prepareStadium(colors,true);
 const deadline=timers.keys().next().value;
 const a=api.takeStadium(first),b=api.takeStadium(second);
 workers[0].deliver();
 const results=await Promise.all([a,b]);
 assert.equal(results.filter(Boolean).length,1);
 assert.equal(timers.size,0);
 const next=api.prepareStadium(colors,true);
 deadline();
 assert.ok(Object.values(results.find(Boolean)).every(c=>c.width===128));
 assert.equal(api.prepareStadium(colors,true),next);
 workers[1].onerror({preventDefault(){}});
 assert.equal(await next,undefined);
 assert.equal(timers.size,0);
 assert.notEqual(api.prepareStadium(colors,true),next);
});
test('a timeout stops the pending worker and releases late bitmaps',async()=>{
 const {api,workers,timers}=fixture();
 const request=api.prepareStadium(colors,true);
 const claim=api.takeStadium(request,360);
 [...timers.entries()].find(([,ms])=>ms===360)[0]();
 assert.equal(await claim,undefined);
 assert.ok(workers[0].closed);
 workers[0].deliver();
 assert.equal(timers.size,0);
 assert.notEqual(api.prepareStadium(colors,true),request);
});
