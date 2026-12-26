const assert=require('node:assert/strict');
require('../game/player-packs.js');
const p=globalThis.FIFOSPlayerPacks;
const sat=Date.parse('2026-12-25T15:00:00Z'),day=86400000;
const initial={clubId:'A',season:'2026',fixtures:[]};
assert.equal(p.weekendAccess(initial,sat-1),initial);
const first=p.weekendAccess(initial,sat);
assert.equal(p.earned(first).total,13);
for(const device of ['pc','mobile','pc']){
 const c=JSON.parse(JSON.stringify(first));
 assert.equal(p.weekendAccess(c,sat+day-1),c,device);
 assert.equal(p.earned(c).total,13,device);
}
const sunday=p.weekendAccess(first,sat+day);
assert.equal(p.earned(sunday).total,23);
assert.equal(p.weekendAccess(sunday,sat+2*day),sunday);
assert.equal(p.earned(p.weekendAccess(sunday,sat+7*day)).total,33);
console.log('Weekend KST days, independent device reloads and no duplicate grants passed');

const test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
function dashboard(){
 const data=new Map();
 let tick;
 const fixture={now:sat,hidden:false,writes:0,fail:false,frames:0,views:0,reviews:0};
 const storage={
  getItem:k=>data.get(k)??null,
  setItem(k,v){
   if(fixture.fail)throw Error('storage unavailable');
   if(k===ctx.core.SAVE_KEY)fixture.writes++;
   data.set(k,v);
  }
 };
 const state={page:'dashboard',tab:'packs',career:{...initial,id:'events',manager:'QA',leagueId:'ENG3',version:1,legacyWinTickets:0}};
 const ctx=vm.createContext({
  localStorage:storage,careerStorage:()=>storage,state,readSaves(){},
  document:{get hidden(){return fixture.hidden},addEventListener(){},getElementById(){return null}},
  Date:class extends Date {static now(){return fixture.now}},
  addEventListener(){},setInterval:f=>{tick=f},
  packUI:{reveal:null},render(){fixture.views++},frameStatus(){fixture.frames++},renderPackDialog(){fixture.reviews++}
 });
 ctx.window=ctx;
 for(const file of ['engine','player-packs','club-desk','gift-box']){
  vm.runInContext(fs.readFileSync(require.resolve('../game/'+file+'.js'),'utf8'),ctx);
 }
 ctx.core=ctx.FIFOSCore;
 ctx.core.write(storage,state.career);
 return {state,fixture,tick,packUI:ctx.packUI,sync:ctx.ClubDesk.syncWeekend,
  read:()=>ctx.core.read(storage)[0],commit:c=>ctx.core.update(storage,state.career,c)};
}

test('visible attendance refreshes pack controls at midnight without interrupting an opening',()=>{
 const {state,tick,fixture,packUI,read}=dashboard();
 fixture.hidden=true;tick();
 fixture.hidden=false;state.page='live';tick();
 assert.equal(read().eventCampaigns,undefined);
 state.page='dashboard';tick();tick();
 assert.equal(fixture.views,1);assert.equal(p.earned(read()).total,13);
 fixture.now+=day;
 packUI.reveal={phase:'opening'};
 tick();tick();
 assert.equal(fixture.views,1);assert.equal(fixture.frames,1);
 assert.equal(packUI.reveal.phase,'opening');
 assert.equal(p.earned(read()).total,23);
 fixture.now+=6*day;
 packUI.reveal={phase:'review',packId:'starter'};
 tick();
 assert.equal(fixture.reviews,1);assert.equal(packUI.reveal.quote.balance,33);
 assert.equal(read().eventCampaigns.weekendTickets,30);
});
test('another tab can commit the identical receipt, but divergent saves stay protected',()=>{
 const {state,sync,commit,read,fixture}=dashboard();
 commit(p.weekendAccess(state.career,sat));
 assert.equal(sync(),true);assert.equal(sync(),false);
 assert.equal(fixture.writes,2); // initial save plus the other tab
 assert.equal(p.earned(state.career).total,13);
 const changed={...p.weekendAccess(state.career,sat+day),round:2};
 commit(changed);
 assert.equal(sync(sat+day),false);
 assert.equal(read().round,2);
 assert.equal(state.career.eventCampaigns.weekendTickets,10);
 assert.equal(fixture.writes,3);
});
test('failed attendance writes leave no phantom tickets and can retry once',()=>{
 const {state,fixture,sync,read}=dashboard();
 fixture.fail=true;assert.equal(sync(),false);
 assert.equal(p.earned(state.career).total,3);
 fixture.fail=false;assert.equal(sync(sat+1000),false);
 assert.equal(sync(sat+30000),true);assert.equal(sync(sat+60000),false);
 assert.equal(p.earned(read()).total,13);assert.equal(fixture.writes,2);
});
