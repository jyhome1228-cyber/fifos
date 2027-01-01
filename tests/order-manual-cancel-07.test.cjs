'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../game/game.js'),'utf8');
function setup(){
 const s={frames:[[]],minute:23,fixture:{},windows:[],paused:true,spatialProgress:.45};
 const calls=[],aborts=[],finish=[];
 const ctx={window:{Worker:true,FIFOSAI:{canPreviewOrder:()=>true}},live:{substitute(d,i,id){
  calls.push(id);
  if(!d.previewControl)return Promise.resolve(d);
  return new Promise((ok,no)=>{
   d.previewControl.abort=()=>{aborts.push(id);no(Error('superseded'));};
   finish.push(()=>{d.fixture={id};ok(d);});
  });
 }}};
 vm.runInNewContext(source.slice(source.indexOf('const pendingReplacements='),source.indexOf('// Hold the committed boundary'))+'\nthis.ticket=s=>pendingReplacements.get(s)',ctx);
 return {ctx,s,calls,aborts,finish};
}
test('a dismissed selection does not enter or block the worker queue',async()=>{
 const {ctx,s,calls}=setup();
 ctx.prepareReplacement(s,2,'stale',23);
 const ticket=ctx.ticket(s);
 ctx.discardReplacement(s,true);
 assert.equal(await ticket.result,null);
 assert.deepEqual(calls,[]);
 assert.equal(ctx.ticket(s),undefined);
});
test('an active manual forecast is aborted once and cannot overwrite the confirmed player',async()=>{
 const {ctx,s,calls,aborts,finish}=setup();
 ctx.prepareReplacement(s,2,'old',23);await Promise.resolve();
 const old=ctx.ticket(s);
 ctx.discardReplacement(s,true);ctx.discardReplacement(s,true);
 assert.equal(await old.result,null);
 ctx.prepareReplacement(s,2,'new',23);await Promise.resolve();
 const commit=ctx.applyReplacement(s,2,'new');
 ctx.discardReplacement(s,true);
 finish.at(-1)();await commit;
 assert.deepEqual(aborts,['old']);assert.deepEqual(calls,['old','new']);
 assert.equal(s.fixture.id,'new');
});
test('manual panel dismissal does not cancel a fatigue forecast',async()=>{
 const {ctx,s,aborts}=setup();
 ctx.prepareReplacement(s,2,'auto',25,true);await Promise.resolve();
 ctx.discardReplacement(s,true);
 assert.deepEqual(aborts,[]);assert.equal(ctx.ticket(s).automatic,true);
 ctx.discardReplacement(s);
 assert.deepEqual(aborts,['auto']);
});
