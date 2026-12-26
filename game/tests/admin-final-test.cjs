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
 assert.equal(f.competition,'CEC');assert.equal(f.cup,'결승 2차전');
 assert.equal(f.firstHome,1);assert.equal(f.firstAway,1);assert.equal(f.homeGoals,undefined);
 assert.equal(Object.keys(saved.extraMatches).length,10);
 const won=W.storeExtra(saved,world,{...f,homeGoals:f.home===c.clubId?2:0,awayGoals:f.away===c.clubId?2:0});
 assert.equal(W.europe(won,world).CEC.champion,c.clubId);
 const lost=W.storeExtra(saved,world,{...f,homeGoals:f.home===c.clubId?0:2,awayGoals:f.away===c.clubId?0:2});
 assert.notEqual(W.europe(lost,world).CEC.champion,c.clubId);
 const tied=W.storeExtra(saved,world,{...f,homeGoals:0,awayGoals:0});
 assert(tied.extraMatches[f.id].penaltyWinner);
 assert.equal(W.europe(tied,world).CEC.champion,tied.extraMatches[f.id].penaltyWinner);
}
console.log('QA final: real data, distinct slot snapshot, decided winner/runner-up/penalties and no domestic cup blocker');
// Test the actual account method with a Firestore transaction double.
const source=fs.readFileSync(__dirname+'/../account.js','utf8');
const method=source.slice(source.indexOf('export async function createAdminTestCareer'),source.indexOf('window.addEventListener("beforeunload"')).replace('export ','');
let writes=0,allowed=true;
const accountCtx={auth:{currentUser:{uid:'admin'}},core:C,current:s=>s===accountCtx.session,activeAdmin:async()=>allowed,
 flush:async()=>{},publish(){},writeSlot:async(uid,slot,revision,c)=>{assert.equal(uid,'admin');assert.equal(slot,'slot2');assert.equal(revision,0);writes++;return 1}};
vm.runInNewContext(method,accountCtx);
(async()=>{
 const existing=C.createCareer('기존 감독',world[0],world[0].teams[0].id,'normal');
 const record=F.create(world,'admin-cec-final-v1');
 const s={uid:'admin',isAdmin:false,slots:[{slot:'slot1',record:existing,revision:2},{slot:'slot2',record:null,revision:0}],pending:new Map()};
 accountCtx.session=s;
 await assert.rejects(()=>accountCtx.createAdminTestCareer(record),/관리자/);
 s.isAdmin=true;allowed=false;
 await assert.rejects(()=>accountCtx.createAdminTestCareer(record),/관리자/);
 allowed=true;
 assert.equal(await accountCtx.createAdminTestCareer(record),record);
 assert.equal(await accountCtx.createAdminTestCareer(record),record);
 assert.equal(writes,1);assert.equal(s.slots[0].record,existing);
 s.slots[1].record={...existing,id:'another'};
 await assert.rejects(()=>accountCtx.createAdminTestCareer(record),/빈 클라우드 슬롯/);
 assert.equal(writes,1);
 console.log('QA account: authenticated role, one empty slot, duplicate prevention, original slot preserved');
})().catch(e=>{console.error(e);process.exitCode=1});
