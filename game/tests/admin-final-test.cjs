const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const n of ['engine','competitions','world-season','referees','coaches','lineup','fitness','discipline','ratings','tactics','spatial-engine','match','ai','live','roster','admin-final-test'])require('../'+n+'.js');
const C=FIFOSCore,W=FIFOSWorldSeason,F=FIFOSAdminFinalTest;
const world=C.world(C.FILES.map(n=>require('../../data/'+n+'.json')));
const src=fs.readFileSync(__dirname+'/../game.js','utf8');
const ctx={window:globalThis,comp:FIFOSCompetitions,seasonLeagues:s=>W.leagues(s,world),match:FIFOSMatch,rawClub:id=>world.flatMap(l=>l.teams).find(t=>t.id===id)};
vm.runInNewContext(src.slice(src.indexOf('function diaryDates('),src.indexOf('function playableCup('))+src.slice(src.indexOf('function playPens('),src.indexOf('\n}',src.indexOf('function playPens('))+2),ctx);
for(let i=0;i<4;i++){
 const c=F.create(world,'qa-final-'+i);
 assert.equal(c.qaScenario,F.SCENARIO);
 assert.equal(c.leagueId,'ENG1');
 assert.equal(c.round,28);
 assert.equal(c.season,'2027/28');
 assert.equal(c.clubId,'ENG1-G');
 assert(!c.welcomeBundle&&!c.managerPrizes);
 assert(!ctx.crown(c).due,'no domestic cup may delay the final');
 const mem={getItem(){return this.raw},setItem(k,v){this.raw=v}};
 const normal=C.createCareer('기존 감독',world[0],world[0].teams[0].id,'normal');
 C.write(mem,normal); C.write(mem,c);
 const [retained,saved]=C.read(mem);
 assert.deepEqual(retained,normal);
 const f=W.extraDue(saved,world);
 const old={...saved,extraMatches:{...saved.extraMatches,[f.id]:{...f,leg:1,knockout:false,cup:"결승 1차전",homeGoals:4,awayGoals:0}}};
 const decider=W.extraDue(old,world);
 assert.equal(decider.home,f.away);
 assert.equal(decider.firstHome,undefined);
 const result=W.storeExtra(old,world,{...decider,homeGoals:1,awayGoals:0});
 assert.equal(W.europe(result,world).CEC.champion,decider.home);
 assert.equal(f.competition,'CEC');assert.equal(f.cup,'결승');
 assert.ok(!f.leg&&f.knockout);assert.equal(f.firstHome,undefined);assert.equal(f.homeGoals,undefined);
 assert.equal(Object.keys(saved.extraMatches).length,9);
 const won=W.storeExtra(saved,world,{...f,homeGoals:f.home===c.clubId?2:0,awayGoals:f.away===c.clubId?2:0});
 assert.equal(W.europe(won,world).CEC.champion,c.clubId);
 const lost=W.storeExtra(saved,world,{...f,homeGoals:f.home===c.clubId?0:2,awayGoals:f.away===c.clubId?0:2});
 assert.notEqual(W.europe(lost,world).CEC.champion,c.clubId);
 const tied=W.storeExtra(saved,world,{...f,homeGoals:0,awayGoals:0});
 assert(tied.extraMatches[f.id].penaltyWinner);
 assert.equal(W.europe(tied,world).CEC.champion,tied.extraMatches[f.id].penaltyWinner);
}
console.log('QA final: real data, distinct slot snapshot, decided winner/runner-up/penalties and no domestic cup blocker');
// The one-off cloud scenario is retired. Verify its replacement against
// local doubles only, including a pending restore and a changed session.
const source=fs.readFileSync(__dirname+'/../account.js','utf8');
assert.doesNotMatch(source,/export async function createAdminTestCareer/);
const start=source.indexOf('if(isAdmin){',source.indexOf('for(const entry of saved)'));
const end=source.indexOf('s.managerPrizes=managerPrizes',start);
assert.ok(start>=0&&end>start);
const cleanup=vm.runInNewContext('(async function({s,isAdmin,epoch,authEpoch,user,auth,removeSlot}){'+source.slice(start,end)+'})');
require('node:test')('retired final scenario cleanup only targets the unmodified admin test slot',async()=>{
 for(const mode of ['regular','pending','expired','other-device','other-scenario','admin']){
  const existing={id:'normal'},testRecord={id:'admin-cec-final-v1',qaScenario:mode==='other-scenario'?'new-scenario':'cec-final-v1'};
  const s={slots:[{slot:'slot1',record:existing,revision:2},{slot:'slot2',record:testRecord,revision:4}],pending:new Map()};
  if(mode==='pending')s.pending.set('slot2',testRecord);
  const calls=[];
  await cleanup({s,isAdmin:mode!=='regular',epoch:1,authEpoch:mode==='expired'?2:1,user:{uid:'admin'},auth:{currentUser:{uid:mode==='other-device'?'different':'admin'}},
   removeSlot:async(...args)=>calls.push(args)});
  assert.equal(s.slots[0].record,existing);
  assert.deepEqual(calls,mode==='admin'?[['admin','slot2',4,testRecord.id]]:[]);
  assert.equal(s.slots[1].record,mode==='admin'?null:testRecord);
  assert.equal(s.slots[1].revision,mode==='admin'?0:4);
 }
});
